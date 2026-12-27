// ─────────────────────────────────────────────────────────────
//  Prší – pravidla podle předlohy ze starého hubu.
//
//  32 karet, každý dostane čtyři. Sedmička přidává dvě karty trestu
//  a dá se přebít další sedmičkou, na eso se stojí (nebo se přebije
//  esem), svršek mění barvu. Líznutím tah končí.
// ─────────────────────────────────────────────────────────────
export const BARVY = ['H', 'B', 'L', 'A'];
export const HODNOTY = ['7', '8', '9', '10', 'Sp', 'Sv', 'K', 'E'];
export const BARVA_NAZEV = { H: 'Srdce', B: 'Kule', L: 'Listy', A: 'Žaludy' };
export const HODNOTA_NAZEV = {
  7: 'sedmička', 8: 'osmička', 9: 'devítka', 10: 'desítka',
  Sp: 'spodek', Sv: 'svršek', K: 'král', E: 'eso',
};
export const KARET_NA_ZACATKU = 4;

export const novyBalicek = () => BARVY.flatMap((s) => HODNOTY.map((r) => ({ s, r })));

export function novaHra(hracu, rng) {
  let balicek = rng.shuffle(novyBalicek());
  // Začínat trestem nebo svrškem nejde.
  const prvni = balicek.findIndex((k) => !['7', 'Sv', 'E'].includes(k.r));
  const odhoz = balicek.splice(prvni, 1);
  const ruce = Array.from({ length: hracu }, () => balicek.splice(0, KARET_NA_ZACATKU));
  return {
    ruce, balicek, odhoz, barva: odhoz[0].s, trest: 0, eso: false,
    naTahu: rng.int(0, hracu - 1), pryc: Array(hracu).fill(false), vitez: null,
  };
}

export const vrch = (s) => s.odhoz[s.odhoz.length - 1];

export function lzeHrat(s, k) {
  if (s.eso) return k.r === 'E';
  if (s.trest) return k.r === '7';
  return k.r === 'Sv' || k.s === s.barva || k.r === vrch(s).r;
}
export const moznosti = (s) => s.ruce[s.naTahu].flatMap((k, i) => (lzeHrat(s, k) ? [i] : []));

export function dalsi(s, od = s.naTahu) {
  let i = od;
  do { i = (i + 1) % s.ruce.length; } while (s.pryc[i] && i !== od);
  return i;
}

export function zahraj(s, idx, barva) {
  const k = s.ruce[s.naTahu][idx];
  if (!k || !lzeHrat(s, k)) return null;
  if (k.r === 'Sv' && !BARVY.includes(barva)) return null;
  s.ruce[s.naTahu].splice(idx, 1);
  s.odhoz.push(k);
  s.barva = k.r === 'Sv' ? barva : k.s;
  if (k.r === '7') s.trest += 2;
  s.eso = k.r === 'E';
  if (!s.ruce[s.naTahu].length) s.vitez = s.naTahu;
  else s.naTahu = dalsi(s);
  return k;
}

// Líže se jedna karta, nebo celý trest. Vrací, kolik jich opravdu bylo.
export function lizni(s, rng) {
  if (s.eso) return null;
  let n = 0;
  for (let i = s.trest || 1; i > 0; i--) {
    if (!s.balicek.length && s.odhoz.length > 1) {
      const horni = s.odhoz.pop();
      s.balicek = rng.shuffle(s.odhoz);
      s.odhoz = [horni];
    }
    if (!s.balicek.length) break;
    s.ruce[s.naTahu].push(s.balicek.pop());
    n++;
  }
  s.trest = 0;
  s.naTahu = dalsi(s);
  return n;
}

export function stuj(s) {
  if (!s.eso) return false;
  s.eso = false;
  s.naTahu = dalsi(s);
  return true;
}

// Kdo odejde, vrátí karty do balíčku. Hrál-li zrovna, jeho trest padá.
export function odejdi(s, h, rng) {
  if (s.pryc[h] || s.vitez !== null) return;
  s.pryc[h] = true;
  s.balicek = rng.shuffle([...s.balicek, ...s.ruce[h]]);
  s.ruce[h] = [];
  if (s.naTahu === h) { s.trest = 0; s.eso = false; s.naTahu = dalsi(s, h); }
  const zbyli = s.pryc.flatMap((p, i) => (p ? [] : [i]));
  if (zbyli.length === 1) s.vitez = zbyli[0];
}
