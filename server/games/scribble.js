// ─────────────────────────────────────────────────────────────
//  Scribble – jeden kreslí, ostatní hádají. 2 až 8 hráčů.
//
//  HÁDANÉ SLOVO SE NEPOSÍLÁ. Ve staré verzi leželo v databázi a klient
//  ho jen překryl podtržítky. Tady ho dostane kreslíř, kdo už uhodl,
//  a po konci kola všichni. Platí to i pro nabídku slov a zápis.
//
//  Kresba nejde přes pohled (ten chodí 4× za vteřinu celý), ale jako
//  události po kouscích. Pohled nese jen číslo verze: komu kousek utekl,
//  pozná to podle něj a řekne si o celé plátno.
// ─────────────────────────────────────────────────────────────
import { KATEGORIE } from './scribble-slova.js';

const VYBER_MS = 15000;
const VYSLEDEK_MS = 5000;
const SLOV = 3;
const LOG_MAX = 40;
const CISEL_MAX = 60000;       // strop na jednu kresbu, asi 400 kB
const TAHU_MAX = 1500;

export const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim();

// Počet překlepů mezi dvěma slovy.
function preklepy(a, b) {
  let rada = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nova = [i];
    for (let j = 1; j <= b.length; j++) nova[j] = Math.min(rada[j] + 1, nova[j - 1] + 1, rada[j - 1] + (a[i - 1] !== b[j - 1]));
    rada = nova;
  }
  return rada[b.length];
}
export function jeBlizko(tip, slovo) {
  const t = norm(tip), s = norm(slovo);
  return s.length > 3 && (preklepy(t, s) <= (s.length > 8 ? 2 : 1) || t.split(' ').includes(s));
}

