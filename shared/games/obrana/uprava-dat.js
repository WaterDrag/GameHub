// ─────────────────────────────────────────────────────────────
//  Čísla a texty, kterými se Obrana v GameHubu liší od StudyBoardu.
//
//  Ve StudyBoardu platí úrovně 4 a 5 i krystaly ze svitků a část peněz
//  chodí za odpovědi. Tady jsou jen zlaťáky, takže tu práci přebírá
//  odměna za vlnu. Čísla jsou z `node tools/bilance-obrany.mjs`.
// ─────────────────────────────────────────────────────────────

const HRDINOVE = {
  lovec_bedrich: {
    passive: 'Každých 12 s během vlny má 3 výstřely s trojnásobným poškozením, které ignorují imunity.',
    3: 'Odemkne Schopnost 1: Železná past (znehybní nejsilnějšího slizáka na 4 s a zvýší poškození, které dostává od všech věží, o 50 %. Dobíjí se 35 s).',
    7: 'Soustředění mistra dává 5 výstřelů místo 3.',
  },
  carodejka_radka: {
    passive: 'Za každé 4 ubráněné vlny získá 1 náboj (nejvýš 10). Náboj dává blesku +1 průraz a o 5 % delší skok.',
    13: 'Každý náboj přidá i 2 % k rychlosti útoku (až +20 %).',
  },
  kronikar_oskar: {
    role: 'Podpora obrany a ekonomiky: peníze, slevy a životy.',
    passive: 'Odměna za ubráněnou vlnu je pro jeho hráče o 30 % vyšší.',
    1: 'Metá svitky světla a zvyšuje odměnu za vlnu o 30 %.',
    3: 'Odemkne Schopnost 1: Studium kronik (hned vydělá zlaťáky a zlevní příští vylepšení věže v dosahu o 15 %. Dobíjí se 45 s).',
    7: 'Každých 12 s vyšle tlakovou vlnu, která odhodí slizáky v dosahu o 40 px zpět.',
    8: 'Zvyšuje bonus k odměně za vlnu z 30 % na 50 %.',
    13: 'Obě schopnosti se dobíjejí o 15 % rychleji.',
    15: 'Za každou pátou vlnu dá 500 zlaťáků navíc.',
    17: 'Studium kronik zlevňuje příští vylepšení o 25 % a vydělá o 90 zlaťáků víc.',
    20: 'Královské požehnání trvá 16 s a zvyšuje rychlost útoku všech věží o 60 %. Odměna za vlnu je dvojnásobná.',
  },
};

// Osmá vlna byla největší skok celé hry: dorůstající roj a Zuřiví slizáci
// naráz ve chvíli, kdy stojí dvě věže. Simulace na ní končily častěji než
// na prvním bossovi. Obě novinky zůstaly, jen jich je méně a jdou po sobě.
const SKUPINY = {
  8: [
    { id: 'delivy_sliz', n: 2, every: 2.5, at: 0, mods: [] },
    { id: 'bleskovy_sliz', n: 4, every: 0.9, at: 4 },
    { id: 'zuivy_sliz', n: 2, every: 2.5, at: 8 },
    { id: 'lesni_slizak', n: 4, every: 0.7, at: 11, mods: ['dorustajici'] },
  ],
};
// Vlna 38 měla 3,6× víc životů než 37 a rozhodovala skoro každou hru.
// Závěr teď stoupá plynule: 36 → 38 → 39 → 40.
const POCTY = {
  37: { stinosliz_prizrak: 3 },
  38: { krystalovy_behemot: 1, zlaty_sliz: 38 },
};
const VLNY = {
  8: 'První Zuřiví slizáci, kteří se po zásahu výrazně zrychlí, a dorůstající Lesní slizáci.',
  20: 'První boss: Slizový obr s Runovou pečetí (pohltí 75 % poškození, dokud ji nerozbiješ) v doprovodu Štítonošů a Šamanů.',
  37: 'Tři zrychlené Přízraky, dvě Královny roje a hejno kamenných létajících Bublinek.',
  38: 'Krystalový behemot, dva Rudí arcislizové a 38 kamenných dorůstajících Zlatých slizů se Šamany.',
  30: 'Velký boss: Rudý arcisliz (700 životů) s Královnou roje a Magnetickými slizáky. Soustřeď palbu, ať jim pečetě prasknou co nejdřív.',
};

