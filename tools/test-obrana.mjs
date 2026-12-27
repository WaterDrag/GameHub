// ─────────────────────────────────────────────────────────────
//  Obrana království – pravidla, příkazy ze sítě, zrcadlo na klientu
//  a zátěž.   node tools/test-obrana.mjs
//  Vyvážení řeší zvlášť `tools/bilance-obrany.mjs`.
// ─────────────────────────────────────────────────────────────
import { TD, novyEngine } from '../shared/games/obrana/index.js';
import { novyPrijemce } from '../shared/games/obrana/sit.js';
import { GAMES, cistiVolby } from '../server/games/index.js';
import { botTah, novaPamet } from '../server/games/obrana-bot.js';
import { makeRng } from '../shared/rng.js';

const vysledky = [];
const zkus = (popis, ok, detail = '') => vysledky.push({ popis, ok: !!ok, detail: String(detail) });
const MAPA = TD.maps[0].id;
const nova = (hraci = ['a'], jine = {}) => { const E = novyEngine(); E.novaHra({ mapa: MAPA, obtiznost: 'medium', vln: 40, hraci, seed: 5, ...jine }); return E; };
const kroky = (E, s) => { for (let i = 0; i < s * 60; i++) E.step(E.STEP); };
function misto(E, typ) {
  for (let x = 330; x < 540; x += 8) for (let y = 160; y < 540; y += 8) if (!E.placeProblem(typ, x, y)) return { x, y };
  throw new Error('není místo pro ' + typ);
}
const postav = (E, uid, typ) => { const proc = E.prikaz(uid, { a: 'postav', typ, ...misto(E, typ) }); return proc ? null : E.G.towers.at(-1); };

// ── Data ─────────────────────────────────────────────────────
{
  const text = JSON.stringify({ t: TD.towers, h: TD.heroes, w: TD.waves }, (k, v) => (k === 'visual' ? undefined : v));
  const zbytky = text.match(/karti[čc]|svit(ek|ky|kem|ků) (dá|ode|spr)|Krystal[a-zů]* moudrosti|odpov[íě]|flashcard|[^a-z]KM[^a-z]/g);
  zkus('v textech nezbyly svitky ani krystaly', !zbytky, zbytky || '');
  zkus('každé vylepšení stojí jen zlaťáky', TD.towers.every((t) => t.paths.flat().every((u) => u.km === 0 && u.cost > 0)));
  const typy = new Set(Object.keys(TD.enemies));
  zkus('vlny znají všechny své slizáky', TD.waves.every((w) => w.groups.every((g) => typy.has(g.id) && g.n > 0)));
}

// ── Každá věž a každá větev jde postavit a střílí bez chyby ──
{
  let chyba = '';
  for (const def of TD.towers) for (let p = 0; p < 3 && !chyba; p++) {
    const E = nova(['a'], { mapa: 'soutok_dvou_rek', seed: p + 1 }), G = E.G;
    G.hraci.a.gold = 1e6;
    let m = null;
    for (let x = 40; x < 1000 && !m; x += 15) for (let y = 40; y < 700 && !m; y += 15) if (!E.placeProblem(def.id, x, y)) m = { x, y };
    if (!m || E.prikaz('a', { a: 'postav', typ: def.id, ...m })) { chyba = `${def.id} nejde postavit`; break; }
    const t = G.towers[0];
    for (let i = 0; i < 5; i++) { const proc = E.prikaz('a', { a: 'vylepsi', id: t.id, p }); if (proc) chyba = `${def.id}/${p}: ${proc}`; }
    try {
      G.lives = 1e6; G.wave = 24; E.prikaz('a', { a: 'start' });
      for (let i = 0; i < 40; i++) { kroky(E, 0.5); if (t.ability) E.prikaz('a', { a: 'schopnost', id: t.id }); }
    } catch (e) { chyba = `${def.id}/${p}: ${e.message}`; }
    if (!Number.isFinite(G.hraci.a.gold) || !Number.isFinite(G.lives)) chyba = `${def.id}/${p}: NaN`;
  }
  zkus('16 věží × 3 větve na úrovni 5 běží', !chyba, chyba);
}

// ── Pečeť bosse ──────────────────────────────────────────────
{
  const E = nova();
  const t = postav(E, 'a', 'kralovsky_lucistnik');
  const boss = () => E.spawnEnemy('rudy_arcisliz', 0, 300, []);
  const a = boss(); a.spdMul = 0;
  kroky(E, 10);
  const bez = a.seal.s;
  E.G.enemies = [];
  const b = boss(); b.spdMul = 0; b.x = t.x; b.y = t.y;
  E.G.hraci.a.gold = 1e6;
  for (let i = 0; i < 4; i++) E.prikaz('a', { a: 'vylepsi', id: t.id, p: 0 });
  b.d = [...Array(100).keys()].map((i) => i * 20).sort((p, q) => { const f = (d) => { const s = E.posAt(E.G.paths[0], d); return Math.hypot(s.x - t.x, s.y - t.y); }; return f(p) - f(q); })[0];
  kroky(E, 10);
  zkus('pečeť bosse praská poškozením', b.seal.s < bez - 0.15, `po 10 s ${b.seal.s.toFixed(2)}, bez střelby ${bez.toFixed(2)}`);
}