// Souřadnice jsou 0 až 1, cokoliv jiného se zahodí.
function body(p) {
  if (!Array.isArray(p) || p.length < 2 || p.length > 400 || p.length % 2) return null;
  const out = p.map((x) => (Number.isFinite(x) ? Math.round(Math.min(1, Math.max(0, x)) * 1000) / 1000 : null));
  return out.includes(null) ? null : out;
}
const barva = (c) => (/^#[0-9a-f]{6}$/.test(c) ? c : '#111118');

export default {
  id: 'scribble',
  title: 'Scribble',
  emoji: '✏️',
  desc: 'Jeden kreslí, ostatní hádají slovo. Rychlejší tip, víc bodů.',
  minPlayers: 2,
  maxPlayers: 8,
  realtime: false,
  supportsBots: false,
  optionsTitle: 'Nastavení a okruhy slov',
  options: [
    { key: 'kola', label: 'Kolikrát každý kreslí', typ: 'volba', def: 3, volby: [1, 2, 3, 5].map((v) => ({ v, label: `${v}×` })) },
    { key: 'cas', label: 'Čas na hádání', typ: 'volba', def: 80, volby: [50, 80, 110].map((v) => ({ v, label: `${v} s` })) },
    ...KATEGORIE.map((k) => ({ key: k.key, label: k.label, emoji: k.emoji, desc: `${k.slova.length} slov`, def: true })),
  ],

  createState({ players, rng, options }) {
    const vybrane = KATEGORIE.filter((k) => options?.[k.key]);
    // Nic nezaškrtnuto (třeba rychlá hra) znamená všechno.
    const slova = [...new Set((vybrane.length ? vybrane : KATEGORIE).flatMap((k) => k.slova))];
    const state = {
      seats: rng.shuffle(players.map((p) => p.uid)), body: Object.fromEntries(players.map((p) => [p.uid, 0])),
      jmena: Object.fromEntries(players.map((p) => [p.uid, p.name])),
      kol: options?.kola || 3, casMs: (options?.cas || 80) * 1000, slova: rng.shuffle(slova),
      kolo: 1, poradi: -1, kresli: null, uhodli: [], log: [], over: null, verze: 0,
    };
    this.dalsiTah(state);
    return state;
  },

  zapis(state, z) {
    state.log.push(z);
    if (state.log.length > LOG_MAX) state.log.shift();
  },

  dalsiTah(state) {
    do {
      if (++state.poradi >= state.seats.length) { state.poradi = 0; state.kolo++; }
    } while (!(state.seats[state.poradi] in state.body));
    if (state.kolo > state.kol) return this.konec(state);
    state.kresli = state.seats[state.poradi];
    state.faze = 'vyber';
    state.nabidka = Array.from({ length: SLOV }, () => {
      const w = state.slova.shift();
      state.slova.push(w);               // na konec, ať se neopakuje dřív, než dojdou
      return w;
    });
    state.slovo = null;
    state.uhodli = [];
    state.zisk = {};
    this.vycisti(state);
    state.konci = Date.now() + VYBER_MS;
  },

  vycisti(state) { state.cary = []; state.cisel = 0; state.verze++; },

  zvol(state, slovo) {
    state.slovo = slovo;
    state.faze = 'kresba';
    state.konci = Date.now() + state.casMs;
  },

  uzavriTah(state) {
    state.faze = 'vysledek';
    state.konci = Date.now() + VYSLEDEK_MS;
    this.zapis(state, { typ: 'info', text: `Slovo bylo: ${state.slovo}` });
  },

  konec(state) {
    const max = Math.max(...Object.values(state.body));
    const winners = Object.keys(state.body).filter((u) => state.body[u] === max);
    state.over = max === 0 || winners.length === Object.keys(state.body).length
      ? { draw: true, reason: `Všichni mají stejně, ${max} bodů.` }
      : { winners, reason: `Nejvíc bodů: ${max}.` };
  },

  // Koho se ještě čeká. Odpojeného ne.
  hadaji(state, ctx) {
    return ctx.players.filter((p) => p.uid in state.body && p.uid !== state.kresli && !p.botControlled && !state.uhodli.includes(p.uid));
  },

  naRade(state, uid) {
    if (state.faze === 'vysledek') return false;
    return uid === state.kresli || (state.faze === 'kresba' && !state.uhodli.includes(uid));
  },

  // ── Výběr slova a tipy ─────────────────────────────────────
  onAction(state, player, msg, ctx) {
    const uid = player.uid;
    if (state.over || !(uid in state.body)) return;
    if (msg.a === 'slovo') {
      if (state.faze === 'vyber' && uid === state.kresli && state.nabidka[msg.i]) this.zvol(state, state.nabidka[msg.i]);
      return;
    }
    if (msg.a !== 'tip') return;
    const text = String(msg.text || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 60);
    if (!text) return;
    // Kdo slovo zná, psát nesmí, jinak by ho mohl prozradit.
    if (state.faze === 'kresba' && (uid === state.kresli || state.uhodli.includes(uid))) return;
    if (state.faze !== 'kresba' || norm(text) !== norm(state.slovo)) {
      if (state.faze === 'kresba' && jeBlizko(text, state.slovo)) {
        ctx.emitTo(uid, 'blizko', { text });     // jen jemu, ostatním by to napovědělo
        return;
      }
      return this.zapis(state, { typ: 'tip', uid, text });
    }
    const zbyva = Math.max(0, state.konci - Date.now());
    this.pricti(state, uid, Math.floor((zbyva / state.casMs) * 100) + 50);
    this.pricti(state, state.kresli, 50);
    state.uhodli.push(uid);
    this.zapis(state, { typ: 'uhodl', uid, text: 'má to!' });
    if (!this.hadaji(state, ctx).length) this.uzavriTah(state);
  },

  pricti(state, uid, b) { state.body[uid] += b; state.zisk[uid] = (state.zisk[uid] || 0) + b; },

  // ── Kreslení ───────────────────────────────────────────────
  onInput(state, player, msg, ctx) {
    if (msg.a === 'platno') return ctx.emitTo(player.uid, 'platno', this.platno(state));
    if (state.over || state.faze !== 'kresba' || player.uid !== state.kresli) return;
    let u = null;
    const posl = state.cary[state.cary.length - 1];
    if (msg.a === 'cara' || msg.a === 'dal') {
      const p = body(msg.p);
      if (!p) return;
      if (state.cisel + p.length > CISEL_MAX || state.cary.length >= TAHU_MAX) {
        ctx.reject(player, 'Plátno je plné, smaž ho nebo vrať pár tahů.');
        return ctx.emitTo(player.uid, 'platno', this.platno(state));
      }
      state.cisel += p.length;
      if (msg.a === 'dal') {
        if (!posl?.p) return;
        posl.p.push(...p);
        u = { a: 'dal', p };
      } else {
        const cara = { c: msg.g ? '#ffffff' : barva(msg.c), s: Math.min(60, Math.max(1, Number(msg.s) || 4)), p };
        state.cary.push(cara);
        u = { a: 'cara', cara };
      }
    } else if (msg.a === 'vypln') {
      const p = body([msg.x, msg.y]);
      if (!p || state.cary.length >= TAHU_MAX) return;
      const cara = { c: barva(msg.c), v: p };
      state.cary.push(cara);
      u = { a: 'cara', cara };
    } else if (msg.a === 'zpet') {
      if (!posl) return;
      state.cary.pop();
      state.cisel -= posl.p?.length || 0;
      u = { a: 'zpet' };
    } else if (msg.a === 'smaz') {
      state.cary = []; state.cisel = 0;
      u = { a: 'smaz' };
    } else return;
    state.verze++;
    ctx.emit('kresba', { ...u, v: state.verze });
  },

  platno: (state) => ({ v: state.verze, cary: state.cary }),

  // ── Hodiny ─────────────────────────────────────────────────
  tick(state, dt, ctx) {
    if (state.over) return;
    const kreslir = ctx.players.find((p) => p.uid === state.kresli);
    const pryc = !kreslir || kreslir.botControlled;
    const cas = Date.now() >= state.konci;
    if (state.faze === 'vyber') {
      if (pryc) { this.zapis(state, { typ: 'info', text: 'Kreslíř je pryč, pokračuje další.' }); this.dalsiTah(state); } else if (cas) this.zvol(state, ctx.rng.pick(state.nabidka));
    } else if (state.faze === 'kresba') {
      if (cas || pryc) this.uzavriTah(state);
    } else if (cas) this.dalsiTah(state);
  },

  view(state, uid) {
    const kreslim = uid === state.kresli, vim = kreslim || state.uhodli.includes(uid) || state.faze === 'vysledek';
    return {
      seats: state.seats.filter((u) => u in state.body), body: state.body, kresli: state.kresli, kreslim,
      faze: state.faze, kolo: Math.min(state.kolo, state.kol), kol: state.kol, uhodli: state.uhodli,
      nabidka: kreslim && state.faze === 'vyber' ? state.nabidka : null,
      slovo: vim ? state.slovo : null,
      maska: state.slovo ? state.slovo.replace(/\S/g, '_') : null,
      zisk: state.faze === 'vysledek' ? state.zisk : null,
      log: state.log, verze: state.verze,
      zbyvaMs: Math.max(0, state.konci - Date.now()),
      celkemMs: { vyber: VYBER_MS, kresba: state.casMs, vysledek: VYSLEDEK_MS }[state.faze],
    };
  },

  startView(state, uid) { return { ...this.view(state, uid), platno: this.platno(state) }; },

  result: (state) => state.over,

  onPlayerGone(state, player, ctx) {
    if (state.over || !(player.uid in state.body)) return;
    delete state.body[player.uid];
    const zbyli = Object.keys(state.body);
    if (zbyli.length === 1) { state.over = { winners: zbyli, reason: 'Ostatní odešli ze hry.' }; return; }
    if (state.kresli === player.uid) {
      if (state.faze === 'kresba') this.uzavriTah(state); else if (state.faze === 'vyber') this.dalsiTah(state);
    } else if (state.faze === 'kresba' && !this.hadaji(state, ctx).length) this.uzavriTah(state);
  },
};
