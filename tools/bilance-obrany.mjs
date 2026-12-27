// ─────────────────────────────────────────────────────────────
//  Bilance Obrany království – podklady pro vyvážení.
//
//    node tools/bilance-obrany.mjs vetve            poškození za cenu po větvích
//    node tools/bilance-obrany.mjs podpora          kolik přidají podpůrné věže skupině
//    node tools/bilance-obrany.mjs vlny [her]       boti proti všem obtížnostem
//
//  `vetve`: jedna věž sama na dobrém místě, hustý proud slizáků (dav)
//  a jeden nesmrtelný boss. Porovnává se poškození za sekundu na 1000 zl.
//  Podpůrné věže se takhle měřit nedají, ty se posuzují podle návratnosti.
// ─────────────────────────────────────────────────────────────
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { botTah, novaPamet } from '../server/games/obrana-bot.js';
import { makeRng } from '../shared/rng.js';
import { TD, novyEngine } from '../shared/games/obrana/index.js';

const MAPA = 'kralovske_predhradi';
const rezim = process.argv[2] || 'vlny';
const zaok = (n) => Math.round(n).toLocaleString('cs-CZ');

function nejlepsiMisto(E, typ, dosah) {
  const G = E.G, body = [];
  for (const p of G.paths) for (let d = 0; d < p.len; d += 20) body.push(E.posAt(p, d));
  let nej = null;
  for (let x = 30; x < E.TW - 20; x += 14) for (let y = 30; y < E.TH - 20; y += 14) {
    if (E.placeProblem(typ, x, y)) continue;
    const s = body.filter((q) => Math.hypot(q.x - x, q.y - y) < Math.min(320, dosah)).length;
    if (!nej || s > nej.s) nej = { x, y, s };
  }
  return nej;
}

function zmer(typ, up, boss) {
  const E = novyEngine(), def = TD.towers.find((t) => t.id === typ);
  const mapa = def.base.placement === 'water' ? 'soutok_dvou_rek' : MAPA;
  E.novaHra({ mapa, obtiznost: 'medium', vln: 0, hraci: ['a'], seed: 7 });
  const G = E.G;
  G.gold = 1e7; G.lives = 1e9; G.waveActive = true; G.wave = 25; G.waveLen = 1e9;
  G.schedule = [{ at: 1e9 }];
  const m = nejlepsiMisto(E, typ, def.base.range_px || 150);
  E.jako('a', () => E.G && E.prikaz('a', { a: 'postav', typ, x: m.x, y: m.y }));
  const t = G.towers[0];
  if (!t) return null;
  up.forEach((n, p) => { for (let i = 0; i < n; i++) E.prikaz('a', { a: 'vylepsi', id: t.id, p }); });
  if (t.up.join() !== up.join()) throw new Error(`${typ} ${up} nešlo postavit, je ${t.up}`);
  if (t.fx.allow_auto_follow_target) t.follow = true;
  t.target = boss ? 'strong' : 'first';
  const S = 30, krok = Math.max(...up) >= 4 ? 3 : 8;   // vyšší úrovně dostanou hustší dav, ať je na čem měřit
  let k = 0;
  if (boss) for (let i = 0; i < G.paths.length; i++) {
    const e = E.spawnEnemy('slizovy_obr', i, 200, [], { noSeal: true });
    e.hp = e.maxHp = 1e9; e.spdMul = 0.6;
  }
  for (let i = 0; i < S * 60; i++) {
    if (!boss && i % krok === 0 && G.enemies.length < 400) {
      const typy = ['duhovy_sliz', 'zlaty_sliz', 'lesni_slizak', 'zlaty_sliz'];
      E.spawnEnemy(typy[k++ % 4], k % G.paths.length, 0, []);
    }
    if (boss) for (const e of G.enemies) if (e.d > G.paths[e.path].len - 60) e.d = 60;
    G.lives = 1e9; G.waveT = 5;
    if (t.ability && i % 30 === 0) E.prikaz('a', { a: 'schopnost', id: t.id });
    E.step(E.STEP);
  }
  return { dps: (t.dmgDone || 0) / S, cena: t.spent };
}

