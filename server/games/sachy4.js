// ─────────────────────────────────────────────────────────────
//  Šachy pro čtyři. Server drží pozici i hodiny; komu dojde čas,
//  vypadne a ostatní hrají dál (ve staré verzi tím hra skončila
//  všem a bez vítěze).
// ─────────────────────────────────────────────────────────────
import {
  N, MISTA, NAZVY, novaHra, start, zahraj, vyrad, pseudo, posun, napadeno, vSachu, kral, ziji, legalni, klic,
} from '../../shared/games/sachy4/pravidla.js';

const CENA = { P: 100, N: 300, B: 450, R: 500, Q: 950, K: 6000 };

// Nejlepší braní hráče `h`, když nikdo nečeká chyby: kryté figury bere jen levnějšími.
function nejlepsiBrani(pole, h) {
  let nej = null, nejV = 0;
  for (let i = 0; i < pole.length; i++) {
    if (pole[i]?.h !== h) continue;
    for (const t of pseudo(pole, i)) {
      const cil = pole[t.na];
      if (!cil) continue;
      const v = CENA[cil.t] - (napadeno(posun(pole, t), t.na, h) ? CENA[pole[i].t] * 0.9 : 0);
      if (v > nejV) { nejV = v; nej = t; }
    }
  }
  return nej && { t: nej, v: nejV };
}

function ohodnot(s, t, level, rng) {
  const ja = s.naTahu, f = s.pole[t.od], bral = s.pole[t.na];
  let pole = posun(s.pole, t), v = (bral ? CENA[bral.t] : 0) + (t.promo ? CENA[t.promo] - 100 : 0);
  if (level === 'easy') return v * 0.4 + rng() * 200;
  // Ostatní odpoví svým nejlepším braním, po řadě jak jdou na tah.
  let zivi = ziji(s);
  if (bral?.t === 'K') { zivi = zivi.filter((h) => h !== bral.h); pole = pole.map((x) => (x?.h === bral.h ? null : x)); }
  for (let k = 1; k < 4; k++) {
    const h = (ja + k) % 4;
    if (!zivi.includes(h)) continue;
    const o = nejlepsiBrani(pole, h);
    if (!o) continue;
    const obet = pole[o.t.na];
    v += obet.h === ja ? -CENA[obet.t] : CENA[obet.t] * 0.15;
    pole = posun(pole, o.t);
  }
  if (kral(pole, ja) >= 0) {
    if (level === 'hard') { const m = nejlepsiBrani(pole, ja); if (m) v += Math.min(m.v, 950) * 0.4; }
    for (const h of zivi) if (h !== ja && vSachu(pole, h)) v += 25;
  }
  // Vývin: ven s lehkými figurami, pěšci dopředu, král doma.
  const r = Math.floor(t.na / N), c = t.na % N, stred = 13 - Math.abs(r - 6.5) - Math.abs(c - 6.5);
  if (f.t === 'N' || f.t === 'B') v += stred * 2 + (f.m ? 0 : 14);
  else if (f.t === 'P') v += 6 + ([12 - r, c - 1, r - 1, 12 - c][ja]) * 4;
  else if (f.t === 'K') v += t.vez ? 45 : -25;
  else if (!f.m) v -= 8;
  return v + rng() * (level === 'hard' ? 6 : 40);
}

// Zbývá jediný soupeř: zahnat krále do kouta a netočit se v kruhu,
// jinak by i s dámou navíc skončil trojím opakováním.
function dohravka(s, t, souper) {
  const pole = posun(s.pole, t), tahu = legalni({ pole }, souper).length;
  if (!tahu) return 1e5;                    // mat i pat soupeře vyřadí
  const cena = (h) => pole.reduce((a, f) => a + (f?.h === h && f.t !== 'K' ? CENA[f.t] : 0), 0);
  const vedu = cena(s.naTahu) - cena(souper);
  if (vedu <= 0) return 0;
  const k = kral(pole, souper), r = Math.floor(k / N), c = k % N;
  return -tahu * 4 + (Math.abs(r - 6.5) + Math.abs(c - 6.5)) * 4 - (s.videno[klic(souper, pole)] || 0) * 300;
}

export function vyberTah(s, level, rng) {
  const cizi = ziji(s).filter((h) => h !== s.naTahu);
  let nej = null, nejV = -Infinity;
  for (const t of s.moznosti) {
    const v = ohodnot(s, t, level, rng) + (cizi.length === 1 && level !== 'easy' ? dohravka(s, t, cizi[0]) : 0);
    if (v > nejV) { nejV = v; nej = t; }
  }
  return nej;
}