// Věž → větev (0–2) → úroveň → co se mění. `fx` se přidá k původním
// účinkům, `undefined` účinek smaže.
//
// Útočné větve: `bilance-obrany.mjs vetve` měří poškození na 1000 zl.
// Létající citadela byla na 8,5násobku mediánu, Prastará šelma na 6násobku,
// Světlice odhalení na 4,6násobku. Cíl je držet nejlepší větve zhruba
// do trojnásobku, aby nebyla jedna správná odpověď na každou mapu.
//
// Peníze: ve StudyBoardu se vrátil Velký bazar i Pokladnice za 4 vlny
// a Velká akademie za 3. Tady se mají vylepšení vracet za 7–9 vln.
const VEZE = {
  gryfi_jezdec: { 2: {
    4: { desc: 'Šipky dávají +1 poškození (projdou vším) a každý 2. výstřel doprovází výbušná střela (8 poškození v okruhu 45 px).',
      fx: { damage_add: 1, shell_damage: 8 } },
    5: { desc: 'Dvě nezávislé střelecké věžičky v sedle pálí proud naváděných šipek (poškození 4, +2 do bossů) a výbušných granátů (20 poškození) po celé mapě.',
      fx: { independent_turrets_count: 2, attack_interval_mult: 0.5, damage_add: 2, bonus_boss_damage: 2, shell_damage_set: 20 } },
  } },
  lesni_druid: { 2: { 5: {
    desc: 'Poškození +4, téměř dvojnásobná rychlost (interval ×0,55). Čím víc má cíl maximálních životů, tím víc trny berou (+1 poškození za každých 100 životů, nejvýš +12).',
    fx: { damage_add: 4, attack_interval_mult: 0.55, bonus_damage_per_100_enemy_max_hp: 1, max_hp_scaling_damage_bonus: 12 },
  } } },
  oblehaci_mozdir: { 2: {
    3: { cost: 1150, desc: 'Každý výbuch v okruhu 85 px trvale zviditelní všechny průhledné Duchslizy a zanechá na zemi ohnivou louži (2,5 s, 2 poškození za sekundu).',
      fx: { fire_patch_dps: 2 } },
    5: { desc: 'Promění cílovou oblast v peklo (15 poškození za sekundu na zemi). Zasažení slizáci hoří za 45 za sekundu, slizoví králové za 80, po dobu 8 sekund.',
      fx: { burn_bonus_boss_dps: 35, fire_patch_dps_set: 15 } },
  } },
  orli_ostrostrelec: {
    1: {
      4: { desc: 'Střela skáče na 5 cílů. Schopnost každých 45 s shodí truhlu se 600 zlaťáky.',
        schopnost: { gold: 600, effect: 'Orel shodí na mapu truhlici s 600 zlaťáky.' } },
      5: { schopnost: { gold: 1500, effect: 'Shodí truhlu s 1 500 zl a opraví 10 životů hradní brány.' } },
    },
    2: {
      3: { desc: 'Rychlá střelba po celé mapě (výstřel každých 0,4 s).', fx: { attack_interval_set: 0.4 } },
      4: { desc: 'Střelba přes celou mapu 5× za sekundu a +2 poškození do slizových králů.', fx: { attack_interval_set: 0.2 } },
      5: { desc: 'Střílí 10× za sekundu po celé mapě. Čím blíž jsou slizáci k hradní bráně, tím větší poškození jim dává (až +100 %).', fx: { attack_interval_set: 0.1 } },
    },
  },
  arkanni_carodej: { 0: {
    3: { desc: 'Rychlé energetické blesky (interval 0,7 s), které dávají 4 pravého poškození (8 do králů) a projdou i železnou helmou.',
      fx: { damage_add: 2, bonus_moab_damage: 4 } },
    4: { desc: 'Silný soustředěný paprsek: 8 poškození (16 do králů) každých 0,45 s.', fx: { damage_add: 4, bonus_moab_damage: 8 } },
    5: { desc: 'Vrchol magie: střílí 4,5× za sekundu za 16 poškození (24 do králů), odhaluje Duchslizy a zároveň je pálí plamenem.', fx: { damage_add: 8 } },
  } },
  oblehaci_katapult: { 1: { 3: {
    desc: 'Specialista na velké cíle: +11 poškození do všech slizových králů a obrů.', fx: { bonus_moab_damage: 11 },
  } } },
  kralovsky_lucistnik: { 0: { 4: {
    cost: 2100, desc: 'Střílí vějíř 5 šípů, zvyšuje poškození o +1 (celkem 3) a dává +3 poškození do slizových králů.', fx: { damage_add: 1 },
  }, 5: { desc: 'Střílí 7 masivních zářících šípů (poškození 9, průraz 10), které prorazí veškeré imunity i železné helmy.' } } },

  // Jediná větev Kladeče proti bossům na ně skoro nestačila.
  kladec_pasti: { 1: {
    3: { desc: 'Pasti mají zpětné harpunové háky: dávají +18 poškození za každý hrot do slizových králů a zpomalují je o 25 % na 2,5 s.',
      fx: { bonus_boss_damage: 18, bonus_moab_damage: 18 } },
    5: { desc: 'Dvojnásobná rychlost kladení a celkem +60 poškození na hrot do bossů. Navíc každých 12 s automaticky vystřelí salvu 15 pastí po celé délce mapy.',
      fx: { bonus_boss_damage: 60 } },
  } },

  strazni_hlaska: { 2: {
    3: { desc: 'Za každého slizáka zničeného věžemi v dosahu této hlásky dostaneš o 35 % víc zlaťáků.', fx: { bonus_cash_per_pop_in_radius_pct: 0.35 } },
    4: { desc: 'Zvyšuje výdělek Zlatých dolů v dosahu o 20 % a přidá ti polovinu odměny za každou vlnu.',
      fx: { flashcard_cash_bonus_pct: undefined, odmena_za_vlnu_pct: 0.5 } },
    5: { desc: 'Vydělává 1 000 zlaťáků každou vlnu a zvýší výdělek všech Zlatých dolů v dosahu o 50 %.', fx: { base_income_per_wave: 1000 } },
  } },
  zlaty_dul: {
    0: {
      4: { desc: 'Místo vozíků razí 5 truhel po 160 zl (800 zl za vlnu, hodnotu zvedá i druhá cesta).', fx: { cart_value_set: 160 } },
      5: { desc: 'Truhly mají hodnotu 380 zl (1 900 zl za vlnu) a všechny ostatní Zlaté doly vydělávají o 25 % víc.', fx: { cart_value_set: 380 } },
    },
    1: {
      2: { desc: 'Vozíky mají o dalších 25 % vyšší hodnotu a důl dá na konci vlny 30 zl navíc.', fx: { flashcard_bonus_gold_add: undefined, zlato_za_vlnu: 30 } },
      4: { desc: 'Banka ukládá 2,5× hodnotu vozíků, kapacita 12 000 zl. Schopnost: okamžitá půjčka 4 000 zl, která se splácí z výdělků dolů a banky.',
        schopnost: { effect: 'Okamžitě ti vyplatí 4 000 zlaťáků. Půjčka i s 10% úrokem se strhává z poloviny výdělku dolů a výběrů z banky; další dostaneš až po splacení.' } },
      5: { desc: 'Kapacita banky 20 000 zl. Schopnost každých 75 sekund daruje 1 500 zlaťáků.',
        schopnost: { gold: 1500, cooldown_s: 75, effect: 'Okamžitě ti daruje 1 500 zlaťáků bez splácení.' } },
    },
    2: {
      3: { desc: 'Tržiště: vozíky mají 1,7× hodnotu a na konci vlny opraví +2 životy brány.', fx: { cart_mult_set: 1.7 } },
      4: { desc: 'Velký bazar: vozíky mají 2,6× hodnotu, +5 životů za vlnu a každá Říční galéra vydělá +60 zl.', fx: { cart_mult_set: 2.6, buff_water_towers_income: 60 } },
      5: { desc: 'Vozíky mají 5× hodnotu, +15 životů za vlnu (až 200 nad start) a všechny věže střílí o 5 % rychleji za každé tržiště.', fx: { cart_mult_set: 5 } },
    },
  },
  // Zlatý elixír obcházel krácení odměn v pozdních vlnách, jedna vlna tak
  // mohla vynést víc než celá první polovina hry.
  kralovsky_alchymista: { 2: { 4: {
    desc: 'Každých 5 s hodí zlatý elixír, který obalí skupinu slizáků. Za jejich zničení dostaneš plné zlaťáky bez krácení v pozdějších vlnách.',
    fx: { gold_potion_interval_s: 5, gold_coated_cash_multiplier: 1.01 },
  } } },
};

