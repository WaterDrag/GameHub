// Hry převedené ze starého hubu: Prší, Dáma, Go, Tron, Labyrinth,
// Scribble a Šachy pro 4. Ověří pravidla, odehraje celé partie mezi boty
// přes skutečné serverové moduly a zkontroluje, že pohled neprozradí,
// co hráč vědět nemá.
//
//   node tools/test-stare-hry.mjs [partií na dvojici] [jen tahle hra]
//
//  Go je nejpomalejší (bot opravdu přemýšlí), ostatní trvají pár vteřin.
import { GAMES } from '../server/games/index.js';
import { makeRng } from '../shared/rng.js';
import * as prsi from '../shared/games/prsi/pravidla.js';
import * as dama from '../shared/games/dama/pravidla.js';
import * as go from '../shared/games/go/pravidla.js';
import * as tron from '../shared/games/tron/sim.js';
import * as lab from '../shared/games/labyrint/pravidla.js';
import * as s4 from '../shared/games/sachy4/pravidla.js';
import { jeBlizko, norm } from '../server/games/scribble.js';
import { noveHledani, porce, odhadMrtvych } from '../server/games/go-bot.js';

const BEHU = Number(process.argv[2] || 6), JEN = process.argv[3];
let chyb = 0;
const zkus = (popis, ok, detail = '') => { if (!ok) chyb++; console.log(`${ok ? '✓' : '✗ CHYBA'} ${popis}${ok ? '' : ` ${detail}`}`); };

const hraci = (lv) => lv.map((botLevel, i) => ({ uid: `P${i}`, name: `Hráč ${i}`, bot: true, botControlled: true, botLevel }));
const kontext = (players, rng, udalosti = []) => ({
  players, rng, emit: (kind, d) => udalosti.push({ kind, ...d }), emitTo: (uid, kind, d) => udalosti.push({ uid, kind, ...d }),
  reject: (p, m) => udalosti.push({ kind: 'odmitnuto', msg: m }),
});

function partie(id, levely, seed, options = {}, strop = 6000) {
  const hra = GAMES[id], rng = makeRng(seed), players = hraci(levely), ud = [], ctx = kontext(players, rng, ud);
  const state = hra.createState({ players, rng, options });
  let nej = 0;
  for (let t = 0; t < strop; t++) {
    for (const p of players) {
      const t0 = performance.now(), m = hra.botThink(state, p, ctx);
      nej = Math.max(nej, performance.now() - t0);
      if (m) (hra.realtime ? hra.onInput : hra.onAction).call(hra, state, p, m, ctx);
      if (hra.result(state)) break;
    }
    hra.tick(state, 0.2, ctx);
    for (const p of players) JSON.stringify(hra.view(state, p.uid));
    const r = hra.result(state);
    if (r) return { r, t, nej, state, odmitnuto: ud.filter((u) => u.kind === 'odmitnuto') };
  }
  return { r: null, t: strop, nej, state, odmitnuto: ud.filter((u) => u.kind === 'odmitnuto') };
}

