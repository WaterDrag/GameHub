// ─────────────────────────────────────────────────────────────
//  Prší – 2 až 5 hráčů.
//
//  Pravidla jsou v `shared/games/prsi/pravidla.js`, vyhodnocuje je jen
//  server. Karty soupeřů ani balíček se klientům neposílají, ve staré
//  verzi ležely všechny ruce v databázi.
// ─────────────────────────────────────────────────────────────
import {
  novaHra, moznosti, zahraj, lizni, stuj, odejdi, vrch, dalsi,
  BARVY, BARVA_NAZEV, HODNOTA_NAZEV,
} from '../../shared/games/prsi/pravidla.js';

const TAH_MS = 45000;
const LOG_MAX = 8;

function nejcastejsi(ruka, rng) {
  const n = (b) => ruka.filter((k) => k.s === b && k.r !== 'Sv').length;
  const max = Math.max(...BARVY.map(n));
  return rng.pick(BARVY.filter((b) => n(b) === max));
}

export default {
  id: 'prsi',
  title: 'Prší',
  emoji: '🍂',
  desc: 'Sedmičky, esa a svršci. Kdo se první zbaví karet, vyhrál.',
  minPlayers: 2,
  maxPlayers: 5,
  realtime: false,
  party: true,
  supportsBots: true,
  botLevels: ['easy', 'normal', 'hard'],

  createState({ players, rng }) {
    const seats = rng.shuffle(players.map((p) => p.uid));
    return { hra: novaHra(seats.length, rng), seats, log: [], deadline: Date.now() + TAH_MS };
  },

  jmeno: (state, ctx, h) => ctx.players.find((p) => p.uid === state.seats[h])?.name || 'Hráč',
  naRade: (state, uid) => state.seats[state.hra.naTahu] === uid,

  zapis(state, text) {
    state.log.push(text);
    if (state.log.length > LOG_MAX) state.log.shift();
  },

  onAction(state, player, msg, ctx) {
    const s = state.hra;
    if (s.vitez !== null || !state.seats.includes(player.uid)) return;
    if (!this.naRade(state, player.uid)) return ctx.reject(player, 'Nejsi na tahu.');
    this.akce(state, msg, ctx, player);
  },

  akce(state, msg, ctx, player) {
    const s = state.hra, h = s.naTahu, kdo = this.jmeno(state, ctx, h);
    if (msg.a === 'zahraj') {
      const k = zahraj(s, msg.idx | 0, msg.barva);
      if (!k) return ctx.reject(player, 'Tuhle kartu teď zahrát nejde.');
      this.zapis(state, `${kdo}: ${HODNOTA_NAZEV[k.r]} ${BARVA_NAZEV[k.s].toLowerCase()}`
        + (k.r === 'Sv' ? `, mění na ${BARVA_NAZEV[s.barva].toLowerCase()}` : ''));
      if (s.ruce[h].length === 1) this.zapis(state, `${kdo} má poslední kartu!`);
      ctx.emit('karta', { hrac: h });
    } else if (msg.a === 'lizni') {
      const n = lizni(s, ctx.rng);
      if (n === null) return ctx.reject(player, 'Na eso se stojí, nebo se přebije esem.');
      this.zapis(state, n ? `${kdo} si líže ${n}×` : `${kdo} nemá co líznout`);
    } else if (msg.a === 'stuj') {
      if (!stuj(s)) return ctx.reject(player, 'Stojí se jen na eso.');
      this.zapis(state, `${kdo} stojí`);
    } else return;
    state.deadline = Date.now() + TAH_MS;
  },

  // Bot zná jen svou ruku a počty karet ostatních, stejně jako člověk.
  tahBota(state, level, rng) {
    const s = state.hra, ruka = s.ruce[s.naTahu], moz = moznosti(s);
    if (!moz.length) return { a: s.eso ? 'stuj' : 'lizni' };
    let idx = rng.pick(moz);
    if (level !== 'easy') {
      const soused = s.ruce[dalsi(s)].length;
      const cena = (k) => {
        if (k.r === 'Sv') return ruka.length <= 2 ? 6 : -10;      // svršek se hodí ke konci
        let v = ruka.filter((x) => x.s === k.s).length;           // zůstat u barvy, které mám nejvíc
        if (k.r === '7' || k.r === 'E') {
          v += soused <= 2 ? 12 : 1;
          if (level === 'hard' && soused > 2 && !s.trest && !s.eso) v -= 4;   // nechat si obranu
        }
        return v;
      };
      idx = moz.reduce((a, b) => (cena(ruka[b]) > cena(ruka[a]) ? b : a));
    }
    const zbytek = ruka.filter((_, i) => i !== idx);
    return { a: 'zahraj', idx, barva: level === 'easy' ? rng.pick(BARVY) : nejcastejsi(zbytek, rng) };
  },

  botThink(state, player, ctx) {
    if (state.hra.vitez !== null || !this.naRade(state, player.uid)) return null;
    return this.tahBota(state, player.botLevel, ctx.rng);
  },

  tick(state, dt, ctx) {
    if (state.hra.vitez !== null || Date.now() < state.deadline) return;
    this.zapis(state, `${this.jmeno(state, ctx, state.hra.naTahu)} nestihl tah`);
    this.akce(state, this.tahBota(state, 'normal', ctx.rng), ctx, null);
  },

  view(state, uid) {
    const s = state.hra, h = state.seats.indexOf(uid);
    const myTurn = h === s.naTahu && s.vitez === null;
    return {
      seats: state.seats, mySeat: h, naTahu: s.naTahu, myTurn,
      ruka: h >= 0 ? s.ruce[h] : [],
      pocty: s.ruce.map((r) => r.length),
      moznosti: myTurn ? moznosti(s) : [],
      vrch: vrch(s), barva: s.barva, trest: s.trest, eso: s.eso,
      balicku: s.balicek.length, pryc: s.pryc, vitez: s.vitez, log: state.log,
      casLeft: Math.max(0, state.deadline - Date.now()),
    };
  },

  result(state) {
    const v = state.hra.vitez;
    if (v === null) return null;
    return { winners: [state.seats[v]], reason: state.hra.pryc.some(Boolean) && state.hra.ruce[v].length ? 'Ostatní odešli ze hry.' : 'Došly karty!' };
  },

  onPlayerGone(state, player, ctx) {
    const h = state.seats.indexOf(player.uid);
    if (h < 0) return;
    odejdi(state.hra, h, ctx.rng);
    state.deadline = Date.now() + TAH_MS;
  },
};
