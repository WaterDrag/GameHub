// ─────────────────────────────────────────────────────────────
//  Scribble – plátno a tipy.
//
//  Plátno má u všech stejný počet bodů (1000×714) a jen se roztahuje.
//  Vylévání barvy by jinak na různě velkých obrazovkách vyteklo jinudy.
// ─────────────────────────────────────────────────────────────
import { zaloz, uklid, nastav, esc, jmeno, hraci, cas } from './spolecne.js';

const W = 1000, H = 714;
const BARVY = ['#111118', '#7a7a85', '#ffffff', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899', '#a16207'];
const TLOUSTKY = [4, 9, 20, 40];
const POSILEJ_MS = 45;

function vylij(g, x0, y0, hex) {
  const img = g.getImageData(0, 0, W, H), d = new Uint32Array(img.data.buffer);
  const n = parseInt(hex.slice(1), 16), nova = (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0;
  const start = d[y0 * W + x0];
  if (start === nova) return;
  const blizko = (a) => Math.abs((a & 255) - (start & 255)) < 40 && Math.abs((a >> 8 & 255) - (start >> 8 & 255)) < 40 && Math.abs((a >> 16 & 255) - (start >> 16 & 255)) < 40;
  const byl = new Uint8Array(W * H), fronta = [y0 * W + x0];
  byl[fronta[0]] = 1;
  while (fronta.length) {
    const i = fronta.pop(), x = i % W;
    const ok = blizko(d[i]);
    d[i] = nova;                       // obarví se i okraj, jinak kolem čar zůstane světlý lem
    if (!ok) continue;
    for (const s of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (s >= 0 && s < W * H && !byl[s]) { byl[s] = 1; fronta.push(s); }
  }
  g.putImageData(img, 0, 0);
}

export default {
  id: 'scribble',

  async mount(ctx) {
    const $ = this.$ = zaloz(this, ctx, 'sc', `
      <aside class="hr-bok"><div class="hr-nadpis" id="scKolo"></div><div id="scHraci"></div></aside>
      <div class="hr-hlavni">
        <div class="sc-hlava"><b id="scSlovo"></b><span id="scCas"></span><i><u id="scPruh"></u></i></div>
        <div class="hr-plocha" id="scPlocha"><div class="sc-obal" id="scObal"><canvas id="scPlatno" width="${W}" height="${H}"></canvas><div class="sc-pres hidden" id="scPres"></div></div></div>
        <div class="sc-nastroje" id="scNastroje">
          <div>${BARVY.map((b) => `<button type="button" class="sc-b" data-b="${b}" style="background:${b}" title="Barva"></button>`).join('')}</div>
          <div>${TLOUSTKY.map((t) => `<button type="button" class="sc-t" data-t="${t}" title="Tloušťka"><i style="width:${5 + t / 2}px;height:${5 + t / 2}px"></i></button>`).join('')}
            <button type="button" data-n="pero" title="Tužka">✏️</button><button type="button" data-n="vypln" title="Vylít barvu">🪣</button><button type="button" data-n="guma" title="Guma">🧽</button>
            <button type="button" data-a="zpet" title="Zpět">↩️</button><button type="button" data-a="smaz" title="Smazat všechno">🗑️</button></div>
        </div>
      </div>
      <aside class="sc-chat"><div class="hr-nadpis">Tipy</div><div class="sc-log" id="scLog"></div>
        <form id="scForm"><input id="scTip" maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Napiš svůj tip…"><button class="hr-btn hl">↵</button></form></aside>`);
    this.g = $('scPlatno').getContext('2d', { willReadFrequently: true });
    this.barva = BARVY[0]; this.tl = 9; this.nastroj = 'pero';
    this.tah = null; this.cary = []; this.verze = -1;

    $('scForm').onsubmit = (e) => {
      e.preventDefault();
      const text = $('scTip').value.trim();
      if (text) ctx.send('action', { a: 'tip', text });
      $('scTip').value = '';
    };
    $('scPres').onclick = (e) => { const i = e.target.closest('[data-i]')?.dataset.i; if (i) ctx.send('action', { a: 'slovo', i: Number(i) }); };
    $('scNastroje').onclick = (e) => {
      const d = e.target.closest('button')?.dataset;
      if (!d || !this.smim()) return;
      if (d.b) { this.barva = d.b; if (this.nastroj === 'guma') this.nastroj = 'pero'; }
      if (d.t) this.tl = Number(d.t);
      if (d.n) this.nastroj = d.n;
      if (d.a) ctx.send('input', { a: d.a });       // provede se, až to potvrdí server
      this.nastroje();
    };
    const c = $('scPlatno');
    const bod = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map((x) => Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000); };
    c.onpointerdown = (e) => {
      if (!this.smim() || e.button || this.tah) return;
      e.preventDefault();
      const [x, y] = bod(e);
      if (this.nastroj === 'vypln') return void ctx.send('input', { a: 'vypln', x, y, c: this.barva });
      c.setPointerCapture(e.pointerId);
      const g = this.nastroj === 'guma';
      this.tah = { id: e.pointerId, posl: [x, y], ceka: [], c: g ? '#ffffff' : this.barva, s: this.tl };
      ctx.send('input', { a: 'cara', c: this.barva, g, s: this.tl, p: [x, y] });
      this.usek(this.tah, [x, y]);
      this.casovac = setInterval(() => this.posli(), POSILEJ_MS);
    };
    c.onpointermove = (e) => {
      if (this.tah?.id !== e.pointerId) return;
      for (const u of e.getCoalescedEvents?.() || [e]) {
        const [x, y] = bod(u), p = this.tah.posl;
        if (Math.hypot(x - p[0], y - p[1]) < 0.003) continue;
        this.usek(this.tah, [...p, x, y]);
        this.tah.posl = [x, y];
        this.tah.ceka.push(x, y);
      }
    };
    c.onpointerup = c.onpointercancel = (e) => { if (this.tah?.id === e.pointerId) this.konecTahu(); };
    this.ro = new ResizeObserver(() => {
      const p = $('scPlocha'), w = Math.min(p.clientWidth, p.clientHeight * W / H);
      $('scObal').style.width = `${w}px`; $('scObal').style.height = `${w * H / W}px`;
    });
    this.ro.observe($('scPlocha'));
    if (ctx.view.platno) this.cele(ctx.view.platno); else this.prekresli();
    this.nastroje();
    this.render(ctx.view);
  },

  smim() { return this.view.kreslim && this.view.faze === 'kresba'; },
  posli() {
    const t = this.tah;
    if (t?.ceka.length) this.ctx.send('input', { a: 'dal', p: t.ceka.splice(0, 400) });
  },
  konecTahu() { clearInterval(this.casovac); while (this.tah?.ceka.length) this.posli(); this.tah = null; },

  // ── Kreslení ───────────────────────────────────────────────
  usek(cara, p) {
    const g = this.g;
    g.strokeStyle = cara.c; g.lineWidth = cara.s; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.moveTo(p[0] * W, p[1] * H);
    if (p.length === 2) g.lineTo(p[0] * W + 0.1, p[1] * H);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * W, p[i + 1] * H);
    g.stroke();
  },
  cara(c) {
    if (c.v) vylij(this.g, Math.min(W - 1, Math.round(c.v[0] * W)), Math.min(H - 1, Math.round(c.v[1] * H)), c.c);
    else this.usek(c, c.p);
  },
  prekresli() { this.g.fillStyle = '#fff'; this.g.fillRect(0, 0, W, H); for (const c of this.cary) this.cara(c); },
  cele({ v, cary }) { this.verze = v; this.cary = cary; this.prekresli(); },

  event(m) {
    if (m.kind === 'platno') return this.cele(m);
    if (m.kind === 'blizko') return this.ctx.toast(`„${m.text}“ je hodně blízko!`, 'warn');
    if (m.kind !== 'kresba') return;
    if (m.v !== this.verze + 1) return;            // něco uteklo, doplní to `update`
    this.verze = m.v;
    const posl = this.cary[this.cary.length - 1];
    // Vlastní čáru už mám nakreslenou, jen si ji zapíšu.
    const ja = this.view.kreslim;
    if (m.a === 'cara') { this.cary.push(m.cara); if (!ja || m.cara.v) this.cara(m.cara); } else if (m.a === 'dal') {
      if (!ja) this.usek(posl, [...posl.p.slice(-2), ...m.p]);
      posl.p.push(...m.p);
    } else { if (m.a === 'smaz') this.cary = []; else this.cary.pop(); this.prekresli(); }
  },

  update(v) {
    if (v.faze !== 'kresba') this.konecTahu();
    if (v.faze === 'vyber' && this.view.faze !== 'vyber') { this.cary = []; this.verze = v.verze; this.prekresli(); }
    this.view = v;
    if (v.verze !== this.verze && !(this.zadal > Date.now() - 1000)) {
      this.zadal = Date.now();
      this.ctx.send('input', { a: 'platno' });
    }
    this.render(v);
  },

  nastroje() {
    for (const b of this.$('scNastroje').querySelectorAll('button')) {
      const d = b.dataset;
      b.classList.toggle('sel', d.b === this.barva || Number(d.t) === this.tl || d.n === this.nastroj);
    }
  },

  render(v) {
    const { $, ctx } = this, uhodl = v.uhodli.includes(ctx.myUid);
    $('scKolo').textContent = `Kolo ${v.kolo} z ${v.kol}`;
    const poradi = [...v.seats].sort((a, b) => v.body[b] - v.body[a]);
    nastav($('scHraci'), hraci(ctx, poradi.map((uid) => ({
      uid, barva: v.uhodli.includes(uid) ? 'var(--ok)' : uid === v.kresli ? 'var(--warn)' : 'var(--brd2)', on: uid === v.kresli,
      info: `${uid === v.kresli ? '✏️ ' : ''}${v.body[uid]}`,
    }))));
    const maska = v.maska?.split(' ').map((s) => `<span>${'<i></i>'.repeat(s.length)}</span><small>${s.length}</small>`).join('');
    nastav($('scSlovo'), v.slovo ? esc(v.slovo) : maska || '…');
    $('scCas').textContent = cas(v.zbyvaMs);
    const dil = v.zbyvaMs / v.celkemMs;
    $('scPruh').style.width = `${dil * 100}%`;
    $('scPruh').style.background = dil > 0.5 ? 'var(--ok)' : dil > 0.25 ? 'var(--warn)' : 'var(--bad)';

    const pres = v.faze === 'vyber'
      ? (v.kreslim ? `<b>Co nakreslíš?</b><div>${v.nabidka.map((s, i) => `<button type="button" class="hr-btn hl" data-i="${i}">${esc(s)}</button>`).join('')}</div>` : `<b>${esc(jmeno(ctx, v.kresli))} vybírá slovo…</b>`)
      : v.faze === 'vysledek' ? `<b>Slovo bylo: ${esc(v.slovo)}</b><p>${Object.entries(v.zisk).map(([u, b]) => `${esc(jmeno(ctx, u))} +${b}`).join('<br>') || 'Nikdo neuhodl.'}</p>` : '';
    nastav($('scPres'), pres);
    $('scPres').classList.toggle('hidden', !pres);

    this.root.classList.toggle('kreslim', this.smim());
    const tip = $('scTip');
    tip.disabled = v.faze === 'kresba' && (v.kreslim || uhodl);
    tip.placeholder = v.kreslim && v.faze === 'kresba' ? 'Kreslíš, psát nemůžeš' : uhodl ? 'Slovo už znáš' : 'Napiš svůj tip…';
    if (nastav($('scLog'), v.log.map((z) => `<div class="${z.typ}">${z.uid ? `<b>${esc(jmeno(ctx, z.uid))}</b> ` : ''}${esc(z.text)}</div>`).join(''))) $('scLog').scrollTop = 1e6;
  },

  resize() {},
  unmount() { clearInterval(this.casovac); this.tah = null; this.ro?.disconnect(); uklid(this); },
};