export default {
  id: 'sachy4',
  title: 'Šachy pro 4',
  emoji: '♚',
  desc: 'Křížová šachovnice, každý proti každému. Poslední král vyhrává.',
  minPlayers: 2,
  maxPlayers: 4,
  realtime: false,
  supportsBots: true,
  botLevels: ['easy', 'normal', 'hard'],
  optionsTitle: 'Hodiny',
  options: [{
    key: 'cas', label: 'Čas na hráče', typ: 'volba', def: 10,
    volby: [{ v: 5, label: '5 min' }, { v: 10, label: '10 min' }, { v: 20, label: '20 min' }, { v: 40, label: '40 min' }],
  }, {
    key: 'pridavek', label: 'Přídavek za tah', typ: 'volba', def: 5,
    volby: [{ v: 0, label: 'žádný' }, { v: 5, label: '5 s' }, { v: 10, label: '10 s' }],
  }],

  createState({ players, rng, options }) {
    const uids = rng.shuffle(players.map((p) => p.uid)), mista = MISTA[uids.length];
    const seats = [null, null, null, null];
    mista.forEach((m, i) => { seats[m] = uids[i]; });
    return {
      hra: start(novaHra(uids.length)), seats, hodiny: Array(4).fill((options?.cas || 10) * 60000),
      pridavek: (options?.pridavek ?? 5) * 1000, odkdy: Date.now(), over: null,
    };
  },

  naRade: (state, uid) => state.seats[state.hra.naTahu] === uid,
  zbyva: (state, h) => state.hodiny[h] - (h === state.hra.naTahu && !state.over ? Date.now() - state.odkdy : 0),

  onAction(state, player, msg, ctx) {
    const h = state.seats.indexOf(player.uid), s = state.hra;
    if (state.over || h < 0 || !s.zije[h]) return;
    if (msg.a === 'vzdat') return this.vyrad(state, h, 'vzdal se', ctx);
    if (msg.a !== 'tah') return;
    if (s.naTahu !== h) return ctx.reject(player, 'Nejsi na tahu.');
    const moz = s.moznosti.filter((t) => t.od === msg.od && t.na === msg.na);
    if (!moz.length) return ctx.reject(player, vSachu(s.pole, h) ? 'Jsi v šachu, musíš chránit krále.' : 'Takhle to táhnout nejde.');
    this.tah(state, moz.find((t) => t.promo === msg.promo) || moz[0], ctx);
  },

  // Po každé změně: kdo vypadl, komu běží hodiny, jestli není konec.
  po(state, bylo, ctx) {
    const s = state.hra;
    state.odkdy = Date.now();
    for (const v of s.vypadl.slice(bylo)) ctx.emit('vypadl', { uid: state.seats[v.h], barva: NAZVY[v.h], duvod: v.duvod });
    if (!s.konec) return;
    state.over = s.konec.remiza ? { draw: true, reason: `Remíza, ${s.konec.remiza}.` }
      : { winners: [state.seats[s.konec.vitez]], reason: `${NAZVY[s.konec.vitez]} zůstal na šachovnici poslední.` };
  },

  tah(state, t, ctx) {
    const s = state.hra, h = s.naTahu, bylo = s.vypadl.length;
    state.hodiny[h] = Math.max(1000, this.zbyva(state, h)) + state.pridavek;
    zahraj(s, t);
    this.po(state, bylo, ctx);
  },

  vyrad(state, h, duvod, ctx) {
    const s = state.hra, bylo = s.vypadl.length, hral = s.naTahu, zbylo = this.zbyva(state, hral);
    vyrad(s, h, duvod);
    if (s.naTahu === hral) state.hodiny[hral] = zbylo;     // jeho tah pokračuje, čas se mu nevrací
    this.po(state, bylo, ctx);
  },

  botThink(state, player, ctx) {
    if (state.over || !this.naRade(state, player.uid)) return null;
    const t = vyberTah(state.hra, player.botLevel, ctx.rng);
    return t && { a: 'tah', od: t.od, na: t.na, promo: t.promo };
  },

  tick(state, dt, ctx) {
    if (!state.over && this.zbyva(state, state.hra.naTahu) <= 0) this.vyrad(state, state.hra.naTahu, 'došel čas', ctx);
  },

  view(state, uid) {
    const s = state.hra, h = state.seats.indexOf(uid), myTurn = !state.over && s.naTahu === h && s.zije[h];
    return {
      seats: state.seats, mySeat: h, naTahu: s.naTahu, myTurn, zije: s.zije, vypadl: s.vypadl,
      pole: s.pole.map((f) => (f ? f.h + f.t : '')), posledni: s.posledni,
      tahy: myTurn ? s.moznosti.map(({ od, na, promo }) => ({ od, na, promo })) : [],
      sach: ziji(s).filter((x) => vSachu(s.pole, x)),
      hodiny: state.seats.map((u, x) => (u ? Math.max(0, this.zbyva(state, x)) : 0)),
    };
  },

  result: (state) => state.over,

  onPlayerGone(state, player, ctx) {
    const h = state.seats.indexOf(player.uid);
    if (!state.over && h >= 0 && state.hra.zije[h]) this.vyrad(state, h, 'odešel ze hry', ctx);
  },
};
