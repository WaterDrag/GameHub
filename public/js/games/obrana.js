// ─────────────────────────────────────────────────────────────
//  Obrana království – klient.
//
//  Nic nepočítá: mapa je zrcadlo stavu ze serveru (`sit.js`) a kreslí
//  ji původní kresba ze StudyBoardu na obyčejný 2D canvas, ne do Pixi.
//  Tady je smyčka, panely a ovládání. Engine se používá jen na otázky
//  typu „vejde se sem věž“ a „kolik to stojí“; rozhoduje vždy server.
// ─────────────────────────────────────────────────────────────
import { TD, novyEngine } from '/shared/games/obrana/index.js';
import { novyPrijemce } from '/shared/games/obrana/sit.js';
import { vytvorKresbu } from './obrana/kresba.js';

const TYP = { sharp: 'ostré', explosion: 'výbušné', freeze: 'mráz', energy: 'oheň', magic: 'magie', normal: 'pravé', true: 'pravé' };
const KATEGORIE = { basic: 'Základní', military: 'Vojenské', magic: 'Magické', support: 'Podpora' };
const CILE = [['first', 'První'], ['last', 'Poslední'], ['strong', 'Nejsilnější'], ['close', 'Nejbližší']];
const LETY = [['circle', '⭕ Kroužit'], ['eight', '♾️ Osmička'], ['patrol', '📍 Hlídka']];
const GRAFIKA = { 0: 'Kreslená', 1: 'Detailní', 2: 'Super' };
const BARVY_VETVI = ['#f97316', '#38bdf8', '#a3e635'];
const ZPOZDENI = 0.15;   // o kolik se kreslí pozadu, ať je mezi čím interpolovat (s skutečného času)
const TIPY = {
  seal: '🔮 Král má <b>runovou pečeť</b>, která pohltí 75 % poškození. Praská ranami; katapult, galéra a hrdinové ji umí rozbít schopností.',
  duchsliz: '👻 <b>Průhlední slizáci</b>: vidí je jen některé věže (Kladeč pastí, Stínový zvěd, Moždíř, jiné až s vylepšením). Nouzově pomůže Světlice.',
  armored: '🪖 <b>Železná helma</b>: ostré střely a magie ji neproniknou. Použij výbuchy, alchymistu, oheň nebo pravé poškození.',
  dorustajici: '🌱 <b>Dorůstající slizák</b>: když ho 3 s nic nezasáhne, doroste o vrstvu zpátky.',
  kamenny: '🪨 <b>Kamenný krunýř</b>: dvojnásobek životů.',
  zrychleny: '💨 <b>Větrný spěch</b>: o 35 % rychlejší, zpomalení i omráčení na něj platí kratší dobu.',
  runovy_stit: '🔵 <b>Runová bublina</b>: pohltí celý první zásah.',
  flying: '🫧 <b>Létající slizák</b> přeletí pasti i louže na cestě, potřebuješ věže, které střílí.',
  enrage_on_hit: '😡 <b>Zuřivý sliz</b> po každém zásahu zrychlí. Zab ho pár silnými ranami.',
  swarm_split: '✳️ <b>Dělivý sliz</b> se rozpadne na roj. Hodí se plošné poškození.',
  shield_aura: '🛡️ <b>Štítonoš</b>: slizáci v jeho kruhu dostávají poloviční poškození. Zab ho první.',
  healer_pulse: '💚 <b>Šamanský sliz</b> léčí okolí a smývá hoření i kyselinu.',
  burrower: '⛏️ <b>Krtčí sliz</b> se po zásahu zahrabe. Pod zemí ho zasáhnou jen pasti a výbuchy.',
  projectile_magnet: '🧲 <b>Magnetický sliz</b> stahuje ostré střely na sebe.',
  chilling_presence: '🧊 <b>Mrazivý plazivec</b> zpomaluje věže kolem sebe a po smrti je na chvíli zmrazí.',
  brood_spawner: '🐝 <b>Královna roje</b> pořád rodí Dělivé slizy.',
  prismatic_shell: '💎 <b>Krystalový behemot</b> se každých 8 s obalí krystalem a omráčí dvě nejbližší věže.',
};
const ODZNAK = { duchsliz: '👻', dorustajici: '🌱', kamenny: '🪨', zrychleny: '💨', runovy_stit: '🔵' };
const ODZNAK_RYSU = { flying: '🫧', enrage_on_hit: '😡', swarm_split: '✳️', shield_aura: '🛡️', healer_pulse: '💚', burrower: '⛏️', projectile_magnet: '🧲', chilling_presence: '🧊', brood_spawner: '🐝', prismatic_shell: '💎', armored: '🪖' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Popis z dat: desetinná čárka místo tečky. */
const popis = (s) => esc(s).replace(/(\d)\.(\d)/g, '$1,$2');
const cz = (n) => Math.floor(n).toLocaleString('cs-CZ');
const uloz = (k, v) => { try { localStorage.setItem(k, v); } catch { /* soukromé okno */ } };
const nacti = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

export default {
  id: 'obrana',

  async mount(ctx) {
    this.ctx = ctx;
    this.ja = ctx.myUid;
    this.stavim = null;       // typ věže nebo hrdiny, 'presun', nebo { mirim: 'aim'|'patrol', id }
    this.vyber = null;        // { vez: id } | { hrdina: uid } | { boss: id } | { prekazka: i }
    this.mys = null; this.dotyk = false; this.shift = false;
    this.podpis = ''; this.podpisSchopnosti = ''; this.ikony = {};
    this.videne = new Set(); this.tipy = []; this.tipT = 0;
    this.hybal = false;
    this.uklid = [];

    const stage = document.getElementById('stage');
    if (stage) { this.stageDisplay = stage.style.display; stage.style.display = 'none'; }
    this.root = document.createElement('div');
    this.root.className = 'ob';
    this.root.innerHTML = `
      <div class="ob-hud">
        <span class="ob-udaj" title="Životy hradu">❤️ <b data-o="zivoty">–</b></span>
        <span class="ob-udaj ob-zl" title="Tvoje zlaťáky">🪙 <b data-o="zlato">–</b></span>
        <span class="ob-udaj" title="Vlna">🌊 <b data-o="vlna">–</b></span>
        <button type="button" class="ob-btn ob-go" data-akce="start"></button>
        <button type="button" class="ob-btn" data-akce="rychlost" title="Rychlost (F)">1×</button>
        <button type="button" class="ob-btn" data-akce="pauza" title="Pauza (P)">⏸</button>
        <button type="button" class="ob-btn" data-akce="auto" title="Spouštět další vlnu samo po 15 s"></button>
        <button type="button" class="ob-btn" data-akce="grafika" title="Styl grafiky"></button>
      </div>
      <div class="ob-telo">
        <div class="ob-mapa"><canvas></canvas>
          <div class="ob-schopnosti"></div>
          <div class="ob-pauza" hidden>⏸ Pauza</div>
          <div class="ob-tip" hidden><span></span><button type="button" data-akce="tip">Rozumím</button></div>
        </div>
        <aside class="ob-panel"></aside>
      </div>`;
    document.getElementById('view-game').appendChild(this.root);
    this.q = (s) => this.root.querySelector(s);
    this.cv = this.q('canvas'); this.g = this.cv.getContext('2d');

    this.E = novyEngine();
    this.kresba = vytvorKresbu(TD, this.E);
    this.TR = this.kresba.TR;
    if (nacti('td_gfx') == null) uloz('td_gfx', '1');
    this.prijmiPlny(ctx.view);
    this.pripojOvladani();
    this.rozmer();
    const smycka = (ted) => {
      if (!this.root) return;
      this.raf = requestAnimationFrame(smycka);
      // Jedna chyba v kresbě nesmí zastavit celou hru.
      try { this.snimek(ted); } catch (e) { if (!this.chybaV || ted - this.chybaV > 10000) { this.chybaV = ted; console.error('Obrana:', e); } }
    };
    this.minule = performance.now();
    this.raf = requestAnimationFrame(smycka);
  },

  unmount() {
    cancelAnimationFrame(this.raf);
    for (const f of this.uklid || []) f();
    clearTimeout(this.tipT);
    document.getElementById('obStrom')?.remove();
    this.root?.remove(); this.root = null;
    const stage = document.getElementById('stage');
    if (stage) stage.style.display = this.stageDisplay || '';
  },

  resize() { this.rozmer(); },

  // ── Síť ────────────────────────────────────────────────────
  posli(a, d = {}) { this.ctx.send('action', { a, ...d }); },

  prijmiPlny(v) {
    this.prij = novyPrijemce(this.E, v);
    this.kresba.nastav(this.E.G);
    this.cekamPlny = false;
    this.casy(v);
    this.t = v.t;
    this.podpis = '';
  },
  casy(v) {
    this.rychlost = v.rychlost; this.pauza = v.pauza;
    this.prisel = performance.now(); this.tServer = v.t;
  },
  update(v) {
    if (!this.root) return;
    if (v.plny) { this.prijmiPlny(v); return; }
    if (this.prij.paket(v)) { this.casy(v); return; }
    if (!this.cekamPlny) { this.cekamPlny = true; this.posli('plny'); }
  },
  event(m) {
    if (!this.root) return;
    if (m.kind === 'obranaPlny') this.prijmiPlny(m.view);
    if (m.kind === 'obranaCas' && m.uid !== this.ja) this.ctx.toast(`${this.jmeno(m.uid)}: ${m.rychlost ? `rychlost ${m.rychlost}×` : m.pauza ? 'pauza' : 'pokračujeme'}`, 'info');
  },
  jmeno(uid) { return this.ctx.players.find((p) => p.uid === uid)?.name || 'Bývalý spoluhráč'; },

  get G() { return this.E.G; },
  get muj() { return this.G.hraci[this.ja] || { gold: 0, hero: null }; },
  smim(t) { return t.owner === this.E.VSICHNI || t.owner === this.ja; },
  vybranaVez() { return this.vyber?.vez ? this.G.towers.find((t) => t.id === this.vyber.vez) : null; },

  // ── Smyčka ─────────────────────────────────────────────────
  snimek(ted) {
    const dt = Math.min(0.1, (ted - this.minule) / 1000); this.minule = ted;
    const v = this.pauza || this.G.over ? 0 : this.rychlost;
    const cil = this.tServer + Math.min(0.3, (ted - this.prisel) / 1000) * v - ZPOZDENI * this.rychlost;
    const pred = this.t;
    const odchylka = cil - this.t;
    if (Math.abs(odchylka) > 1.5 * this.rychlost) this.t = cil;
    else this.t = Math.max(this.t, this.t + dt * v + odchylka * Math.min(1, dt * 4));
    this.prij.snimek(Math.max(0, this.t), Math.max(0, this.t - pred));

    this.snimku = (this.snimku || 0) + 1;
    if (this.snimku % 60 === 0 && (this.g.isContextLost?.() || this.TR.cachesLost())) { this.TR.clearCaches(); this.ikony = {}; return; }
    const m = this.cv.width / this.E.TW;
    this.g.setTransform(m, 0, 0, m, 0, 0);
    const vez = this.vybranaVez(), boss = this.vyber?.boss && this.G.enemies.find((e) => e.id === this.vyber.boss);
    this.TR.render(this.g, {
      sel: vez || (this.vyber?.hrdina && this.G.hraci[this.vyber.hrdina]?.hero) || (boss ? { boss } : null) || (this.vyber?.prekazka != null ? { obst: this.G.map.obstacles[this.vyber.prekazka] } : null),
      ghost: this.duch(),
    });
    this.kresliJmena();
    this.hud();
    if (this.snimku % 12 === 0) { this.panel(); this.hledejTipy(); }
  },
  // Čí která věž je – jen když hraje víc lidí a jen u vybrané nebo pod myší.
  kresliJmena() {
    if (this.G.poradi.length < 2 || !this.mys) return;
    const t = this.vecNa(this.mys, true);
    if (!t) return;
    const jm = t.owner === this.E.VSICHNI ? 'společná' : this.jmeno(t.owner), g = this.g;
    g.font = 'bold 12px "Space Grotesk", sans-serif'; g.textAlign = 'center';
    g.fillStyle = 'rgba(0,0,0,.65)'; const w = g.measureText(jm).width + 12;
    g.fillRect(t.x - w / 2, t.y + t.r + 6, w, 18);
    g.fillStyle = '#fff'; g.fillText(jm, t.x, t.y + t.r + 19);
  },
  duch() {
    if (!this.stavim || this.stavim.mirim || !this.mys) return null;
    const { x, y } = this.mys, E = this.E, presun = this.stavim === 'presun', typ = presun ? this.muj.hero?.id : this.stavim;
    if (!typ) return null;
    let bad = E.placeProblem(typ, x, y, presun ? this.muj.hero : undefined);
    if (!bad && this.muj.gold < this.cena(this.stavim, x, y)) bad = 'Málo zlaťáků';
    return { type: typ, x, y, bad };
  },
  cena(typ, x = -999, y = -999) {
    return typ === 'presun' ? this.E.PRESUN_HRDINY : this.E.HDEF[typ] ? this.E.heroCost(typ) : this.E.towerCost(typ, x, y);
  },

  rozmer() {
    if (!this.root) return;
    const box = this.q('.ob-mapa'), telo = this.q('.ob-telo').getBoundingClientRect();
    const uzky = getComputedStyle(this.q('.ob-telo')).flexDirection === 'column';
    const panel = this.q('.ob-panel').offsetWidth;
    const w = Math.max(280, uzky ? telo.width : Math.min(telo.width - panel - 10, telo.height * this.E.TW / this.E.TH));
    const h = w * this.E.TH / this.E.TW, dpr = Math.min(2, window.devicePixelRatio || 1);
    box.style.width = `${w}px`; box.style.height = `${h}px`;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
  },

  // ── Ovládání ───────────────────────────────────────────────
  na(cil, udalost, fn, volby) { cil.addEventListener(udalost, fn, volby); this.uklid.push(() => cil.removeEventListener(udalost, fn, volby)); },
  bod(e) { const r = this.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * this.E.TW, y: (e.clientY - r.top) / r.height * this.E.TH }; },

  pripojOvladani() {
    const ziju = () => { this.hybal = true; };
    for (const u of ['pointermove', 'pointerdown', 'keydown']) this.na(document, u, ziju, { passive: true });
    // Koukat, jak se věže činí, není nečinnost. Hub by po dvou minutách
    // nabídl, že za hráče vezme bot.
    const tep = setInterval(() => { if (this.hybal) { this.hybal = false; this.ctx.send('input', { jsemTu: 1 }); } }, 20000);
    this.uklid.push(() => clearInterval(tep));
    this.na(window, 'resize', () => this.rozmer());

    this.na(this.cv, 'pointermove', (e) => { this.mys = this.bod(e); });
    this.na(this.cv, 'pointerleave', () => { if (!this.dotyk) this.mys = null; });
    this.na(this.cv, 'contextmenu', (e) => e.preventDefault());
    this.na(this.cv, 'pointerdown', (e) => {
      const p = this.bod(e);
      if (e.button === 2) { this.zrus(); return; }
      // Na dotyku první klepnutí jen ukáže, kam věž přijde, druhé postaví.
      if (this.stavim && !this.stavim.mirim && e.pointerType === 'touch') {
        const blizko = this.dotyk && this.mys && Math.hypot(this.mys.x - p.x, this.mys.y - p.y) < 40;
        if (!blizko) { this.mys = p; this.dotyk = true; this.panel(true); return; }
        this.polozNa(this.mys); return;
      }
      this.mys = p;
      if (this.stavim) this.polozNa(p); else this.klik(p);
    });

    this.na(document, 'keydown', (e) => {
      if (e.target.closest?.('input,textarea')) return;
      this.shift = e.shiftKey;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.code === 'Space') { e.preventDefault(); this.akce('start'); } else if (e.key === 'f' || e.key === 'F') this.akce('rychlost');
      else if (e.key === 'p' || e.key === 'P') this.akce('pauza');
      else if (/^[1-9]$/.test(e.key)) this.q('.ob-schopnosti').children[e.key - 1]?.click();
    });
    this.na(document, 'keyup', (e) => { this.shift = e.shiftKey; });

    // Panel se překresluje i pod rukou. Myš proto reaguje už na stisk,
    // jinak by tlačítko mezi stiskem a puštěním zmizelo a klik se ztratil.
    let stisk = 0;
    this.na(this.root, 'pointerdown', (e) => {
      const b = e.target.closest('[data-akce]');
      this.drzim = !!e.target.closest('.ob-panel');
      if (!b || b.disabled || e.button !== 0 || e.pointerType === 'touch') return;
      e.preventDefault(); stisk = performance.now();
      this.akce(b.dataset.akce, b.dataset);
    });
    this.na(this.root, 'click', (e) => {
      const b = e.target.closest('[data-akce]');
      if (!b || b.disabled || (e.detail > 0 && performance.now() - stisk < 800)) return;
      this.akce(b.dataset.akce, b.dataset);
    });
    for (const u of ['pointerup', 'pointercancel']) this.na(document, u, () => { this.drzim = false; });
  },

  // Esc nejdřív zavře, co je rozdělané; teprve pak otevře menu hubu.
  esc() {
    const s = document.getElementById('obStrom');
    if (s) { s.remove(); return true; }
    if (!this.stavim && !this.vyber) return false;
    this.zrus(); return true;
  },
  // Kdo hraje sám, tomu menu hru zastaví. Ve více lidech by jeden zdržoval ostatní.
  menu(otevreno) {
    if (otevreno && this.G.poradi.length < 2 && !this.pauza && !this.G.over) { this.menuPauza = true; this.posli('pauza', { p: true }); return 'Hra je pozastavená.'; }
    if (!otevreno && this.menuPauza) { this.menuPauza = false; this.posli('pauza', { p: false }); }
    return this.pauza ? 'Hra je pozastavená.' : '';
  },
  zrus() {
    if (this.stavim) this.stavim = null; else this.vyber = null;
    this.dotyk = false; this.panel(true);
  },
  polozNa(p) {
    const s = this.stavim;
    if (s.mirim) {
      if (s.mirim === 'aim') this.posli('zamer', { id: s.id, x: p.x, y: p.y }); else this.posli('let', { id: s.id, rezim: 'patrol', x: p.x, y: p.y });
      this.stavim = null; this.panel(true); return;
    }
    const d = this.duch();
    if (d?.bad) { this.ctx.toast(d.bad, 'warn'); return; }
    if (s === 'presun') this.posli('presun', p); else this.posli('postav', { typ: s, x: p.x, y: p.y });
    const cena = this.cena(s, p.x, p.y);
    if (!(this.shift && this.E.TDEF[s] && this.muj.gold >= cena * 2)) this.stavim = null;
    this.dotyk = false; this.panel(true);
  },
  vecNa(p, jenVeze = false) {
    let nej = null, nd = Infinity;
    for (const t of [...this.G.towers, ...(jenVeze ? [] : this.E.allHeroes())]) {
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      if (d <= Math.max(t.r * 1.45, t.r + 10) && d < nd) { nd = d; nej = t; }
    }
    return nej;
  },
  klik(p) {
    const t = this.vecNa(p);
    if (t) this.vyber = t.hero ? { hrdina: t.owner } : { vez: t.id };
    else {
      const boss = this.G.enemies.find((e) => e.def.boss && Math.hypot(e.x - p.x, e.y - p.y) <= e.def.r + 6);
      const i = (this.G.map.obstacles || []).findIndex((o) => !o.removed && o.removable && p.x > o.x && p.x < o.x + o.width && p.y > o.y && p.y < o.y + o.height);
      this.vyber = boss ? { boss: boss.id } : i >= 0 ? { prekazka: i } : null;
    }
    this.panel(true);
  },

  akce(a, d = {}) {
    const vez = this.vybranaVez();
    switch (a) {
      case 'start': if (!this.G.waveActive) this.posli('start'); return;
      case 'rychlost': this.posli('rychlost', { r: this.rychlost % 3 + 1 }); return;
      case 'pauza': this.posli('pauza', { p: !this.pauza }); return;
      case 'auto': this.posli('auto', { p: !this.G.autoNext }); return;
      case 'grafika': uloz('td_gfx', String((Number(nacti('td_gfx') || 1) + 1) % 3)); this.TR.clearCaches(); this.ikony = {}; break;
      case 'tip': this.zavriTip(); return;
      case 'stavet': this.stavim = this.stavim === d.typ ? null : d.typ; this.vyber = null; this.dotyk = false; break;
      case 'zavrit': this.vyber = null; this.stavim = null; break;
      case 'strom': this.strom(d.typ); return;
      case 'vylepsi': this.posli('vylepsi', { id: vez.id, p: Number(d.p) }); return;
      case 'prodej': this.posli('prodej', { id: vez.id }); this.vyber = null; break;
      case 'cil': if (vez) this.posli('cil', { id: vez.id, cil: d.cil }); else this.posli('hrdinaCil', { cil: d.cil }); return;
      case 'let': if (d.rezim === 'patrol') this.stavim = { mirim: 'patrol', id: vez.id }; else this.posli('let', { id: vez.id, rezim: d.rezim }); break;
      case 'zamer': this.stavim = { mirim: 'aim', id: vez.id }; break;
      case 'rezim': case 'banka': case 'sleduj': case 'schopnost': this.posli(a, { id: vez.id }); return;
      case 'presun': this.stavim = 'presun'; this.vyber = null; break;
      case 'odklid': this.posli('odklid', { i: this.vyber.prekazka }); this.vyber = null; break;
      case 'svetlice': this.posli('svetlice'); return;
      case 'posli': this.posli('posli', { komu: d.komu, kolik: Number(d.kolik) }); return;
      case 'pouzij': { const s = this.schopnosti[Number(d.i)]; if (s && s.until <= this.G.time) s.pouzij(); return; }
    }
    this.panel(true);
  },

  // ── Horní lišta a schopnosti ───────────────────────────────
  text(el, t) { if (el._t !== t) { el._t = t; el.textContent = t; } },
  hud() {
    const G = this.G;
    this.text(this.q('[data-o=zivoty]'), cz(G.lives));
    this.text(this.q('[data-o=zlato]'), cz(this.muj.gold));
    this.text(this.q('[data-o=vlna]'), G.vln ? `${G.wave} / ${G.vln}` : String(G.wave));
    const go = this.q('.ob-go');
    this.text(go, G.waveActive ? 'Vlna běží' : !G.wave ? '▶ Start' : G.autoNext ? `⏭ Další vlna (${Math.max(0, Math.ceil(G.pauseUntil - G.time))} s)` : '▶ Další vlna');
    go.disabled = G.waveActive;
    this.text(this.q('[data-akce=rychlost]'), `${this.rychlost}×`);
    this.text(this.q('[data-akce=pauza]'), this.pauza ? '▶' : '⏸');
    this.text(this.q('[data-akce=auto]'), G.autoNext ? '🔁 Auto' : '✋ Ručně');
    this.text(this.q('[data-akce=grafika]'), `🎨 ${GRAFIKA[nacti('td_gfx')] || GRAFIKA[1]}`);
    this.q('.ob-pauza').hidden = !this.pauza;

    const s = [], h = this.muj.hero;
    h?.abilities.forEach((a, i) => s.push({ k: `h${a.key}`, nazev: a.name, ico: this.ikona(h.id), until: a.until, cd: a.cd, pouzij: () => this.posli('hrdinaSchopnost', { i }) }));
    // Stejnou schopnost víc věží zastoupí ta, která bude nabitá nejdřív.
    const nej = new Map();
    for (const t of G.towers) if (t.ability && this.smim(t)) { const p = nej.get(t.ability.key); if (!p || t.cdUntil < p.cdUntil) nej.set(t.ability.key, t); }
    for (const [k, t] of nej) s.push({ k, nazev: t.ability.name, ico: this.ikona(t.type), until: t.cdUntil, cd: (t.ability.cooldown_s || 30) * this.E.abilityCdMul(t), pouzij: () => this.posli('schopnost', { id: t.id }) });
    this.schopnosti = s;
    const bar = this.q('.ob-schopnosti'), podpis = s.map((x) => x.k).join('|') + nacti('td_gfx');
    if (podpis !== this.podpisSchopnosti) {
      this.podpisSchopnosti = podpis;
      bar.innerHTML = s.map((x, i) => `<button type="button" class="ob-sch" data-akce="pouzij" data-i="${i}" title="${esc(x.nazev)} (${i + 1})">${x.ico}<small>${esc(x.nazev)}</small><i></i></button>`).join('');
    }
    s.forEach((x, i) => {
      const b = bar.children[i], zbyva = Math.max(0, x.until - G.time), kryt = b.querySelector('i');
      b.classList.toggle('nabiji', zbyva > 0);
      kryt.style.setProperty('--p', zbyva ? Math.min(1, zbyva / x.cd) : 0);
      this.text(kryt, zbyva ? String(Math.ceil(zbyva)) : '');
    });
  },

  // ── Ikony ──────────────────────────────────────────────────
  ikona(id) {
    const m = nacti('td_gfx'), k = m + id, { TDS, TDSS } = this.kresba, TR = this.TR;
    if (!this.ikony[k]) {
      const h = this.E.HDEF[id];
      const c = h ? (m === '2' && TDSS.heroDrawers?.[id] && TDSS.heroIcon ? TDSS.heroIcon(id, 80) : m !== '0' && TDS.heroDrawers?.[id] && TDS.heroIcon ? TDS.heroIcon(id, 80) : TR.heroIcon(id, 80))
        : m === '2' && TR.hasSup(id) ? TR.supTowerIcon(id, 80) : m !== '0' && TDS.drawers?.[id] && TDS.towerIcon ? TDS.towerIcon(id, 80) : TR.towerIcon(id, 80);
      this.ikony[k] = c.toDataURL();
    }
    return `<img src="${this.ikony[k]}" alt="" draggable="false">`;
  },
  ikonaSlizaka(id, mods) {
    const m = nacti('td_gfx'), k = `s${m}${id}${mods}`, { TDS, TDSS } = this.kresba, def = this.E.EDEF[id];
    if (!this.ikony[k]) {
      let c;
      if (m === '2' && TDSS.slimeIcon) c = TDSS.slimeIcon(id, 30);
      else if (m !== '0' && def.isNew && TDS.slimeDrawers?.[id]) {
        c = document.createElement('canvas'); c.width = c.height = 30;
        const g = c.getContext('2d'); g.translate(15, 15); TDS.slimeDrawers[id](g, def.boss ? 12 : 10, 0, {});
      } else if (m !== '0' && TDS.slimeIcon) c = TDS.slimeIcon(id, 30);
      else c = this.TR.slimeSprite({ t: id, def, fort: mods.includes('kamenny'), armored: def.traits.includes('armored') });
      this.ikony[k] = c.toDataURL();
    }
    return `<img src="${this.ikony[k]}" alt="">`;
  },

  // ── Postranní panel ────────────────────────────────────────
  panel(hned = false) {
    if (!this.root || (this.drzim && !hned)) return;
    let v = this.vyber;
    if (v && ((v.vez && !this.vybranaVez()) || (v.hrdina && !this.G.hraci[v.hrdina]?.hero) || (v.boss && !this.G.enemies.some((e) => e.id === v.boss)))) v = this.vyber = null;
    const html = !v ? this.obchod() : v.vez ? this.panelVeze(this.vybranaVez()) : v.hrdina ? this.panelHrdiny(this.G.hraci[v.hrdina].hero) : v.boss ? this.panelBosse(this.G.enemies.find((e) => e.id === v.boss)) : this.panelPrekazky(this.G.map.obstacles[v.prekazka]);
    if (html === this.podpis) return;
    const p = this.q('.ob-panel'), klic = JSON.stringify(v), stejny = p.dataset.klic === klic;
    const posun = stejny ? p.scrollTop : 0, otevreno = stejny && p.querySelector('details')?.open;
    this.podpis = html; p.dataset.klic = klic; p.innerHTML = html;
    if (otevreno) p.querySelector('details')?.setAttribute('open', '');
    p.scrollTop = posun;
  },
  hlavicka(ico, nazev, podtitul) {
    return `<div class="ob-hlava"><span class="ob-ico">${ico}</span><div><b>${esc(nazev)}</b><small>${popis(podtitul)}</small></div><button type="button" class="ob-x" data-akce="zavrit" aria-label="Zavřít">✕</button></div>`;
  },
  koupit(typ, nazev, cena, trida = '') {
    return `<button type="button" class="ob-zbozi ${trida}${this.stavim === typ ? ' on' : ''}${this.muj.gold < cena ? ' draho' : ''}" data-akce="stavet" data-typ="${typ}" title="${esc(this.E.TDEF[typ]?.desc || this.E.HDEF[typ]?.role)}"><span class="ob-ico">${this.ikona(typ)}</span><b>${esc(nazev)}</b><em>${cz(cena)}</em></button>`;
  },
  obchod() {
    let h = '';
    if (this.stavim) {
      const co = this.stavim, def = this.E.TDEF[co] || this.E.HDEF[co];
      const navod = co.mirim === 'aim' ? 'Klikni na mapu, kam má moždíř střílet.' : co.mirim ? 'Klikni, kolem čeho má gryf hlídkovat.' : co === 'presun' ? 'Klikni, kam hrdinu přesunout.' : `<b>${esc(def.name)}</b>: ${popis(def.desc || def.passive?.description)} ${this.dotyk ? '<b>Klepni na stejné místo znovu a postaví se.</b>' : `Klikni ${def.base?.placement === 'water' ? 'na vodu' : 'vedle cesty'}.${this.E.TDEF[co] ? ' Se Shiftem jich postavíš víc za sebou.' : ''}`}`;
      h += `<div class="ob-navod">${navod}<div class="ob-radek">${this.E.TDEF[co] ? `<button type="button" class="ob-btn" data-akce="strom" data-typ="${co}">📖 Vylepšení</button>` : ''}<button type="button" class="ob-btn" data-akce="zavrit">Zrušit</button></div></div>`;
    }
    if (!this.muj.hero) h += `<div class="ob-sekce">Hrdina (jeden na hráče)</div><div class="ob-mrizka">${TD.heroes.map((x) => this.koupit(x.id, x.name.split(' ').pop(), this.E.heroCost(x.id))).join('')}</div>`;
    for (const [kat, nazev] of Object.entries(KATEGORIE)) h += `<div class="ob-sekce">${nazev}</div><div class="ob-mrizka">${TD.towers.filter((t) => t.cat === kat).map((t) => this.koupit(t.id, t.short, this.E.towerCost(t.id, -999, -999))).join('')}</div>`;
    const S = this.E.SVETLICE, sviti = Math.ceil(this.G.revealUntil - this.G.time);
    h += `<button type="button" class="ob-btn ob-siroke" data-akce="svetlice" ${this.muj.gold < S.cena || sviti > 0 ? 'disabled' : ''} title="Všechny věže na chvíli uvidí průhledné Duchslizy">🔦 Světlice: ${sviti > 0 ? 'svítí' : `${S.trva} s vidět 👻 za ${S.cena} zl`}</button>`;
    return h + this.tym() + this.vlna();
  },
  tym() {
    const G = this.G;
    if (G.poradi.length < 2) return '';
    return `<div class="ob-sekce">Tým</div>${G.poradi.map((u) => { const x = G.hraci[u], ja = u === this.ja;
      return `<div class="ob-hrac${ja ? ' ja' : ''}"><span>${esc(this.jmeno(u))}</span><b>${cz(x.gold)} zl</b>${ja ? '' : [100, 500].map((n) => `<button type="button" class="ob-btn" data-akce="posli" data-komu="${esc(u)}" data-kolik="${n}" ${this.muj.gold < n ? 'disabled' : ''}>+${n}</button>`).join('')}</div>`; }).join('')}`;
  },
  vlna() {
    const G = this.G, n = G.waveActive ? G.wave : G.wave + 1;
    if (G.vln && n > G.vln) return '';
    const w = this.E.waveDef(n), pocty = new Map();
    for (const g of w.def.groups) { const k = `${g.id}|${(g.mods || []).join()}`; pocty.set(k, (pocty.get(k) || 0) + Math.max(1, Math.round(g.n * w.cnt))); }
    const cipy = [...pocty].map(([k, pocet]) => {
      const [id, m] = k.split('|'), mods = m ? m.split(',') : [], def = this.E.EDEF[id];
      return `<span class="ob-cip">${this.ikonaSlizaka(id, mods)}<b>${pocet}×</b> ${esc(def.name)} ${mods.map((x) => ODZNAK[x] || '').join('')}${def.traits.map((x) => ODZNAK_RYSU[x] || '').join('')}</span>`;
    }).join('');
    return `<div class="ob-sekce">${G.waveActive ? 'Právě jde' : 'Další'}: vlna ${n}</div><div class="ob-cipy">${cipy}</div>${w.def.why && n <= TD.waves.length ? `<p class="ob-pozor">${esc(w.def.why)}</p>` : ''}`;
  },
  staty(radky) { return `<div class="ob-staty">${radky.map(([a, b]) => `<span>${a}<b>${popis(b)}</b></span>`).join('')}</div>`; },
  cileni(cil) { return `<div class="ob-volby">${CILE.map(([k, n]) => `<button type="button" class="${cil === k ? 'on' : ''}" data-akce="cil" data-cil="${k}">${n}</button>`).join('')}</div>`; },

  panelVeze(t) {
    const E = this.E, def = E.TDEF[t.type], st = t.st, moje = this.smim(t), r = [];
    if (st.damage) {
      const boss = t.fx.bonus_boss_damage || t.fx.bonus_moab_damage || t.fx.moab_damage_bonus;
      r.push(['Poškození', `${+E.effDamage(t).toFixed(1)}${boss ? ` (+${boss} 👑)` : ''}`], ['Průraz', E.effPierce(t)], ['Útoky', `${(E.speedMul(t) / st.interval).toFixed(1)}/s`], ['Typ', TYP[t.aura?.trueD ? 'true' : st.type] || '–'], ['Vidí 👻', st.camo || t.aura?.camo ? 'ano' : 'ne']);
    }
    if (st.range) r.push(['Dosah', st.range >= 1900 ? 'celá mapa' : Math.round(E.effRange(t))]);
    if (t.type === 'zlaty_dul') r.push([t.fx.bank_mode ? 'Do banky' : 'Výnos', `${cz(E.mineIncome(t))} zl/vlna`]);
    if (t.dmgDone) r.push(['Zničil', cz(t.dmgDone)]);
    let h = this.hlavicka(this.ikona(t.type), def.name, def.desc) + this.staty(r);
    if (!moje) return `${h}<div class="ob-navod">🔒 Věž hráče <b>${esc(this.jmeno(t.owner))}</b>. Vylepšit nebo prodat ji může jen on.</div><button type="button" class="ob-btn ob-siroke" data-akce="strom" data-typ="${t.type}">📖 Všechna vylepšení</button>`;
    if (t.type === 'oblehaci_mozdir') h += `<div class="ob-radek"><button type="button" class="ob-btn" data-akce="zamer">🎯 Zvolit cíl</button>${t.fx.allow_auto_follow_target ? `<button type="button" class="ob-btn${t.follow ? ' on' : ''}" data-akce="sleduj">👁️ Sledovat slizáky</button>` : ''}</div>`;
    if (t.type === 'gryfi_jezdec' && t.fx.flight_modes_unlocked) h += `<div class="ob-volby">${LETY.map(([k, n]) => `<button type="button" class="${(t.gryf?.mode || 'circle') === k ? 'on' : ''}" data-akce="let" data-rezim="${k}">${n}</button>`).join('')}</div>`;
    if (E.towerHasAttack(t) && !(t.type === 'kladec_pasti' && !t.fx.allow_target_priority) && !(t.type === 'oblehaci_mozdir' && !t.follow) && !(t.type === 'gryfi_jezdec' && st.mode !== 'targeted_homing_stream')) h += this.cileni(t.target);
    if (t.fx.toggle_submerge_mode) h += `<button type="button" class="ob-btn ob-siroke" data-akce="rezim">${t.mode === 'lighthouse' ? '⛵ Přepnout na střelbu' : '🗼 Přepnout na maják'}</button>`;
    if (t.fx.bank_mode) h += `<div class="ob-hrac"><span>🏦 V bance ${cz(t.bank)} / ${cz(t.fx.bank_capacity || 7500)}</span><button type="button" class="ob-btn" data-akce="banka" ${t.bank > 0 ? '' : 'disabled'}>Vybrat</button></div>`;
    if (this.muj.debt > 0 && t.type === 'zlaty_dul') h += `<p class="ob-pozor">Zbývá splatit ${cz(this.muj.debt)} zl.</p>`;
    if (t.ability) h += `<div class="ob-navod">✨ <b>${esc(t.ability.name)}</b>: ${popis(t.ability.effect || '')}</div>`;
    for (let p = 0; p < 3; p++) {
      const u = t.up[p], dalsi = def.paths[p][u], ok = E.canUpgradePath(t, p);
      let tl;
      if (!dalsi) tl = '<small class="ob-hotovo">Hotovo ✓</small>';
      else if (!ok.ok) tl = `<small>🔒 ${esc(ok.why)}</small>`;
      else {
        const c = E.jako(this.ja, () => E.upgradeCost(t, p));
        tl = `<button type="button" class="ob-vylepsi${this.muj.gold < c.gold ? ' draho' : ''}" data-akce="vylepsi" data-p="${p}"><b>${esc(dalsi.name)}</b><small>${popis(dalsi.desc)}</small><em>${c.gold ? `${cz(c.gold)} zl` : 'zdarma'}</em></button>`;
      }
      h += `<div class="ob-vetev" style="--vc:${BARVY_VETVI[p]}"><div><small>${esc(u ? def.paths[p][u - 1].name : `Větev ${p + 1}`)}</small><span class="ob-body">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < u ? 'on' : ''}"></i>`).join('')}</span></div>${tl}</div>`;
    }
    return `${h}<div class="ob-radek"><button type="button" class="ob-btn" data-akce="strom" data-typ="${t.type}">📖 Vylepšení</button><button type="button" class="ob-btn" data-akce="prodej">Prodat za ${cz(E.sellValue(t))} zl</button></div>`;
  },
  panelHrdiny(h) {
    const def = this.E.HDEF[h.id], L = def.levels, dalsi = L[h.level], od = L[h.level - 1].xp, moje = h.owner === this.ja;
    let s = this.hlavicka(this.ikona(h.id), def.name, moje ? def.role : `Hrdina hráče ${this.jmeno(h.owner)}`);
    s += `<div class="ob-uroven"><b>Úroveň ${h.level}</b><span><i style="width:${dalsi ? Math.min(100, (h.xp - od) / (dalsi.xp - od) * 100).toFixed(0) : 100}%"></i></span></div>`;
    s += this.staty([['Poškození', h.st.damage], ['Dosah', h.st.range], ['Útoky', `${(this.E.speedMul(h) / h.st.interval).toFixed(1)}/s`], ['Vidí 👻', h.st.camo ? 'ano' : 'ne'], ['Zničil', cz(h.dmgDone || 0)]]);
    s += `<div class="ob-navod"><b>${esc(def.passive.name)}</b>: ${popis(def.passive.description)}</div>`;
    if (dalsi) s += `<p class="ob-pozor">Úroveň ${h.level + 1}: ${popis(dalsi.text)}</p>`;
    if (moje) s += `${this.cileni(h.target)}<button type="button" class="ob-btn ob-siroke" data-akce="presun" ${this.muj.gold < this.E.PRESUN_HRDINY ? 'disabled' : ''}>Přesunout za ${this.E.PRESUN_HRDINY} zl</button>`;
    return `${s}<details><summary>Všechny úrovně</summary>${L.map((l) => `<div class="${l.level <= h.level ? 'on' : ''}"><b>${l.level}</b> ${popis(l.text)}</div>`).join('')}</details>`;
  },
  panelBosse(e) {
    const n = e.seal ? Math.ceil(e.seal.s * e.seal.n - 1e-6) : 0;
    return `${this.hlavicka('👑', e.def.name, e.def.look || '')}${this.staty([['Životy', `${cz(e.hp)} / ${cz(e.maxHp)}`], ['Pečeť', n ? `${n} / ${e.seal.n}` : 'rozbitá']])}
      <div class="ob-navod">${n ? 'Runová pečeť pohltí 75 % poškození a praská ranami. Rozbít ji umí i schopnosti katapultu, galéry a hrdinů.' : 'Pečeť je pryč, teď dostává plné poškození.'}</div>`;
  },
  panelPrekazky(o) {
    return `${this.hlavicka('🪨', o.name, 'Uvolní místo pro stavbu.')}<button type="button" class="ob-btn ob-siroke" data-akce="odklid" ${this.muj.gold < o.remove_cost_gold ? 'disabled' : ''}>Odklidit za ${o.remove_cost_gold} zl</button>`;
  },

  // ── Přehled všech vylepšení věže ───────────────────────────
  strom(typ) {
    document.getElementById('obStrom')?.remove();
    const def = this.E.TDEF[typ], t = this.vybranaVez(), up = t?.type === typ ? t.up : [0, 0, 0];
    const o = document.createElement('div');
    o.id = 'obStrom'; o.className = 'ob-strom';
    o.innerHTML = `<div role="dialog" aria-label="Vylepšení">${this.hlavicka(this.ikona(typ), def.name, def.desc)}
      <div class="ob-strom-mrizka">${[0, 1, 2].map((p) => `<div style="--vc:${BARVY_VETVI[p]}">${def.paths[p].map((u, i) => `<div class="ob-uzel${up[p] > i ? ' on' : ''}"><canvas width="128" height="128" data-p="${p}" data-u="${i + 1}"></canvas><div><b>${i + 1}. ${esc(u.name)}</b><em>${cz(u.cost * this.G.costMul)} zl</em><small>${popis(u.desc)}</small></div></div>`).join('')}</div>`).join('')}</div>
      <small>Jedna větev jde až na úroveň 5, druhá nejvýš na 2, třetí zůstane zavřená. Úroveň 5 každé větve smí na mapě stát jen jednou.</small></div>`;
    o.onclick = (e) => { if (e.target === o || e.target.closest('.ob-x')) o.remove(); };
    document.body.appendChild(o);
    for (const c of o.querySelectorAll('canvas')) { const u = [0, 0, 0]; u[c.dataset.p] = Number(c.dataset.u); this.TR.towerPreview(c.getContext('2d'), typ, 64, 64, 1.45, u); }
  },

  // ── Tipy při prvním setkání (každý nejvýš dvakrát) ─────────
  hledejTipy() {
    for (const e of this.G.enemies) {
      const k = [e.seal && 'seal', e.camo && 'duchsliz', e.armored && !e.def.boss && 'armored', e.regrow && 'dorustajici', e.fort && 'kamenny', e.haste && 'zrychleny', e.bubble && 'runovy_stit', ...e.def.traits];
      for (const x of k) if (x && TIPY[x] && !this.videne.has(x)) { this.videne.add(x); this.tipy.push(x); }
    }
    if (!this.tipT && this.tipy.length) this.dalsiTip();
  },
  dalsiTip() {
    let pocty = {};
    try { pocty = JSON.parse(nacti('gh_obrana_tipy') || '{}') || {}; } catch { /* poškozený záznam */ }
    const k = this.tipy.shift();
    if (!k) return;
    if ((pocty[k] || 0) >= 2) { this.dalsiTip(); return; }
    pocty[k] = (pocty[k] || 0) + 1; uloz('gh_obrana_tipy', JSON.stringify(pocty));
    this.q('.ob-tip span').innerHTML = TIPY[k];
    this.q('.ob-tip').hidden = false;
    this.tipT = setTimeout(() => this.zavriTip(), 8000);
  },
  zavriTip() { clearTimeout(this.tipT); this.tipT = 0; if (this.root) this.q('.ob-tip').hidden = true; },
};