// ── Hráči: vlastní peníze a věže ─────────────────────────────
{
  const E = nova(['a', 'b']), G = E.G;
  const t = postav(E, 'a', 'kralovsky_lucistnik');
  zkus('platí jen ten, kdo staví', G.hraci.a.gold < 450 && G.hraci.b.gold === 450);
  zkus('cizí věž nejde prodat ani vylepšit', E.prikaz('b', { a: 'prodej', id: t.id }) && E.prikaz('b', { a: 'vylepsi', id: t.id, p: 0 }) && G.towers.length === 1);
  const pred = G.hraci.a.gold + G.hraci.b.gold;
  E.prikaz('a', { a: 'posli', komu: 'b', kolik: 100 });
  zkus('poslané zlaťáky nevzniknou ani nezmizí', G.hraci.b.gold === 550 && Math.abs(G.hraci.a.gold + G.hraci.b.gold - pred) < 1e-6);
  zkus('víc zlaťáků, než má, poslat nejde', E.prikaz('a', { a: 'posli', komu: 'b', kolik: 1e6 }) && E.prikaz('a', { a: 'posli', komu: 'b', kolik: -50 }) && E.prikaz('a', { a: 'posli', komu: 'b', kolik: NaN }));
  E.hracOdesel('a');
  zkus('po odchodu smí věž spravovat spoluhráč', !E.prikaz('b', { a: 'prodej', id: t.id }));
  E.prikaz('b', { a: 'start' }); kroky(E, 20);
  zkus('hra po odchodu běží dál', Number.isFinite(G.hraci.b.gold) && G.wave === 1);
}
// ── Půjčka není zdroj peněz ──────────────────────────────────
{
  const E = nova(), G = E.G;
  G.hraci.a.gold = 1e6;
  const t = postav(E, 'a', 'zlaty_dul');
  for (let i = 0; i < 4; i++) E.prikaz('a', { a: 'vylepsi', id: t.id, p: 1 });
  G.lives = 1e6; kroky(E, 3);
  const prvni = E.prikaz('a', { a: 'schopnost', id: t.id }); kroky(E, 60);
  zkus('druhou půjčku dá až po splacení první', !prvni && G.hraci.a.debt > 0 && E.prikaz('a', { a: 'schopnost', id: t.id }));
}

// ── Nesmysly ze sítě ─────────────────────────────────────────
{
  const hra = GAMES.obrana, rng = makeRng(1);
  const hraci = [{ uid: 'a', bot: false }], ctx = { rng, players: hraci, emit() {}, emitTo() {}, reject() {} };
  const st = hra.createState({ players: hraci, rng, options: cistiVolby(hra, {}) });
  const hodnoty = [undefined, null, -1, 1e99, NaN, '0', '__proto__', 'constructor', {}, [], true, 'kralovsky_lucistnik', 'lovec_bedrich'];
  const akce = ['start', 'postav', 'presun', 'hrdinaCil', 'hrdinaSchopnost', 'posli', 'odklid', 'vylepsi', 'prodej', 'cil', 'rezim', 'banka', 'schopnost', 'zamer', 'sleduj', 'let', 'rychlost', 'pauza', 'auto', 'svetlice', 'plny', 'nic'];
  let chyba = '';
  try {
    for (const m of [null, 5, 'x', []]) hra.onAction(st, hraci[0], m, ctx);
    for (let i = 0; i < 4000; i++) {
      const v = () => hodnoty[Math.floor(rng() * hodnoty.length)];
      hra.onAction(st, hraci[0], { a: akce[i % akce.length], typ: v(), x: v(), y: v(), id: rng() < 0.5 ? 1 : v(), p: v(), cil: v(), komu: v(), kolik: v(), i: v(), rezim: v(), r: v() }, ctx);
      if (i % 10 === 0) hra.tick(st, 1 / 30, ctx);
    }
  } catch (e) { chyba = e.stack.split('\n').slice(0, 2).join(' '); }
  const G = st.E.G;
  zkus('nesmyslné příkazy hru neshodí', !chyba && Number.isFinite(G.hraci.a.gold) && G.hraci.a.gold >= 0, chyba);
}

