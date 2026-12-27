// ─────────────────────────────────────────────────────────────
//  Bot do Obrany království.
//
//  Jede podle stavebního plánu: seznam kroků „postav“ a „vylepši na“,
//  na každý si našetří. Místo hledá podle toho, na jak dlouhý kus cesty
//  věž dosáhne. Hraje přes stejné příkazy jako člověk (`E.prikaz`),
//  takže nemůže nic, co by nemohl on.
// ─────────────────────────────────────────────────────────────

// Krok: [značka, typ] postaví věž, [značka, [a, b, c]] ji vylepší.
const PLANY = [
  [['l', 'kralovsky_lucistnik'], ['c', 'cepova_vez'], ['hrdina', 'lovec_bedrich'], ['l', [0, 0, 2]], ['c', [2, 0, 0]], ['k', 'oblehaci_katapult'],
    ['m', 'oblehaci_mozdir'], ['m', [0, 0, 2]], ['c', [2, 3, 0]], ['k', [0, 2, 0]], ['m', [0, 2, 3]], ['l', [0, 2, 3]], ['a', 'arkanni_carodej'], ['a', [3, 2, 0]],
    ['k', [0, 3, 2]], ['l', [0, 2, 4]], ['a', [4, 2, 0]], ['c', [2, 4, 0]], ['k', [0, 4, 2]], ['m', [0, 2, 4]], ['l', [0, 2, 5]], ['c', [2, 5, 0]], ['m', [0, 2, 5]]],
  [['l', 'kralovsky_lucistnik'], ['z', 'stinovy_zved'], ['hrdina', 'carodejka_radka'], ['l', [2, 0, 0]], ['z', [2, 0, 0]], ['m', 'oblehaci_mozdir'], ['l', [3, 0, 0]],
    ['m', [0, 0, 2]], ['c', 'cepova_vez'], ['c', [2, 2, 0]], ['m', [0, 2, 3]], ['o', 'orli_ostrostrelec'], ['l', [4, 2, 0]], ['o', [0, 1, 3]], ['c', [3, 2, 0]],
    ['k', 'oblehaci_katapult'], ['k', [0, 3, 0]], ['c', [4, 2, 0]], ['o', [2, 0, 4]], ['m', [0, 2, 4]], ['k', [0, 4, 2]], ['l', [5, 2, 0]], ['c', [5, 2, 0]], ['m', [0, 2, 5]]],
  [['l', 'kralovsky_lucistnik'], ['t', 'trpaslici_inzenyr'], ['hrdina', 'kronikar_oskar'], ['l', [0, 0, 2]], ['t', [0, 0, 2]], ['d', 'zlaty_dul'], ['m', 'oblehaci_mozdir'],
    ['m', [0, 0, 2]], ['d', [2, 0, 0]], ['t', [0, 2, 3]], ['m', [0, 2, 3]], ['a', 'arkanni_carodej'], ['a', [2, 3, 0]], ['d', [2, 0, 3]], ['l', [0, 2, 3]],
    ['k', 'oblehaci_katapult'], ['k', [0, 3, 2]], ['g', 'gryfi_jezdec'], ['g', [2, 0, 4]], ['l', [0, 2, 4]], ['k', [0, 4, 2]], ['m', [0, 2, 4]], ['a', [2, 4, 0]], ['l', [0, 2, 5]], ['g', [2, 0, 5]]],
];
// rezerva: kolik peněz nad cenu chce mít, než utratí; mista: z kolika nejlepších míst vybírá;
// chyba: jak často na kole nic nekoupí; schopnosti: používá je?
const UROVNE = {
  easy: { rezerva: 1.5, mista: 60, chyba: 0.6, schopnosti: false },
  normal: { rezerva: 1.1, mista: 14, chyba: 0.25, schopnosti: true },
  hard: { rezerva: 1, mista: 3, chyba: 0, schopnosti: true },
};

function bodyCesty(E) {
  const body = [];
  for (const p of E.G.paths) for (let d = 0; d < p.len; d += 24) body.push(E.posAt(p, d));
  return body;
}

