// Labyrinth – deska v SVG. Otočení volného dílku je jen věc toho, kdo
// hraje; na server jde až s tahem.
import { N, POSUVNE, POKLADY, BARVY, DOMA, otevreno } from '/shared/games/labyrint/pravidla.js';
import { zaloz, uklid, nastav, hraci, jmeno, stav, cas } from './spolecne.js';

const SIPKA = { 'r1': '▶', 'r-1': '◀', 's1': '▼', 's-1': '▲' };

function dilek(d) {
  const o = otevreno(d), cara = ['M50 50V0', 'M50 50H100', 'M50 50V100', 'M50 50H0'].filter((_, i) => o[i]).join('');
  return `<svg viewBox="0 0 100 100" class="la-dilek${d.pevny ? ' pevny' : ''}">
    <rect width="100" height="100"/><path class="zed" d="${cara}"/><path class="cesta" d="${cara}"/>
    ${d.poklad !== null ? `<text x="50" y="53">${POKLADY[d.poklad]}</text>` : ''}</svg>`;
}

export default {
  id: 'labyrint',

  async mount(ctx) {
    const sipky = [];
    for (const i of POSUVNE) for (const smer of [1, -1]) {
      sipky.push(`<button type="button" data-t="r,${i},${smer}" style="grid-row:${i + 2};grid-column:${smer === 1 ? 1 : N + 2}">${SIPKA[`r${smer}`]}</button>`);
      sipky.push(`<button type="button" data-t="s,${i},${smer}" style="grid-column:${i + 2};grid-row:${smer === 1 ? 1 : N + 2}">${SIPKA[`s${smer}`]}</button>`);
    }
    const $ = this.$ = zaloz(this, ctx, 'la', `
      <aside class="hr-bok">
        <div class="la-cil"><small>Hledáš</small><b id="laCil"></b></div>
        <div class="la-volny"><small>Volný dílek</small><button type="button" id="laVolny" title="Otočit (R)"></button><span>klepnutím otočíš</span></div>
        <div class="hr-nadpis">Sebrané poklady</div><div id="laHraci"></div>
      </aside>
      <div class="hr-hlavni"><div class="hr-stav" id="laStav"></div>
        <div class="hr-plocha"><div class="la-deska" id="laDeska">${sipky.join('')}
        ${Array.from({ length: N * N }, (_, i) => `<div class="la-pole" data-p="${i}" style="grid-row:${Math.floor(i / N) + 2};grid-column:${i % N + 2}"></div>`).join('')}</div></div></div>`);
    this.rot = 0;
    this.pole = [...$('laDeska').querySelectorAll('.la-pole')];
    this.sipky = [...$('laDeska').querySelectorAll('[data-t]')];
    $('laDeska').onclick = (e) => {
      const v = this.view, t = e.target.closest('[data-t]'), p = e.target.closest('[data-p]');
      if (t && !t.disabled) {
        const [osa, i, smer] = t.dataset.t.split(',');
        ctx.send('action', { a: 'zatlac', osa, i: Number(i), smer: Number(smer), rot: (v.volny.rot + this.rot) % 4 });
      } else if (p && v.dosah.includes(Number(p.dataset.p))) ctx.send('action', { a: 'jdi', kam: Number(p.dataset.p) });
    };
    const otoc = () => { if (this.view.faze === 'zatlac') { this.rot = (this.rot + 1) % 4; this.render(this.view); } };
    $('laVolny').onclick = otoc;
    this.klavesa = (e) => { if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) otoc(); };
    window.addEventListener('keydown', this.klavesa);
    this.render(ctx.view);
  },

  update(view) {
    if (view.faze !== this.view.faze || view.naTahu !== this.view.naTahu) this.rot = 0;
    this.view = view;
    this.render(view);
  },

  render(v) {
    const { $, ctx } = this;
    nastav($('laCil'), v.mySeat < 0 ? '–' : v.cil === null ? '🏠 <span>cestu domů</span>' : POKLADY[v.cil]);
    nastav($('laVolny'), dilek({ ...v.volny, rot: (v.volny.rot + this.rot) % 4 }));
    $('laVolny').disabled = !(v.myTurn && v.faze === 'zatlac');
    this.pole.forEach((el, i) => {
      const domov = DOMA.indexOf(i);
      const kdo = v.figurky.flatMap((p, h) => (p === i && !v.pryc[h] ? [h] : []));
      nastav(el, dilek(v.deska[i])
        + (domov >= 0 && domov < v.seats.length ? `<i class="la-domov" style="--c:${BARVY[domov]}"></i>` : '')
        + (kdo.length ? `<div class="la-figurky">${kdo.map((h) => `<i class="${h === v.mySeat ? 'ja' : ''}" style="--c:${BARVY[h]}"></i>`).join('')}</div>` : ''));
      el.classList.toggle('dosah', v.dosah.includes(i));
      el.classList.toggle('cil', v.cil !== null ? v.deska[i].poklad === v.cil : i === DOMA[v.mySeat]);
    });
    for (const b of this.sipky) {
      const [osa, i, smer] = b.dataset.t.split(','), p = v.posledni;
      b.disabled = !(v.myTurn && v.faze === 'zatlac') || !!(p && p.osa === osa && p.i === Number(i) && p.smer === -Number(smer));
    }
    stav($('laStav'), !v.myTurn ? `Hraje ${jmeno(ctx, v.seats[v.naTahu])}` : v.faze === 'zatlac' ? 'Otoč dílek a zatlač ho šipkou' : 'Vyber, kam dojdeš',
      cas(v.casLeft), v.myTurn);
    nastav($('laHraci'), hraci(ctx, v.seats.map((uid, h) => ({ uid, barva: BARVY[h], on: h === v.naTahu, ven: v.pryc[h], info: `${v.mam[h]}/${v.celkem[h]}` }))));
  },

  event(m) {
    if (m.kind === 'poklad') this.ctx.toast(`${jmeno(this.ctx, m.uid)} má ${m.poklad} (${m.mam}/${m.z})${m.mam === m.z ? ' a jde domů!' : ''}`, m.uid === this.ctx.myUid ? 'success' : 'info');
  },
  resize() {},
  unmount() { window.removeEventListener('keydown', this.klavesa); uklid(this); },
};