export function upravData(puvodni) {
  const TD = structuredClone(puvodni);

  for (const t of TD.towers) for (const vetev of t.paths) for (const u of vetev) u.km = 0;
  for (const [id, vetve] of Object.entries(VEZE)) {
    const t = TD.towers.find((x) => x.id === id);
    for (const [p, urovne] of Object.entries(vetve)) for (const [tier, zmena] of Object.entries(urovne)) {
      const u = t.paths[p][tier - 1];
      const { fx, schopnost, ...zbytek } = zmena;
      if (schopnost) Object.assign(u.fx.ability || u.fx.ability_upgrade, schopnost);
      Object.assign(u, zbytek);
      for (const [k, v] of Object.entries(fx || {})) { if (v === undefined) delete u.fx[k]; else u.fx[k] = v; }
    }
  }

  TD.towers.find((t) => t.id === 'zlaty_dul').base.income_per_wave = 100;

  for (const h of TD.heroes) {
    const zmeny = HRDINOVE[h.id];
    for (const [k, text] of Object.entries(zmeny)) {
      if (k === 'passive') h.passive.description = text;
      else if (k === 'role') h.role = text;
      else h.levels[k - 1].text = text;
    }
  }

  TD.waves.forEach((w, i) => {
    const n = i + 1;
    if (VLNY[n]) w.why = VLNY[n];
    if (SKUPINY[n]) w.groups = SKUPINY[n];
    for (const g of w.groups) if (POCTY[n]?.[g.id]) g.n = POCTY[n][g.id];
    w.gold += ODMENA.zaklad + ODMENA.zaVlnu * n;
  });
  TD.econ.hrdina_xp = { zaklad: 240, za_vlnu: 15 };
  return TD;
}

// Přídavek k odměně za vlnu: zhruba dva svitky, které hráč ve StudyBoardu
// za vlnu zodpoví (35 + 5 × vlna zlaťáků každý).
const ODMENA = { zaklad: 70, zaVlnu: 10 };
