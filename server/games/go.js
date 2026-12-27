// ─────────────────────────────────────────────────────────────
//  Go – 9×9, 13×13 nebo 19×19 pro dva.
//
//  Po dvou pasech následuje počítání. Server navrhne, které kameny jsou
//  mrtvé, hráči to můžou klepnutím opravit a oba to odsouhlasí. Když se
//  do minuty a půl nedohodnou, platí návrh serveru.
// ─────────────────────────────────────────────────────────────
import { novaHra, zahraj, pas, skupina, spocti, KOMI, VELIKOSTI } from '../../shared/games/go/pravidla.js';
import { noveHledani, porce, odhadMrtvych, vyber } from './go-bot.js';

const TAH_MS = 90000;
const POCITANI_MS = 90000;
const PORCE_MS = 35;
const PORCI = { easy: 1, normal: 4, hard: 12 };
const NAVRATU = 2;

export default {
  id: 'go',
  title: 'Go',
  emoji: '⚫',
  desc: 'Obkličuj území a ber kameny bez svobod.',
  minPlayers: 2,
  maxPlayers: 2,
  realtime: false,
  supportsBots: true,
  botLevels: ['easy', 'normal', 'hard'],
  optionsTitle: 'Deska',
  options: [{
    key: 'deska', label: 'Velikost desky', typ: 'volba', def: 9,
    volby: [
      { v: 9, label: '9×9', desc: 'Rychlá partie, vhodná na učení.' },
      { v: 13, label: '13×13', desc: 'Něco mezi.' },
      { v: 19, label: '19×19', desc: 'Plná deska jako ve staré verzi.' },
    ],
  }],

  createState({ players, rng, options }) {
    const N = VELIKOSTI.includes(options?.deska) ? options.deska : 9;
    return {
      hra: novaHra(N), seats: rng.shuffle(players.map((p) => p.uid)),   // první má černé
      faze: 'hra', mrtve: new Set(), navrh: null, souhlas: new Set(), navratu: 0,
      hledani: null, over: null, deadline: Date.now() + TAH_MS,
    };
  },

  naRade(state, uid) {
    return state.faze === 'hra' ? state.seats[state.hra.naTahu - 1] === uid : !state.souhlas.has(uid);
  },

  onAction(state, player, msg, ctx) {
    const s = state.hra, barva = state.seats.indexOf(player.uid) + 1;
    if (state.over || !barva) return;
    if (msg.a === 'vzdat') {
      state.over = { winners: [state.seats[2 - barva]], reason: `${player.name} se vzdal.` };
      return;
    }
    if (state.faze === 'pocitani') return this.pocitani(state, player, msg, ctx);
    if (msg.a !== 'poloz' && msg.a !== 'pas') return;
    if (s.naTahu !== barva) return ctx.reject(player, 'Nejsi na tahu.');
    const chyba = this.tah(state, msg.a === 'pas' ? -1 : msg.i, ctx);
    if (chyba) ctx.reject(player, chyba);
  },

  tah(state, i, ctx) {
    const s = state.hra;
    if (i === -1) {
      pas(s);
      ctx.emit('pas', { barva: 3 - s.naTahu });
    } else {
      const chyba = zahraj(s, i);
      if (chyba) return chyba;
    }
    state.hledani = null;
    state.deadline = Date.now() + TAH_MS;
    if (s.pasy >= 2) {
      state.faze = 'pocitani';
      state.navrh = odhadMrtvych(s, porce(noveHledani(s), s, ctx.rng, 100, 300));
      state.mrtve = new Set(state.navrh);
      state.souhlas.clear();
      state.deadline = Date.now() + POCITANI_MS;
    }
    return null;
  },

  pocitani(state, player, msg, ctx) {
    const s = state.hra;
    if (msg.a === 'mrtve') {
      if (!Number.isInteger(msg.i) || !s.pole[msg.i]) return;
      const zije = state.mrtve.has(msg.i);
      for (const k of skupina(s.pole, s.N, msg.i).kameny) if (zije) state.mrtve.delete(k); else state.mrtve.add(k);
      state.souhlas.clear();            // souhlas platil pro jiné počítání
    } else if (msg.a === 'dal') {
      if (state.navratu >= NAVRATU) return ctx.reject(player, 'Vrátit se do hry už nejde, dohodněte počítání.');
      state.navratu++;
      state.faze = 'hra';
      state.mrtve.clear();
      s.pasy = 0;
      state.deadline = Date.now() + TAH_MS;
    } else if (msg.a === 'souhlas') {
      state.souhlas.add(player.uid);
      if (state.souhlas.size === 2) this.uzavri(state, state.mrtve);
    }
  },

  uzavri(state, mrtve) {
    const r = spocti(state.hra.pole, state.hra.N, mrtve);
    state.mrtve = mrtve;
    const cz = (x) => String(x).replace('.', ',');
    state.over = { winners: [state.seats[r.vitez - 1]], reason: `Černý ${cz(r.cerny)} : ${cz(r.bily)} bílý (včetně komi ${cz(KOMI)}).` };
  },

  // Bot přemýšlí po porcích: dokud nemá dost, vrací null a zeptají se ho znovu.
  botThink(state, player, ctx) {
    if (state.over || !this.naRade(state, player.uid)) return null;
    if (state.faze === 'pocitani') {
      // Bot souhlasí jen s návrhem serveru, jinak by mu šlo namluvit cokoliv.
      const stejne = state.mrtve.size === state.navrh.size && [...state.mrtve].every((k) => state.navrh.has(k));
      return stejne ? { a: 'souhlas' } : null;
    }
    const s = state.hra, level = PORCI[player.botLevel] ? player.botLevel : 'normal';
    const h = state.hledani?.klic === s.tah ? state.hledani : (state.hledani = { ...noveHledani(s), porci: 0 });
    porce(h, s, ctx.rng, PORCE_MS);
    if (++h.porci < PORCI[level]) return null;
    const i = vyber(s, h, level, ctx.rng);
    return i < 0 ? { a: 'pas' } : { a: 'poloz', i };
  },

  tick(state, dt, ctx) {
    if (state.over || Date.now() < state.deadline) return;
    if (state.faze === 'pocitani') return this.uzavri(state, state.navrh);
    const s = state.hra;
    this.tah(state, vyber(s, porce(noveHledani(s), s, ctx.rng, PORCE_MS), 'normal', ctx.rng), ctx);
  },

  view(state, uid) {
    const s = state.hra, barva = state.seats.indexOf(uid) + 1, poc = state.faze === 'pocitani';
    const r = poc ? spocti(s.pole, s.N, state.mrtve) : null;
    return {
      N: s.N, pole: s.pole.join(''), naTahu: s.naTahu, barva, seats: state.seats, faze: state.faze,
      myTurn: !poc && s.naTahu === barva && !state.over, tah: s.tah, posledni: s.posledni,
      zajal: s.zajal, pas: s.pasy > 0,
      mrtve: poc ? [...state.mrtve] : [], komu: r?.komu.join('') || null, cerny: r?.cerny, bily: r?.bily,
      souhlas: [...state.souhlas], muzeDal: state.navratu < NAVRATU,
      casLeft: Math.max(0, state.deadline - Date.now()),
    };
  },

  result: (state) => state.over,

  onPlayerGone(state, player) {
    if (!state.over && state.seats.includes(player.uid)) {
      state.over = { winners: state.seats.filter((u) => u !== player.uid), reason: 'Soupeř odešel ze hry.' };
    }
  },
};
