// ─────────────────────────────────────────────────────────────
//  Obrana království po síti: jak se stav mapy zabalí a rozbalí.
//
//  Server počítá hru, klient má stejný engine jen jako zrcadlo – sám
//  nic nesimuluje, dostane stav a vykreslí ho původní kresbou.
//
//  • Plný stav chodí při startu a po návratu do hry.
//  • Paket (10× za sekundu) nese všechny slizáky, ale z věží, pastí
//    a střel jen to, co se od minule změnilo. Pakety mají pořadové
//    číslo; když klientovi nějaké chybí, řekne si o plný stav.
//  • Střela a efekt chodí jednou, i s herním časem vzniku. Klient je
//    přehraje se stejným zpožděním jako slizáky, takže všechno sedí.
// ─────────────────────────────────────────────────────────────

const NAVZDY = 1e9;
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const cas = (t) => (t === Infinity ? NAVZDY : r2(t || 0));

const PRIZNAKY = ['camo', 'regrow', 'fort', 'armored', 'haste', 'bubble', 'flying', 'revealed',
  'frozen', 'stun', 'slow', 'burn', 'acid', 'shield', 'rage', 'burrow', 'prism', 'gold', 'dead'];
const BIT = Object.fromEntries(PRIZNAKY.map((n, i) => [n, 1 << i]));

// ── Server ───────────────────────────────────────────────────
function slizak(E, typy, e) {
  const t = E.G.time;
  let f = 0;
  for (const k of ['camo', 'regrow', 'fort', 'armored', 'haste', 'flying', 'revealed']) if (e[k]) f |= BIT[k];
  if (e.bubble > 0) f |= BIT.bubble;
  if (e.frozenUntil > t) f |= BIT.frozen;
  if (e.stunUntil > t) f |= BIT.stun;
  if (e.slowUntil > t) f |= BIT.slow;
  if (e.burn?.until > t) f |= BIT.burn;
  if (e.acid?.until > t) f |= BIT.acid;
  if (e.shieldUntil > t) f |= BIT.shield;
  if (e.rageUntil > t) f |= BIT.rage;
  if (e.burrowUntil > t) f |= BIT.burrow;
  if (e.prismUntil > t) f |= BIT.prism;
  if (e.goldMul > 1) f |= BIT.gold;
  const a = [e.id, typy[e.t], e.path, r1(e.d), f];
  if (e.def.boss) a.push(Math.ceil(e.hp), Math.round(e.maxHp), e.seal ? Math.ceil(e.seal.s * 100) : 0);
  else if (e.hp < e.maxHp) a.push(Math.max(1, Math.round(e.hp / e.maxHp * 100)));
  return a;
}
// Co se u věže mění jen občas. Porovnává se celé, takže do něj nesmí
// nic, co se hýbe pořád – natočení a poškození chodí zvlášť.
function vez(E, t) {
  const G = E.G, z = { id: t.id, type: t.type, x: r1(t.x), y: r1(t.y), up: t.up, owner: E.majitel(t), target: t.target, spent: Math.round(t.spent) };
  if (t.mode) z.mode = t.mode;
  if (t.follow) z.follow = 1;
  if (t.aim) z.aim = { x: r1(t.aim.x), y: r1(t.aim.y) };
  if (t.bank > 0) z.bank = Math.round(t.bank);
  if (t.cdUntil > G.time) z.cdUntil = cas(t.cdUntil);
  for (const k of ['stunUntil', 'beastUntil', 'hornUntil', 'ocUntil', 'barrageUntil', 'rainUntil']) if (t[k] > G.time) z[k] = cas(t[k]);
  if (t.ocUntil > G.time) z.ocMul = t.ocMul;
  if (t.ocPerm) z.ocPerm = r2(t.ocPerm);
  if (t.chillUntil > G.time) z.chill = 1;
  if (t.phoenix) z.phoenix = 1;
  if (t.gryf) z.let = t.gryf.mode;
  if (t.buff && t.buff.until > G.time) { const { from, until, ...b } = t.buff; z.buff = { ...b, until: cas(until) }; }
  return z;
}
function hrdina(h) {
  return { hid: h.hid, id: h.id, x: r1(h.x), y: r1(h.y), xp: Math.round(h.xp), level: h.level, target: h.target,
    ab: h.abilities.map((a) => cas(a.until)), castAt: cas(h.castAt), crit: h.critShots > 0 ? 1 : 0 };
}
const past = (p) => [p.id, p.kind, r1(p.x), r1(p.y), Math.ceil(p.hp), p.cap || 0, cas(p.until), p.src?.id || 0];
const orez = (a) => { while (a.length && a[a.length - 1] == null) a.pop(); return a; };
const cislo = (v, f = r1) => (v == null ? null : f(v));

