/* ═══ tools/obrana/pravidla.js — čím se Obrana v GameHubu liší od StudyBoardu ═══
   Tenhle kus vkládá `tools/prevod-obrany.mjs` na konec továrny enginu,
   takže vidí všechny jeho funkce a smí je přepsat. Sám o sobě nejde spustit.

   • žádné svitky ani krystaly: platí se jen zlaťáky
   • pečeť bosse je štít, který praská poškozením a schopnostmi
   • každý hráč má svoje zlaťáky, hrdinu a věže; životy jsou společné  */

const VSICHNI = '*';   // kontext „patří to všem“ (odměny za slizáky a vlny)
// Podíl je na hráče. Od tří hráčů se dohromady rozdá víc než 1: peníze
// rozdělené do víc peněženek se k drahým vylepšením dostanou později
// (se StudyBoardovými 0,25 padala čtveřice botů už v 10. vlně).
const HRACI = {
  1: { zlato: 650, slizaku: 1, boss: 1, podil: 1 },
  2: { zlato: 450, slizaku: 1.25, boss: 1.4, podil: 0.5 },
  3: { zlato: 425, slizaku: 1.4, boss: 1.7, podil: 0.4 },
  4: { zlato: 400, slizaku: 1.6, boss: 2, podil: 0.35 },
};
const PENEZENKA = ['gold', 'hero', 'heroId', 'debt', 'nextUpgradeDiscount'];
const PECET_DIL = 0.3;        // celá pečeť vydrží 30 % životů bosse
const SVETLICE = { cena: 250, trva: 15 };
const PRESUN_HRDINY = 250;

/* ── Nová hra ──────────────────────────────────────────────────── */
function novaHra({ mapa, obtiznost, vln, hraci, seed }) {
  newGame(mapa, null, obtiznost);
  G.rng = tdRng(seed);
  G.vln = vln || 0;            // 0 = bez konce
  G.dil = HRACI[Math.min(4, Math.max(1, hraci.length))];
  // Těžká se ve StudyBoardu lišila skoro jen životy hradu.
  G.bossHpMul = G.dil.boss * (obtiznost === 'hard' ? 1.2 : 1);
  if (obtiznost === 'hard') G.cfg = { speed: 1.08 };
  G.konec = null;
  G.dalsiId = 0;
  // co se od posledního paketu stalo (čte sit.js)
  G.nove = { projs: [], konce: [], fx: [], floats: [] };
  G.kdo = VSICHNI;
  G.hraci = {};
  G.poradi = hraci.slice();
  for (const u of hraci) G.hraci[u] = { gold: G.dil.zlato, hero: null, heroId: null, debt: 0, nextUpgradeDiscount: null, vydelal: 0 };
  const kdo = () => G.hraci[G.kdo] || G.hraci[G.poradi[0]];
  for (const f of PENEZENKA) Object.defineProperty(G, f, { configurable: true, enumerable: false, get: () => kdo()[f], set: (v) => { kdo()[f] = v; } });
  // Radčin „náboj“ jede v enginu přes G.km. Místo krystalů roste s ubráněnými vlnami.
  Object.defineProperty(G, 'km', { configurable: true, enumerable: false, get: () => Math.min(10, Math.floor(G.stats.wavesDone / 4)), set() {} });
  G.onLose = () => { G.konec = { vyhra: false, vlna: G.wave }; };
  G.onWin = () => { G.konec = { vyhra: true, vlna: G.wave }; G.over = true; };
  return G;
}
function jako(uid, fn) {
  const pred = G.kdo;
  G.kdo = uid;
  try { return fn(); } finally { G.kdo = pred; }
}
const majitel = (t) => (t.owner && G.hraci[t.owner] ? t.owner : VSICHNI);

/* ── Přepsané funkce enginu ────────────────────────────────────── */
const puvodni = { addGold, addHeroXp, step, updateTower, placeTower, startWave, hitEnemy, shoot, updateProjs, addTrap, mineIncome };

