// ─────────────────────────────────────────────────────────────
//  Tron – motorky za sebou nechávají stopu, kdo narazí, končí kolo.
//
//  Klient posílá jen „zatoč“. Ve staré verzi počítal jízdu prohlížeč
//  hostitele; tady jede na serveru a všem stejně rychle.
// ─────────────────────────────────────────────────────────────
import { N, KROK_MS, STOPA, SMERY, novaMotorka, posun, zatoc, krok } from '../../shared/games/tron/sim.js';

const START_KROKU = 9;       // než se kolo rozjede
const KONEC_KROKU = 12;      // pauza na výsledek kola
const MIZI_KROKU = 110;      // po 20 s přestane mizet, jinak by se opatrní jezdci nevybourali nikdy

// Kolik políček je z `od` dosažitelných (nejvýš `max`).
function prostor(zdi, od, max) {
  const videno = new Set([od]), fronta = [od];
  for (const p of fronta) {
    if (fronta.length >= max) break;
    for (const d of SMERY) {
      const n = posun(p, d);
      if (n >= 0 && !zdi.has(n) && !videno.has(n)) { videno.add(n); fronta.push(n); }
    }
  }
  return fronta.length;
}

// Kolik políček stihnu dřív než soupeři.
function naskok(zdi, ja, oni) {
  const kdo = new Map([[ja, 0]]);
  for (const o of oni) kdo.set(o, 1);
  const fronta = [...kdo.keys()];
  let v = 0;
  for (const p of fronta) {
    const c = kdo.get(p);
    if (!c) v++;
    for (const d of SMERY) {
      const n = posun(p, d);
      if (n >= 0 && !zdi.has(n) && !kdo.has(n)) { kdo.set(n, c); fronta.push(n); }
    }
  }
  return v;
}

export default {
  id: 'tron',
  title: 'Tron',
  emoji: '🏍️',
  desc: 'Motorky se svítící stopou. Odřízni ostatní a nenaraz.',
  minPlayers: 2,
  maxPlayers: 4,
  realtime: true,
  tickRate: 1000 / KROK_MS,
  party: true,
  partyOptions: () => ({ vyher: 1, stopa: 'kratka' }),
  supportsBots: true,
  botLevels: ['easy', 'normal', 'hard'],
  optionsTitle: 'Pravidla',
  options: [
    {
      key: 'vyher', label: 'Hraje se do', typ: 'volba', def: 3,
      volby: [{ v: 1, label: '1 výhry' }, { v: 3, label: '3 výher' }, { v: 5, label: '5 výher' }],
    },
    {
      key: 'stopa', label: 'Stopa', typ: 'volba', def: 'kratka',
      volby: [
        { v: 'kratka', label: 'Mizí', desc: 'Drží 40 políček, po 20 vteřinách začne růst.' },
        { v: 'cela', label: 'Zůstává', desc: 'Nikdy nezmizí, místa ubývá.' },
      ],
    },
  ],

  createState({ players, options }) {
    const state = {
      seats: players.map((p) => p.uid), body: Object.fromEntries(players.map((p) => [p.uid, 0])),
      vyher: options?.vyher || 3, delka: options?.stopa === 'cela' ? N * N : STOPA,
      kolo: 0, motorky: {}, over: null,
    };
    this.noveKolo(state);
    return state;
  },

  noveKolo(state) {
    state.kolo++;
    state.faze = 'start';
    state.zbyva = START_KROKU;
    state.kroku = 0;
    state.vitezKola = null;
    state.motorky = Object.fromEntries(state.seats.map((u, i) => [u, novaMotorka(i)]).filter(([u]) => u in state.body));
  },

  naRade: (state, uid) => state.faze === 'jizda' && !!state.motorky[uid]?.zije,

  onInput(state, player, msg) {
    const m = state.motorky[player.uid];
    if (m && state.faze !== 'konec') zatoc(m, msg.d);
  },

  tick(state) {
    if (state.over) return;
    if (state.faze !== 'jizda') {
      if (--state.zbyva > 0) return;
      if (state.faze === 'konec') this.noveKolo(state); else state.faze = 'jizda';
      return;
    }
    krok(Object.values(state.motorky), state.delka + Math.max(0, ++state.kroku - MIZI_KROKU));
    this.zkontroluj(state);
  },

  zkontroluj(state) {
    const ziji = Object.keys(state.motorky).filter((u) => state.motorky[u].zije);
    if (ziji.length > 1) return;
    state.faze = 'konec';
    state.zbyva = KONEC_KROKU;
    state.vitezKola = ziji[0] || null;
    if (ziji[0] && ++state.body[ziji[0]] >= state.vyher) {
      state.over = { winners: [ziji[0]], reason: state.vyher === 1 ? 'Poslední na dráze.' : `${state.vyher} vyhraná kola.` };
    }
  },

  botThink(state, player, ctx) {
    const m = state.motorky[player.uid];
    if (state.faze !== 'jizda' || !m?.zije) return null;
    const ostatni = Object.values(state.motorky).filter((x) => x !== m && x.zije);
    const zdi = new Set(Object.values(state.motorky).flatMap((x) => x.stopa));
    zdi.add(m.pole);
    for (const o of ostatni) zdi.add(o.pole);
    const level = player.botLevel;
    let nej = m.smer, nejV = -Infinity;
    for (const d of SMERY) {
      if (d === -m.smer) continue;
      const n = posun(m.pole, d);
      if (n < 0 || zdi.has(n)) continue;
      let v = prostor(zdi, n, level === 'easy' ? 12 : 400);
      if (level === 'hard') v += naskok(zdi, n, ostatni.map((o) => o.pole)) * 0.8;
      if (level !== 'easy' && ostatni.some((o) => SMERY.some((e) => posun(o.pole, e) === n))) v -= 60;   // čelní srážka
      if (d === m.smer) v += level === 'easy' ? 3 : 6;
      v += ctx.rng() * (level === 'hard' ? 2 : 5);
      if (v > nejV) { nejV = v; nej = d; }
    }
    m.fronta = [];                       // bot rozhoduje každý krok znovu
    return nej === m.smer ? null : { d: nej };
  },

  view(state) {
    return {
      seats: state.seats, body: state.body, vyher: state.vyher, kolo: state.kolo, faze: state.faze,
      zbyvaMs: state.zbyva * KROK_MS, vitezKola: state.vitezKola,
      motorky: Object.fromEntries(Object.entries(state.motorky).map(([u, m]) => [u, { pole: m.pole, smer: m.smer, stopa: m.stopa, zije: m.zije }])),
    };
  },

  result: (state) => state.over,

  onPlayerGone(state, player) {
    if (state.over || !(player.uid in state.body)) return;
    delete state.body[player.uid];
    delete state.motorky[player.uid];
    const zbyli = Object.keys(state.body);
    if (zbyli.length === 1) state.over = { winners: zbyli, reason: 'Ostatní odešli ze hry.' };
    else if (state.faze === 'jizda') this.zkontroluj(state);
  },
};