function najdiMisto(E, typ, mem, u, rng) {
  const def = E.TDEF[typ] || E.HDEF[typ];
  const dosah = typ === 'zlaty_dul' ? 0 : Math.min(230, def.base.range_px || 150);
  mem.body = mem.body || bodyCesty(E);
  const mista = [];
  for (let i = 0; i < 260; i++) {
    const x = 24 + rng() * (E.TW - 48), y = 24 + rng() * (E.TH - 48);
    if (E.placeProblem(typ, x, y)) continue;
    let n = 0;
    for (const q of mem.body) if ((q.x - x) ** 2 + (q.y - y) ** 2 < dosah * dosah) n++;
    mista.push({ x, y, n: dosah ? n : -mem.body.filter((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < 150 * 150).length });
  }
  if (!mista.length) return null;
  mista.sort((a, b) => b.n - a.n);
  return mista[Math.floor(rng() * Math.min(u.mista, mista.length))];
}

export function novaPamet(rng, plan) {
  return { plan: PLANY[plan ?? Math.floor(rng() * PLANY.length)], krok: 0, veze: {} };
}

// Jedno rozhodnutí. `sporny` = hraje za člověka, který jen odběhl:
// spouští vlny a schopnosti, ale jeho peníze neutrácí.
export function botTah(E, uid, mem, uroven, rng, sporny = false) {
  const G = E.G, u = UROVNE[uroven] || UROVNE.normal;
  if (G.over) return;
  if (u.schopnosti && G.enemies.length > 4) {
    for (const t of G.towers) if (t.ability && t.owner === uid && t.cdUntil <= G.time) E.prikaz(uid, { a: 'schopnost', id: t.id });
    const h = G.hraci[uid]?.hero;
    h?.abilities.forEach((a, i) => { if (a.until <= G.time) E.prikaz(uid, { a: 'hrdinaSchopnost', i }); });
  }
  if (sporny || rng() < u.chyba) return;

  for (const t of G.towers) if (t.owner === uid) {
    if (t.fx.allow_auto_follow_target && !t.follow) E.prikaz(uid, { a: 'sleduj', id: t.id });
    if (t.bank > 1500) E.prikaz(uid, { a: 'banka', id: t.id });
  }

  const zlato = () => G.hraci[uid].gold;
  for (let i = 0; i < 6 && mem.krok < mem.plan.length; i++) {
    const [znacka, co] = mem.plan[mem.krok];
    if (typeof co === 'string') {
      const cena = E.HDEF[co] ? E.heroCost(co) : E.towerCost(co, -999, -999);
      if (zlato() < cena * u.rezerva) return;
      const m = najdiMisto(E, co, mem, u, rng);
      const proc = m ? E.prikaz(uid, { a: 'postav', typ: co, x: m.x, y: m.y }) : 'není místo';
      if (!proc && !E.HDEF[co]) mem.veze[znacka] = G.towers[G.towers.length - 1].id;
      mem.krok++;
      continue;
    }
    const t = G.towers.find((x) => x.id === mem.veze[znacka]);
    // vedlejší větev napřed: její první dvě úrovně jsou levné
    const kam = t ? [0, 1, 2].filter((p) => t.up[p] < co[p] && E.canUpgradePath(t, p).ok).sort((a, b) => t.up[a] - t.up[b]) : [];
    if (!kam.length) { mem.krok++; continue; }
    const c = E.jako(uid, () => E.upgradeCost(t, kam[0]));
    if (zlato() < c.gold * u.rezerva) return;
    if (E.prikaz(uid, { a: 'vylepsi', id: t.id, p: kam[0] })) return;
  }
  // Plán hotový: další peníze jdou do čehokoliv, co jde ještě vylepšit.
  if (mem.krok >= mem.plan.length) {
    let nej = null;
    for (const t of G.towers) if (t.owner === uid) for (const p of [0, 1, 2]) {
      if (!E.canUpgradePath(t, p).ok) continue;
      const c = E.jako(uid, () => E.upgradeCost(t, p));
      if (!nej || c.gold < nej.gold) nej = { gold: c.gold, id: t.id, p };
    }
    if (nej && zlato() >= nej.gold) E.prikaz(uid, { a: 'vylepsi', id: nej.id, p: nej.p });
    else if (!nej) { mem.krok = 0; mem.veze = {}; }   // nic k vylepšení: postav další sadu
  }
}