// Podpůrné věže: o kolik víc udělá skupina čtyř útočných věží.
const SKUPINA = [['kralovsky_lucistnik', [0, 2, 3]], ['cepova_vez', [2, 3, 0]], ['arkanni_carodej', [3, 2, 0]], ['oblehaci_katapult', [0, 2, 3]]];
function zmerSkupinu(typ, up) {
  const E = novyEngine();
  E.novaHra({ mapa: MAPA, obtiznost: 'medium', vln: 0, hraci: ['a'], seed: 7 });
  const G = E.G;
  G.gold = 1e7; G.waveActive = true; G.wave = 25; G.waveLen = 1e9; G.schedule = [{ at: 1e9 }];
  const postav = (id, u) => {
    let nej = null;
    for (let x = 330; x < 540; x += 10) for (let y = 160; y < 540; y += 10) if (!E.placeProblem(id, x, y)) {
      const d = Math.hypot(x - 430, y - 370); if (!nej || d < nej.d) nej = { x, y, d };
    }
    E.prikaz('a', { a: 'postav', typ: id, x: nej.x, y: nej.y });
    const t = G.towers[G.towers.length - 1];
    u.forEach((n, p) => { for (let i = 0; i < n; i++) E.prikaz('a', { a: 'vylepsi', id: t.id, p }); });
    return t;
  };
  const podpora = typ ? postav(typ, up) : null;
  if (podpora && podpora.up.join() !== up.join()) throw new Error(`${typ} ${up}`);
  const utok = SKUPINA.map(([id, u]) => postav(id, u));
  const S = 40, typy = ['duhovy_sliz', 'zlaty_sliz', 'lesni_slizak', 'zlaty_sliz'];
  for (let i = 0; i < S * 60; i++) {
    if (i % 4 === 0 && G.enemies.length < 400) E.spawnEnemy(typy[(i / 4) % 4], 0, 0, []);
    G.lives = 1e9; G.waveT = 5;
    if (podpora?.ability && i % 30 === 0) E.prikaz('a', { a: 'schopnost', id: podpora.id });
    E.step(E.STEP);
  }
  return { dps: utok.reduce((a, t) => a + (t.dmgDone || 0), 0) / S, cena: podpora?.spent || 0, zaklad: utok.reduce((a, t) => a + t.spent, 0) };
}

// Celá hra botů bez sítě. Vrací životy po každé vlně.
function hra({ mapa, obtiznost, uroven, hracu, seed, plan }) {
  const E = novyEngine(), rng = makeRng(seed), uids = Array.from({ length: hracu }, (_, i) => `b${i}`);
  E.novaHra({ mapa, obtiznost, vln: 40, hraci: uids, seed });
  const G = E.G, mem = Object.fromEntries(uids.map((u, i) => [u, novaPamet(rng, (plan + i) % 3)]));
  const zivoty = [], zlato = [], cas = [];
  let videl = 0, max = 0;
  E.prikaz(uids[0], { a: 'start' });
  for (let i = 0; !G.over && i < 60 * 60 * 60; i++) {
    if (i % 30 === 0) for (const u of uids) botTah(E, u, mem[u], uroven, rng);
    E.step(E.STEP);
    max = Math.max(max, G.enemies.length);
    if (G.stats.wavesDone > videl) { videl = G.stats.wavesDone; zivoty.push(Math.round(G.lives)); zlato.push(Math.round(G.stats.earned)); cas.push(Math.round(G.time)); }
  }
  return { mapa, obtiznost, uroven, hracu, plan, vyhra: !!G.konec?.vyhra, vlna: G.wave, zivoty, zlato, cas, max };
}

const PODPORA = [['strazni_hlaska', 0], ['strazni_hlaska', 1], ['kralovsky_alchymista', 0], ['trpaslici_inzenyr', 1]];
function ukol(u) {
  if (u.hra) return hra(u);
  if (u.skupina) return { ...u, ...zmerSkupinu(u.typ, u.up) };
  const { typ, p, tier } = u, def = TD.towers.find((t) => t.id === typ);
  let nej = null;   // vedlejší větev: lepší z obou možností na úrovni 2
  for (const q of [0, 1, 2]) {
    if (q === p) continue;
    const up = [0, 0, 0]; up[p] = tier; up[q] = 2;
    const dav = zmer(typ, up, false), kral = zmer(typ, up, true);
    const v = { typ, tier, jmeno: def.paths[p][tier - 1].name, up: up.join(''), cena: dav.cena, dav: dav.dps, kral: kral.dps };
    v.skore = Math.sqrt((v.dav + 1) * (v.kral + 1)) / v.cena * 1000;
    if (!nej || v.skore > nej.skore) nej = v;
  }
  return nej;
}
// Úkoly na sobě nezávisí, rozdělí se mezi jádra.
async function soubezne(ukoly) {
  const vysl = new Array(ukoly.length);
  let dalsi = 0;
  await Promise.all(Array.from({ length: Math.max(1, os.availableParallelism() - 1) }, () => new Promise((ok, spatne) => {
    const w = new Worker(new URL(import.meta.url), { workerData: 'delnik' });
    let i;
    const dej = () => { i = dalsi++; if (i < ukoly.length) w.postMessage(ukoly[i]); else { w.terminate(); ok(); } };
    w.on('message', (r) => { vysl[i] = r; dej(); });
    w.on('error', spatne);
    dej();
  })));
  return vysl;
}

