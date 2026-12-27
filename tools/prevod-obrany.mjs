// ─────────────────────────────────────────────────────────────
//  Převod Obrany království ze StudyBoardu do GameHubu.
//
//    node tools/prevod-obrany.mjs [cesta ke StudyBoardu]
//
//  StudyBoard má hru jako klasické skripty se stavem v globálním `G`,
//  takže by na serveru běžela jen jedna hra na proces. Tady se z nich
//  poskládá továrna `vytvorEngine()` – každá místnost má svůj stav –
//  a kresba pro prohlížeč.
//
//  Výstupy se RUČNĚ NEUPRAVUJÍ, další převod by změny smazal:
//    shared/games/obrana/data.js     věže, slizáci, vlny, mapy
//    shared/games/obrana/engine.js   simulace + tools/obrana/pravidla.js
//    public/js/games/obrana/kresba.js
//  Čím se hra liší od StudyBoardu, je v `tools/obrana/pravidla.js`
//  (chování) a `shared/games/obrana/uprava-dat.js` (texty a čísla).
// ─────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SB = path.resolve(process.argv[2] || path.join(HUB, '..', 'StudyBoard'));
const cti = (f) => fs.readFileSync(path.join(SB, 'js', f), 'utf8').replace(/\r\n/g, '\n');
const pis = (f, t) => {
  fs.mkdirSync(path.dirname(path.join(HUB, f)), { recursive: true });
  fs.writeFileSync(path.join(HUB, f), t);
  console.log(`${f}  ${Math.round(t.length / 1024)} KB`);
};
const HLAVA = '// VYGENEROVÁNO: node tools/prevod-obrany.mjs – ručně neupravovat.\n';

// Kotva musí ve zdroji být. Kdyby se StudyBoard přeskládal, ať převod
// spadne tady, a ne až ve hře.
function rozdel(text, kotva, soubor) {
  const i = text.indexOf(kotva);
  if (i < 0) throw new Error(`${soubor}: nenašel jsem „${kotva}“`);
  return [text.slice(0, i), text.slice(i)];
}

// ── Data ─────────────────────────────────────────────────────
const okno = {};
okno.window = okno;
vm.createContext(okno);
vm.runInContext(cti('td-data.js'), okno);
const { towers, heroes, enemies, mods, waves, maps, econ } = okno.TD;
pis('shared/games/obrana/data.js',
  `${HLAVA}export default ${JSON.stringify({ towers, heroes, enemies, mods, waves, maps, econ }, null, 1)};\n`);

// ── Engine ───────────────────────────────────────────────────
let engine = cti('td-engine.js');
const VS = 'const VS = TD.versus;';
if (!engine.includes(VS)) throw new Error('td-engine.js: nenašel jsem versus');
engine = engine.replace(VS, 'const VS = null;   // versus se do GameHubu nepřevádí');
const [vezeNavic, kresbaNavic] = rozdel(cti('td-xtowers.js'), '/* ── Kreslení bez textur', 'td-xtowers.js');
const pravidla = fs.readFileSync(path.join(HUB, 'tools/obrana/pravidla.js'), 'utf8');
pis('shared/games/obrana/engine.js', `${HLAVA}export function vytvorEngine(TD) {
const window = {};   // engine volá jen window.sfx?.(), zvuk na serveru není
${engine}
${vezeNavic}
${pravidla}
}
`);

// ── Kresba ───────────────────────────────────────────────────
const SPRITY = ['td-sprites-a.js', 'td-sprites-b.js', 'td-sprites-c.js', 'td-sprites-d.js', 'td-sprites-e.js', 'td-sprites-f.js',
  'td-super-a.js', 'td-super-b.js', 'td-super-c.js', 'td-super-d.js', 'td-super-map.js', 'td-super-slimes.js',
  'td-super-heroes.js', 'td-super-fx.js', 'td-super-proj.js'];
const zabal = (f) => `/* ═══ ${f} ═══ */\n(function () {\n${cti(f)}\n})();`;
pis('public/js/games/obrana/kresba.js', `${HLAVA}export function vytvorKresbu(TD, E) {
const window = { TD, TDS: {}, TDSS: {} };
const { TDS, TDSS } = window;
const { TW, TH, TRACK_HALF, TDEF, HDEF, EDEF, DM, posAt, distToSeg, distToTrack, effRange, allHeroes, isBoss, waterFrozenAt, recalcTower, inWater, touchesWater, frozen, stunned } = E;
let G = null;
${SPRITY.map(zabal).join('\n')}
${kresbaNavic}
${cti('td-render.js')}
return { TR, TDS, TDSS, nastav(stav) { G = stav; } };
}
`);