function spolecne(E, typy) {
  const G = E.G;
  return {
    t: r2(G.time), v: G.wave, va: G.waveActive ? 1 : 0, pu: r2(G.pauseUntil), z: Math.max(0, Math.ceil(G.lives)),
    au: G.autoNext ? 1 : 0, od: cas(G.revealUntil), ho: cas(G.hornAll), pz: cas(G.blessUntil), ps: G.blessSpd || 0, sa: cas(G.sabotage?.until), ar: cas(G.archerRush),
    st: [G.stats.pops, G.stats.leaks, G.stats.wavesDone],
    e: G.enemies.map((e) => slizak(E, typy, e)),
    zo: G.zones.map((z) => [z.kind, r1(z.x), r1(z.y), r1(z.r), cas(z.until)]),
    sp: G.allies.map((a) => [a.path, r1(a.d), a.big ? 1 : 0]),
    sr: G.sentries.map((s) => [r1(s.x), r1(s.y), s.kind, r2(s.ang), cas(s.firedAt), s.src.id]),
    po: G.movers.map((m) => [m.kind, r1(m.x || 0), r1(m.y || 0), m.r || 0, cas(m.at), m.src.id]),
  };
}

export function novyOdesilac(E) {
  const typy = Object.fromEntries(Object.keys(E.EDEF).map((k, i) => [k, i]));
  let cisloPaketu = 0;
  const veze = new Map();      // id → JSON naposled poslaného stavu
  const natoceni = new Map();
  const pasti = new Map();
  const hraci = new Map();
  let prekazky = '', zniceno = 0;
  // Efekty z doby, kdy nikdo nebyl připojený, nikdo neuvidí – staré se zahodí.
  const vycisti = () => { E.G.nove = { projs: [], konce: [], fx: [], floats: [] }; };

  return {
    plny() {
      const G = E.G;
      return {
        plny: 1, n: cisloPaketu, mapa: G.map.id, obtiznost: G.diff, vln: G.vln, poradi: G.poradi, ...spolecne(E, typy),
        w: G.towers.map((t) => vez(E, t)),
        u: G.towers.map((t) => [t.id, r2(t.ang), cas(t.firedAt), ...(t.gryf ? [r1(t.gryf.x), r1(t.gryf.y), r2(t.gryf.ang)] : [])]),
        dm: G.towers.map((t) => [t.id, Math.round(t.dmgDone || 0)]),
        h: Object.fromEntries(G.poradi.map((u) => [u, { gold: Math.floor(G.hraci[u].gold), dluh: Math.ceil(G.hraci[u].debt || 0), sleva: G.hraci[u].nextUpgradeDiscount, hrdina: G.hraci[u].hero ? hrdina(G.hraci[u].hero) : null }])),
        hu: G.poradi.filter((u) => G.hraci[u].hero).map((u) => [u, r2(G.hraci[u].hero.ang), Math.round(G.hraci[u].hero.dmgDone || 0)]),
        pa: G.traps.map(past),
        pr: (G.map.obstacles || []).map((o, i) => (o.removed ? i : -1)).filter((i) => i >= 0),
      };
    },

    paket() {
      const G = E.G, p = { n: ++cisloPaketu, ...spolecne(E, typy) };
      // věže
      const w = [], u = [], zije = new Set();
      for (const t of G.towers) {
        zije.add(t.id);
        const z = vez(E, t), j = JSON.stringify(z);
        if (veze.get(t.id) !== j) { veze.set(t.id, j); w.push(z); }
        const n = [t.id, r2(t.ang), cas(t.firedAt), ...(t.gryf ? [r1(t.gryf.x), r1(t.gryf.y), r2(t.gryf.ang)] : [])], k = n.join();
        if (natoceni.get(t.id) !== k) { natoceni.set(t.id, k); u.push(n); }
      }
      const pryc = [...veze.keys()].filter((id) => !zije.has(id));
      for (const id of pryc) { veze.delete(id); natoceni.delete(id); }
      if (w.length) p.w = w;
      if (u.length) p.u = u;
      if (pryc.length) p.wp = pryc;
      if (G.time - zniceno >= 1 || G.time < zniceno) { zniceno = G.time; p.dm = G.towers.filter((t) => t.dmgDone).map((t) => [t.id, Math.round(t.dmgDone)]); }
      // hráči
      const h = {}, hu = [];
      for (const uid of G.poradi) {
        const x = G.hraci[uid], z = { gold: Math.floor(x.gold), dluh: Math.ceil(x.debt || 0), sleva: x.nextUpgradeDiscount, hrdina: x.hero ? hrdina(x.hero) : null };
        const j = JSON.stringify(z);
        if (hraci.get(uid) !== j) { hraci.set(uid, j); h[uid] = z; }
        if (x.hero) hu.push([uid, r2(x.hero.ang), Math.round(x.hero.dmgDone || 0)]);
      }
      if (Object.keys(h).length) p.h = h;
      if (hu.length) p.hu = hu;
      if (hraci.size !== G.poradi.length) { for (const k of hraci.keys()) if (!G.poradi.includes(k)) hraci.delete(k); p.poradi = G.poradi; }
      // pasti (klec se plní, proto se u ní hlídá i zbytek)
      const np = [], pz = new Set();
      for (const x of G.traps) {
        pz.add(x.id);
        const k = x.kind === 'cage' ? Math.ceil(x.hp) : 0;
        if (pasti.get(x.id) !== k) { pasti.set(x.id, k); np.push(past(x)); }
      }
      const pp = [...pasti.keys()].filter((id) => !pz.has(id));
      for (const id of pp) pasti.delete(id);
      if (np.length) p.pa = np;
      if (pp.length) p.pp = pp;
      const pr = (G.map.obstacles || []).map((o, i) => (o.removed ? i : -1)).filter((i) => i >= 0);
      if (pr.join() !== prekazky) { prekazky = pr.join(); p.pr = pr; }
      // jednorázovky
      const N = G.nove;
      if (N.projs.length) p.s = N.projs.map((s) => orez([s.id, s.kind, r1(s.x0 ?? s.x), r1(s.y0 ?? s.y), r2(s.ang0 ?? s.ang), Math.round(s.spd), Math.round(s.dist), r2(s.t0), (s.homing ? 1 : 0) | (s.lob ? 2 : 0) | (s.arc ? 4 : 0), s.tgt0 || null]));
      const konce = N.konce.filter((s) => s.trav < s.dist);   // kdo doletěl, tomu konec spočítá klient sám
      if (konce.length) p.k = konce.map((s) => [s.id, r2(s.tKonec)]);
      if (N.fx.length) p.f = N.fx.map((f) => orez([f.kind, r2(f.t0), f.dur, cislo(f.x), cislo(f.y), cislo(f.tx), cislo(f.ty), cislo(f.r), cislo(f.ang, r2), f.col ?? null]));
      if (N.floats.length) p.fl = N.floats.map((f) => [r1(f.x), r1(f.y), f.txt, f.col, r2(f.t0), f.komu]);
      vycisti();
      return p;
    },
  };
}