async function vetve() {
  const jen = process.argv[3];
  const ukoly = [];
  for (const def of TD.towers) {
    if (['strazni_hlaska', 'zlaty_dul'].includes(def.id) || (jen && !jen.split(',').includes(def.id))) continue;
    for (let p = 0; p < 3; p++) for (const tier of [3, 4, 5]) ukoly.push({ typ: def.id, p, tier });
  }
  const radky = await soubezne(ukoly);
  for (const tier of [3, 4, 5]) {
    const r = radky.filter((x) => x.tier === tier).sort((a, b) => b.skore - a.skore);
    const med = r[Math.floor(r.length / 2)].skore;
    console.log(`\n── Úroveň ${tier} (medián ${med.toFixed(1)}) ──`);
    for (const x of r) console.log(`${(x.skore / med).toFixed(2).padStart(6)}×  ${x.typ.padEnd(22)} ${x.up}  ${x.jmeno.padEnd(28)} ${zaok(x.cena).padStart(7)} zl  dav ${zaok(x.dav).padStart(6)}/s  boss ${zaok(x.kral).padStart(6)}/s`);
  }
}

async function podpora() {
  const ukoly = [{ skupina: true, typ: null, up: null }];
  for (const [typ, p] of PODPORA) for (const tier of [2, 3, 4, 5]) { const up = [0, 0, 0]; up[p] = tier; ukoly.push({ skupina: true, typ, up }); }
  const [z, ...r] = await soubezne(ukoly);
  console.log(`Skupina bez podpory: ${zaok(z.dps)}/s za ${zaok(z.zaklad)} zl = ${(z.dps / z.zaklad * 1000).toFixed(1)} na 1000 zl`);
  for (const x of r) console.log(`${x.typ.padEnd(22)} ${x.up.join('')}  +${((x.dps / z.dps - 1) * 100).toFixed(0).padStart(4)} %  za ${zaok(x.cena).padStart(6)} zl = ${((x.dps - z.dps) / x.cena * 1000).toFixed(1).padStart(6)} na 1000 zl`);
}

async function vlny() {
  const her = Number(process.argv[3]) || 6, ukoly = [];
  const varianty = [];
  for (const mapa of TD.maps.map((m) => m.id)) for (const obtiznost of ['easy', 'medium', 'hard']) for (const uroven of ['easy', 'normal', 'hard']) varianty.push({ mapa, obtiznost, uroven, hracu: 1 });
  for (const hracu of [2, 4]) for (const uroven of ['normal', 'hard']) varianty.push({ mapa: MAPA, obtiznost: 'medium', uroven, hracu });
  for (const v of varianty) for (let i = 0; i < her; i++) ukoly.push({ hra: true, ...v, seed: 100 + i, plan: i % 3 });
  const r = await soubezne(ukoly);
  console.log('mapa                 obtížnost  bot     hráčů  výher   konec ve vlně (medián, rozsah)   životy po vlně 10/20/30/40 (průměr)');
  varianty.forEach((v, k) => {
    const h = r.slice(k * her, (k + 1) * her), vl = h.map((x) => x.vlna).sort((a, b) => a - b);
    const ziv = [10, 20, 30, 40].map((n) => Math.round(h.reduce((a, x) => a + (x.zivoty[n - 1] || 0), 0) / her));
    console.log(`${v.mapa.padEnd(20)} ${v.obtiznost.padEnd(10)} ${v.uroven.padEnd(7)} ${v.hracu}      ${h.filter((x) => x.vyhra).length}/${her}     ${vl[Math.floor(her / 2)]} (${vl[0]}–${vl[her - 1]})`.padEnd(84) + ziv.join(' / '));
  });
  // Kde se to láme: průměrný úbytek životů ve vlně u silných botů na střední.
  const s = r.filter((x) => x.obtiznost === 'medium' && x.uroven !== 'easy' && x.hracu === 1);
  const ztraty = Array.from({ length: 40 }, (_, i) => { const d = s.filter((x) => x.vlna > i).map((x) => (i ? x.zivoty[i - 1] : 150) - (x.zivoty[i] ?? 0)); return d.length ? d.reduce((a, b) => a + b, 0) / d.length : 0; });
  console.log('Ztráta životů po vlnách (střední):', ztraty.map((z, i) => (z >= 2 ? `${i + 1}:${Math.round(z)}` : '')).filter(Boolean).join('  '));
  console.log('Vývoj podle plánu (střední, mapa 1, silný bot):');
  for (const x of r.filter((q) => q.obtiznost === 'medium' && q.uroven === 'hard' && q.hracu === 1 && q.mapa === MAPA).slice(0, 3)) console.log(`  plán ${x.plan}: vlna ${x.vlna}, vyděláno ${zaok(x.zlato.at(-1))} zl, ve vlně 10/20/30: ${[9, 19, 29].map((i) => zaok(x.zlato[i] || 0)).join(' / ')}, čas ${Math.round(x.cas.at(-1) / 60)} min, nejvíc slizáků ${x.max}`);
}

if (!isMainThread && workerData === 'delnik') parentPort.on('message', (u) => parentPort.postMessage(ukol(u)));
else if (rezim === 'vetve') await vetve();
else if (rezim === 'podpora') await podpora();
else if (rezim === 'vlny') await vlny();
