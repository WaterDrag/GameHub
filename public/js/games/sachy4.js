// Šachy pro čtyři – křížová deska v DOM. Každý se dívá ze své strany.
import { N, BARVY, NAZVY, platne } from '/shared/games/sachy4/pravidla.js';
import { zaloz, uklid, nastav, hraci, jmeno, stav, cas, potvrd } from './spolecne.js';

// Figurky jsou kreslené, ne ze znakové sady: ta je na každém zařízení jiná
// a na malém pěšci by nebyla poznat barva.
const PATA = 'M9 40h27v-4l-3-3H12l-3 3z';
const ZNAK = {
  P: 'M22.5 8a6 6 0 0 1 4 10.500l4 2.5-3 2.500c.5 4 2 7 5 9.500H12.500c3-2.5 4.5-5.5 5-9.500l-3-2.5 4-2.500A6 6 0 0 1 22.5 8z',
  R: 'M11 7h6v4h3V7h5v4h3V7h6v9l-4 3v11l2 3H13l2-3V19l-4-3z',
  N: 'M13 33c0-8 8-10 8-15-3 2-5 5-9 6l-3-4 6-9 1-5 4 3c9 0 14 8 14 24z',
  B: 'M22.5 4a3 3 0 0 1 2 5c5 4 8 9 7 14-1 3-3 4-4 5l2 5h-14l2-5c-1-1-3-2-4-5-1-5 2-10 7-14a3 3 0 0 1 2-5z',
  Q: 'M7 11l7 9 2-13 6.5 12L29 7l2 13 7-9-4 18-1 4H12l-1-4z',
  K: 'M20.5 3h4v4h4v4h-4v5c5-5 13-3 13 4 0 5-4 8-5 13h-20c-1-5-5-8-5-13 0-7 8-9 13-4v-5h-4V7h4z',
};
const JMENA = { Q: 'dáma', R: 'věž', B: 'střelec', N: 'jezdec' };
const znak = (h, t) => `<svg class="c4-fig h${h}" viewBox="0 0 45 45"><path d="${ZNAK[t]}"/><path d="${PATA}"/></svg>`;

// Řádek a sloupec na obrazovce → pole na desce, aby moje figury byly dole.
const OTOC = [(r, c) => [r, c], (r, c) => [c, N - 1 - r], (r, c) => [N - 1 - r, N - 1 - c], (r, c) => [N - 1 - c, r]];

export default {
  id: 'sachy4',

  async mount(ctx) {
    const $ = this.$ = zaloz(this, ctx, 'c4', `
      <aside class="hr-bok">
        <div class="hr-nadpis">Hráči a hodiny</div><div id="c4Hraci"></div>
        <div class="hr-pozn">Hraje se po směru hodin. Kdo nemá legální tah, vypadá. Krále napadeného jedním hráčem může sebrat jiný.</div>
        <button type="button" class="hr-btn zle" id="c4Vzdat">Vzdát se</button>
      </aside>
      <div class="hr-hlavni"><div class="hr-stav" id="c4Stav"></div><div class="hr-plocha"><div class="c4-deska" id="c4Deska"></div></div></div>
      <div class="hr-okno hidden" id="c4Promo"><div><b>Na co pěšce proměnit?</b><div class="c4-promo" id="c4Rada"></div></div></div>`);
    this.vybrane = null;
    this.promo = null;
    const otoc = OTOC[Math.max(0, ctx.view.mySeat)];
    this.pole = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const el = document.createElement('div'), [a, b] = otoc(r, c), i = a * N + b;
      $('c4Deska').append(el);
      if (!platne(a, b)) { el.className = 'c4-nic'; continue; }
      el.onclick = () => this.klik(i);
      this.pole.push({ el, i, zaklad: `c4-pole ${(a + b) % 2 ? 'tmave' : 'svetle'}` });
    }
    $('c4Promo').onclick = (e) => {
      const p = e.target.closest('[data-p]')?.dataset.p;
      if (p) this.posli({ ...this.promo, promo: p });
      this.promo = null;
      this.render(this.view);
    };
    potvrd($('c4Vzdat'), () => ctx.send('action', { a: 'vzdat' }));
    this.render(ctx.view);
  },

  posli(t) {
    this.vybrane = null;
    this.ctx.send('action', { a: 'tah', od: t.od, na: t.na, promo: t.promo });
  },

  klik(i) {
    const v = this.view;
    if (!v.myTurn) return;
    const t = v.tahy.find((x) => x.od === this.vybrane && x.na === i);
    if (t?.promo) this.promo = { od: t.od, na: t.na };
    else if (t) return this.posli(t);
    else this.vybrane = v.pole[i][0] === String(v.mySeat) && this.vybrane !== i ? i : null;
    this.render(v);
  },

  esc() {
    if (!this.promo) return false;
    this.promo = null;
    this.render(this.view);
    return true;
  },

  update(view) {
    if (!view.myTurn) { this.vybrane = null; this.promo = null; }
    this.view = view;
    this.render(view);
  },

  render(v) {
    const { $, ctx } = this;
    const cile = new Set(v.tahy.filter((t) => t.od === this.vybrane).map((t) => t.na));
    for (const { el, i, zaklad } of this.pole) {
      const f = v.pole[i];
      nastav(el, f ? znak(f[0], f[1]) : '');
      const c = zaklad + (v.posledni && (v.posledni.od === i || v.posledni.na === i) ? ' posledni' : '')
        + (this.vybrane === i ? ' vybrane' : '') + (cile.has(i) ? (f ? ' bere' : ' cil') : '')
        + (f[1] === 'K' && v.sach.includes(Number(f[0])) ? ' sach' : '');
      if (el.className !== c) el.className = c;
    }
    const ja = v.mySeat;
    stav($('c4Stav'), v.myTurn ? (v.sach.includes(ja) ? 'Šach! Chraň krále' : 'Jsi na tahu')
      : ja >= 0 && !v.zije[ja] ? `Vypadl jsi, hraje ${jmeno(ctx, v.seats[v.naTahu])}` : `Hraje ${jmeno(ctx, v.seats[v.naTahu])}`,
    `${NAZVY[v.naTahu].toLowerCase()} · ${cas(v.hodiny[v.naTahu])}`, v.myTurn);
    nastav($('c4Hraci'), hraci(ctx, v.seats.flatMap((uid, h) => (uid ? [{
      uid, barva: BARVY[h], on: h === v.naTahu, ven: !v.zije[h],
      info: v.zije[h] ? cas(v.hodiny[h]) : v.vypadl.find((x) => x.h === h)?.duvod,
    }] : []))));
    $('c4Vzdat').classList.toggle('hidden', ja < 0 || !v.zije[ja]);
    $('c4Promo').classList.toggle('hidden', !this.promo);
    if (this.promo) nastav($('c4Rada'), Object.keys(JMENA).map((t) => `<button type="button" data-p="${t}">${znak(ja, t)}${JMENA[t]}</button>`).join(''));
  },

  event(m) { if (m.kind === 'vypadl') this.ctx.toast(`${m.barva} (${jmeno(this.ctx, m.uid)}) vypadl: ${m.duvod}.`, 'warn', 5000); },
  resize() {},
  unmount() { uklid(this); },
};