winWave = function () { return G.vln || Infinity; };
allHeroes = function () { return G.poradi.map((u) => G.hraci[u].hero).filter(Boolean); };

addGold = function (n, zaSlizaka) {
  if (!(n > 0)) return;
  if (!zaSlizaka && G.kdo !== VSICHNI) {
    G.hraci[G.kdo].gold += n; G.hraci[G.kdo].vydelal += n; G.stats.earned += n;
    return;
  }
  for (const u of G.poradi) { const h = G.hraci[u]; h.gold += n * G.dil.podil; h.vydelal += n * G.dil.podil; }
  G.stats.earned += n;
  if (zaSlizaka) G.stats.popGold += n;
};
addHeroXp = function (n) {
  if (G.kdo !== VSICHNI) return puvodni.addHeroXp(n);
  for (const u of G.poradi) if (G.hraci[u].hero) jako(u, () => puvodni.addHeroXp(n));
};
step = function (dt) { G.kdo = VSICHNI; puvodni.step(dt); };
// Co věž vydělá sama (olovo na zlato, schopnosti), dostane její majitel.
updateTower = function (t, dt) { jako(majitel(t), () => puvodni.updateTower(t, dt)); };
mineIncome = function (t) { return jako(majitel(t), () => puvodni.mineIncome(t)); };
placeTower = function (type, x, y) {
  const proc = puvodni.placeTower(type, x, y);
  if (!proc) G.towers[G.towers.length - 1].owner = G.kdo;
  return proc;
};
payMines = function (cast) {
  for (const t of G.towers) {
    if (t.type !== 'zlaty_dul' || t.fx.bank_mode) continue;
    const splatne = mineIncome(t) * cast - (t.paid || 0);
    if (splatne < 1) continue;
    jako(majitel(t), () => {
      const g = splat(splatne);
      t.paid = (t.paid || 0) + splatne;
      addGold(g);
      floatText(t.x, t.y - 22, '+' + Math.round(g), '#facc15');
    });
  }
};
// Víc hráčů = víc slizáků; přidaní jdou hned za svým vzorem. Násobek
// nabíhá do 15. vlny: na začátku má každý jen zlomek peněz sólo hráče.
startWave = function () {
  const pred = G.wave;
  puvodni.startWave();
  if (G.wave === pred || G.dil.slizaku === 1) return;
  const zaklad = G.schedule.slice(), navic = Math.round(zaklad.length * (G.dil.slizaku - 1) * Math.min(1, G.wave / 15));
  for (let i = 0; i < navic; i++) {
    const s = zaklad[Math.floor(i * zaklad.length / navic)];
    G.schedule.push({ ...s, at: s.at + 0.18, path: (s.path + 1) % G.paths.length });
  }
  G.schedule.sort((a, b) => a.at - b.at || a.path - b.path);
};

