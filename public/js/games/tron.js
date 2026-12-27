// Tron – plátno. Server posílá krok každých 180 ms, mezi kroky se
// hlava motorky dokresluje plynule.
import { N, KROK_MS, BARVY } from '/shared/games/tron/sim.js';
import { zaloz, uklid, nastav, hraci, jmeno, stav } from './spolecne.js';

const KLAVESY = {
  ArrowUp: -N, KeyW: -N, ArrowDown: N, KeyS: N, ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1,
};

export default {
  id: 'tron',

  async mount(ctx) {
    const $ = this.$ = zaloz(this, ctx, 'tr', `
      <aside class="hr-bok"><div class="hr-nadpis" id="trKolo"></div><div id="trHraci"></div>
        <div class="hr-pozn">Zatáčí se šipkami nebo WASD, na mobilu tažením prstu. Dozadu to nejde.</div></aside>
      <div class="hr-hlavni"><div class="hr-stav" id="trStav"></div><div class="hr-plocha" id="trPlocha"><canvas id="trDraha"></canvas></div></div>`);
    this.c = $('trDraha');
    this.klavesa = (e) => {
      const d = KLAVESY[e.code];
      if (!d || e.target.matches?.('input,textarea')) return;
      e.preventDefault();
      if (!e.repeat) ctx.send('input', { d });
    };
    window.addEventListener('keydown', this.klavesa);
    // Tažení se vyhodnocuje průběžně, takže jde zatočit víckrát bez zvednutí prstu.
    let p = null;
    const plocha = $('trPlocha');
    plocha.onpointerdown = (e) => { p = [e.clientX, e.clientY]; plocha.setPointerCapture(e.pointerId); };
    plocha.onpointermove = (e) => {
      if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      ctx.send('input', { d: Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * N });
      p = [e.clientX, e.clientY];
    };
    plocha.onpointerup = plocha.onpointercancel = () => { p = null; };
    this.update(ctx.view);
    const smycka = () => { if (!this.root) return; this.kresli(); this.raf = requestAnimationFrame(smycka); };
    smycka();
  },

  update(v) {
    this.view = v;
    this.kdy = performance.now();
    const { $, ctx } = this, ja = v.motorky[ctx.myUid];
    $('trKolo').textContent = v.vyher > 1 ? `${v.kolo}. kolo, hraje se do ${v.vyher}` : 'Hráči';
    nastav($('trHraci'), hraci(ctx, v.seats.map((uid, i) => ({ uid, barva: BARVY[i], ven: !v.motorky[uid]?.zije, info: v.body[uid] ?? 'pryč' }))));
    const text = v.faze === 'start' ? 'Připrav se…'
      : v.faze === 'konec' ? (v.vitezKola ? `Kolo bere ${jmeno(ctx, v.vitezKola)}` : 'Nikdo nepřežil')
        : ja?.zije ? 'Jízda!' : 'Naboural jsi';
    stav($('trStav'), text, v.faze === 'start' ? `${Math.ceil(v.zbyvaMs / 1000)}` : '', ja?.zije);
  },

  kresli() {
    const v = this.view, c = this.c, pl = this.$('trPlocha');
    const sz = Math.floor(Math.min(pl.clientWidth, pl.clientHeight));
    if (sz < 40) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (c.width !== Math.round(sz * dpr)) { c.width = c.height = Math.round(sz * dpr); c.style.width = c.style.height = `${sz}px`; }
    const g = c.getContext('2d'), B = sz / N;
    const X = (p) => (p % N + 0.5) * B, Y = (p) => (Math.floor(p / N) + 0.5) * B;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#080812'; g.fillRect(0, 0, sz, sz);
    g.strokeStyle = 'rgba(255,255,255,.045)'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i <= N; i += 2) { g.moveTo(i * B, 0); g.lineTo(i * B, sz); g.moveTo(0, i * B); g.lineTo(sz, i * B); }
    g.stroke();
    const t = Math.min(1, (performance.now() - this.kdy) / KROK_MS);
    g.lineCap = g.lineJoin = 'round';
    v.seats.forEach((uid, i) => {
      const m = v.motorky[uid];
      if (!m) return;
      const pred = m.stopa.length ? m.stopa[m.stopa.length - 1] : m.pole;
      const k = m.zije ? t : 1;
      const x = X(pred) + (X(m.pole) - X(pred)) * k, y = Y(pred) + (Y(m.pole) - Y(pred)) * k;
      g.globalAlpha = m.zije ? 1 : 0.4;
      g.strokeStyle = BARVY[i]; g.shadowColor = BARVY[i]; g.shadowBlur = m.zije ? 9 : 0;
      if (m.stopa.length) {
        g.lineWidth = B * 0.62; g.beginPath(); g.moveTo(X(m.stopa[0]), Y(m.stopa[0]));
        for (const p of m.stopa) g.lineTo(X(p), Y(p));
        g.lineTo(x, y); g.stroke();
      }
      g.fillStyle = m.zije ? '#fff' : '#777';
      g.beginPath(); g.arc(x, y, B * (uid === this.ctx.myUid ? 0.62 : 0.5), 0, 7); g.fill();
      if (v.faze === 'start' && uid === this.ctx.myUid) {
        g.lineWidth = 2; g.beginPath(); g.arc(x, y, B * (1.6 + Math.sin(performance.now() / 130) * 0.4), 0, 7); g.stroke();
        const dx = Math.abs(m.smer) === 1 ? m.smer : 0, dy = dx ? 0 : Math.sign(m.smer);
        g.beginPath(); g.moveTo(x + dx * B * 2.4, y + dy * B * 2.4); g.lineTo(x + dx * B * 4, y + dy * B * 4); g.stroke();
      }
    });
    g.globalAlpha = 1; g.shadowBlur = 0;
  },

  event() {},
  resize() {},
  unmount() {
    window.removeEventListener('keydown', this.klavesa);
    cancelAnimationFrame(this.raf);
    uklid(this);
  },
};
