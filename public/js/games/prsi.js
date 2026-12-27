// Prší – stůl. Co smí hráč zahrát, říká server v `moznosti`.
import { BARVY, BARVA_NAZEV, HODNOTA_NAZEV } from '/shared/games/prsi/pravidla.js';
import { zaloz, uklid, nastav, esc, jmeno, stav, cas } from './spolecne.js';

const ZNAK = {
  H: '<path d="M50 88C50 88 10 57 10 31C10 15 22 6 35 6C42 6 48 10 50 15C52 10 58 6 65 6C78 6 90 15 90 31C90 57 50 88 50 88Z" fill="#c0392b"/>',
  B: '<ellipse cx="50" cy="42" rx="30" ry="34" fill="#d4a017" stroke="#a07010" stroke-width="3"/><rect x="33" y="73" width="34" height="9" rx="3" fill="#b8860b"/><circle cx="50" cy="87" r="7" fill="#b8860b"/><ellipse cx="50" cy="26" rx="14" ry="6" fill="#f0cc50"/>',
  L: '<path d="M50 90C50 90 14 62 14 32C14 10 34 4 50 20C66 4 86 10 86 32C86 62 50 90 50 90Z" fill="#2d7a2d" stroke="#1a5c1a" stroke-width="2.5"/><path d="M50 95V20M50 60L30 44M50 47L70 33" fill="none" stroke="#1a5c1a" stroke-width="3" stroke-linecap="round"/>',
  A: '<ellipse cx="50" cy="66" rx="23" ry="28" fill="#8a4a26" stroke="#5a2e12" stroke-width="2.5"/><path d="M25 48C25 26 75 26 75 48Z" fill="#5a3015"/><path d="M50 30V14" stroke="#4a2510" stroke-width="6" stroke-linecap="round"/><path d="M52 18C60 4 76 6 80 10C74 20 62 24 52 18Z" fill="#3a7a20"/>',
};
const znak = (b) => `<svg viewBox="0 0 100 100" aria-hidden="true">${ZNAK[b]}</svg>`;

export default {
  id: 'prsi',

  async mount(ctx) {
    const $ = zaloz(this, ctx, 'kp', `
      <div class="kp-stul">
        <div class="kp-souperi" id="kpSouperi"></div>
        <div class="kp-stred">
          <button type="button" class="kp-balicek" id="kpBalicek" title="Líznout"><span class="kp-karta rub"></span><small id="kpBalicku"></small></button>
          <div id="kpOdhoz" class="kp-odhoz"></div>
          <div class="kp-barva" id="kpBarva"></div>
        </div>
        <div class="kp-log" id="kpLog"></div>
      </div>
      <div class="kp-panel">
        <div class="hr-stav" id="kpStav"></div>
        <div class="kp-tl"><button type="button" class="hr-btn" id="kpLizni">Líznout</button>
          <button type="button" class="hr-btn hl" id="kpStuj">Stojím</button></div>
        <div class="kp-ruka" id="kpRuka"></div>
      </div>
      <div class="hr-okno hidden" id="kpVyber"><div><b>Na jakou barvu změnit?</b>
        <div class="kp-vyber">${BARVY.map((b) => `<button type="button" data-b="${b}">${znak(b)}${BARVA_NAZEV[b]}</button>`).join('')}</div></div></div>`);
    this.$ = $;
    this.svrsek = null;
    $('kpLizni').onclick = $('kpBalicek').onclick = () => {
      if (this.view.myTurn && !this.view.eso) ctx.send('action', { a: 'lizni' });
    };
    $('kpStuj').onclick = () => ctx.send('action', { a: 'stuj' });
    $('kpRuka').onclick = (e) => {
      const i = Number(e.target.closest('[data-i]')?.dataset.i ?? -1), v = this.view;
      if (!v.moznosti.includes(i)) return;
      if (v.ruka[i].r === 'Sv') { this.svrsek = i; this.render(v); } else ctx.send('action', { a: 'zahraj', idx: i });
    };
    $('kpVyber').onclick = (e) => {
      const b = e.target.closest('[data-b]')?.dataset.b;
      if (b) ctx.send('action', { a: 'zahraj', idx: this.svrsek, barva: b });
      this.svrsek = null;                 // klik vedle = rozmyslel si to
      this.render(this.view);
    };
    this.render(ctx.view);
  },

  esc() {
    if (this.svrsek === null) return false;
    this.svrsek = null;
    this.render(this.view);
    return true;
  },

  karta: (k, i, trida = '') => `<div class="kp-karta ${trida}" ${i >= 0 ? `data-i="${i}"` : ''}
    title="${HODNOTA_NAZEV[k.r]} – ${BARVA_NAZEV[k.s]}"><b>${k.r}${znak(k.s)}</b>${znak(k.s)}<b class="dole">${k.r}${znak(k.s)}</b></div>`,

  update(view) {
    if (!view.myTurn) this.svrsek = null;
    this.view = view;
    this.render(view);
  },

  render(v) {
    const { $, ctx } = this;
    const poradi = v.seats.map((_, i) => (Math.max(0, v.mySeat) + i) % v.seats.length).filter((h) => h !== v.mySeat);
    nastav($('kpSouperi'), poradi.map((h) => `<div class="kp-soupec${h === v.naTahu ? ' on' : ''}${v.pryc[h] ? ' ven' : ''}">
      <div><span>${esc(jmeno(ctx, v.seats[h]))}</span><b>${v.pryc[h] ? 'pryč' : v.pocty[h]}</b></div>
      <p>${'<i class="kp-karta rub"></i>'.repeat(Math.min(8, v.pocty[h]))}</p></div>`).join(''));
    nastav($('kpOdhoz'), this.karta(v.vrch, -1));
    $('kpBalicku').textContent = `${v.balicku} karet`;
    nastav($('kpBarva'), `<small>Hraje se</small>${znak(v.barva)}<span>${BARVA_NAZEV[v.barva]}</span>`);
    nastav($('kpLog'), v.log.slice(-4).map((t) => `<div>${esc(t)}</div>`).join(''));

    const text = v.vitez !== null ? 'Konec hry'
      : !v.myTurn ? `Hraje ${jmeno(ctx, v.seats[v.naTahu])}`
        : v.trest ? `Lízni ${v.trest} karty, nebo přebij sedmičkou`
          : v.eso ? 'Stůj, nebo přebij esem' : 'Jsi na tahu';
    stav($('kpStav'), text, cas(v.casLeft), v.myTurn);
    $('kpLizni').disabled = !v.myTurn || v.eso;
    $('kpLizni').textContent = v.trest && v.myTurn ? `Líznout ${v.trest}×` : 'Líznout';
    $('kpStuj').classList.toggle('hidden', !(v.myTurn && v.eso));
    $('kpVyber').classList.toggle('hidden', this.svrsek === null);
    nastav($('kpRuka'), v.ruka.map((k, i) => this.karta(k, i, v.moznosti.includes(i) ? 'lze' : 'nelze')).join(''));
  },

  event(m) {
    if (m.kind !== 'karta') return;
    this.$('kpOdhoz').animate([{ transform: 'scale(.75) rotate(-9deg)' }, { transform: 'none' }], { duration: 240, easing: 'ease-out' });
  },
  resize() {},
  unmount() { uklid(this); },
};