/* ── Konec vlny: místo svitků rostou odměny samy ───────────────── */
const OSKAR_VLNA = (L) => (L >= 18 ? 300 : L >= 12 ? 150 : L >= 6 ? 80 : L >= 2 ? 40 : 0);
const OSKAR_PROCENTA = (L) => (L >= 20 ? 1 : L >= 8 ? 0.5 : 0.3);
function zivotyNavic(n) { G.lives = Math.min(livesCap(), G.lives + n); }
waveRewards = function (w) {
  const odmena = w <= TD.waves.length ? TD.waves[w - 1].gold : TD.waves[TD.waves.length - 1].gold;
  xWaveEnd();
  for (const t of G.towers) jako(majitel(t), () => {
    const fx = t.fx;
    if (t.type === 'zlaty_dul' && fx.bank_mode) t.bank = Math.min(fx.bank_capacity || 7500, ((t.bank || 0) + mineIncome(t)) * (1 + (fx.compound_interest_per_wave_pct || 0.15)));
    if (fx.lives_generated_per_wave) zivotyNavic(fx.lives_generated_per_wave);
    let g = fx.base_income_per_wave || 0;
    if (fx.buff_water_towers_income) g += fx.buff_water_towers_income * G.towers.filter((o) => o.type === 'ricni_galera').length;
    if (fx.odmena_za_vlnu_pct) g += odmena * G.dil.podil * fx.odmena_za_vlnu_pct;
    if (fx.zlato_za_vlnu) g += fx.zlato_za_vlnu;
    if (g) { addGold(g); floatText(t.x, t.y - 22, '+' + Math.round(g), '#facc15'); }
  });
  for (const u of G.poradi) jako(u, () => {
    const h = G.hero;
    if (!h) return;
    addHeroXp(TD.econ.hrdina_xp.zaklad + TD.econ.hrdina_xp.za_vlnu * w);
    if (h.id !== 'kronikar_oskar') return;
    const L = h.level;
    let g = OSKAR_VLNA(L) + odmena * G.dil.podil * OSKAR_PROCENTA(L);
    if (L >= 15 && w % 5 === 0) g += 500;
    addGold(g); floatText(h.x, h.y - 26, '+' + Math.round(g), '#facc15');
    if (L >= 6) zivotyNavic(L >= 18 ? 5 : 2);
  });
  G.stats.wavesDone = w;
};

/* ── Pečeť bosse praská poškozením ─────────────────────────────── */
//  Drží jako dřív 75 % poškození, ale rány, které pohltila, ji lámou.
//  Dokud drží, klesá i sama – kdo nemá dost síly, aspoň se dočká.
const dilku = (s) => Math.ceil(s.s * s.n - 1e-6);
hitEnemy = function (e, dmg, type, o) {
  const s = e.seal && e.seal.s > 0 ? e.seal : null;
  if (!s) return puvodni.hitEnemy(e, dmg, type, o);
  const hp = e.hp, pred = dilku(s);
  const ok = puvodni.hitEnemy(e, dmg, type, o);
  const rana = hp - e.hp;
  if (rana > 0 && !e.dead) {
    s.s = Math.max(0, s.s - rana / (1 - e.def.seal.red) / (e.maxHp * PECET_DIL));
    if (dilku(s) < pred) addFx({ kind: 'sealbreak', x: e.x, y: e.y, r: e.def.r, dur: 0.6 });
  }
  return ok;
};

/* ── Hrdinové: pasivky podle času místo podle odpovědí ─────────── */
const PASIVKA_S = 12;
heroTick = function (dt) {
  for (const u of G.poradi) {
    const h = G.hraci[u].hero;
    if (!h) continue;
    jako(u, () => {
      if (G.waveActive && h.id !== 'carodejka_radka' && G.time >= (h.pasivniAt || 0)) pasivkaHrdiny(h);
      updateHero(dt);
    });
  }
};
function pasivkaHrdiny(h) {
  if (h.id === 'lovec_bedrich') {
    h.pasivniAt = G.time + PASIVKA_S;
    h.critShots = h.level >= 7 ? 5 : 3;
  } else if (h.id === 'kronikar_oskar' && h.level >= 7) {
    const blizko = enemiesNear(h.x, h.y, h.st.range).filter((e) => canKnock(e));
    if (!blizko.length) return;
    h.pasivniAt = G.time + PASIVKA_S;
    for (const e of blizko) e.d = Math.max(0, e.d - 40);
    addFx({ kind: 'ring', x: h.x, y: h.y, r: h.st.range, dur: 0.4, col: '#fde68a' });
  }
}
HERO_ABILITY.oskar1 = function (h) {
  G.nextUpgradeDiscount = { pct: h.level >= 17 ? 0.25 : h.level >= 9 ? 0.2 : 0.15, x: h.x, y: h.y, r: h.st.range, until: G.time + 120 };
  const g = (h.level >= 17 ? 150 : 60) + 3 * G.wave;
  addGold(g);
  floatText(h.x, h.y - 26, '+' + g, '#facc15');
  addFx({ kind: 'levelup', x: h.x, y: h.y, dur: 0.8 });
};
// Půjčka: další až po splacení, jinak by to byly peníze zadarmo.
const _dul = ABILITY['zlaty_dul:2'];
ABILITY['zlaty_dul:2'] = function (t, T, a) {
  if (T >= 5) return _dul(t, T, a);
  if (G.debt > 0) return false;
  addGold(4000); G.debt = 4400;
  floatText(t.x, t.y - 30, '+4000 zl (půjčka)', '#facc15');
};
function splat(g) {   // z příjmu dolů a banky jde polovina na dluh
  const r = Math.min(G.debt || 0, g * 0.5);
  G.debt -= r;
  return g - r;
}
const _recalcHero = recalcHero;
recalcHero = function (h) {
  _recalcHero(h);
  if (h.id === 'kronikar_oskar' && h.level >= 13) for (const a of h.abilities) a.cd = Math.round(a.cd * 0.85);
};

