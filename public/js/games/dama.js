// Dáma – deska v DOM. Svítí jen to, co server poslal v `tahy`.
import { zaloz, uklid, nastav, hraci, jmeno, stav, cas, potvrd } from './spolecne.js';

export default {
  id: 'dama',

  async mount(ctx) {
    const $ = this.$ = zaloz(this, ctx, 'dm', `
      <aside class="hr-bok">
        <div class="hr-nadpis">Hráči</div><div id="dmHraci"></div>
        <div class="hr-pozn">Skákat se musí. Kámen skáče jen dopředu, dáma jezdí po celé úhlopříčce.</div>
        <button type="button" class="hr-btn zle" id="dmVzdat">Vzdát se</button>
      </aside>
      <div class="hr-hlavni"><div class="hr-stav" id="dmStav"></div><div class="hr-plocha"><div class="dm-deska" id="dmDeska"></div></div></div>`);
    this.vybrane = null;
    $('dmDeska').innerHTML = Array.from({ length: 64 }, (_, i) => `<div class="dm-pole ${((i >> 3) + i % 8) % 2 ? 'tmave' : 'svetle'}"><i></i></div>`).join('');
    this.pole = [...$('dmDeska').children];
    // Černý se dívá ze své strany, deska se mu otočí.
    this.pole.forEach((el, i) => { el.onclick = () => this.klik(this.view.moje === 1 ? i : 63 - i); });
    potvrd($('dmVzdat'), () => ctx.send('action', { a: 'vzdat' }));
    this.render(ctx.view);
  },

  klik(i) {
    const v = this.view;
    if (!v.myTurn) return;
    const t = v.tahy.find((x) => x.od === this.vybrane && x.na === i);
    if (t) {
      this.vybrane = null;
      return void this.ctx.send('action', { a: 'tah', od: t.od, na: t.na });
    }
    if (v.pole[i] * v.moje > 0 && !v.tahy.some((x) => x.od === i)) {
      this.ctx.toast(v.tahy[0]?.pres !== null ? 'Musíš hrát kamenem, který může skákat.' : 'Tenhle kámen nemá kam táhnout.', 'warn');
    }
    this.vybrane = v.tahy.some((x) => x.od === i) && this.vybrane !== i ? i : null;
    this.render(v);
  },

  update(view) {
    if (!view.myTurn) this.vybrane = null;
    if (view.myTurn && view.skok !== null) this.vybrane = view.skok;   // pokračuje se tím samým
    this.view = view;
    this.render(view);
  },

  render(v) {
    const { $, ctx } = this;
    this.pole.forEach((el, z) => {
      const i = v.moje === 1 ? z : 63 - z, k = v.pole[i];
      const cil = v.tahy.some((t) => t.od === this.vybrane && t.na === i);
      const c = `dm-pole ${((i >> 3) + i % 8) % 2 ? 'tmave' : 'svetle'}${cil ? ' cil' : ''}`
        + (v.posledni && (v.posledni.od === i || v.posledni.na === i) ? ' posledni' : '')
        + (v.tahy.some((t) => t.od === i) ? ' muze' : '') + (this.vybrane === i ? ' vybrane' : '');
      if (el.className !== c) el.className = c;
      const f = k ? `${k > 0 ? 'bily' : 'cerny'}${Math.abs(k) === 2 ? ' dama' : ''}` : '';
      if (el.firstChild.className !== f) el.firstChild.className = f;
    });
    const na = v.seats[v.naTahu === 1 ? 0 : 1];
    stav($('dmStav'), v.myTurn ? (v.skok !== null ? 'Skákej dál!' : v.tahy[0]?.pres != null ? 'Musíš skákat' : 'Jsi na tahu') : `Hraje ${jmeno(ctx, na)}`,
      `${v.tah}. tah · ${cas(v.casLeft)}`, v.myTurn);
    nastav($('dmHraci'), hraci(ctx, v.seats.map((uid, i) => {
      const b = i ? -1 : 1;
      return { uid, barva: i ? '#a8322a' : '#f3ead8', on: v.naTahu === b, info: v.pole.filter((k) => k * b > 0).length };
    })));
  },

  event() {},
  resize() {},
  unmount() { uklid(this); },
};
