// ─────────────────────────────────────────────────────────────
//  Šachy pro čtyři – pravidla podle předlohy ze starého hubu.
//
//  Deska 14×14 bez rohů 3×3. Hraje každý za sebe po směru hodin:
//  bílý dole, červený vlevo, černý nahoře, modrý vpravo. Kdo je na
//  tahu a nemá legální tah (mat i pat), vypadá a figury mu zmizí.
//  Král jde i sebrat: šach od jednoho může využít další, který je na
//  tahu dřív než napadený. Vyhrává poslední, kdo zbude.
//
//  Pěšec se mění po devíti krocích, braní mimochodem se nehraje.
//
//  Figura je {h: hráč 0–3, t: 'K'|'Q'|'R'|'B'|'N'|'P', m: táhla už}.
// ─────────────────────────────────────────────────────────────
export const N = 14;
export const BARVY = ['#ffffff', '#ef4444', '#1b1b1f', '#3b82f6'];
export const NAZVY = ['Bílý', 'Červený', 'Černý', 'Modrý'];
export const PROMENY = ['Q', 'R', 'B', 'N'];
// Která místa se obsadí při dvou, třech a čtyřech hráčích.
export const MISTA = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };

const roh = (r, c) => (r < 3 || r > 10) && (c < 3 || c > 10);
export const platne = (r, c) => r >= 0 && r < N && c >= 0 && c < N && !roh(r, c);
const VPRED = [[-1, 0], [0, 1], [1, 0], [0, -1]];
const ROVNE = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const SIKMO = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const VSUDE = [...ROVNE, ...SIKMO];
const KUN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
// Pěšec bere šikmo: krok dopředu a o jedno do strany.
const BERE = VPRED.map(([r, c]) => (r ? [[r, -1], [r, 1]] : [[-1, c], [1, c]]));

const naStartu = (r, c, h) => [r === 12, c === 1, r === 1, c === 12][h];
const naKonci = (r, c, h) => [r <= 3, c >= 10, r >= 10, c <= 3][h];

export function novaHra(hracu) {
  const pole = Array(N * N).fill(null), rada = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const hraje = MISTA[hracu];
  for (const h of hraje) {
    rada.forEach((t, i) => {
      const [fig, pes] = [[[13, 3 + i], [12, 3 + i]], [[3 + i, 0], [3 + i, 1]], [[0, 3 + i], [1, 3 + i]], [[3 + i, 13], [3 + i, 12]]][h];
      pole[fig[0] * N + fig[1]] = { h, t };
      pole[pes[0] * N + pes[1]] = { h, t: 'P' };
    });
  }
  return {
    pole, naTahu: 0, zije: [0, 1, 2, 3].map((h) => hraje.includes(h)), vypadl: [], tah: 1,
    posledni: null, ticho: 0, videno: {}, konec: null,
  };
}

// Tahy bez ohledu na vlastního krále. Bez rošády – tu řeší `legalni`.
export function pseudo(pole, od) {
  const f = pole[od], r = Math.floor(od / N), c = od % N, out = [];
  const pridej = (rr, cc) => {
    if (!platne(rr, cc)) return false;
    const na = rr * N + cc, x = pole[na];
    if (x && x.h === f.h) return false;
    out.push({ od, na });
    return !x;
  };
  if (f.t === 'P') {
    const [dr, dc] = VPRED[f.h];
    const volno = (k) => platne(r + dr * k, c + dc * k) && !pole[(r + dr * k) * N + c + dc * k];
    if (volno(1)) { pridej(r + dr, c + dc); if (naStartu(r, c, f.h) && volno(2)) pridej(r + 2 * dr, c + 2 * dc); }
    for (const [a, b] of BERE[f.h]) if (platne(r + a, c + b) && pole[(r + a) * N + c + b]) pridej(r + a, c + b);
    const cil = (t) => naKonci(Math.floor(t.na / N), t.na % N, f.h);
    return out.flatMap((t) => (cil(t) ? PROMENY.map((promo) => ({ ...t, promo })) : [t]));
  }
  if (f.t === 'N') for (const [a, b] of KUN) pridej(r + a, c + b);
  else if (f.t === 'K') for (const [a, b] of VSUDE) pridej(r + a, c + b);
  else {
    for (const [a, b] of f.t === 'R' ? ROVNE : f.t === 'B' ? SIKMO : VSUDE) {
      for (let k = 1; pridej(r + a * k, c + b * k); k++);
    }
  }
  return out;
}

