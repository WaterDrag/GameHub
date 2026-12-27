// Go – deska na plátně, vzhled podle předlohy (dřevo a kameny).
import { zaloz, uklid, nastav, hraci, jmeno, stav, cas, potvrd } from './spolecne.js';

const HVEZDY = { 9: [2, 4, 6], 13: [3, 6, 9], 19: [3, 9, 15] };
const cz = (x) => String(x).replace('.', ',');

export default {
  id: 'go',

  async mount(ctx) {
    const $ = this.$ = zaloz(this, ctx, 'go', `
      <aside class="hr-bok">
        <div class="hr-nadpis">Hráči a zajaté kameny</div><div id="goHraci"></div>
        <div class="hr-pozn" id="goPozn"></div>
        <button type="button" class="hr-btn" id="goPas">Pas</button>
        <button type="button" class="hr-btn hl hidden" id="goSouhlas">Souhlasím s počítáním</button>
        <button type="button" class="hr-btn hidden" id="goDal">Hrát dál</button>
        <button type="button" class="hr-btn zle" id="goVzdat">Vzdát se</button>
      </aside>
      <div class="hr-hlavni"><div class="hr-stav" id="goStav"></div><div class="hr-plocha" id="goPlocha"><canvas id="goDeska"></canvas></div></div>`);
    this.nad = -1;
    this.c = $('goDeska');
    this.c.onclick = (e) => {
      const i = this.bod(e), v = this.view;
      if (i < 0) return;
      if (v.faze === 'pocitani') { if (v.pole[i] !== '0') ctx.send('action', { a: 'mrtve', i }); } else if (v.myTurn) ctx.send('action', { a: 'poloz', i });
    };
    this.c.onpointermove = (e) => { const i = e.pointerType === 'mouse' ? this.bod(e) : -1; if (i !== this.nad) { this.nad = i; this.kresli(); } };
    this.c.onpointerleave = () => { this.nad = -1; this.kresli(); };
    $('goPas').onclick = () => ctx.send('action', { a: 'pas' });
    $('goSouhlas').onclick = () => ctx.send('action', { a: 'souhlas' });
    $('goDal').onclick = () => ctx.send('action', { a: 'dal' });
    potvrd($('goVzdat'), () => ctx.send('action', { a: 'vzdat' }));
    this.ro = new ResizeObserver(() => this.kresli(true));
    this.ro.observe($('goPlocha'));
    this.render(ctx.view);
  },

  bod(e) {
    const r = this.c.getBoundingClientRect(), { N } = this.view, bunka = r.width / (N + 1);
    const x = Math.round((e.clientX - r.left) / bunka - 1), y = Math.round((e.clientY - r.top) / bunka - 1);
    return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x;
  },

  update(view) { this.view = view; this.render(view); },

  render(v) {
    const { $, ctx } = this, poc = v.faze === 'pocitani';
    stav($('goStav'), poc ? `Černý ${cz(v.cerny)} : ${cz(v.bily)} bílý`
      : v.myTurn ? (v.pas ? 'Soupeř pasoval, jsi na tahu' : 'Jsi na tahu') : `Hraje ${jmeno(ctx, v.seats[v.naTahu - 1])}`,
    poc ? `počítání · ${cas(v.casLeft)}` : `${v.tah}. tah · ${cas(v.casLeft)}`, v.myTurn || poc);
    nastav($('goHraci'), hraci(ctx, v.seats.map((uid, i) => ({
      uid, barva: i ? '#f4efe0' : '#17130f', on: poc ? v.souhlas.includes(uid) : v.naTahu === i + 1, info: v.zajal[i + 1],
    }))));
    nastav($('goPozn'), poc
      ? 'Křížkem jsou označené mrtvé kameny. Klepnutím na skupinu to změníš, pak musíte souhlasit oba. Když se nedohodnete, platí návrh serveru.'
      : 'Hra končí, když oba pasují. Počítají se vlastní kameny a obklíčená pole, bílý má navíc 6,5 bodu.');
    this.root.classList.toggle('pocita', poc);
    $('goPas').classList.toggle('hidden', poc);
    $('goPas').disabled = !v.myTurn;
    $('goSouhlas').classList.toggle('hidden', !poc);
    $('goSouhlas').disabled = v.souhlas.includes(ctx.myUid);
    $('goDal').classList.toggle('hidden', !poc || !v.muzeDal);
    const podpis = `${v.pole}|${v.posledni}|${v.komu}|${v.mrtve}|${v.myTurn}`;
    if (podpis !== this.podpis) { this.podpis = podpis; this.kresli(); }
  },

  kresli(velikost) {
    const v = this.view, c = this.c;
    if (!v || !this.root) return;
    const pl = this.$('goPlocha'), sz = Math.floor(Math.min(pl.clientWidth, pl.clientHeight));
    if (sz < 40) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (velikost || c.width !== sz * dpr) { c.width = c.height = sz * dpr; c.style.width = c.style.height = `${sz}px`; }
    const g = c.getContext('2d'), { N } = v, B = sz / (N + 1), bod = (n) => (n + 1) * B;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = g.createLinearGradient(0, 0, sz, sz);
    w.addColorStop(0, '#e8b84b'); w.addColorStop(0.5, '#d2a03a'); w.addColorStop(1, '#b8842a');
    g.fillStyle = w; g.fillRect(0, 0, sz, sz);
    g.strokeStyle = 'rgba(58,32,0,.6)'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < N; i++) { g.moveTo(bod(i), bod(0)); g.lineTo(bod(i), bod(N - 1)); g.moveTo(bod(0), bod(i)); g.lineTo(bod(N - 1), bod(i)); }
    g.stroke();
    const kruh = (i, r) => { g.beginPath(); g.arc(bod(i % N), bod(Math.floor(i / N)), r, 0, 7); };
    g.fillStyle = 'rgba(58,32,0,.8)';
    for (const y of HVEZDY[N]) for (const x of HVEZDY[N]) { kruh(y * N + x, Math.max(2, B * 0.09)); g.fill(); }
    g.font = `600 ${Math.max(8, B * 0.32)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < N; i++) {                         // písmeno I se v go vynechává
      g.fillText(String.fromCharCode(i >= 8 ? 66 + i : 65 + i), bod(i), B * 0.32);
      g.fillText(N - i, B * 0.32, bod(i));
    }
    const mrtve = new Set(v.mrtve), R = B * 0.46;
    const kamen = (i, b, alfa) => {
      const x = bod(i % N), y = bod(Math.floor(i / N));
      const gr = g.createRadialGradient(x - R * 0.3, y - R * 0.3, R * 0.05, x, y, R);
      if (b === 1) { gr.addColorStop(0, '#6a6050'); gr.addColorStop(0.6, '#1a1410'); gr.addColorStop(1, '#0a0806'); } else { gr.addColorStop(0, '#fffaf2'); gr.addColorStop(0.7, '#e8e2cc'); gr.addColorStop(1, '#c8c2a8'); }
      g.save(); g.globalAlpha = alfa;
      if (alfa === 1) { g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 4; g.shadowOffsetX = 1; g.shadowOffsetY = 2; }
      g.fillStyle = gr; kruh(i, R); g.fill(); g.restore();
    };
    for (let i = 0; i < N * N; i++) {
      const b = Number(v.pole[i]), x = bod(i % N), y = bod(Math.floor(i / N));
      if (b) kamen(i, b, mrtve.has(i) ? 0.4 : 1);
      if (v.komu && v.komu[i] !== '0' && Number(v.komu[i]) !== b) {
        g.fillStyle = v.komu[i] === '1' ? '#17130f' : '#fffaf0';
        g.fillRect(x - B * 0.13, y - B * 0.13, B * 0.26, B * 0.26);
      }
      if (mrtve.has(i)) {
        g.strokeStyle = '#d02020'; g.lineWidth = 2; g.beginPath();
        g.moveTo(x - R * 0.6, y - R * 0.6); g.lineTo(x + R * 0.6, y + R * 0.6); g.moveTo(x + R * 0.6, y - R * 0.6); g.lineTo(x - R * 0.6, y + R * 0.6); g.stroke();
      }
    }
    if (v.posledni !== null) { g.strokeStyle = v.pole[v.posledni] === '1' ? '#fff' : '#201408'; g.lineWidth = 1.6; kruh(v.posledni, R * 0.45); g.stroke(); }
    if (v.myTurn && this.nad >= 0 && v.pole[this.nad] === '0') kamen(this.nad, v.barva, 0.45);
  },

  event(m) { if (m.kind === 'pas') this.ctx.toast(`${m.barva === 1 ? 'Černý' : 'Bílý'} pasuje.`, 'info'); },
  resize() {},
  unmount() { this.ro?.disconnect(); uklid(this); },
};
