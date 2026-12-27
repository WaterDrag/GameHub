// ─────────────────────────────────────────────────────────────
//  Labyrinth – pravidla podle předlohy ze starého hubu.
//
//  Deska 7×7. V tahu se nejdřív volný dílek zatlačí do sudé řady
//  (na opačném konci jeden vypadne), pak se figurka projde chodbami.
//  Sbírají se poklady v daném pořadí a po posledním se jde domů.
// ─────────────────────────────────────────────────────────────
export const N = 7;
export const POSUVNE = [1, 3, 5];
export const DOMA = [0, 6, 42, 48];
export const BARVY = ['#d9b445', '#4aa765', '#5b8be0', '#d05252'];
export const POKLADY = ['🗝️', '💎', '🕯️', '📜', '🌿', '🦋', '🍄', '🦉', '🌙', '⚗️', '🗡️', '🏺',
  '🔮', '🌺', '💀', '🐉', '🌟', '🎭', '🪄', '🧿', '🦚', '🎪', '🔱', '🪬'];

// Otevřené strany: sever, východ, jih, západ.
const ZAKLAD = { L: [1, 1, 0, 0], T: [1, 1, 0, 1], I: [1, 0, 1, 0] };
export const otevreno = (d) => [0, 1, 2, 3].map((s) => ZAKLAD[d.typ][(s - d.rot + 4) % 4]);

const PEVNE = {
  0: ['L', 1], 6: ['L', 2], 42: ['L', 0], 48: ['L', 3],
  14: ['T', 1], 28: ['T', 1], 2: ['T', 2], 16: ['T', 1], 30: ['T', 0], 44: ['T', 0],
  4: ['T', 2], 18: ['T', 2], 32: ['T', 3], 46: ['T', 0], 20: ['T', 3], 34: ['T', 3],
};

export function novaHra(hracu, rng, cilu = 0) {
  const naHrace = Math.min(cilu || 24, Math.floor(24 / hracu));
  const poklady = rng.shuffle(POKLADY.map((_, i) => i));
  const volne = rng.shuffle([...Array(12).fill('L'), ...Array(11).fill('T'), ...Array(11).fill('I')]);
  // Všech 24 pokladů leží na dílcích, i když jich zrovna část nikdo nehledá.
  const mista = rng.shuffle([...poklady, ...Array(46 - 24).fill(null)]);
  const deska = Array.from({ length: N * N }, (_, i) => {
    const p = PEVNE[i];
    return p ? { typ: p[0], rot: p[1], pevny: true, poklad: DOMA.includes(i) ? null : mista.pop() }
      : { typ: volne.pop(), rot: rng.int(0, 3), poklad: mista.pop() };
  });
  return {
    deska, volny: { typ: volne.pop(), rot: 0, poklad: mista.pop() },
    figurky: DOMA.slice(0, hracu),
    cile: Array.from({ length: hracu }, (_, h) => poklady.slice(h * naHrace, (h + 1) * naHrace)),
    mam: Array(hracu).fill(0), pryc: Array(hracu).fill(false),
    naTahu: 0, faze: 'zatlac', posledni: null, vitez: null,
  };
}

export const cil = (s, h) => s.cile[h][s.mam[h]] ?? null;     // null = jde domů

const SMERY = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export function dosah(deska, od) {
  const videno = new Set([od]);
  for (const p of videno) {
    const o = otevreno(deska[p]);
    SMERY.forEach(([dx, dy], s) => {
      const x = p % N + dx, y = Math.floor(p / N) + dy, n = y * N + x;
      if (o[s] && x >= 0 && x < N && y >= 0 && y < N && otevreno(deska[n])[(s + 2) % 4]) videno.add(n);
    });
  }
  return videno;
}

// Řada se popisuje osou, pořadím a směrem (+1 = doprava / dolů).
export const lzeZatlacit = (s, { osa, i, smer }) => (osa === 'r' || osa === 's')
  && POSUVNE.includes(i) && (smer === 1 || smer === -1)
  && !(s.posledni && s.posledni.osa === osa && s.posledni.i === i && s.posledni.smer === -smer);

export function zatlac(s, { osa, i, smer, rot }) {
  const rada = Array.from({ length: N }, (_, k) => (osa === 'r' ? i * N + k : k * N + i));
  if (smer === -1) rada.reverse();
  const deska = s.deska.slice(), volny = s.deska[rada[N - 1]];
  for (let k = N - 1; k > 0; k--) deska[rada[k]] = s.deska[rada[k - 1]];
  deska[rada[0]] = { ...s.volny, rot };
  // Kdo z desky vypadne, objeví se na právě vloženém dílku.
  const figurky = s.figurky.map((p) => { const k = rada.indexOf(p); return k < 0 ? p : rada[(k + 1) % N]; });
  return { ...s, deska, volny, figurky, faze: 'jdi', posledni: { osa, i, smer } };
}

export function dalsi(s) {
  let h = s.naTahu;
  do { h = (h + 1) % s.figurky.length; } while (s.pryc[h] && h !== s.naTahu);
  return h;
}

// Vrací sebraný poklad, nebo null.
export function jdi(s, kam) {
  const h = s.naTahu, hledam = cil(s, h);
  s.figurky[h] = kam;
  if (hledam === null && kam === DOMA[h]) { s.vitez = h; return null; }
  const sebral = hledam !== null && s.deska[kam].poklad === hledam;
  if (sebral) s.mam[h]++;
  s.faze = 'zatlac';
  s.naTahu = dalsi(s);
  return sebral ? hledam : null;
}