// Útočí na pole někdo jiný než `h`?
export function napadeno(pole, i, h) {
  const r = Math.floor(i / N), c = i % N;
  const cizi = (rr, cc) => { const f = platne(rr, cc) ? pole[rr * N + cc] : null; return f && f.h !== h ? f : null; };
  for (const [a, b] of KUN) if (cizi(r + a, c + b)?.t === 'N') return true;
  for (let d = 0; d < 8; d++) {
    const [a, b] = VSUDE[d];
    for (let k = 1; platne(r + a * k, c + b * k); k++) {
      const f = pole[(r + a * k) * N + c + b * k];
      if (!f) continue;
      if (f.h !== h && (f.t === 'Q' || f.t === (d < 4 ? 'R' : 'B') || (k === 1 && f.t === 'K')
        || (k === 1 && f.t === 'P' && BERE[f.h].some(([x, y]) => x === -a && y === -b)))) return true;
      break;
    }
  }
  return false;
}

export const kral = (pole, h) => pole.findIndex((f) => f && f.h === h && f.t === 'K');
export const vSachu = (pole, h) => { const k = kral(pole, h); return k >= 0 && napadeno(pole, k, h); };

export function posun(pole, t) {
  const p = pole.slice(), f = p[t.od];
  p[t.od] = null;
  p[t.na] = { h: f.h, t: t.promo || f.t, m: true };
  if (t.vez) { p[t.vez[1]] = { ...p[t.vez[0]], m: true }; p[t.vez[0]] = null; }
  return p;
}

export function legalni(s, h = s.naTahu) {
  const { pole } = s, out = [], k = kral(pole, h);
  for (let i = 0; i < pole.length; i++) {
    if (pole[i]?.h !== h) continue;
    for (const t of pseudo(pole, i)) if (!vSachu(posun(pole, t), h)) out.push(t);
  }
  if (k >= 0 && !pole[k].m && !napadeno(pole, k, h)) {
    const krok = h % 2 ? N : 1;             // červený a modrý mají krále ve sloupci
    for (const [smer, daleko] of [[1, 3], [-1, 4]]) {
      const v = k + krok * smer * daleko, vez = pole[v];
      if (vez?.t !== 'R' || vez.h !== h || vez.m) continue;
      if (Array.from({ length: daleko - 1 }, (_, j) => pole[k + krok * smer * (j + 1)]).some(Boolean)) continue;
      const pres = k + krok * smer, na = pres + krok * smer;
      if (vSachu(posun(pole, { od: k, na: pres }), h)) continue;
      const t = { od: k, na, vez: [v, pres] };
      if (!vSachu(posun(pole, t), h)) out.push(t);
    }
  }
  return out;
}

export const ziji = (s) => s.zije.flatMap((z, h) => (z ? [h] : []));

function odeber(s, h, duvod) {
  s.zije[h] = false;
  s.vypadl.push({ h, duvod });
  s.pole = s.pole.map((f) => (f?.h === h ? null : f));
  s.ticho = 0;
  s.videno = {};
}

// Najde dalšího, kdo může hrát; kdo nemůže, cestou vypadne.
function predej(s, od) {
  let h = od;
  while (ziji(s).length > 1) {
    do { h = (h + 1) % 4; } while (!s.zije[h]);
    s.naTahu = h;
    s.moznosti = legalni(s, h);
    if (s.moznosti.length) return;
    odeber(s, h, vSachu(s.pole, h) ? 'mat' : 'pat');
  }
  s.moznosti = [];
  s.konec = { vitez: ziji(s)[0] };
}

export function start(s) { s.moznosti = legalni(s); return s; }

export const klic = (h, pole) => h + pole.map((x) => (x ? x.h + x.t : '.')).join('');

export function zahraj(s, t) {
  const f = s.pole[t.od], bral = s.pole[t.na];
  s.pole = posun(s.pole, t);
  s.posledni = { od: t.od, na: t.na };
  s.ticho = bral || f.t === 'P' ? 0 : s.ticho + 1;
  if (!s.ticho) s.videno = {};
  s.tah++;
  if (bral?.t === 'K') odeber(s, bral.h, 'král sebrán');
  predej(s, f.h);
  if (s.konec) return;
  const ted = klic(s.naTahu, s.pole);
  s.videno[ted] = (s.videno[ted] || 0) + 1;
  if (s.pole.every((x) => !x || x.t === 'K')) s.konec = { remiza: 'zbyli jen králové' };
  else if (s.videno[ted] >= 3) s.konec = { remiza: 'třikrát stejná pozice' };
  else if (s.ticho >= 50 * ziji(s).length) s.konec = { remiza: '50 kol bez braní a bez pěšce' };
}

// Vzdání, vypršený čas nebo odchod.
export function vyrad(s, h, duvod) {
  if (!s.zije[h] || s.konec) return;
  odeber(s, h, duvod);
  if (s.naTahu === h || ziji(s).length < 2) predej(s, h);
  else {
    s.moznosti = legalni(s);
    // Zmizelá figura mohla hráči na tahu odkrýt krále.
    if (!s.moznosti.length) { odeber(s, s.naTahu, vSachu(s.pole, s.naTahu) ? 'mat' : 'pat'); predej(s, s.naTahu); }
  }
}
