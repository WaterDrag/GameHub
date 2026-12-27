// ─────────────────────────────────────────────────────────────
//  Obrana království – tower defense pro 1–4 hráče na jedné mapě.
//
//  Simulace je převedená ze StudyBoardu (`tools/prevod-obrany.mjs`),
//  pravidla pro GameHub jsou v `tools/obrana/pravidla.js` a čísla
//  v `shared/games/obrana/uprava-dat.js`. Tady je jen napojení na
//  místnost: čas, příkazy, boti a pakety (`shared/games/obrana/sit.js`).
// ─────────────────────────────────────────────────────────────
import { TD, novyEngine } from '../../shared/games/obrana/index.js';
import { novyOdesilac } from '../../shared/games/obrana/sit.js';
import { botTah, novaPamet } from './obrana-bot.js';

const RYCHLOSTI = [1, 2, 3];
const PAUZA_MAX_S = 600;     // zapomenutá pauza nesmí držet místnost věčně
// Simulace smí na jeden tick zabrat nejvýš tolik. Když nestíhá, hra se
// zpomalí, ale ostatní místnosti na serveru běží dál.
const ROZPOCET_MS = 14;
const BOT_KROK_S = 0.7;

export default {
  id: 'obrana',
  title: 'Obrana království',
  emoji: '🏰',
  desc: 'Tower defense: stavte věže, vylepšujte je a ubraňte hrad před slizáky. Sám, nebo společně.',
  minPlayers: 1,
  maxPlayers: 4,
  realtime: true,
  tickRate: 30,
  snapEvery: 3,
  supportsBots: true,
  botLevels: ['easy', 'normal', 'hard'],
  optionsTitle: 'Bitva',
  options: [
    { key: 'mapa', typ: 'volba', label: 'Mapa', def: TD.maps[0].id,
      volby: TD.maps.map((m) => ({ v: m.id, label: m.name, emoji: m.paths.length > 1 ? '🌊' : '🌲', desc: m.paths.length > 1 ? 'dvě cesty a řeka' : 'jedna cesta' })) },
    { key: 'obtiznost', typ: 'volba', label: 'Obtížnost', def: 'medium', volby: [
      { v: 'easy', label: 'Lehká', emoji: '🌱', desc: '200 životů, ceny −15 %' },
      { v: 'medium', label: 'Střední', emoji: '⚔️', desc: '150 životů' },
      { v: 'hard', label: 'Těžká', emoji: '🔥', desc: '100 životů, ceny +8 %, rychlejší slizáci, tužší bossové' },
    ] },
    { key: 'vln', typ: 'volba', label: 'Délka', def: '40', volby: [
      { v: '20', label: '20 vln', emoji: '⏱️', desc: 'asi 10 minut, končí prvním bossem' },
      { v: '40', label: '40 vln', emoji: '👑', desc: 'asi 25 minut, končí Prastarým králem' },
      { v: '0', label: 'Bez konce', emoji: '♾️', desc: 'dokud hrad stojí' },
    ] },
  ],

  createState({ players, rng, options = {} }) {
    const E = novyEngine();
    E.novaHra({ mapa: options.mapa, obtiznost: options.obtiznost || 'medium', vln: Number(options.vln ?? 40), hraci: players.map((p) => p.uid), seed: Math.floor(rng() * 2 ** 31) });
    return {
      E, odesilac: novyOdesilac(E),
      rychlost: 1, pauza: false, pauzaS: 0, zbytek: 0,
      zmena: 0, paket: null, paketKlic: '',
      boti: {}, cas: 0,
    };
  },

  tick(state, dt, ctx) {
    const { E } = state;
    state.cas += dt; state.zmena++;
    if (state.pauza) {
      state.pauzaS += dt;
      if (state.pauzaS > PAUZA_MAX_S || !ctx.players.some((p) => !p.bot && !p.botControlled)) state.pauza = false;
      return;
    }
    state.zbytek = Math.min(0.5, state.zbytek + dt * state.rychlost);
    const konec = performance.now() + ROZPOCET_MS;
    while (state.zbytek >= E.STEP && !E.G.over) {
      E.step(E.STEP);
      state.zbytek -= E.STEP;
      if (performance.now() > konec) { state.zbytek = 0; break; }
    }
  },

  onAction(state, player, msg, ctx) {
    const { E } = state;
    if (!msg || typeof msg !== 'object') return;
    state.zmena++;
    switch (msg.a) {
      case 'plny': ctx.emitTo(player.uid, 'obranaPlny', { view: this.view(state, player.uid, true) }); return;
      case 'rychlost':
        if (!RYCHLOSTI.includes(msg.r) || msg.r === state.rychlost) return;
        state.rychlost = msg.r; ctx.emit('obranaCas', { uid: player.uid, rychlost: msg.r }); return;
      case 'pauza':
        if (state.pauza === !!msg.p) return;
        state.pauza = !!msg.p; state.pauzaS = 0; ctx.emit('obranaCas', { uid: player.uid, pauza: state.pauza }); return;
      case 'auto': E.G.autoNext = !!msg.p; return;
    }
    const proc = E.prikaz(player.uid, msg);
    if (proc) ctx.reject(player, proc);
  },

  // Koukat na obranu je normální hraní, ne nečinnost. Klient občas ohlásí,
  // že se u něj hýbe myš nebo klávesnice, a to hubu stačí.
  onInput() {},
  isActivity: (msg) => !!msg?.jsemTu,

  botThink(state, player, ctx) {
    const { E } = state, G = E.G;
    if (state.pauza || G.over) return null;
    const b = state.boti[player.uid] || (state.boti[player.uid] = { pamet: novaPamet(ctx.rng), dalsi: 0 });
    if (state.cas < b.dalsi) return null;
    b.dalsi = state.cas + BOT_KROK_S / state.rychlost;
    // První vlnu spouští člověk. Bot jen tehdy, když tu žádný není.
    if (!G.waveActive && !G.wave && !ctx.players.some((p) => !p.bot && !p.botControlled)) E.prikaz(player.uid, { a: 'start' });
    botTah(E, player.uid, b.pamet, player.botLevel, ctx.rng, !player.bot);
    return null;
  },

  // Při startu a po návratu do hry chce klient plný stav, jinak stačí
  // změny. Paket je pro všechny stejný a na jeden okamžik se skládá jednou.
  view(state, uid, plny = false) {
    const cas = { rychlost: state.rychlost, pauza: state.pauza };
    if (plny) return { ...state.odesilac.plny(), ...cas };
    if (state.paketKlic !== state.zmena) { state.paketKlic = state.zmena; state.paket = { ...state.odesilac.paket(), ...cas }; }
    return state.paket;
  },
  startView(state, uid) { return this.view(state, uid, true); },

  onPlayerGone(state, p) { state.E.hracOdesel(p.uid); state.zmena++; },

  result(state) {
    const { konec, poradi, wave } = state.E.G;
    if (!konec) return null;
    return konec.vyhra
      ? { winners: poradi, reason: `Království ubráněno! Přežili jste všech ${konec.vlna} vln.` }
      : { winners: [], reason: `Hrad padl ve vlně ${wave}.` };
  },
};
