// ─────────────────────────────────────────────────────────────
//  Go – pravidla.
//
//  Z předlohy je pokládání kamenů, braní, zákaz sebevraždy a komi 6,5.
//  Dvě věci jí chyběly: ko (šlo brát dokola donekonečna) a počítání
//  území (vyhrával, kdo víc zajal). Tady platí, že se pozice na desce
//  nesmí zopakovat, a po dvou pasech se počítá plocha: vlastní kameny
//  a jimi obklíčená prázdná pole.
//
//  Deska je pole N×N, 0 prázdno, 1 černý, 2 bílý.
// ─────────────────────────────────────────────────────────────
export const KOMI = 6.5;
export const VELIKOSTI = [9, 13, 19];

export function sousedi(N, i) {
  const x = i % N, out = [];
  if (i >= N) out.push(i - N);
  if (i < N * N - N) out.push(i + N);
  if (x) out.push(i - 1);
  if (x < N - 1) out.push(i + 1);
  return out;
}

export function skupina(pole, N, i) {
  const kameny = [i], videno = new Set(kameny), svobody = new Set();
  for (const k of kameny) {
    for (const n of sousedi(N, k)) {
      if (!pole[n]) svobody.add(n);
      else if (pole[n] === pole[i] && !videno.has(n)) { videno.add(n); kameny.push(n); }
    }
  }
  return { kameny, svobody };
}

// Vrátí novou desku a počet zajatých, nebo null při nemožném tahu.
export function poloz(pole, N, i, b) {
  if (pole[i]) return null;
  const p = pole.slice();
  p[i] = b;
  let zajato = 0;
  for (const n of sousedi(N, i)) {
    if (p[n] !== 3 - b) continue;
    const g = skupina(p, N, n);
    if (g.svobody.size) continue;
    for (const k of g.kameny) p[k] = 0;
    zajato += g.kameny.length;
  }
  if (!zajato && !skupina(p, N, i).svobody.size) return null;
  return { pole: p, zajato };
}

export function novaHra(N) {
  const pole = Array(N * N).fill(0);
  return { N, pole, naTahu: 1, zajal: [0, 0, 0], pasy: 0, tah: 1, posledni: null, videno: new Set([pole.join('')]) };
}

export function lze(s, i) {
  if (!Number.isInteger(i) || i < 0 || i >= s.N * s.N) return { chyba: 'Mimo desku.' };
  if (s.pole[i]) return { chyba: 'Tady už kámen leží.' };
  const r = poloz(s.pole, s.N, i, s.naTahu);
  if (!r) return { chyba: 'Kámen by neměl žádnou svobodu.' };
  if (s.videno.has(r.pole.join(''))) return { chyba: 'Ko: pozice se nesmí opakovat, zahraj nejdřív jinam.' };
  return r;
}

export function zahraj(s, i) {
  const r = lze(s, i);
  if (r.chyba) return r.chyba;
  s.pole = r.pole;
  s.videno.add(r.pole.join(''));
  s.zajal[s.naTahu] += r.zajato;
  s.posledni = i;
  s.pasy = 0;
  s.naTahu = 3 - s.naTahu;
  s.tah++;
  return null;
}

export function pas(s) {
  s.pasy++;
  s.posledni = null;
  s.naTahu = 3 - s.naTahu;
  s.tah++;
}

// Komu patří každé pole, když se mrtvé kameny odeberou.
export function spocti(pole, N, mrtve = new Set()) {
  const p = pole.map((v, i) => (mrtve.has(i) ? 0 : v));
  const komu = p.slice(), videno = new Set();
  for (let i = 0; i < p.length; i++) {
    if (p[i] || videno.has(i)) continue;
    const kraj = new Set(), oblast = [i];
    videno.add(i);
    for (const k of oblast) for (const n of sousedi(N, k)) {
      if (p[n]) kraj.add(p[n]);
      else if (!videno.has(n)) { videno.add(n); oblast.push(n); }
    }
    if (kraj.size === 1) for (const k of oblast) komu[k] = [...kraj][0];
  }
  const cerny = komu.filter((v) => v === 1).length;
  const bily = komu.filter((v) => v === 2).length + KOMI;
  return { komu, cerny, bily, vitez: cerny > bily ? 1 : 2 };
}