/* ── Záznam pro síť: střely, efekty a pasti ────────────────────── */
// Klient si let střely dopočítá, stačí mu, odkud a kam vyrazila.
shoot = function (p) {
  Object.assign(p, { id: ++G.dalsiId, t0: G.time, x0: p.x, y0: p.y, ang0: p.ang, tgt0: p.homing ? p.tgt?.id : 0 });
  G.nove.projs.push(p);
  return puvodni.shoot(p);
};
updateProjs = function (dt) {
  const byly = G.projs;
  puvodni.updateProjs(dt);
  for (const p of byly) if (p.dead) { p.tKonec = G.time; G.nove.konce.push(p); }
};
addTrap = function (tr) { tr.id = ++G.dalsiId; return puvodni.addTrap(tr); };
addFx = function (f) { f.t0 = G.time; if (G.nove.fx.length < 90) G.nove.fx.push(f); };
floatText = function (x, y, txt, col) { if (G.nove.floats.length < 30) G.nove.floats.push({ x, y, txt, col, t0: G.time, komu: G.kdo }); };

/* ── Příkazy hráčů ─────────────────────────────────────────────── */
//  Všechno, co přijde ze sítě, je nedůvěryhodné: typy se berou jen
//  z tabulek a souřadnice musí být čísla. Vrací null, nebo důvod.
const CILENI = ['first', 'last', 'strong', 'close'];
const LETY = ['circle', 'eight', 'patrol'];
const ma = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const cislo = (v) => typeof v === 'number' && Number.isFinite(v);
const naMape = (a) => cislo(a.x) && cislo(a.y) && a.x >= 0 && a.y >= 0 && a.x <= TW && a.y <= TH;