// ── Zrcadlo: klient vidí totéž co server ─────────────────────
{
  const hra = GAMES.obrana, rng = makeRng(9);
  const hraci = [{ uid: 'a', bot: true, botLevel: 'hard' }, { uid: 'b', bot: true, botLevel: 'hard' }];
  const ctx = { rng, players: hraci, emit() {}, emitTo() {}, reject() {} };
  const st = hra.createState({ players: hraci, rng, options: cistiVolby(hra, {}) });
  const drat = (v) => JSON.parse(JSON.stringify(v));
  const K = novyEngine(), prij = novyPrijemce(K, drat(hra.view(st, 'a', true)));
  let bajtu = 0, nej = 0, paketu = 0, rozdil = '', nejTick = 0, tiku = 0, soucet = 0;
  let K2 = null, prij2 = null;
  for (let i = 0; i < 30 * 60 * 14 && !hra.result(st); i++) {
    st.rychlost = 3;
    for (const p of hraci) hra.botThink(st, p, ctx);
    const t0 = performance.now(); hra.tick(st, 1 / 30, ctx); const ms = performance.now() - t0;
    nejTick = Math.max(nejTick, ms); soucet += ms; tiku++;
    if (i % 3) continue;
    const json = JSON.stringify(hra.view(st, 'a'));
    if (hra.view(st, 'b') !== hra.view(st, 'a')) rozdil = 'hráči dostali různé pakety';
    bajtu += json.length; nej = Math.max(nej, json.length); paketu++;
    if (!prij.paket(JSON.parse(json))) rozdil = 'chybějící paket';
    if (prij2) prij2.paket(JSON.parse(json));
    if (i % 900 === 0) {
      const S = st.E.G, G = prij.snimek(prij.posledniCas, 0.1);
      const srov = (n, x, y) => { if (!rozdil && JSON.stringify(x) !== JSON.stringify(y)) rozdil = `${n} ve vlně ${S.wave}: ${JSON.stringify(x).slice(0, 80)} × ${JSON.stringify(y).slice(0, 80)}`; };
      srov('slizáci', S.enemies.map((e) => [e.id, e.t]).sort(), G.enemies.map((e) => [e.id, e.t]).sort());
      srov('věže', S.towers.map((t) => [t.id, t.up, +t.st.damage.toFixed(3), +t.st.interval.toFixed(4)]), G.towers.map((t) => [t.id, t.up, +t.st.damage.toFixed(3), +t.st.interval.toFixed(4)]));
      srov('zlaťáky', S.poradi.map((u) => Math.floor(S.hraci[u].gold)), G.poradi.map((u) => G.hraci[u].gold));
      srov('hrdinové', S.poradi.map((u) => S.hraci[u].hero?.level), G.poradi.map((u) => G.hraci[u].hero?.level));
      srov('pasti', S.traps.length, G.traps.length);
      if (prij2) srov('po návratu do hry', K2.G.towers.map((t) => t.up), S.towers.map((t) => t.up));
      // Návrat do hry uprostřed: druhý klient začíná až z plného stavu.
      if (!prij2 && S.wave >= 12) { K2 = novyEngine(); prij2 = novyPrijemce(K2, drat(hra.view(st, 'b', true))); }
    }
  }
  zkus('klient vidí totéž co server', !rozdil && prij2, rozdil || `došli do vlny ${st.E.G.wave}`);
  zkus('klient pozná chybějící paket', prij.paket({ n: 1e6 }) === false);
  // 3× rychlost je nejhorší případ
  zkus('datový tok do 60 KB/s na hráče', bajtu / paketu * 10 < 60_000, `průměr ${(bajtu / paketu * 10 / 1000).toFixed(1)} KB/s, největší paket ${(nej / 1000).toFixed(1)} KB`);
  zkus('simulace při 3× rychlosti stíhá', soucet / tiku < 10, `průměr ${(soucet / tiku).toFixed(2)} ms z 33, nejhorší ${nejTick.toFixed(0)} ms`);
}

// ── Síla botů ────────────────────────────────────────────────
{
  const vlna = (uroven, seed) => {
    const E = nova(['a'], { obtiznost: 'hard', seed }), rng = makeRng(seed), pamet = novaPamet(rng, seed % 3);
    E.prikaz('a', { a: 'start' });
    for (let i = 0; !E.G.over && i < 60 * 60 * 50; i++) { if (i % 30 === 0) botTah(E, 'a', pamet, uroven, rng); E.step(E.STEP); }
    return E.G.wave;
  };
  const pr = (u) => [1, 2, 3].reduce((a, s) => a + vlna(u, s), 0) / 3;
  const easy = pr('easy'), hard = pr('hard');
  zkus('silný bot vydrží déle než slabý', hard > easy, `${hard.toFixed(0)}. vlna proti ${easy.toFixed(0)}.`);
}

console.log('\n=== Obrana království ===');
for (const v of vysledky) console.log(`  ${v.ok ? '✓' : '✗'} ${v.popis.padEnd(48)} ${v.detail}`);
const spatne = vysledky.filter((v) => !v.ok).length;
console.log(spatne ? `\n✗ ${spatne} z ${vysledky.length} neprošlo` : `\n✓ všech ${vysledky.length} prošlo`);
process.exit(spatne ? 1 : 0);
