// ─────────────────────────────────────────────────────────────
//  Dáma – pravidla podle předlohy ze starého hubu.
//
//  Kámen táhne i skáče jen dopředu, dáma libovolně daleko. Skákat se
//  musí, a dokud ten samý kámen může, skáče dál. Proměnou tah končí.
//
//  Předloha neznala dvě situace a hra v nich uvázla: hráč bez tahu
//  teď prohrává a tři stejné pozice nebo 30 tichých tahů každého
//  (jen dámami a bez braní) jsou remíza.
//
//  Kladná čísla má bílý (táhne nahoru), záporná černý. 2 = dáma.
// ─────────────────────────────────────────────────────────────
export const TICHO_MAX = 60;

export function novaHra() {
  const pole = Array(64).fill(0);
  for (let i = 0; i < 64; i++) {
    const r = i >> 3;
    if ((r + i % 8) % 2) pole[i] = r < 3 ? -1 : r > 4 ? 1 : 0;
  }
  return { pole, naTahu: 1, skok: null, ticho: 0, tah: 1, videno: {}, konec: null };
}

const SMERY = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

export function tahyKamene(pole, od) {
  const v = pole[od], out = [];
  if (!v) return out;
  const x0 = od % 8, y0 = od >> 3, dama = Math.abs(v) === 2;
  for (const [dx, dy] of SMERY) {
    if (!dama && dy !== (v > 0 ? -1 : 1)) continue;
    let pres = null;
    for (let k = 1; k <= (dama ? 7 : 2); k++) {
      const x = x0 + dx * k, y = y0 + dy * k;
      if (x < 0 || x > 7 || y < 0 || y > 7) break;
      const na = y * 8 + x;
      if (!pole[na]) {
        if (pres !== null) out.push({ od, na, pres });
        else if (dama || k === 1) out.push({ od, na, pres: null });
        else break;                       // kámen přes prázdné pole neskáče
      } else if (pres === null && pole[na] * v < 0) pres = na;
      else break;
    }
  }
  return out;
}

export function tahy(s) {
  const out = [];
  let skace = false;
  for (let i = 0; i < 64; i++) {
    if (s.pole[i] * s.naTahu <= 0 || (s.skok !== null && s.skok !== i)) continue;
    for (const t of tahyKamene(s.pole, i)) {
      if (t.pres !== null) skace = true;
      out.push(t);
    }
  }
  return skace ? out.filter((t) => t.pres !== null) : out;
}

// Samotný posun bez hlídání remíz – používá ho i bot při propočtu.
export function posun(s, t) {
  const pole = s.pole.slice(), v = pole[t.od], y = t.na >> 3;
  pole[t.od] = 0;
  if (t.pres !== null) pole[t.pres] = 0;
  const promena = Math.abs(v) === 1 && y === (v > 0 ? 0 : 7);
  pole[t.na] = promena ? v * 2 : v;
  const dal = t.pres !== null && !promena && tahyKamene(pole, t.na).some((x) => x.pres !== null);
  return { pole, naTahu: dal ? s.naTahu : -s.naTahu, skok: dal ? t.na : null };
}

export function proved(s, t) {
  const n = { ...s, ...posun(s, t), videno: { ...s.videno } };
  n.ticho = t.pres !== null || Math.abs(s.pole[t.od]) === 1 ? 0 : s.ticho + 1;
  if (n.naTahu !== s.naTahu) {
    if (n.naTahu === 1) n.tah++;
    if (!n.ticho) n.videno = {};          // braní ani tah kamenem nejde vzít zpátky
    const klic = `${n.naTahu}${n.pole.join('')}`;
    n.videno[klic] = (n.videno[klic] || 0) + 1;
    if (!tahy(n).length) n.konec = { vitez: s.naTahu, duvod: n.pole.some((v) => v * n.naTahu > 0) ? 'Soupeř nemá kam táhnout.' : 'Soupeři nezbyl žádný kámen.' };
    else if (n.videno[klic] >= 3) n.konec = { vitez: 0, duvod: 'Remíza, třikrát stejná pozice.' };
    else if (n.ticho >= TICHO_MAX) n.konec = { vitez: 0, duvod: 'Remíza, 30 tahů bez braní.' };
  }
  return n;
}