function prikaz(uid, a) {
  if (!G.hraci[uid] || G.over || !a) return 'Teď to nejde.';
  return jako(uid, () => {
    switch (a.a) {
      case 'start': if (G.waveActive) return 'Vlna už běží.'; startWave(); return null;
      case 'postav': {
        if (!naMape(a)) return 'Mimo mapu';
        if (ma(HDEF, a.typ)) {
          if (G.hero) return 'Hrdinu už máš.';
          const proc = placeHero(a.typ, a.x, a.y);
          if (!proc) { G.hero.owner = uid; G.hero.hid = ++G.dalsiId; }
          return proc;
        }
        return ma(TDEF, a.typ) ? placeTower(a.typ, a.x, a.y) : 'Takovou věž neznám.';
      }
      case 'presun': return !G.hero ? 'Nemáš hrdinu.' : !naMape(a) ? 'Mimo mapu' : moveHero(a.x, a.y);
      case 'hrdinaCil': if (G.hero && CILENI.includes(a.cil)) G.hero.target = a.cil; return null;
      case 'hrdinaSchopnost': return cislo(a.i) && useHeroAbility(a.i) ? null : 'Teď není na co to použít.';
      case 'svetlice':
        if (!spend(SVETLICE.cena)) return 'Málo zlaťáků';
        G.revealUntil = Math.max(G.revealUntil, G.time + SVETLICE.trva); return null;
      case 'posli': {
        const n = Math.floor(a.kolik);
        if (!cislo(n) || n < 1 || !ma(G.hraci, a.komu) || a.komu === uid) return 'Nemám komu poslat.';
        if (!spend(n)) return 'Málo zlaťáků';
        G.hraci[a.komu].gold += n; return null;
      }
      case 'odklid': {
        const o = (G.map.obstacles || [])[a.i];
        if (!o || o.removed || !o.removable) return 'Tohle odklidit nejde.';
        if (!spend(o.remove_cost_gold)) return 'Málo zlaťáků';
        o.removed = true; return null;
      }
    }
    const t = G.towers.find((x) => x.id === a.id);
    if (!t) return 'Věž už nestojí.';
    if (majitel(t) !== VSICHNI && t.owner !== uid) return 'Tahle věž patří spoluhráči.';
    switch (a.a) {
      case 'vylepsi': return [0, 1, 2].includes(a.p) ? buyUpgrade(t, a.p) : 'Takovou větev neznám.';
      case 'prodej': sellTower(t); return null;
      case 'cil': if (CILENI.includes(a.cil)) t.target = a.cil; return null;
      case 'rezim': if (t.fx.toggle_submerge_mode) t.mode = t.mode === 'lighthouse' ? null : 'lighthouse'; return null;
      case 'banka': if (t.bank > 0) { const g = splat(t.bank); t.bank = 0; addGold(g); floatText(t.x, t.y - 26, '+' + Math.round(g), '#facc15'); } return null;
      case 'schopnost': return useTowerAbility(t) ? null : 'Teď není na co to použít.';
      case 'zamer': if (t.type === 'oblehaci_mozdir' && naMape(a)) { t.aim = { x: a.x, y: a.y }; t.follow = false; } return null;
      case 'sleduj': if (t.fx.allow_auto_follow_target) t.follow = !t.follow; return null;
      case 'let':
        if (!t.gryf || !t.fx.flight_modes_unlocked || !LETY.includes(a.rezim)) return null;
        if (a.rezim === 'patrol') { if (!naMape(a)) return 'Mimo mapu'; t.gryf.pt = { x: a.x, y: a.y }; }
        t.gryf.mode = a.rezim; return null;
    }
    return 'Neznámý příkaz.';
  });
}
// Hráč nadobro odešel: věže zůstanou stát, spravovat je smí kdokoliv.
function hracOdesel(uid) {
  const h = G.hraci[uid];
  if (!h || G.poradi.length < 2) return;
  G.poradi = G.poradi.filter((u) => u !== uid);
  delete G.hraci[uid];
  for (const u of G.poradi) G.hraci[u].gold += h.gold / G.poradi.length;
  // Počet slizáků zůstává podle začátku, odměny se proto rozdělí mezi zbylé.
  G.dil = { ...G.dil, podil: G.dil.podil * (G.poradi.length + 1) / G.poradi.length };
  G.auraDirty = true;
}

return {
  TW, TH, TRACK_HALF, STEP, TDEF, HDEF, EDEF, DM, SVETLICE, PRESUN_HRDINY, CILENI, VSICHNI,
  get G() { return G; }, set G(v) { G = v; },
  novaHra, jako, majitel, prikaz, hracOdesel, step, startWave,
  posAt, distToSeg, distToTrack, enemiesNear, nearestTrackPoint, buildPath,
  effRange, effDamage, effPierce, speedMul, mineIncome, abilityCdMul, sellValue, towerHasAttack, maxTier,
  recalcTower, refreshAuras, recalcHero, allHeroes, isBoss, waterFrozenAt, inWater, touchesWater, frozen, stunned,
  canUpgradePath, upgradeCost, towerCost, heroCost, placeProblem, waveDef, winWave, rbeOf, spawnEnemy,
};