// ── Prší ─────────────────────────────────────────────────────
{
  const s = prsi.novaHra(3, makeRng(1));
  zkus('Prší: 3×4 karty, balíček má zbytek', s.ruce.every((r) => r.length === 4) && s.balicek.length === 19);
  s.naTahu = 0; s.barva = 'H'; s.odhoz = [{ s: 'H', r: '9' }];
  s.ruce = [[{ s: 'L', r: '7' }, { s: 'H', r: '7' }, { s: 'A', r: 'Sv' }], [{ s: 'L', r: '7' }, { s: 'H', r: 'K' }], [{ s: 'B', r: '8' }, { s: 'L', r: 'K' }]];
  zkus('Prší: na srdcovou devítku jde srdce a svršek', String(prsi.moznosti(s)) === '1,2');
  prsi.zahraj(s, 1);
  zkus('Prší: sedmička se přebíjí jen sedmičkou', s.trest === 2 && String(prsi.moznosti(s)) === '0');
  prsi.zahraj(s, 0);
  zkus('Prší: dvě sedmičky jsou čtyři karty', prsi.lizni(s, makeRng(2)) === 4 && s.trest === 0 && s.naTahu === 0);
  zkus('Prší: svršek chce barvu', prsi.zahraj(s, 1) === null && prsi.zahraj(s, 1, 'B') && s.barva === 'B');
  s.eso = true;
  zkus('Prší: na eso se nelíže, ale stojí', prsi.lizni(s, makeRng(3)) === null && prsi.stuj(s) && s.naTahu === 2);
  const hra = GAMES.prsi, pl = hraci(['normal', 'normal']), st = hra.createState({ players: pl, rng: makeRng(4) });
  const v = JSON.stringify(hra.view(st, 'P0')), cizi = st.hra.ruce[st.seats.indexOf('P1')];
  zkus('Prší: cizí karty nejsou v pohledu', !cizi.some((k) => v.includes(JSON.stringify(k))));
}
// ── Dáma ─────────────────────────────────────────────────────
{
  const s = dama.novaHra(), pocet = (h, x) => (h ? dama.tahy(x).reduce((a, t) => a + pocet(h - 1, dama.posun(x, t)), 0) : 1);
  zkus('Dáma: 12 proti 12, sedm prvních tahů', s.pole.filter((v) => v > 0).length === 12 && s.pole.filter((v) => v < 0).length === 12 && pocet(1, s) === 7);
  zkus('Dáma: počet pozic do hloubky 4', pocet(2, s) === 49 && pocet(3, s) === 302 && pocet(4, s) === 1469, [2, 3, 4].map((h) => pocet(h, s)));
  const p = Array(64).fill(0);
  p[42] = 1; p[33] = -1; p[17] = -1; p[63 - 7] = 1;
  const x = { ...dama.novaHra(), pole: p }, t = dama.tahy(x);
  zkus('Dáma: skok je povinný', t.length === 1 && t[0].na === 24);
  const y = dama.proved(x, t[0]);
  zkus('Dáma: skáče se dál tím samým kamenem', y.skok === 24 && y.naTahu === 1 && dama.tahy(y)[0].na === 10);
  zkus('Dáma: kdo nemá kámen, prohrál', dama.proved(y, dama.tahy(y)[0]).konec?.vitez === 1);
}
// ── Go ───────────────────────────────────────────────────────
{
  const s = go.novaHra(9), hraj = (...i) => i.map((k) => go.zahraj(s, k));
  hraj(1, 0, 9);
  zkus('Go: kámen v rohu bez svobod je zajatý', s.pole[0] === 0 && s.zajal[1] === 1);
  zkus('Go: sebevražda nejde', !!go.lze(s, 0).chyba);
  const k = go.novaHra(9);
  // Klasické ko uprostřed.
  for (const i of [31, 32, 39, 42, 49, 50, 41, 40]) go.zahraj(k, i);
  zkus('Go: ko bere jeden kámen', k.zajal[2] === 1 && k.pole[41] === 0);
  zkus('Go: hned zpátky se brát nesmí', /Ko/.test(go.lze(k, 41).chyba || ''));
  hraj2(k, 0, 8);
  zkus('Go: po tahu jinam už ano', !go.lze(k, 41).chyba);
  function hraj2(st, ...i) { for (const x of i) go.zahraj(st, x); }
  const z = go.novaHra(9);
  for (let r = 0; r < 9; r++) { z.pole[r * 9 + 3] = 1; z.pole[r * 9 + 5] = 2; }
  const u = go.spocti(z.pole, 9);
  zkus('Go: území 36 : 36 + 6,5, prostředek nikoho', u.cerny === 36 && u.bily === 42.5 && u.vitez === 2);
  z.pole[7] = 1;
  const h = porce(noveHledani(z), z, makeRng(5), 2000, 200), m = odhadMrtvych(z, h);
  zkus('Go: ztracený kámen pozná jako mrtvý, živé ne', m.has(7) && m.size === 1, [...m]);
}
// ── Tron ─────────────────────────────────────────────────────
{
  const m = tron.novaMotorka(0);
  tron.zatoc(m, -1); zkus('Tron: dozadu se otočit nejde', !m.fronta.length);
  tron.zatoc(m, tron.N); tron.zatoc(m, -1); tron.zatoc(m, 1);
  zkus('Tron: dvojí rychlé zatočení projde, třetí ne', String(m.fronta) === `${tron.N},-1`);
  const a = { ...tron.novaMotorka(0), pole: 10, smer: 1 }, b = { ...tron.novaMotorka(0), pole: 11, smer: -1 };
  tron.krok([a, b], 40); zkus('Tron: proti sobě se neprojede', !a.zije && !b.zije);
  const c = { ...tron.novaMotorka(0), pole: 39, smer: 1 };
  tron.krok([c], 40); zkus('Tron: zeď na kraji platí', !c.zije);
}
{
  const kroku = Array.from({ length: 8 }, (_, i) => partie('tron', ['normal', 'normal', 'hard', 'normal'], 900 + i, { vyher: 1, stopa: 'kratka' }, 1200).t);
  zkus(`Tron: kolo i s mizející stopou skončí do 2 minut (nejdéle ${Math.round(Math.max(...kroku) * 0.18)} s)`, Math.max(...kroku) * 0.18 < 120);
}
// ── Labyrinth ────────────────────────────────────────────────
{
  const s = lab.novaHra(4, makeRng(6)), vse = [...s.deska, s.volny].map((d) => d.poklad).filter((p) => p !== null);
  zkus('Labyrinth: 24 různých pokladů na dílcích', new Set(vse).size === 24 && vse.length === 24);
  s.figurky[0] = 13;                      // konec druhé řady
  const n = lab.zatlac(s, { osa: 'r', i: 1, smer: 1, rot: 2 });
  zkus('Labyrinth: vypadlá figurka naskočí na začátku', n.figurky[0] === 7);
  zkus('Labyrinth: vypadlý dílek je volný', n.volny === s.deska[13] && n.deska[7].typ === s.volny.typ && n.deska[7].rot === 2);
  zkus('Labyrinth: zpátky hned zatlačit nejde', !lab.lzeZatlacit(n, { osa: 'r', i: 1, smer: -1 }) && lab.lzeZatlacit(n, { osa: 's', i: 1, smer: -1 }));
  zkus('Labyrinth: otevřené strany rohu vlevo nahoře', String(lab.otevreno({ typ: 'L', rot: 1 })) === '0,1,1,0');
  const hra = GAMES.labyrint, pl = hraci(['normal', 'normal']), st = hra.createState({ players: pl, rng: makeRng(7), options: { cilu: 6 } });
  zkus('Labyrinth: seznam cílů v pohledu není', !('cile' in hra.view(st, 'P0')));
}
// ── Šachy pro 4 ──────────────────────────────────────────────
{
  const s = s4.start(s4.novaHra(4)), f = (r, c) => r * s4.N + c;
  zkus('Šachy 4: každý má 20 prvních tahů', [0, 1, 2, 3].every((h) => s4.legalni(s, h).length === 20), [0, 1, 2, 3].map((h) => s4.legalni(s, h).length));
  // Kontrola rychlého `napadeno` proti pomalému výčtu tahů v náhodných pozicích.
  const rng = makeRng(8); let sedi = true, krali = true;
  for (let hra = 0; hra < 12; hra++) {
    const x = s4.start(s4.novaHra(4));
    for (let t = 0; t < 160 && !x.konec; t++) {
      s4.zahraj(x, rng.pick(x.moznosti));
      const i = rng.int(0, 195), h = rng.int(0, 3), r = Math.floor(i / 14), c = i % 14;
      if (!s4.platne(r, c)) continue;
      const pole = x.pole.slice(); pole[i] = { h, t: 'N' };       // pěšec bere jen obsazené pole
      const pomalu = pole.some((g, j) => g && g.h !== h && s4.pseudo(pole, j).some((q) => q.na === i));
      if (pomalu !== s4.napadeno(pole, i, h)) sedi = false;
      for (const z of s4.ziji(x)) if (s4.kral(x.pole, z) < 0) krali = false;
    }
  }
  zkus('Šachy 4: napadení sedí s výčtem tahů', sedi);
  zkus('Šachy 4: kdo je ve hře, má krále', krali);
  const p = { ...s4.novaHra(4), pole: Array(196).fill(null) };
  p.pole[f(13, 7)] = { h: 0, t: 'K' }; p.pole[f(13, 10)] = { h: 0, t: 'R' }; p.pole[f(13, 3)] = { h: 0, t: 'R' };
  p.pole[f(0, 7 + 2)] = { h: 2, t: 'R', m: true }; p.pole[f(1, 0 + 4)] = { h: 2, t: 'K', m: true };
  const ros = s4.legalni(p, 0).filter((t) => t.vez).map((t) => t.na);
  zkus('Šachy 4: rošáda jen tam, kde král nejde přes šach', String(ros) === String([f(13, 5)]), ros);
  const q = s4.start({ ...s4.novaHra(4), pole: Array(196).fill(null), zije: [true, true, true, false] });
  q.pole[f(13, 7)] = { h: 0, t: 'K' }; q.pole[f(6, 0)] = { h: 1, t: 'K' }; q.pole[f(0, 7)] = { h: 2, t: 'K' }; q.pole[f(6, 13)] = { h: 0, t: 'R' };
  q.moznosti = s4.legalni(q); s4.zahraj(q, q.moznosti.find((t) => t.na === f(6, 0)));
  zkus('Šachy 4: sebraný král vyřadí hráče', !q.zije[1] && q.naTahu === 2 && !q.konec);
}
// ── Scribble ─────────────────────────────────────────────────
{
  const hra = GAMES.scribble, pl = hraci(['normal', 'normal', 'normal']).map((p) => ({ ...p, bot: false, botControlled: false }));
  const ud = [], ctx = kontext(pl, makeRng(9), ud), st = hra.createState({ players: pl, rng: makeRng(9), options: { kola: 1, cas: 80 } });
  const kr = pl.find((p) => p.uid === st.kresli), [a, b] = pl.filter((p) => p !== kr);
  zkus('Scribble: nabídku vidí jen kreslíř', hra.view(st, kr.uid).nabidka.length === 3 && !st.nabidka.some((w) => JSON.stringify(hra.startView(st, a.uid)).includes(w)));
  hra.onAction(st, a, { a: 'slovo', i: 0 }, ctx); zkus('Scribble: slovo nevybere někdo jiný', st.faze === 'vyber');
  hra.onAction(st, kr, { a: 'slovo', i: 0 }, ctx);
  st.slovo = 'žirafa';
  hra.onInput(st, a, { a: 'cara', p: [0, 0] }, ctx); zkus('Scribble: kreslit smí jen kreslíř', !st.cary.length);
  hra.onInput(st, kr, { a: 'cara', c: '"><script>', s: 1e9, p: [0.5, 7] }, ctx);
  zkus('Scribble: podvržená barva, tloušťka i bod se srovnají', st.cary[0].c === '#111118' && st.cary[0].s === 60 && st.cary[0].p[1] === 1);
  for (const p of [[NaN, 1], ['a', 1], [1], null, [null, 0]]) hra.onInput(st, kr, { a: 'dal', p }, ctx);
  zkus('Scribble: nesmyslné body se zahodí', st.cary[0].p.length === 2);
  hra.onAction(st, a, { a: 'tip', text: 'zirava' }, ctx);
  zkus('Scribble: překlep ví jen autor', ud.at(-1).kind === 'blizko' && ud.at(-1).uid === a.uid && !st.log.some((z) => z.text === 'zirava'));
  hra.onAction(st, a, { a: 'tip', text: ' ZIRAFA ' }, ctx);
  zkus('Scribble: uhodne se bez háčků a velikosti', st.uhodli[0] === a.uid && st.body[a.uid] >= 145 && st.body[kr.uid] === 50);
  const pro = JSON.stringify(hra.startView(st, b.uid)) + JSON.stringify(ud.filter((u) => !u.uid));
  zkus('Scribble: hádající slovo nedostane nikudy', !pro.includes('žirafa') && !norm(pro).includes('zirafa'));
  hra.onAction(st, a, { a: 'tip', text: 'je to žirafa' }, ctx); zkus('Scribble: kdo uhodl, nenapovídá', !JSON.stringify(st.log).includes('je to'));
  hra.onAction(st, b, { a: 'tip', text: 'žirafa' }, ctx); zkus('Scribble: všichni uhodli = konec tahu', st.faze === 'vysledek');
  zkus('Scribble: krátká písmena nejsou nápověda', !jeBlizko('a', 'žirafa') && !jeBlizko('pes', 'les') && jeBlizko('žirafy', 'žirafa'));
  for (let i = 0; i < 9 && !st.over; i++) { st.konci = 0; hra.tick(st, 0, ctx); }
  zkus('Scribble: po posledním kreslení je konec', !!st.over && st.over.winners[0] === a.uid || !!st.over);
  // Odchody uprostřed hry.
  const s2 = hra.createState({ players: pl, rng: makeRng(1), options: {} }), prvni = s2.kresli;
  hra.onPlayerGone(s2, { uid: prvni }, { ...ctx, players: pl.filter((p) => p.uid !== prvni) });
  zkus('Scribble: odchod kreslíře předá tužku', s2.kresli !== prvni && s2.faze === 'vyber');
}
// ── Celé partie mezi boty ────────────────────────────────────
console.log('\nPartie botů (dohráno, průměr tahů/kroků, nejdelší přemýšlení):');
for (const [id, pocet, opt, strop] of [
  ['prsi', 2], ['prsi', 5], ['dama', 2], ['go', 2, { deska: 9 }, 9000], ['tron', 2, { vyher: 1, stopa: 'kratka' }], ['tron', 4, { vyher: 3, stopa: 'cela' }],
  ['labyrint', 2, { cilu: 6 }], ['labyrint', 4, { cilu: 6 }], ['sachy4', 2, {}], ['sachy4', 4, {}],
].filter(([id]) => !JEN || id === JEN)) {
  const v = Array.from({ length: BEHU }, (_, i) => partie(id, Array(pocet).fill('normal'), 100 + i, opt, strop));
  const ok = v.filter((x) => x.r).length;
  zkus(`${GAMES[id].title} ve ${pocet}: ${ok}/${BEHU} dohráno, ∅ ${Math.round(v.reduce((a, x) => a + x.t, 0) / BEHU)}, remíz ${v.filter((x) => x.r?.draw).length}, max ${Math.max(...v.map((x) => x.nej)).toFixed(0)} ms`,
    ok === BEHU && v.every((x) => !x.odmitnuto.length), JSON.stringify(v.flatMap((x) => x.odmitnuto).slice(0, 3)));
}
console.log('\nTěžký bot proti lehkému (výhry : prohry):');
for (const [id, opt] of [['prsi'], ['dama'], ['go', { deska: 9 }], ['tron', { vyher: 1, stopa: 'cela' }], ['labyrint', { cilu: 6 }], ['sachy4', {}]].filter(([id]) => !JEN || id === JEN)) {
  let w = 0, l = 0;
  const n = { prsi: 20, labyrint: 10 }[id] * BEHU || BEHU;
  for (let i = 0; i < n; i++) {
    const { r } = partie(id, i % 2 ? ['easy', 'hard'] : ['hard', 'easy'], 500 + i, opt, 9000);
    if (r?.winners) { if (r.winners[0] === (i % 2 ? 'P1' : 'P0')) w++; else l++; }
  }
  zkus(`${GAMES[id].title}: ${w} : ${l}`, w > l);
}
console.log(chyb ? `\n${chyb} CHYB` : '\nVŠE V POŘÁDKU');
process.exit(chyb ? 1 : 0);