// ── Klient ───────────────────────────────────────────────────
export function novyPrijemce(E, plny) {
  const typy = Object.keys(E.EDEF);
  E.novaHra({ mapa: plny.mapa, obtiznost: plny.obtiznost, vln: plny.vln, hraci: plny.poradi, seed: 1 });
  const G = E.G;
  G.towers = []; G.enemies = []; G.projs = []; G.traps = [];
  let fronta = [];              // poslední pakety, mezi nimi se interpoluje
  let posledni = plny.n;
  const slizaci = new Map();
  const strely = new Map();
  let efekty = [], floats = [];

  const vezPodleId = (id) => G.towers.find((t) => t.id === id);
  function vezmiVez(z) {
    let t = vezPodleId(z.id);
    const nova = !t;
    if (nova) {
      t = { id: z.id, type: z.type, r: E.TDEF[z.type].base.radius_px || 20, up: [0, 0, 0], timers: {}, shots: 0, dmgDone: 0, ang: -Math.PI / 2, cd: 0, kmSpent: 0 };
      G.towers.push(t);
    }
    const jineUrovne = nova || t.up.join() !== z.up.join();
    Object.assign(t, { x: z.x, y: z.y, up: z.up.slice(), owner: z.owner, target: z.target, spent: z.spent, mode: z.mode || null, follow: !!z.follow, aim: z.aim || null, bank: z.bank || 0,
      stunUntil: z.stunUntil || 0, beastUntil: z.beastUntil || 0, hornUntil: z.hornUntil || 0, ocUntil: z.ocUntil || 0, ocMul: z.ocMul, ocPerm: z.ocPerm || 0,
      barrageUntil: z.barrageUntil || 0, rainUntil: z.rainUntil || 0, chillUntil: z.chill ? NAVZDY : 0, buff: z.buff || null });
    if (z.let) t.gryf = Object.assign(t.gryf || { x: t.x, y: t.y, ang: 0 }, { mode: z.let });
    t.phoenix = z.phoenix ? t.phoenix || { ang: 0, x: E.TW / 2, y: E.TH / 2 } : null;
    if (jineUrovne) E.recalcTower(t);
    t.cdUntil = z.cdUntil || 0;   // recalcTower ho u nové schopnosti nastavuje po svém
    G.auraDirty = true;
  }
  function vezmiHrace(uid, z) {
    const x = G.hraci[uid] || (G.hraci[uid] = { debt: 0 });
    x.gold = z.gold; x.debt = z.dluh; x.nextUpgradeDiscount = z.sleva;
    if (!z.hrdina) { x.hero = null; return; }
    const h = z.hrdina;
    if (!x.hero) x.hero = { hero: true, id: h.id, type: h.id, r: E.HDEF[h.id].base.radius_px || 20, level: 0, fx: {}, timers: {}, ang: -Math.PI / 2, dmgDone: 0, spent: E.HDEF[h.id].base.cost };
    const hr = x.hero, nova = hr.level !== h.level;
    Object.assign(hr, { hid: h.hid, owner: uid, x: h.x, y: h.y, xp: h.xp, level: h.level, target: h.target, castAt: h.castAt || undefined, critShots: h.crit });
    if (nova) E.recalcHero(hr);
    hr.abilities.forEach((a, i) => { a.until = h.ab[i] || 0; });
    G.auraDirty = true;
  }

  function zmeny(p) {
    if (p.poradi) { G.poradi = p.poradi.slice(); for (const u of Object.keys(G.hraci)) if (!G.poradi.includes(u)) delete G.hraci[u]; }
    for (const z of p.w || []) vezmiVez(z);
    if (p.wp) { G.towers = G.towers.filter((t) => !p.wp.includes(t.id)); G.auraDirty = true; }
    for (const [id, ang, fired, gx, gy, ga] of p.u || []) {
      const t = vezPodleId(id);
      if (!t) continue;
      t.ang = ang; t.firedAt = fired || undefined;
      if (gx != null) { t.gryf = t.gryf || { mode: 'circle' }; t.gryf.cil = { x: gx, y: gy, ang: ga }; if (t.gryf.x == null) Object.assign(t.gryf, t.gryf.cil); }
    }
    for (const [id, d] of p.dm || []) { const t = vezPodleId(id); if (t) t.dmgDone = d; }
    for (const [u, z] of Object.entries(p.h || {})) vezmiHrace(u, z);
    for (const [u, ang, d] of p.hu || []) { const h = G.hraci[u]?.hero; if (h) { h.ang = ang; h.dmgDone = d; } }
    if (p.pa || p.pp) {
      const m = new Map(G.traps.map((x) => [x.id, x]));
      for (const [id, kind, x, y, hp, cap, until, src] of p.pa || []) m.set(id, { id, kind, x, y, hp, cap, until, src: vezPodleId(src) });
      for (const id of p.pp || []) m.delete(id);
      G.traps = [...m.values()];
    }
    for (const i of p.pr || []) G.map.obstacles[i].removed = true;
    G.gameLives = p.z;
    G.lives = p.z; G.wave = p.v; G.waveActive = !!p.va; G.pauseUntil = p.pu; G.autoNext = !!p.au;
    G.revealUntil = p.od; G.hornAll = p.ho; G.blessUntil = p.pz; G.blessSpd = p.ps; G.archerRush = p.ar; G.sabotage = p.sa ? { until: p.sa, pct: 0.5 } : null;
    [G.stats.pops, G.stats.leaks, G.stats.wavesDone] = p.st;
    G.zones = p.zo.map(([kind, x, y, r, until]) => ({ kind, x, y, r, until }));
    G.allies = p.sp.map(([path, d, big]) => { const q = E.posAt(G.paths[path], d); return { path, d, big: !!big, x: q.x, y: q.y, ang: q.ang + Math.PI }; });
    G.sentries = p.sr.map(([x, y, kind, ang, fired, src]) => ({ x, y, kind, ang, firedAt: fired || undefined, src: vezPodleId(src) || { fx: {}, up: [0, 0, 0] } }));
    G.movers = p.po.map(([kind, x, y, r, at, src]) => ({ kind, x, y, r, at, src: vezPodleId(src) || { fx: {}, up: [0, 0, 0] } }));
    for (const [id, kind, x, y, ang, spd, dist, t0, f, tgt] of p.s || []) strely.set(id, { id, kind, x, y, x0: x, y0: y, ang, spd, dist, t0, trav: 0, homing: !!(f & 1), lob: !!(f & 2), arc: !!(f & 4), tgtId: tgt, konec: t0 + dist / spd });
    for (const [id, t] of p.k || []) { const s = strely.get(id); if (s) s.konec = Math.min(s.konec, t); }
    for (const [kind, t0, dur, x, y, tx, ty, r, ang, col] of p.f || []) efekty.push({ kind, t0, dur, x: x ?? undefined, y: y ?? undefined, tx: tx ?? undefined, ty: ty ?? undefined, r: r ?? undefined, ang: ang ?? undefined, col: col ?? undefined });
    for (const [x, y, txt, col, t0, komu] of p.fl || []) floats.push({ x, y, txt, col, t0, komu });
    fronta.push({ t: p.t, e: new Map(p.e.map((a) => [a[0], a])) });
    if (fronta.length > 12) fronta.shift();
  }

  // Slizák z tabulky: pole, která čte kresba.
  function oblec(a, d, t) {
    const [id, ti, path, , f] = a, typ = typy[ti], def = E.EDEF[typ];
    let e = slizaci.get(id);
    if (!e) { e = { id, wob: (id * 2.399) % 6.28, lastHit: 0, hist: [], origin: typ, hp: 0, maxHp: 0 }; slizaci.set(id, e); }
    const zap = (bit) => (f & bit ? t + 0.5 : 0);
    const maxHp = def.boss ? a[6] : def.hp * (f & BIT.fort ? 2 : 1), hp = def.boss ? a[5] : maxHp * (a[5] ?? 100) / 100;
    if (e.t === typ && hp < e.hp) e.lastHit = t;
    Object.assign(e, { t: typ, def, path, d, hp, maxHp, dead: false,
      camo: !!(f & BIT.camo), regrow: !!(f & BIT.regrow), fort: !!(f & BIT.fort), armored: !!(f & BIT.armored), haste: !!(f & BIT.haste), bubble: f & BIT.bubble ? 1 : 0, flying: !!(f & BIT.flying), revealed: !!(f & BIT.revealed),
      frozenUntil: zap(BIT.frozen), stunUntil: zap(BIT.stun), slowUntil: zap(BIT.slow), burn: f & BIT.burn ? { until: t + 0.5 } : null, acid: f & BIT.acid ? { until: t + 0.5 } : null,
      shieldUntil: zap(BIT.shield), rageUntil: zap(BIT.rage), burrowUntil: zap(BIT.burrow), prismUntil: zap(BIT.prism), goldMul: f & BIT.gold ? 2 : 1 });
    e.seal = def.boss && a[7] > 0 ? { s: a[7] / 100, n: def.seal.n } : null;
    const q = E.posAt(G.paths[path], d);
    e.x = q.x; e.y = q.y; e.ang = q.ang;
    return e;
  }

  zmeny(plny);
  G.time = plny.t;
  E.refreshAuras();

  return {
    get posledniCas() { return fronta[fronta.length - 1].t; },
    // Vrací false, když nějaký paket chybí a je potřeba plný stav.
    paket(p) {
      if (p.n <= posledni) return true;       // ten už máme (nebo je starší než plný stav)
      if (p.n !== posledni + 1) return false;
      posledni = p.n;
      zmeny(p);
      return true;
    },
    // Připraví G na vykreslení v herním čase `t`.
    snimek(t, dt) {
      G.time = t;
      while (fronta.length > 2 && fronta[1].t <= t) fronta.shift();
      const a = fronta[0], b = fronta[1] || a;
      const k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 1;
      const seznam = [];
      for (const [id, y] of b.e) {
        const x = a.e.get(id);
        if (x && x[2] === y[2]) seznam.push(oblec(k < 1 ? x : y, x[3] + (y[3] - x[3]) * k, t));
        else if (k >= 1) seznam.push(oblec(y, y[3], t));
        else if (y[3] < 30) seznam.push(oblec(y, y[3], t));   // právě vylézá z jeskyně
      }
      if (k < 1) for (const [id, x] of a.e) if (!b.e.has(id)) seznam.push(oblec(x, x[3], t));
      G.enemies = seznam;
      if (slizaci.size > seznam.length + 200) { const zije = new Set(seznam.map((e) => e.id)); for (const id of slizaci.keys()) if (!zije.has(id)) slizaci.delete(id); }

      const videt = [];
      for (const s of strely.values()) {
        if (t < s.t0) continue;
        if (t >= s.konec) { strely.delete(s.id); continue; }
        if (s.homing) {
          const c = slizaci.get(s.tgtId);
          if (c && seznam.includes(c)) s.ang = Math.atan2(c.y - s.y, c.x - s.x);
          const krok = s.spd * Math.min(dt, t - s.t0);
          s.x += Math.cos(s.ang) * krok; s.y += Math.sin(s.ang) * krok;
        } else { const l = (t - s.t0) * s.spd; s.x = s.x0 + Math.cos(s.ang) * l; s.y = s.y0 + Math.sin(s.ang) * l; }
        s.trav = (t - s.t0) * s.spd;
        videt.push(s);
      }
      G.projs = videt;
      efekty = efekty.filter((f) => t - f.t0 < f.dur);
      G.fx = efekty.filter((f) => t >= f.t0);
      floats = floats.filter((f) => t - f.t0 < 1.2);
      G.floats = floats.filter((f) => t >= f.t0);
      for (const w of G.towers) {
        if (w.gryf?.cil) { const g = w.gryf, c = Math.min(1, dt * 10); g.x += (g.cil.x - g.x) * c; g.y += (g.cil.y - g.y) * c; g.ang = g.cil.ang; }
        if (w.phoenix) { const f = w.phoenix; f.ang = t * 1.4; f.x = E.TW / 2 + Math.cos(f.ang) * 320; f.y = E.TH / 2 + Math.sin(f.ang * 1.3) * 220; }
      }
      if (G.auraDirty) E.refreshAuras();
      return G;
    },
  };
}
