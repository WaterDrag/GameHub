// ─────────────────────────────────────────────────────────────
//  Dáma – tahová hra pro dva. Klient posílá jen „z pole na pole“,
//  server si tah najde mezi povolenými.
// ─────────────────────────────────────────────────────────────
import { novaHra, tahy, posun, proved } from '../../shared/games/dama/pravidla.js';

const TAH_MS = 90000;
const LEVELS = {
  easy: { hloubka: 1, chyba: 0.3 },
  normal: { hloubka: 4, chyba: 0.05 },
  hard: { hloubka: 12, chyba: 0 },
};
const MYSLENI_MS = 60;      // server běží v jednom vlákně, déle by bot brzdil ostatní hry

function ohodnot(s) {
  let v = 0;
  for (let i = 0; i < 64; i++) {
    const k = s.pole[i];
    if (!k) continue;
    const y = i >> 3, x = i % 8, b = Math.sign(k);
    v += b * (Math.abs(k) === 2 ? 320
      : 100 + (b > 0 ? 7 - y : y) * 4 + (x > 1 && x < 6 ? 3 : 0) + ((b > 0 ? y === 7 : y === 0) ? 9 : 0));
  }
  return v * s.naTahu;
}

const CAS = Symbol('cas');
function hledej(s, hl, alfa, beta, konec) {
  if (Date.now() > konec) throw CAS;
  const t = tahy(s);
  if (!t.length) return -10000 - hl;
  // Uprostřed výměny se nehodnotí, jinak by bot končil propočet před odvetou.
  if (hl <= 0 && t[0].pres === null) return ohodnot(s);
  for (const x of t) {
    const n = posun(s, x);
    const v = n.naTahu === s.naTahu ? hledej(n, hl, alfa, beta, konec) : -hledej(n, hl - 1, -beta, -alfa, konec);
    if (v > alfa) alfa = v;
    if (alfa >= beta) break;
  }
  return alfa;
}

export function vyberTah(s, level, rng, limit = MYSLENI_MS) {
  const L = LEVELS[level] || LEVELS.normal;
  let moz = rng.shuffle(tahy(s));
  if (moz.length < 2 || rng() < L.chyba) return moz[0];
  const konec = Date.now() + limit;
  try {
    for (let hl = 1; hl <= L.hloubka; hl++) {
      const body = new Map();
      let alfa = -Infinity;
      for (const t of moz) {
        const n = posun(s, t);
        const v = n.naTahu === s.naTahu ? hledej(n, hl, alfa, Infinity, konec) : -hledej(n, hl - 1, -Infinity, -alfa, konec);
        body.set(t, v);
        alfa = Math.max(alfa, v);
      }
      moz = [...moz].sort((a, b) => body.get(b) - body.get(a));   // dokončená hloubka řadí další
    }
  } catch (e) { if (e !== CAS) throw e; }
  return moz[0];
}

export default {
  id: 'dama',
  title: 'Dáma',
  emoji: '⛃',
  desc: 'Skákat se musí. Dojdi na druhou stranu a máš dámu.',
  minPlayers: 2,
  maxPlayers: 2,
  realtime: false,
  supportsBots: true,
  botLevels: ['easy', 'normal', 'hard'],

  createState({ players, rng }) {
    // Kdo má bílé a začíná, rozhodne los jako ve staré verzi.
    return {
      hra: novaHra(), seats: rng.shuffle(players.map((p) => p.uid)),
      posledni: null, over: null, deadline: Date.now() + TAH_MS,
    };
  },

  naTahuUid: (state) => state.seats[state.hra.naTahu === 1 ? 0 : 1],
  naRade(state, uid) { return this.naTahuUid(state) === uid; },

  onAction(state, player, msg, ctx) {
    if (state.over || !state.seats.includes(player.uid)) return;
    if (msg.a === 'vzdat') {
      state.over = { winners: state.seats.filter((u) => u !== player.uid), reason: `${player.name} se vzdal.` };
      return;
    }
    if (msg.a !== 'tah') return;
    if (!this.naRade(state, player.uid)) return ctx.reject(player, 'Nejsi na tahu.');
    const moz = tahy(state.hra);
    const t = moz.find((x) => x.od === msg.od && x.na === msg.na);
    if (!t) return ctx.reject(player, moz[0]?.pres !== null ? 'Musíš skákat.' : 'Takhle to táhnout nejde.');
    this.zahraj(state, t);
  },

  zahraj(state, t) {
    state.hra = proved(state.hra, t);
    state.posledni = t;
    state.deadline = Date.now() + TAH_MS;
    const k = state.hra.konec;
    if (k) state.over = k.vitez ? { winners: [state.seats[k.vitez === 1 ? 0 : 1]], reason: k.duvod } : { draw: true, reason: k.duvod };
  },

  botThink(state, player, ctx) {
    if (state.over || !this.naRade(state, player.uid)) return null;
    const t = vyberTah(state.hra, player.botLevel, ctx.rng);
    return t && { a: 'tah', od: t.od, na: t.na };
  },

  tick(state, dt, ctx) {
    if (state.over || Date.now() < state.deadline) return;
    this.zahraj(state, vyberTah(state.hra, 'normal', ctx.rng));
  },

  view(state, uid) {
    const s = state.hra, myTurn = !state.over && this.naRade(state, uid);
    return {
      pole: s.pole, naTahu: s.naTahu, tah: s.tah, skok: s.skok,
      moje: state.seats.indexOf(uid) === 1 ? -1 : 1, myTurn,
      tahy: myTurn ? tahy(s) : [], posledni: state.posledni, seats: state.seats,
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
