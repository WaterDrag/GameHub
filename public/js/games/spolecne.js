// Věci, které potřebuje víc deskových her najednou. Hra sama jen kreslí
// pohled ze serveru; tady je založení, úklid a řádky s hráči.

export const esc = (t) => String(t ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Schová plátno Pixi a vloží vlastní DOM hry.
export function zaloz(hra, ctx, trida, html) {
  hra.ctx = ctx;
  hra.view = ctx.view;
  const stage = document.getElementById('stage');
  if (stage) { hra.stageDisplay = stage.style.display; stage.style.display = 'none'; }
  hra.root = document.createElement('div');
  hra.root.className = `hr ${trida}`;
  hra.root.innerHTML = html;
  document.getElementById('view-game').appendChild(hra.root);
  return (id) => hra.root.querySelector(`#${id}`);
}

export function uklid(hra) {
  const stage = document.getElementById('stage');
  if (stage) stage.style.display = hra.stageDisplay ?? '';
  hra.root?.remove();
  hra.root = null;
}

// Pohled chodí čtyřikrát za vteřinu. Kdyby se HTML přepisovalo pokaždé,
// tlačítko by pod kurzorem zmizelo uprostřed kliknutí.
export function nastav(el, html) {
  if (el._html === html) return false;
  el._html = html;
  el.innerHTML = html;
  return true;
}

export function jmeno(ctx, uid) {
  const p = ctx.players.find((x) => x.uid === uid);
  const n = p?.name || 'Hráč';
  return n + (p?.botControlled && !/\(bot\)/i.test(n) ? ' 🤖' : '');
}

// radky: [{uid, barva, on, ven, info}]
export function hraci(ctx, radky) {
  return radky.map((r) => `<div class="hr-hrac${r.on ? ' on' : ''}${r.ven ? ' ven' : ''}">
    <i style="background:${r.barva}"></i>
    <span>${esc(jmeno(ctx, r.uid))}${r.uid === ctx.myUid ? ' <em>(ty)</em>' : ''}</span>
    <b>${r.info ?? ''}</b></div>`).join('');
}

export const cas = (ms) => {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// Stav nahoře nad deskou: kdo hraje a kolik zbývá času.
export function stav(el, text, detail, muj) {
  nastav(el, `<b>${esc(text)}</b><small>${esc(detail)}</small>`);
  el.classList.toggle('muj', !!muj);
}

// Tlačítko na dvě kliknutí – vzdát se omylem nejde.
export function potvrd(btn, fn) {
  const text = btn.textContent;
  let t = null;
  btn.onclick = () => {
    if (t) { clearTimeout(t); t = null; btn.textContent = text; fn(); return; }
    btn.textContent = 'Opravdu?';
    t = setTimeout(() => { t = null; btn.textContent = text; }, 3000);
  };
}
