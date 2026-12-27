// ─────────────────────────────────────────────────────────────
//  Bot na go a odhad mrtvých kamenů.
//
//  Obojí stojí na tomtéž: z pozice se náhodně dohraje spousta partií
//  a sleduje se, komu které pole nakonec patřilo. Propočet je krájený
//  na krátké porce (`porce`), protože server běží v jednom vlákně
//  a vedle může někdo hrát arénu.
// ─────────────────────────────────────────────────────────────
import { KOMI, sousedi, skupina, lze, poloz, spocti } from '../../shared/games/go/pravidla.js';

const SOUSEDI = {};
const sous = (N) => (SOUSEDI[N] ??= Array.from({ length: N * N }, (_, i) => sousedi(N, i)));

// Má skupina svobodu? Vrací její kameny, když ne.
let znacka = 0;
let razitka = new Int32Array(361);
const fronta = new Int16Array(361);
function bezSvobod(p, S, i) {
  if (znacka === 0x7fffffff) { razitka.fill(0); znacka = 0; }     // jinak by po dnech provozu přetekla
  const b = p[i], z = ++znacka;
  let n = 1;
  fronta[0] = i; razitka[i] = z;
  for (let a = 0; a < n; a++) {
    for (const s of S[fronta[a]]) {
      if (!p[s]) return 0;
      if (p[s] === b && razitka[s] !== z) { razitka[s] = z; fronta[n++] = s; }
    }
  }
  return n;
}

function jeOko(p, S, i, b) {
  for (const s of S[i]) if (p[s] !== b) return false;
  return true;
}

// Náhodné dohrání. Vyplní `prvni[i]` barvou, která na pole táhla jako první.
function dohraj(p, N, naTahu, rng, prvni) {
  const S = sous(N), volna = [];
  for (let i = 0; i < p.length; i++) if (!p[i]) volna.push(i);
  let b = naTahu, pasy = 0, ko = -1;
  for (let t = 0; t < N * N * 2 && pasy < 2; t++, b = 3 - b) {
    let hral = false;
    for (let zbyva = volna.length; zbyva > 0;) {
      const j = Math.floor(rng() * zbyva), i = volna[j];
      volna[j] = volna[--zbyva]; volna[zbyva] = i;
      if (i === ko || jeOko(p, S, i, b)) continue;
      p[i] = b;
      let zajato = 0, posl = -1;
      for (const s of S[i]) {
        if (p[s] !== 3 - b) continue;
        const n = bezSvobod(p, S, s);
        for (let k = 0; k < n; k++) { posl = fronta[k]; p[posl] = 0; volna.push(posl); }
        zajato += n;
      }
      if (!zajato && bezSvobod(p, S, i)) { p[i] = 0; continue; }
      ko = zajato === 1 ? posl : -1;
      volna.splice(volna.indexOf(i), 1);
      if (!prvni[i]) prvni[i] = b;
      hral = true;
      break;
    }
    if (hral) pasy = 0; else { pasy++; ko = -1; }
  }
}

export function noveHledani(s) {
  const n = s.N * s.N;
  return { klic: s.tah, her: 0, vyhry: 0, komu: new Float64Array(n), amafN: new Float64Array(n), amafV: new Float64Array(n) };
}

export function porce(h, s, rng, ms, max = Infinity) {
  const konec = Date.now() + ms, n = s.N * s.N, S = sous(s.N);
  while (h.her < max && Date.now() < konec) {
    const p = Uint8Array.from(s.pole), prvni = new Uint8Array(n);
    dohraj(p, s.N, s.naTahu, rng, prvni);
    let c = 0;
    for (let i = 0; i < n; i++) {
      const v = p[i] || p[S[i][0]];
      if (v === 1) { c++; h.komu[i]++; } else h.komu[i]--;
    }
    const ja = (c > n - c + KOMI ? 1 : 2) === s.naTahu;
    if (ja) h.vyhry++;
    h.her++;
    for (let i = 0; i < n; i++) if (prvni[i] === s.naTahu) { h.amafN[i]++; if (ja) h.amafV[i]++; }
  }
  return h;
}

// Skupina je mrtvá, když její pole v dohrávkách většinou připadne soupeři.
export function odhadMrtvych(s, h) {
  const mrtve = new Set(), videno = new Set();
  for (let i = 0; i < s.pole.length; i++) {
    if (!s.pole[i] || videno.has(i)) continue;
    const { kameny } = skupina(s.pole, s.N, i);
    let v = 0;
    for (const k of kameny) { videno.add(k); v += h.komu[k]; }
    if ((v / kameny.length / Math.max(1, h.her)) * (s.pole[i] === 1 ? 1 : -1) < -0.3) for (const k of kameny) mrtve.add(k);
  }
  return mrtve;
}

// Vrátí index tahu, nebo -1 = pas.
export function vyber(s, h, level, rng) {
  const { N, pole, naTahu: b } = s, S = sous(N);
  if (s.pasy) {
    // Soupeř pasoval. Když už takhle vyhrávám, není proč hrát dál.
    if (spocti(pole, N, odhadMrtvych(s, h)).vitez === b) return -1;
  }
  const kandidati = [];
  let nerozhodnuto = false;
  for (let i = 0; i < pole.length; i++) {
    if (pole[i] || jeOko(pole, S, i, b)) continue;
    const jiste = Math.abs(h.komu[i]) / h.her;
    if (jiste < 0.9) nerozhodnuto = true;
    let v = h.amafN[i] ? (h.amafV[i] + h.vyhry / h.her * 8) / (h.amafN[i] + 8) : h.vyhry / h.her;
    const x = i % N, y = Math.floor(i / N), okraj = Math.min(x, y, N - 1 - x, N - 1 - y);
    if (level !== 'easy') {
      for (const n of S[i]) {
        if (!pole[n]) continue;
        const g = skupina(pole, N, n);
        if (pole[n] !== b && g.svobody.size === 1) v += 0.25 + Math.min(0.4, g.kameny.length * 0.06);
        else if (pole[n] === b && g.svobody.size === 1) {
          const po = poloz(pole, N, i, b);         // utéct má smysl jen k aspoň dvěma svobodám
          if (po && skupina(po.pole, N, i).svobody.size > 1) v += 0.2 + Math.min(0.4, g.kameny.length * 0.06);
        } else if (pole[n] !== b && g.svobody.size === 2) v += 0.05;
      }
      const po = poloz(pole, N, i, b);
      if (po && !po.zajato && skupina(po.pole, N, i).svobody.size === 1) v -= 0.35;
      const blizko = S[i].some((n) => pole[n]);
      if (okraj === 0 && !blizko) v -= 0.2;
      else if (okraj === 1 && !blizko) v -= 0.06;
      else if (okraj === 2 || okraj === 3) v += 0.03;
      if (s.posledni !== null) {
        const d = Math.abs(x - s.posledni % N) + Math.abs(y - Math.floor(s.posledni / N));
        if (d <= 3) v += 0.04;
      }
    } else v += rng() * 0.35;
    v -= jiste > 0.95 ? 0.15 : 0;
    kandidati.push([v + rng() * 0.01, i]);
  }
  if (!nerozhodnuto && s.tah > N) return -1;
  kandidati.sort((a, c) => c[0] - a[0]);
  for (const [, i] of kandidati) if (!lze(s, i).chyba) return i;
  return -1;
}
