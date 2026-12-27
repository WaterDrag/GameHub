// ─────────────────────────────────────────────────────────────
//  Tron – jízda motorek po mřížce. Rozměry, tempo a starty jsou
//  z předlohy (40×40, krok 180 ms, stopa dlouhá 40 políček).
//
//  Motorka: {pole, smer, stopa[], zije, fronta[]}
// ─────────────────────────────────────────────────────────────
export const N = 40;
export const KROK_MS = 180;
export const STOPA = 40;
export const BARVY = ['#ff5757', '#06d6a0', '#57aeff', '#ffcf57'];
export const STARTY = [[205, 1], [1394, -1], [234, N], [1365, -N]];
export const SMERY = [1, -1, N, -N];

export const novaMotorka = (i) => ({ pole: STARTY[i][0], smer: STARTY[i][1], stopa: [], zije: true, fronta: [] });

// Kam se z pole dojede, nebo -1 při nárazu do zdi.
export function posun(p, d) {
  if ((d === -1 && p % N === 0) || (d === 1 && p % N === N - 1)) return -1;
  const n = p + d;
  return n < 0 || n >= N * N ? -1 : n;
}

// Zatočení se řadí do fronty, aby rychlé dvojí stisknutí nezmizelo.
export function zatoc(m, d) {
  if (!SMERY.includes(d) || !m.zije || m.fronta.length >= 2) return;
  const posl = m.fronta.length ? m.fronta[m.fronta.length - 1] : m.smer;
  if (d !== posl && d !== -posl) m.fronta.push(d);
}

export function krok(motorky, delka) {
  const zdi = new Set(motorky.flatMap((m) => m.stopa));
  const jede = motorky.filter((m) => m.zije);
  // Pole, na kterém motorka stojí, je po kroku už stopa. Bez toho by se
  // dvě proti sobě projely skrz.
  for (const m of jede) zdi.add(m.pole);
  for (const m of jede) {
    if (m.fronta.length) m.smer = m.fronta.shift();
    m.cil = posun(m.pole, m.smer);
  }
  const narazi = jede.filter((m) => m.cil < 0 || zdi.has(m.cil) || jede.some((x) => x !== m && x.cil === m.cil));
  for (const m of jede) {
    if (narazi.includes(m)) { m.zije = false; continue; }
    m.stopa.push(m.pole);
    if (m.stopa.length > delka) m.stopa.shift();
    m.pole = m.cil;
  }
  return narazi;
}
