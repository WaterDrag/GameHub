// ─────────────────────────────────────────────────────────────
//  Labyrinth – 2 až 4 hráči.
//
//  Co kdo hledá, ví jen on sám. Ve staré verzi to bylo vidět všem,
//  ostatní teď dostanou jen počet sebraných pokladů.
// ─────────────────────────────────────────────────────────────
import {
  N, POSUVNE, DOMA, POKLADY, novaHra, cil, dosah, lzeZatlacit, zatlac, jdi, dalsi,
} from '../../shared/games/labyrint/pravidla.js';

const TAH_MS = 90000;

export default {
  id: 'labyrint',
  title: 'Labyrinth',
  emoji: '🧩',
  desc: 'Posouvej chodby, sbírej poklady a vrať se první domů.',
  minPlayers: 2,
  maxPlayers: 4,
  realtime: false,
  supportsBots: true,
  botLevels: ['easy', 'normal', 'hard'],
  optionsTitle: 'Délka hry',
  options: [{
    key: 'cilu', label: 'Pokladů na hráče', typ: 'volba', def: 6,
    volby: [
      { v: 3, label: '3', desc: 'Krátká hra.' },
      { v: 6, label: '6', desc: 'Středně dlouhá.' },
      { v: 0, label: 'Všechny', desc: 'Rozdělí se všech 24 jako ve staré verzi.' },
    ],
  }],

  createState({ players, rng, options }) {
    const seats = rng.shuffle(players.map((p) => p.uid));
    return { hra: novaHra(seats.length, rng, options?.cilu ?? 6), seats, plan: null, over: null, deadline: Date.now() + TAH_MS };
  },

  naRade: (state, uid) => state.seats[state.hra.naTahu] === uid,

  onAction(state, player, msg, ctx) {
    const s = state.hra;
    if (state.over || !state.seats.includes(player.uid)) return;
    if (!this.naRade(state, player.uid)) return ctx.reject(player, 'Nejsi na tahu.');
    if (msg.a === 'zatlac' && s.faze === 'zatlac') {
      const t = { osa: msg.osa, i: msg.i, smer: msg.smer, rot: msg.rot & 3 };
      if (!lzeZatlacit(s, t)) return ctx.reject(player, 'Předchozí tah nejde hned vrátit zpátky.');
      state.hra = zatlac(s, t);
    } else if (msg.a === 'jdi' && s.faze === 'jdi') {
      if (!dosah(s.deska, s.figurky[s.naTahu]).has(msg.kam)) return ctx.reject(player, 'Tam chodba nevede.');
      this.krok(state, msg.kam, ctx);
    }
  },

  krok(state, kam, ctx) {
    const s = state.hra, h = s.naTahu, sebral = jdi(s, kam);
    if (sebral !== null) ctx.emit('poklad', { uid: state.seats[h], poklad: POKLADY[sebral], mam: s.mam[h], z: s.cile[h].length });
    if (s.vitez !== null) state.over = { winners: [state.seats[h]], reason: 'Všechny poklady sebrané a zpátky doma.' };
    state.deadline = Date.now() + TAH_MS;
  },

  // Zkusí všechna zatlačení a vybere to, po kterém dojde nejblíž k cíli.
  naplanuj(s, level, rng) {
    const h = s.naTahu, hledam = cil(s, h);
    let nej = null;
    for (const osa of ['r', 's']) for (const i of POSUVNE) for (const smer of [1, -1]) {
      if (!lzeZatlacit(s, { osa, i, smer })) continue;
      const rotaci = s.volny.typ === 'I' ? 2 : 4;
      for (let rot = 0; rot < rotaci; rot++) {
        if (level === 'easy' && rng() < 0.6) continue;
        const t = { osa, i, smer, rot }, n = zatlac(s, t), d = dosah(n.deska, n.figurky[h]);
        const kde = hledam === null ? DOMA[h] : n.deska.findIndex((x) => x.poklad === hledam);
        let kam = n.figurky[h], dal = 99;
        for (const p of d) {
          const x = kde < 0 ? 8 : Math.abs(p % N - kde % N) + Math.abs(Math.floor(p / N) - Math.floor(kde / N));
          if (x < dal) { dal = x; kam = p; }
        }
        let v = dal === 0 ? 1000 : -dal * 4;
        if (level === 'hard') {
          // Kam se odtud příště dostane víc chodbami, tam je lépe stát.
          v += d.size * 0.15;
          const po = dalsi(s);          // ostatním neulehčovat – co hledají, se neví, jen prostor
          if (po !== h) v -= dosah(n.deska, n.figurky[po]).size * 0.1;
        }
        v += rng() * 0.5;
        if (!nej || v > nej.v) nej = { v, t, kam };
      }
    }
    return nej || this.naplanuj(s, 'normal', rng);
  },

  tahBota(state, level, rng) {
    const s = state.hra;
    if (s.faze === 'zatlac') {
      const p = this.naplanuj(s, level, rng);
      state.plan = p.kam;
      return { a: 'zatlac', ...p.t };
    }
    const d = dosah(s.deska, s.figurky[s.naTahu]);
    const kam = d.has(state.plan) ? state.plan : s.figurky[s.naTahu];
    return { a: 'jdi', kam };
  },

  botThink(state, player, ctx) {
    if (state.over || !this.naRade(state, player.uid)) return null;
    return this.tahBota(state, player.botLevel, ctx.rng);
  },

  tick(state, dt, ctx) {
    if (state.over || Date.now() < state.deadline) return;
    if (state.hra.faze === 'zatlac') state.hra = zatlac(state.hra, this.tahBota(state, 'normal', ctx.rng));
    this.krok(state, this.tahBota(state, 'normal', ctx.rng).kam, ctx);
  },

  view(state, uid) {
    const s = state.hra, h = state.seats.indexOf(uid), myTurn = !state.over && h === s.naTahu;
    return {
      seats: state.seats, mySeat: h, naTahu: s.naTahu, myTurn, faze: s.faze,
      deska: s.deska, volny: s.volny, figurky: s.figurky, pryc: s.pryc, posledni: s.posledni,
      cil: h >= 0 ? cil(s, h) : null, mam: s.mam, celkem: s.cile.map((c) => c.length),
      dosah: myTurn && s.faze === 'jdi' ? [...dosah(s.deska, s.figurky[h])] : [],
      casLeft: Math.max(0, state.deadline - Date.now()),
    };
  },

  result: (state) => state.over,

  onPlayerGone(state, player) {
    const s = state.hra, h = state.seats.indexOf(player.uid);
    if (state.over || h < 0) return;
    s.pryc[h] = true;
    const zbyli = state.seats.filter((_, i) => !s.pryc[i]);
    if (zbyli.length === 1) state.over = { winners: zbyli, reason: 'Ostatní odešli ze hry.' };
    else if (s.naTahu === h) { s.naTahu = dalsi(s); s.faze = 'zatlac'; state.deadline = Date.now() + TAH_MS; }
  },
};
