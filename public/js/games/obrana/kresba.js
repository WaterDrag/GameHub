// VYGENEROVÁNO: node tools/prevod-obrany.mjs – ručně neupravovat.
export function vytvorKresbu(TD, E) {
const window = { TD, TDS: {}, TDSS: {} };
const { TDS, TDSS } = window;
const { TW, TH, TRACK_HALF, TDEF, HDEF, EDEF, DM, posAt, distToSeg, distToTrack, effRange, allHeroes, isBoss, waterFrozenAt, recalcTower, inWater, touchesWater, frozen, stunned } = E;
let G = null;
/* ═══ td-sprites-a.js ═══ */
(function () {
/**
 * Obrana království - Kreslící knihovna (Část A: mapa, voda a slizáci) — vylepšené textury
 * Od Gemini; vlastní rozsah, vlastní pomocné funkce a cache (TDS.clearCacheA).
 */
/**
 * Obrana království - Kreslící knihovna (Část A: Mapa, voda a slizáci)
 * Čistý HTML5 Canvas 2D, optimalizováno pro mobilní zařízení (60 FPS) pomocí Offscreen Canvas Cache.
 * Vylepšené detailní textury materiálů (kámen, dřevo, kov, rosol, krystaly, runy).
 */
(function () {
  const TDS = window.TDS || (window.TDS = {});

  // Globální konstanty stylu (lokální v uzávěru, nepřepisují jiné části)
  const OUTLINE = '#111111';
  const SHADOW_COL = 'rgba(12, 18, 8, 0.30)';
  const PI = Math.PI;
  const TAU = PI * 2;

  // Interní cache pro předkreslené offscreen canvasy
  const cache = new Map();
  TDS.clearCacheA = () => cache.clear(); // po ztrátě grafického kontextu prohlížeče

  // ============================================================================
  // POMOCNÉ FUNKCE (Matematika, PRNG, Tvary, Kreslení, Cache)
  // ============================================================================

  /**
   * Deterministický pseudonáhodný generátor (Mulberry32)
   */
  function createRNG(seed) {
    let a = seed >>> 0;
    return function () {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Převede řetězec na číselný hash pro PRNG
   */
  function hashStr(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'default');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /**
   * Získá z cache nebo vytvoří nový předkreslený offscreen canvas
   */
  function getCached(key, w, h, drawFn) {
    let c = cache.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(w));
      c.height = Math.max(1, Math.ceil(h));
      const ctx = c.getContext('2d');
      drawFn(ctx, c.width, c.height);
      cache.set(key, c);
    }
    return c;
  }

  /**
   * Vlastní náhrada za ctx.roundRect (definice cesty zaobleného obdélníku)
   */
  function rr(ctx, x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    const maxR = Math.min(w, h) * 0.5;
    const rad = Math.max(0, Math.min(r, maxR));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  /**
   * Vykreslí aktuální cestu s výplní a obrysem
   */
  function fillAndStroke(ctx, fillStyle, strokeStyle, lineWidth) {
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle && lineWidth > 0) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  /**
   * Pokročilé vykreslení tvaru s volitelným měkkým stínem a tmavým obrysem
   */
  function drawShape(ctx, pathFn, fillStyle, strokeStyle = OUTLINE, lineWidth = 2, hasShadow = false, shOffX = 2.5, shOffY = 3) {
    if (hasShadow) {
      ctx.save();
      ctx.translate(shOffX, shOffY);
      ctx.beginPath();
      pathFn(ctx);
      ctx.fillStyle = SHADOW_COL;
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    pathFn(ctx);
    fillAndStroke(ctx, fillStyle, strokeStyle, lineWidth);
    ctx.restore();
  }

  /**
   * Vykreslí světelný odlesk nebo barevnou vrstvu bez obrysu
   */
  function drawHighlight(ctx, pathFn, fillStyle) {
    ctx.save();
    ctx.beginPath();
    pathFn(ctx);
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
  }

  /**
   * Vzdálenost bodu [px, py] od úsečky [ax, ay] - [bx, by]
   */
  function distToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return Math.hypot(px - ax, py - ay);
    let t = ((px - ax) * dx + (py - ay) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  /**
   * Zjistí minimální vzdálenost bodu od všech cest v mapě
   */
  function distToPaths(px, py, paths) {
    let minD = Infinity;
    for (let i = 0; i < paths.length; i++) {
      const p = paths[i];
      for (let j = 0; j < p.length - 1; j++) {
        const d = distToSegment(px, py, p[j].x, p[j].y, p[j + 1].x, p[j + 1].y);
        if (d < minD) minD = d;
      }
    }
    return minD;
  }

  /**
   * Zjistí, zda bod leží uvnitř obdélníkové zóny s daným okrajem (margin)
   */
  function inRectZone(px, py, zones, margin) {
    if (!zones) return false;
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (
        px >= z.x - margin &&
        px <= z.x + z.width + margin &&
        py >= z.y - margin &&
        py <= z.y + z.height + margin
      ) {
        return true;
      }
    }
    return false;
  }

  // ============================================================================
  // POMOCNÉ KRESLÍCÍ FUNKCE PRO MAPU (Stromy, keře, překážky, jeskyně, brána)
  // ============================================================================

  /**
   * Nakreslí bohatě vrstvený strom nebo keř (pohled shora, světlo shora zleva)
   */
  function drawTreeOrBush(ctx, x, y, scale, isBush, rng) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Měkký vržený stín vpravo dole
    ctx.fillStyle = SHADOW_COL;
    ctx.beginPath();
    ctx.ellipse(5, 6, isBush ? 15 : 22, isBush ? 12 : 19, 0, 0, TAU);
    ctx.fill();

    if (isBush) {
      // === BOHATÝ KEŘ S LÍSTKY A BOBULKAMI ===
      const isWarm = rng() > 0.5;
      const darkCol = isWarm ? '#236e27' : '#1b632a';
      const baseCol = isWarm ? '#389c35' : '#2e8b34';
      const hiCol = isWarm ? '#62cc49' : '#52bf48';
      const topHi = '#99eb73';

      const puffs = [
        { dx: -6, dy: 3, r: 9.5 },
        { dx: 6.5, dy: 3, r: 9 },
        { dx: -4, dy: -4, r: 9.5 },
        { dx: 5, dy: -3.5, r: 8.5 },
        { dx: 0, dy: 0, r: 10.5 }
      ];

      // 1. Tmavý obrys celého keře
      ctx.fillStyle = OUTLINE;
      for (const p of puffs) {
        ctx.beginPath();
        ctx.arc(p.dx, p.dy, p.r + 2.2, 0, TAU);
        ctx.fill();
      }
      // 2. Spodní tmavá zeleň
      ctx.fillStyle = darkCol;
      for (const p of puffs) {
        ctx.beginPath();
        ctx.arc(p.dx, p.dy, p.r, 0, TAU);
        ctx.fill();
      }
      // 3. Střední sytá zeleň posunutá mírně k источníku světla (vlevo nahoru)
      ctx.fillStyle = baseCol;
      for (const p of puffs) {
        ctx.beginPath();
        ctx.arc(p.dx - 1, p.dy - 1, p.r * 0.86, 0, TAU);
        ctx.fill();
      }
      // 4. Nasvícené vrcholky shora zleva
      ctx.fillStyle = hiCol;
      for (const p of puffs) {
        ctx.beginPath();
        ctx.arc(p.dx - 2.2, p.dy - 2.4, p.r * 0.56, 0, TAU);
        ctx.fill();
      }
      // 5. Nejjasnější odlesk lístků
      ctx.fillStyle = topHi;
      ctx.beginPath();
      ctx.arc(-5, -5.5, 3.2, 0, TAU);
      ctx.arc(1, -2.5, 2.8, 0, TAU);
      ctx.arc(-7.5, 1.5, 2.5, 0, TAU);
      ctx.fill();

      // 6. Lesklé bobulky nebo drobné kvítky
      if (rng() > 0.35) {
        const berryCol = rng() > 0.3 ? '#e53935' : '#ff8f00';
        const berries = [[-5, -1], [4, -4], [6, 2.5], [-2, 4.5], [1, 1]];
        for (const b of berries) {
          ctx.beginPath();
          ctx.arc(b[0], b[1], 2.4, 0, TAU);
          fillAndStroke(ctx, berryCol, OUTLINE, 1.3);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(b[0] - 0.7, b[1] - 0.7, 0.8, 0, TAU);
          ctx.fill();
        }
      }
    } else {
      // === DETAILNÍ KORUNA STROMU S KOŘENY A VRSTVENÝM LISTÍM ===
      // Vykukující kořeny u paty stromu
      ctx.fillStyle = '#5d4037';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4, 12);
      ctx.lineTo(-9, 19);
      ctx.lineTo(-2, 16);
      ctx.moveTo(4, 12);
      ctx.lineTo(10, 18);
      ctx.lineTo(2, 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const variant = rng();
      const shadowLeaf = variant > 0.35 ? '#1b5e20' : '#26691e';
      const darkCol    = variant > 0.35 ? '#287d2c' : '#358826';
      const midCol     = variant > 0.35 ? '#3ca638' : '#4eb032';
      const lightCol   = variant > 0.35 ? '#66cf4c' : '#7bdb4d';
      const rimCol     = '#a9f578';

      const lobes = [
        { x: -9, y: 7, r: 12 },
        { x: 9, y: 7, r: 11.5 },
        { x: -11, y: -3, r: 12.5 },
        { x: 10, y: -3.5, r: 11.5 },
        { x: 0, y: 10, r: 11 },
        { x: -2, y: -10, r: 13 },
        { x: 5, y: -9, r: 10.5 },
        { x: -1, y: 0, r: 14.5 }
      ];

      // 1. Tmavý obrys celé koruny
      ctx.fillStyle = OUTLINE;
      for (const l of lobes) {
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.r + 2.3, 0, TAU);
        ctx.fill();
      }
      // 2. Hluboký stín listoví (vpravo dole)
      ctx.fillStyle = shadowLeaf;
      for (const l of lobes) {
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.r, 0, TAU);
        ctx.fill();
      }
      // 3. Tmavší střední vrstva
      ctx.fillStyle = darkCol;
      for (const l of lobes) {
        ctx.beginPath();
        ctx.arc(l.x - 1, l.y - 1, l.r * 0.88, 0, TAU);
        ctx.fill();
      }
      // 4. Vnitřní zářezy mezi patry větví (kreslené linky pro komiksovou hloubku)
      ctx.strokeStyle = 'rgba(17, 17, 17, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(3, 3, 9, 0.2, 2.2);
      ctx.stroke();

      // 5. Hlavní nasvícená vrstva
      ctx.fillStyle = midCol;
      for (const l of lobes) {
        ctx.beginPath();
        ctx.arc(l.x - 2.2, l.y - 2.2, l.r * 0.72, 0, TAU);
        ctx.fill();
      }
      // 6. Horní sluncem zalitá koruna (vlevo nahoře)
      ctx.fillStyle = lightCol;
      ctx.beginPath();
      ctx.arc(-5, -5.5, 9.5, 0, TAU);
      ctx.arc(2.5, -6.5, 7, 0, TAU);
      ctx.arc(-7.5, 1.5, 7, 0, TAU);
      ctx.arc(-1, -1, 7.5, 0, TAU);
      ctx.fill();

      // 7. Jasné lístky na samotném vrcholku
      ctx.fillStyle = rimCol;
      ctx.beginPath();
      ctx.ellipse(-6.5, -7.5, 4.5, 2.8, -0.4, 0, TAU);
      ctx.ellipse(-1.5, -9, 3.5, 2.2, -0.2, 0, TAU);
      ctx.ellipse(-9.5, -1, 3.2, 2.2, -0.6, 0, TAU);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Nakreslí detailní překážku podle jejího názvu a rozměrů (ruina věže, skalní útes, mechový balvan)
   */
  function drawObstacle(ctx, obs, rng) {
    ctx.save();
    const cx = obs.x + obs.width * 0.5;
    const cy = obs.y + obs.height * 0.5;
    const rx = obs.width * 0.5;
    const ry = obs.height * 0.5;
    const name = (obs.name || '').toLowerCase();

    // Společný měkký stín vpravo dole
    ctx.fillStyle = SHADOW_COL;
    ctx.beginPath();
    ctx.ellipse(cx + 5, cy + 6, rx * 0.96, ry * 0.92, 0, 0, TAU);
    ctx.fill();

    if (name.includes('věž') || name.includes('vez')) {
      // === ROZBOŘENÁ STRÁŽNÍ VĚŽ (Detailní kamenná ruina s dlažbou a břečťanem) ===
      const r = Math.min(rx, ry) * 0.85;

      // Popadané opracované kvádry v okolí
      const rubble = [
        { dx: rx * 0.65, dy: ry * 0.45, w: 14, h: 10, ang: 0.3 },
        { dx: rx * 0.38, dy: ry * 0.72, w: 11, h: 9, ang: -0.4 },
        { dx: -rx * 0.72, dy: ry * 0.35, w: 12, h: 10, ang: 0.2 },
        { dx: rx * 0.55, dy: -ry * 0.48, w: 13, h: 9, ang: 0.6 }
      ];
      for (const rb of rubble) {
        ctx.save();
        ctx.translate(cx + rb.dx, cy + rb.dy);
        ctx.rotate(rb.ang);
        rr(ctx, -rb.w * 0.5, -rb.h * 0.5, rb.w, rb.h, 2.5);
        fillAndStroke(ctx, '#7d8691', OUTLINE, 1.8);
        ctx.fillStyle = '#a3acb8';
        ctx.fillRect(-rb.w * 0.35, -rb.h * 0.35, rb.w * 0.6, rb.h * 0.35);
        ctx.restore();
      }

      // Kamenný základ věže
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      fillAndStroke(ctx, '#636b75', OUTLINE, 2.5);

      // Vnitřní dlážděná podlaha ruiny
      ctx.beginPath();
      ctx.arc(cx + 1, cy + 1, r * 0.74, 0, TAU);
      fillAndStroke(ctx, '#3e434c', OUTLINE, 2);

      // Kamenné dlaždice a praskliny v podlaze
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx + 1, cy + 1, r * 0.72, 0, TAU);
      ctx.clip();
      ctx.strokeStyle = '#25282e';
      ctx.lineWidth = 1.6;
      const step = r * 0.42;
      for (let gx = cx - r; gx <= cx + r; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, cy - r);
        ctx.lineTo(gx, cy + r);
        ctx.stroke();
      }
      for (let gy = cy - r; gy <= cy + r; gy += step) {
        ctx.beginPath();
        ctx.moveTo(cx - r, gy);
        ctx.lineTo(cx + r, gy);
        ctx.stroke();
      }
      // Zřícené dřevěné trámy uvnitř ruiny
      ctx.save();
      ctx.translate(cx + r * 0.1, cy + r * 0.15);
      ctx.rotate(0.45);
      rr(ctx, -r * 0.45, -3.5, r * 0.9, 7, 1.5);
      fillAndStroke(ctx, '#6d4c41', OUTLINE, 1.6);
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(-r * 0.38, -2, r * 0.75, 2);
      ctx.restore();
      ctx.restore();

      // Zbořené cimbuří (obloukové kamenné kvádry s odlesky, vpravo dole prolomené)
      const blocks = 8;
      for (let i = 0; i < blocks; i++) {
        if (i === 1 || i === 2) continue; // Probořená část zdi
        const a1 = (i / blocks) * TAU - PI * 0.85;
        const a2 = ((i + 0.78) / blocks) * TAU - PI * 0.85;
        const isLit = i >= 4 && i <= 7;

        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.05, a1, a2);
        ctx.arc(cx, cy, r * 0.68, a2, a1, true);
        ctx.closePath();
        fillAndStroke(ctx, isLit ? '#9aa3b0' : '#767f8a', OUTLINE, 2);

        // Odlesk hrany kvádru
        if (isLit) {
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.98, a1 + 0.05, a2 - 0.05);
          ctx.strokeStyle = '#c5ced9';
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
      }

      // Bohatý mech a břečťan na severozápadní stěně
      const mossBalls = [
        { x: cx - r * 0.58, y: cy - r * 0.45, mr: r * 0.26 },
        { x: cx - r * 0.35, y: cy - r * 0.68, mr: r * 0.2 },
        { x: cx - r * 0.68, y: cy - r * 0.18, mr: r * 0.19 }
      ];
      ctx.fillStyle = OUTLINE;
      for (const m of mossBalls) {
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.mr + 1.6, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#43a032';
      for (const m of mossBalls) {
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.mr, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#76d95b';
      for (const m of mossBalls) {
        ctx.beginPath();
        ctx.arc(m.x - 1.5, m.y - 1.5, m.mr * 0.55, 0, TAU);
        ctx.fill();
      }

    } else if (name.includes('útes') || name.includes('utes')) {
      // === SKALNÍ ÚTES (Ostré krystalické fazety, praskliny a horská tráva) ===
      const peaks = [
        { dx: -rx * 0.35, dy: ry * 0.22, rad: Math.min(rx, ry) * 0.56 },
        { dx: rx * 0.36, dy: ry * 0.16, rad: Math.min(rx, ry) * 0.54 },
        { dx: 0.05 * rx, dy: -ry * 0.26, rad: Math.min(rx, ry) * 0.64 },
        { dx: -rx * 0.08, dy: ry * 0.04, rad: Math.min(rx, ry) * 0.72 }
      ];

      for (let p = 0; p < peaks.length; p++) {
        const pk = peaks[p];
        const px = cx + pk.dx;
        const py = cy + pk.dy;
        const pr = pk.rad;
        const pts = [];
        const sides = 7;
        for (let i = 0; i < sides; i++) {
          const a = (i / sides) * TAU;
          const mod = 0.82 + rng() * 0.28;
          pts.push({
            x: px + Math.cos(a) * pr * mod,
            y: py + Math.sin(a) * pr * mod
          });
        }
        const topX = px - pr * 0.16;
        const topY = py - pr * 0.16;

        // Základní skalní silueta
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < sides; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        fillAndStroke(ctx, '#737b87', OUTLINE, 2.2);

        // Ozářené severozápadní fazety
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.lineTo(pts[3].x, pts[3].y);
        ctx.lineTo(pts[4].x, pts[4].y);
        ctx.lineTo(pts[5].x, pts[5].y);
        ctx.closePath();
        ctx.fillStyle = '#a5aebd';
        ctx.fill();

        // Nejjasnější horní hrana
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.lineTo(pts[4].x, pts[4].y);
        ctx.lineTo(pts[5].x, pts[5].y);
        ctx.closePath();
        ctx.fillStyle = '#c2cbd9';
        ctx.fill();

        // Zastíněné jihovýchodní fazety
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.lineTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.lineTo(pts[2].x, pts[2].y);
        ctx.closePath();
        ctx.fillStyle = '#505661';
        ctx.fill();

        // Vnitřní ostré hřebeny a pukliny
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pts[4].x, pts[4].y);
        ctx.lineTo(topX, topY);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.moveTo(topX, topY);
        ctx.lineTo(pts[6].x, pts[6].y);
        ctx.stroke();

        // Světlý odlesk podél hřebene
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(pts[4].x, pts[4].y);
        ctx.lineTo(topX, topY);
        ctx.stroke();
      }
    } else {
      // === MECHOVÝ BALVAN (Vrstvený kámen s puklinami, mechem a kapradím) ===
      ctx.beginPath();
      const steps = 12;
      const poly = [];
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * TAU;
        const radX = rx * (0.84 + Math.sin(i * 2.1) * 0.09);
        const radY = ry * (0.84 + Math.cos(i * 1.7) * 0.09);
        const x = cx + Math.cos(a) * radX;
        const y = cy + Math.sin(a) * radY;
        poly.push({ x, y });
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      fillAndStroke(ctx, '#7a828c', OUTLINE, 2.4);

      // Ořez na balvan pro vnitřní stínování a pukliny
      ctx.save();
      ctx.clip();

      // Tmavý stín na jihovýchodní straně balvanu
      ctx.fillStyle = '#585f69';
      ctx.beginPath();
      ctx.arc(cx + rx * 0.28, cy + ry * 0.28, Math.max(rx, ry) * 0.95, 0, TAU);
      ctx.fill();

      // Střední barva balvanu
      ctx.fillStyle = '#7d8691';
      ctx.beginPath();
      ctx.arc(cx - rx * 0.1, cy - ry * 0.1, Math.max(rx, ry) * 0.85, 0, TAU);
      ctx.fill();

      // Jasná ploška kamene shora zleva
      ctx.fillStyle = '#a3acb8';
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.25, cy - ry * 0.25, rx * 0.48, ry * 0.36, -0.45, 0, TAU);
      ctx.fill();

      // Skalní puklina s odleskem hrany
      ctx.strokeStyle = '#2b2f36';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx + rx * 0.15, cy + ry * 0.05);
      ctx.lineTo(cx + rx * 0.35, cy + ry * 0.25);
      ctx.lineTo(cx + rx * 0.22, cy + ry * 0.48);
      ctx.stroke();

      ctx.restore();

      // Znovu obrys balvanu
      ctx.beginPath();
      for (let i = 0; i < poly.length; i++) {
        if (i === 0) ctx.moveTo(poly[i].x, poly[i].y);
        else ctx.lineTo(poly[i].x, poly[i].y);
      }
      ctx.closePath();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Bohatý sametový mechový porost
      const mR = Math.min(rx, ry);
      const mossPuffs = [
        { x: cx - rx * 0.26, y: cy - ry * 0.16, r: mR * 0.40 },
        { x: cx + rx * 0.08, y: cy - ry * 0.32, r: mR * 0.33 },
        { x: cx - rx * 0.04, y: cy + ry * 0.10, r: mR * 0.29 },
        { x: cx - rx * 0.42, y: cy + ry * 0.06, r: mR * 0.25 }
      ];
      ctx.fillStyle = OUTLINE;
      for (const mp of mossPuffs) {
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, mp.r + 1.8, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#3f9e30';
      for (const mp of mossPuffs) {
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, mp.r, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#6ed455';
      for (const mp of mossPuffs) {
        ctx.beginPath();
        ctx.arc(mp.x - mp.r * 0.25, mp.y - mp.r * 0.25, mp.r * 0.55, 0, TAU);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /**
   * Nakreslí detailní slizovou jeskyni s krystaly, zuby skály a vytékajícím slizem na začátku cesty
   */
  function drawCaveEntrance(ctx, x, y, ang) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);

    // Měkký stín jeskyně
    ctx.fillStyle = SHADOW_COL;
    ctx.beginPath();
    ctx.ellipse(4, 6, 34, 30, 0, 0, TAU);
    ctx.fill();

    // Vytékající zelená slizová louže před vchodem
    drawShape(ctx, c => {
      c.ellipse(7, 0, 16, 17, 0, 0, TAU);
    }, '#3ec72e', OUTLINE, 2, false);
    drawHighlight(ctx, c => {
      c.ellipse(9, -2, 11, 12, 0, 0, TAU);
    }, '#6cf056');
    drawHighlight(ctx, c => {
      c.ellipse(12, -5, 4.5, 3, -0.3, 0, TAU);
    }, '#c8ffab');

    // Temný jícen jeskyně
    drawShape(ctx, c => {
      c.ellipse(-5, 0, 17, 21, 0, 0, TAU);
    }, '#111a12', OUTLINE, 2.5, false);

    // Zářící oči slizáků číhajících ve tmě
    const eyes = [
      { x: -10, y: -7, r: 2.3, col: '#ffea00' },
      { x: -10, y: -2, r: 2.3, col: '#ffea00' },
      { x: -15, y: 5, r: 1.9, col: '#ff5252' },
      { x: -15, y: 9.5, r: 1.9, col: '#ff5252' }
    ];
    for (const e of eyes) {
      ctx.fillStyle = e.col;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(e.x - 0.5, e.y - 0.5, e.r * 0.4, 0, TAU);
      ctx.fill();
    }

    // Skalní tesáky / krápníky přečnívající přes vchod
    const fangs = [[-2, -16, 4, -10], [-4, 15, 3, 10], [-14, -12, -8, -7]];
    for (const f of fangs) {
      drawShape(ctx, c => {
        c.moveTo(f[0], f[1] - 4);
        c.lineTo(f[2], f[3]);
        c.lineTo(f[0], f[1] + 4);
        c.closePath();
      }, '#545c66', OUTLINE, 1.6, false);
    }

    // Skalní masiv tvořící klenbu kolem jeskyně
    const rocks = [
      { x: -19, y: -16, r: 13.5 },
      { x: -25, y: 0, r: 15.5 },
      { x: -19, y: 16, r: 13.5 },
      { x: -6, y: -22, r: 12.5 },
      { x: -6, y: 22, r: 12.5 },
      { x: 6, y: -19, r: 10.5 },
      { x: 6, y: 19, r: 10.5 }
    ];
    for (const rk of rocks) {
      // Základ skály
      ctx.beginPath();
      ctx.arc(rk.x, rk.y, rk.r, 0, TAU);
      fillAndStroke(ctx, '#636b75', OUTLINE, 2.2);
      // Střední vrstva skály
      ctx.fillStyle = '#7c8591';
      ctx.beginPath();
      ctx.arc(rk.x - 1.5, rk.y - 1.5, rk.r * 0.8, 0, TAU);
      ctx.fill();
      // Odlesk shora zleva
      ctx.fillStyle = '#a3adb8';
      ctx.beginPath();
      ctx.arc(rk.x - 3.5, rk.y - 3.5, rk.r * 0.45, 0, TAU);
      ctx.fill();
    }

    // Zářící fialovo-zelené krystaly vyrůstající ze skály u jeskyně
    const crystals = [
      { x: -16, y: -22, ang: -0.6, s: 1 },
      { x: -22, y: 18, ang: 0.5, s: 0.85 },
      { x: 4, y: -23, ang: -0.2, s: 0.75 }
    ];
    for (const cr of crystals) {
      ctx.save();
      ctx.translate(cr.x, cr.y);
      ctx.rotate(cr.ang);
      ctx.scale(cr.s, cr.s);
      drawShape(ctx, c => {
        c.moveTo(-4, 0);
        c.lineTo(-2, -11);
        c.lineTo(2, -13);
        c.lineTo(4, 0);
        c.closePath();
      }, '#ab47bc', OUTLINE, 1.6, false);
      drawHighlight(ctx, c => {
        c.moveTo(-2, -1);
        c.lineTo(-1, -10);
        c.lineTo(1.5, -11);
        c.lineTo(0, -1);
        c.closePath();
      }, '#ea80fc');
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Nakreslí detailní hradní bránu s kamenným zdivem, okovaným mostem, věžemi a královským praporem
   */
  function drawCastleGate(ctx, x, y, ang) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);

    // Měkký stín celé brány
    ctx.fillStyle = SHADOW_COL;
    ctx.beginPath();
    ctx.ellipse(6, 7, 32, 40, 0, 0, TAU);
    ctx.fill();

    // 1. Kamenná hradba kolmo na cestu
    rr(ctx, -13, -35, 26, 70, 5);
    fillAndStroke(ctx, '#7f8792', OUTLINE, 2.5);

    // Vykreslení kamenných kvádrů na hradbě
    ctx.fillStyle = '#9aa3b0';
    for (let by = -30; by <= 24; by += 11) {
      rr(ctx, -10, by, 10, 8, 1.5);
      ctx.fill();
    }
    ctx.strokeStyle = '#4e545c';
    ctx.lineWidth = 1.4;
    for (let by = -24; by <= 24; by += 11) {
      ctx.beginPath();
      ctx.moveTo(-12, by);
      ctx.lineTo(12, by);
      ctx.stroke();
    }

    // 2. Dřevěná okovaná brána / padací most uprostřed
    rr(ctx, -15, -16, 30, 32, 3);
    fillAndStroke(ctx, '#6d4423', OUTLINE, 2.2);

    // Světlejší prkna s letokruhy
    ctx.fillStyle = '#87562e';
    ctx.fillRect(-13, -14, 14, 28);

    // Spáry mezi prkny
    ctx.strokeStyle = '#38200e';
    ctx.lineWidth = 1.5;
    for (let py = -10; py <= 10; py += 5) {
      ctx.beginPath();
      ctx.moveTo(-13, py);
      ctx.lineTo(13, py);
      ctx.stroke();
    }

    // Železné pásy a nýty na bráně
    ctx.fillStyle = '#78909c';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    for (const bx of [-11, 7]) {
      rr(ctx, bx, -15, 4, 30, 1);
      ctx.fill();
      ctx.stroke();
      // Nýty
      ctx.fillStyle = '#cfd8dc';
      for (let ny = -12; ny <= 12; ny += 6) {
        ctx.beginPath();
        ctx.arc(bx + 2, ny, 1.1, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#78909c';
    }

    // Zlatý královský štít nad průjezdem
    drawShape(ctx, c => {
      c.moveTo(-4, -6);
      c.lineTo(4, -6);
      c.lineTo(4, 0);
      c.lineTo(0, 6);
      c.lineTo(-4, 0);
      c.closePath();
    }, '#ffb300', OUTLINE, 1.6, false);
    drawHighlight(ctx, c => {
      c.moveTo(-2.5, -4.5);
      c.lineTo(1, -4.5);
      c.lineTo(-2.5, 1);
      c.closePath();
    }, '#fff176');

    // 3. Dvě boční obranné věže s cimbuřím a modrou kuželovou střechou
    const towerY = [-29, 29];
    for (const ty of towerY) {
      // Stín věže
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.arc(3, ty + 3, 17, 0, TAU);
      ctx.fill();

      // Kamenné tělo věže
      ctx.beginPath();
      ctx.arc(0, ty, 16.5, 0, TAU);
      fillAndStroke(ctx, '#737b86', OUTLINE, 2.5);

      // Světlejší nasvícený ochoz
      ctx.beginPath();
      ctx.arc(-1.5, ty - 1.5, 13, 0, TAU);
      fillAndStroke(ctx, '#9aa3b0', OUTLINE, 1.8);

      // Kamenné zuby cimbuří po obvodu věže
      const merlons = 8;
      for (let m = 0; m < merlons; m++) {
        const ma = (m / merlons) * TAU;
        ctx.save();
        ctx.translate(Math.cos(ma) * 14, ty + Math.sin(ma) * 14);
        ctx.rotate(ma);
        rr(ctx, -2.5, -3.5, 5, 7, 1);
        fillAndStroke(ctx, m >= 3 && m <= 6 ? '#b4bcc8' : '#7c8490', OUTLINE, 1.5);
        ctx.restore();
      }

      // Královská modrá střecha s šindeli a odleskem
      ctx.beginPath();
      ctx.arc(0, ty, 8.5, 0, TAU);
      fillAndStroke(ctx, '#1e5bb8', OUTLINE, 2);
      drawHighlight(ctx, c => {
        c.arc(-2.2, ty - 2.2, 4.5, 0, TAU);
      }, '#4dabf5');

      // Zlatá makovice na vrcholu střechy
      ctx.beginPath();
      ctx.arc(0, ty, 2.5, 0, TAU);
      fillAndStroke(ctx, '#ffd740', OUTLINE, 1.4);
    }

    // 4. Královský prapor se zlatým lemováním na severní věži
    ctx.save();
    ctx.translate(0, -29);
    // Dřevěná žerď
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(20, -15);
    ctx.stroke();

    // Vlající látka praporu se záhybem
    drawShape(ctx, c => {
      c.moveTo(6, -5);
      c.quadraticCurveTo(15, -11, 26, -11);
      c.lineTo(21, -2);
      c.lineTo(26, 6);
      c.quadraticCurveTo(15, 2, 6, 3);
      c.closePath();
    }, '#d32f2f', OUTLINE, 1.8, true, 2, 2);

    // Světlejší záhyb látky
    drawHighlight(ctx, c => {
      c.moveTo(7, -4);
      c.quadraticCurveTo(15, -9, 23, -9);
      c.lineTo(18, -3);
      c.closePath();
    }, '#ff6659');

    // Zlatá korunka na praporu
    drawShape(ctx, c => {
      c.arc(14, -2.5, 2.8, 0, TAU);
    }, '#ffd740', OUTLINE, 1.2, false);
    ctx.restore();

    ctx.restore();
  }

  // ============================================================================
  // API: POZADÍ MAPY A VODA
  // ============================================================================

  /**
   * Předkreslí kompletní pozadí mapy 1040×720 do offscreen canvasu (s cache podle map.id)
   */
  TDS.background = function (map) {
    const mapCfg = map || {};
    const paths = mapCfg.paths || [];
    const trackW = mapCfg.track_width_px || 44;
    const waterZones = mapCfg.water_zones || [];
    const obstacles = mapCfg.obstacles || [];

    const cacheKey =
      'bg_v2_' +
      (mapCfg.id || 'default') +
      '_' +
      paths.length +
      '_' +
      waterZones.length +
      '_' +
      obstacles.length;

    return getCached(cacheKey, 1040, 720, function (ctx, W, H) {
      ctx.save();
      const rng = createRNG(hashStr(cacheKey));

      // 1. Základní sytá tráva s bohatou vrstevnicovou texturou
      ctx.fillStyle = '#5bb843';
      ctx.fillRect(0, 0, W, H);

      // Velké organické plochy světlejší a tmavší trávy (svahování a louky)
      for (let i = 0; i < 85; i++) {
        const gx = rng() * W;
        const gy = rng() * H;
        const gr = 30 + rng() * 70;
        const rChoice = rng();
        ctx.fillStyle = rChoice < 0.35 ? '#4fa839' : rChoice < 0.75 ? '#65c44b' : '#72cf55';
        ctx.beginPath();
        ctx.ellipse(gx, gy, gr * 1.3, gr * 0.85, rng() * PI, 0, TAU);
        ctx.fill();
      }

      // Jemné globální nasvícení shora zleva a ztmavení vpravo dole (jednou při generování cache)
      const sunGrad = ctx.createLinearGradient(0, 0, W, H);
      sunGrad.addColorStop(0, 'rgba(255, 255, 200, 0.16)');
      sunGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
      sunGrad.addColorStop(1, 'rgba(10, 30, 12, 0.16)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, W, H);

      // 2. Vodní zóny - kamenně-písečný břeh, rákosí a podklad vody
      for (let i = 0; i < waterZones.length; i++) {
        const wz = waterZones[i];
        // Vnější stín břehu
        rr(ctx, wz.x - 7, wz.y - 6, wz.width + 15, wz.height + 14, 20);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.fill();

        // Písečný a oblázkový břeh
        rr(ctx, wz.x - 6, wz.y - 6, wz.width + 12, wz.height + 12, 18);
        fillAndStroke(ctx, '#d9bf82', OUTLINE, 2.5);

        // Světlejší písek na návětrné straně břehu
        rr(ctx, wz.x - 4, wz.y - 4, wz.width + 6, wz.height + 6, 16);
        ctx.fillStyle = '#ebd49b';
        ctx.fill();

        // Drobné pobřežní oblázky na břehu
        for (let p = 0; p < 12; p++) {
          const side = p % 4;
          let px, py;
          if (side === 0) { px = wz.x + rng() * wz.width; py = wz.y - 3; }
          else if (side === 1) { px = wz.x + rng() * wz.width; py = wz.y + wz.height + 3; }
          else if (side === 2) { px = wz.x - 3; py = wz.y + rng() * wz.height; }
          else { px = wz.x + wz.width + 3; py = wz.y + rng() * wz.height; }
          ctx.beginPath();
          ctx.ellipse(px, py, 3.5, 2.5, rng() * PI, 0, TAU);
          fillAndStroke(ctx, rng() > 0.5 ? '#8d96a0' : '#a69b8d', OUTLINE, 1.3);
        }

        // Vnitřní základ vody
        rr(ctx, wz.x, wz.y, wz.width, wz.height, 14);
        fillAndStroke(ctx, '#2288cc', OUTLINE, 2);
      }

      // 3. Cesty (44 px široké, vrstvený trávníkový lem, udusaná hlína, vyjeté koleje a kamenná dlažba)
      const drawAllPaths = function (width, strokeStyle, lineDash = []) {
        ctx.save();
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (lineDash.length) ctx.setLineDash(lineDash);
        for (let i = 0; i < paths.length; i++) {
          const p = paths[i];
          if (!p || p.length < 2) continue;
          ctx.beginPath();
          ctx.moveTo(p[0].x, p[0].y);
          for (let j = 1; j < p.length; j++) {
            ctx.lineTo(p[j].x, p[j].y);
          }
          ctx.stroke();
        }
        ctx.restore();
      };

      // Vrstvy cesty od vnějšího tmavého trávníkového lemu po světlý střed
      drawAllPaths(trackW + 12, '#3d8c29');     // Tmavší trávníkový lem kolem cesty
      drawAllPaths(trackW + 8, OUTLINE);        // Tmavý vnější obrys (#111)
      drawAllPaths(trackW + 3, '#8c673e');      // Zkosený hliněný břeh cesty
      drawAllPaths(trackW - 2, '#cca46e');      // Hlavní pískovo-hlinité těleso cesty
      drawAllPaths(trackW - 14, '#deb985');     // Světlejší vyšlapaný střed
      drawAllPaths(trackW - 26, '#cfa670', [12, 10]); // Jemná textura uprostřed

      // Dlážděné kameny, spáry a oblázky podél všech cest
      for (let i = 0; i < paths.length; i++) {
        const p = paths[i];
        for (let j = 0; j < p.length - 1; j++) {
          const ax = p[j].x, ay = p[j].y;
          const bx = p[j + 1].x, by = p[j + 1].y;
          const segLen = Math.hypot(bx - ax, by - ay);
          const steps = Math.floor(segLen / 14);
          for (let s = 0; s <= steps; s++) {
            const t = steps === 0 ? 0.5 : s / steps;
            const spread = (rng() - 0.5) * (trackW * 0.68);
            const px = ax + (bx - ax) * t + spread;
            const py = ay + (by - ay) * t + (rng() - 0.5) * (trackW * 0.68);

            if (rng() < 0.35) {
              // Větší plochý dlažební kámen s odleskem
              const cw = 6 + rng() * 5;
              const ch = 4.5 + rng() * 3.5;
              ctx.save();
              ctx.translate(px, py);
              ctx.rotate(rng() * PI);
              rr(ctx, -cw * 0.5, -ch * 0.5, cw, ch, 2);
              fillAndStroke(ctx, rng() > 0.5 ? '#b3956f' : '#9e8f80', 'rgba(17,17,17,0.6)', 1.3);
              ctx.fillStyle = 'rgba(255,255,255,0.28)';
              ctx.fillRect(-cw * 0.3, -ch * 0.3, cw * 0.5, ch * 0.35);
              ctx.restore();
            } else {
              // Drobný oblázek
              const pr = 2 + rng() * 3;
              ctx.beginPath();
              ctx.ellipse(px, py, pr * 1.2, pr * 0.85, rng() * PI, 0, TAU);
              fillAndStroke(
                ctx,
                rng() > 0.4 ? '#b08d5e' : '#968473',
                'rgba(17,17,17,0.5)',
                1.1
              );
            }
          }
        }
      }

      // 4. Bohaté detaily trávníku (drny, jetelíček, květiny s okvětními lístky a houbičky)
      const safePathDist = trackW * 0.5 + 14;
      for (let i = 0; i < 460; i++) {
        const tx = 12 + rng() * (W - 24);
        const ty = 12 + rng() * (H - 24);
        if (distToPaths(tx, ty, paths) < safePathDist) continue;
        if (inRectZone(tx, ty, waterZones, 15)) continue;
        if (inRectZone(tx, ty, obstacles, 10)) continue;

        const roll = rng();
        if (roll < 0.68) {
          // Trs trávy se stínem a světlou špičkou
          ctx.strokeStyle = rng() > 0.5 ? '#2f7d22' : '#3d942b';
          ctx.lineWidth = 1.9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx - 3.5, ty - 5.5);
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx + 0.5, ty - 6.5);
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx + 4, ty - 4.5);
          ctx.stroke();
        } else if (roll < 0.94) {
          // Detailní kytička s okvětními lístky
          const cols = ['#fff176', '#ff80ab', '#ffffff', '#80d8ff'];
          const fCol = cols[Math.floor(rng() * cols.length)];
          const r = 2.6 + rng() * 1.1;

          // Stín kytičky
          ctx.fillStyle = 'rgba(0,0,0,0.2)';
          ctx.beginPath();
          ctx.arc(tx + 1, ty + 1.5, r + 1.5, 0, TAU);
          ctx.fill();

          // Okvětní lístky s obrysem
          ctx.fillStyle = OUTLINE;
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * TAU;
            ctx.beginPath();
            ctx.arc(tx + Math.cos(a) * (r * 0.65), ty + Math.sin(a) * (r * 0.65), r * 0.65 + 1.1, 0, TAU);
            ctx.fill();
          }
          ctx.fillStyle = fCol;
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * TAU;
            ctx.beginPath();
            ctx.arc(tx + Math.cos(a) * (r * 0.65), ty + Math.sin(a) * (r * 0.65), r * 0.65, 0, TAU);
            ctx.fill();
          }
          // Zlatý střed
          ctx.beginPath();
          ctx.arc(tx, ty, r * 0.48, 0, TAU);
          fillAndStroke(ctx, '#ffab00', OUTLINE, 1);
        } else {
          // Roztomilá červená muchomůrka s bílými tečkami
          ctx.fillStyle = '#fff8e1';
          ctx.strokeStyle = OUTLINE;
          ctx.lineWidth = 1.4;
          rr(ctx, tx - 2, ty - 1, 4, 5, 1.5);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.ellipse(tx, ty - 1.5, 4.8, 3.2, 0, PI, TAU);
          ctx.closePath();
          fillAndStroke(ctx, '#e53935', OUTLINE, 1.5);

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(tx - 1.8, ty - 2.8, 0.9, 0, TAU);
          ctx.arc(tx + 1.5, ty - 2.5, 0.8, 0, TAU);
          ctx.fill();
        }
      }

      // 5. Překážky z definice mapy
      for (let i = 0; i < obstacles.length; i++) {
        drawObstacle(ctx, obstacles[i], rng);
      }

      // 6. Keře a stromy (rozmístěné na volných místech, více u okrajů mapy)
      const foliage = [];
      for (let i = 0; i < 110; i++) {
        const fx = 16 + rng() * (W - 32);
        const fy = 16 + rng() * (H - 32);
        const edgeBias =
          fx < 65 || fx > W - 65 || fy < 55 || fy > H - 55 || rng() < 0.22;
        if (!edgeBias) continue;

        const isBush = rng() < 0.48;
        const clearRadius = isBush ? 26 : 36;
        if (distToPaths(fx, fy, paths) < trackW * 0.5 + clearRadius) continue;
        if (inRectZone(fx, fy, waterZones, clearRadius)) continue;
        if (inRectZone(fx, fy, obstacles, clearRadius * 0.8)) continue;

        let tooClose = false;
        for (let j = 0; j < foliage.length; j++) {
          if (Math.hypot(fx - foliage[j].x, fy - foliage[j].y) < 28) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        foliage.push({
          x: fx,
          y: fy,
          scale: 0.78 + rng() * 0.36,
          isBush: isBush
        });
      }

      foliage.sort((a, b) => a.y - b.y);
      for (let i = 0; i < foliage.length; i++) {
        const f = foliage[i];
        drawTreeOrBush(ctx, f.x, f.y, f.scale, f.isBush, rng);
      }

      // 7. Začátky cest (slizové jeskyně) a konce cest (hradní brány)
      for (let i = 0; i < paths.length; i++) {
        const p = paths[i];
        if (!p || p.length < 2) continue;

        const p0 = p[0];
        const p1 = p[1];
        const startAng = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        drawCaveEntrance(ctx, p0.x, p0.y, startAng);

        const pLast = p[p.length - 1];
        const pPrev = p[p.length - 2];
        const endAng = Math.atan2(pLast.y - pPrev.y, pLast.x - pPrev.x);
        drawCastleGate(ctx, pLast.x, pLast.y, endAng);
      }

      ctx.restore();
    });
  };

  /**
   * Levná animace vodní hladiny kreslená každý snímek (hloubka, pěna, lekníny a jiskřivé vlnky)
   */
  TDS.water = function (ctx, zone, ts) {
    if (!zone) return;
    ctx.save();

    const x = zone.x, y = zone.y, w = zone.width, h = zone.height;
    const t = (ts || 0) * 0.0025;

    // Ořez na oblast vodní plochy
    rr(ctx, x, y, w, h, 14);
    ctx.clip();

    // 1. Středová hluboká voda
    ctx.fillStyle = '#1b76b8';
    ctx.fillRect(x, y, w, h);

    // 2. Střední tyrkysově modrá vrstva
    rr(ctx, x + 4, y + 4, w - 8, h - 8, 11);
    ctx.fillStyle = '#2892d7';
    ctx.fill();

    // 3. Mělký prosvětlený okraj a jemná pobřežní pěna
    ctx.strokeStyle = '#56c2ff';
    ctx.lineWidth = 7;
    rr(ctx, x + 2, y + 2, w - 4, h - 4, 12);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.lineWidth = 2;
    rr(ctx, x + 3.5, y + 3.5, w - 7, h - 7, 11);
    ctx.stroke();

    // 4. Animované vlnky a sluneční jiskry
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';

    const cols = Math.max(2, Math.floor(w / 45));
    const rows = Math.max(2, Math.floor(h / 32));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const phase = r * 1.7 + c * 2.3;
        const wx = x + (c + 0.5) * (w / cols) + Math.sin(t + phase) * 6;
        const wy = y + (r + 0.5) * (h / rows) + Math.cos(t * 0.8 + phase) * 3;
        const len = 7 + Math.sin(t * 1.2 + phase) * 3.5;

        ctx.beginPath();
        ctx.moveTo(wx - len, wy);
        ctx.quadraticCurveTo(wx, wy - 3.2, wx + len, wy);
        ctx.stroke();
      }
    }

    // 5. Pohupující se leknín u okraje tůně
    if (w >= 70 && h >= 60) {
      const lx = x + w * 0.82 + Math.sin(t * 0.9) * 1.5;
      const ly = y + h * 0.24 + Math.cos(t * 0.9) * 1.5;
      const padR = 7.5;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.arc(lx, ly, padR, 0.3, TAU - 0.3);
      ctx.closePath();
      fillAndStroke(ctx, '#43a047', OUTLINE, 1.5);
      // Světlo na leknínu
      ctx.fillStyle = '#76d275';
      ctx.beginPath();
      ctx.arc(lx - 2, ly - 2, padR * 0.45, 0, TAU);
      ctx.fill();
    }

    // 6. Vnitřní tmavý obrys vodní plochy
    rr(ctx, x, y, w, h, 14);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.restore();
  };

  /**
   * Zamrzlá hladina vody (předkreslená do offscreen cache s krystalickými prasklinami a závějí)
   */
  TDS.frozenWater = function (ctx, zone) {
    if (!zone) return;
    ctx.save();

    const key = `frozen_v2_${zone.name || 'z'}_${zone.width}_${zone.height}`;
    const pad = 4;
    const sprite = getCached(key, zone.width + pad * 2, zone.height + pad * 2, function (c, cw, ch) {
      const w = zone.width;
      const h = zone.height;
      c.translate(pad, pad);

      // Ledový podklad
      rr(c, 0, 0, w, h, 14);
      fillAndStroke(c, '#8ce0ff', OUTLINE, 2.2);

      c.save();
      rr(c, 0, 0, w, h, 14);
      c.clip();

      // Vnitřní tmavší ledová hloubka
      rr(c, 6, 6, w - 12, h - 12, 10);
      c.fillStyle = '#6fd2fa';
      c.fill();

      // Šikmé zrcadlové odlesky na ledu
      c.fillStyle = 'rgba(255, 255, 255, 0.58)';
      c.beginPath();
      c.moveTo(w * 0.08, 0);
      c.lineTo(w * 0.34, 0);
      c.lineTo(w * 0.14, h);
      c.lineTo(-w * 0.06, h);
      c.closePath();
      c.fill();

      c.beginPath();
      c.moveTo(w * 0.52, 0);
      c.lineTo(w * 0.66, 0);
      c.lineTo(w * 0.46, h);
      c.lineTo(w * 0.32, h);
      c.closePath();
      c.fill();

      // Krystalické mrazivé praskliny s tmavší hranou a bílým odleskem
      c.strokeStyle = '#2980b9';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(w * 0.22, h * 0.28);
      c.lineTo(w * 0.45, h * 0.50);
      c.lineTo(w * 0.74, h * 0.34);
      c.moveTo(w * 0.45, h * 0.50);
      c.lineTo(w * 0.56, h * 0.78);
      c.moveTo(w * 0.45, h * 0.50);
      c.lineTo(w * 0.28, h * 0.72);
      c.stroke();

      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(w * 0.22 - 1, h * 0.28 - 1);
      c.lineTo(w * 0.45 - 1, h * 0.50 - 1);
      c.lineTo(w * 0.74 - 1, h * 0.34 - 1);
      c.moveTo(w * 0.45 - 1, h * 0.50 - 1);
      c.lineTo(w * 0.56 - 1, h * 0.78 - 1);
      c.stroke();

      // Sněhové návěje v rozích zamrzlé plochy
      c.fillStyle = '#f2fbff';
      c.strokeStyle = '#5bb8e6';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(8, 8, 16, 0, TAU);
      c.arc(22, 5, 11, 0, TAU);
      c.arc(6, 22, 11, 0, TAU);
      c.fill();
      c.stroke();

      c.restore();

      // Obrys ledu znovu navrch
      rr(c, 0, 0, w, h, 14);
      c.strokeStyle = OUTLINE;
      c.lineWidth = 2.2;
      c.stroke();
    });

    ctx.drawImage(sprite, zone.x - pad, zone.y - pad);
    ctx.restore();
  };

  // ============================================================================
  // DEFINICE DRUHŮ SLIZÁKŮ A PŘEDKRESLENÝCH ČÁSTÍ (Offscreen Cache)
  // ============================================================================

  const SLIME_DEFS = {
    kapicka_slizu: {
      base: '#29b6f6', dark: '#0277bd', mid: '#4fc3f7', hi: '#b3e5fc',
      alpha: 0.88, shape: 'drop', inner: 'bubbles'
    },
    lucni_slizak: {
      base: '#43d132', dark: '#1f8716', mid: '#64e34f', hi: '#b8ff9e',
      inner: 'leaves'
    },
    lesni_slizak: {
      base: '#ff8f00', dark: '#c45100', mid: '#ffa726', hi: '#ffe57f',
      inner: 'core'
    },
    bleskovy_sliz: {
      base: '#f50057', dark: '#ab003c', mid: '#ff4081', hi: '#fff176',
      shape: ' elongated', inner: 'lightning'
    },
    cerny_sliz: {
      base: '#262930', dark: '#101216', mid: '#373c47', hi: '#788296',
      inner: 'tar'
    },
    snezny_sliz: {
      base: '#e1f5fe', dark: '#90caf9', mid: '#f5fdff', hi: '#ffffff',
      inner: 'frost'
    },
    runovy_sliz: {
      base: '#7c4dff', dark: '#4527a0', mid: '#9e75ff', hi: '#e1bee7',
      inner: 'rune'
    },
    prilbosliz: {
      base: '#8d96a3', dark: '#545d69', mid: '#a6b0bd', hi: '#dfe5ed',
      inherentHelmet: true
    },
    duhovy_sliz: {
      base: '#ff5252', dark: '#1976d2', mid: '#40c4ff', hi: '#ffff8d',
      inner: 'rainbow'
    },
    zlaty_sliz: {
      base: '#ffb300', dark: '#b26a00', mid: '#ffd54f', hi: '#fff9c4',
      inner: 'gold_crust'
    },
    slizovy_obr: {
      base: '#00bfa5', dark: '#00695c', mid: '#26e6c9', hi: '#a7ffeb',
      boss: true, crown: 'iron', inner: 'club'
    },
    rudy_arcisliz: {
      base: '#d50000', dark: '#7f0000', mid: '#ff1744', hi: '#ff8a80',
      boss: true, crown: 'gold', inner: 'fire_core'
    },
    stinosliz_prizrak: {
      base: '#221e38', dark: '#0d0b18', mid: '#38325c', hi: '#7c73b8',
      boss: true, crown: 'dark_helmet', alpha: 0.82, inner: 'shadow_armor'
    },
    prastary_kral_slizu: {
      base: '#6200ea', dark: '#311b92', mid: '#7c4dff', hi: '#ffe57f',
      boss: true, crown: 'grand_gold', inner: 'throne'
    }
  };

  /**
   * Vrátí předkreslené tělo slizáka z cache podle druhu a kvantizovaného poloměru
   */
  function getSlimeBodySprite(id, r) {
    const qR = Math.max(6, Math.round(r));
    const key = `slime_body_v2_${id}_${qR}`;
    const pad = Math.ceil(qR * 0.72) + 8;
    const size = (qR + pad) * 2;

    return getCached(key, size, size, function (ctx, w, h) {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const def = SLIME_DEFS[id] || SLIME_DEFS.lucni_slizak;
      const rng = createRNG(hashStr(id));

      ctx.save();
      ctx.translate(cx, cy);

      // 1. Speciální aura / opar pod tělem
      if (def.inner === 'frost') {
        // Mrazivá aura s ledovými krystalky po obvodu
        ctx.fillStyle = 'rgba(179, 229, 252, 0.45)';
        ctx.beginPath();
        ctx.arc(0, 0, qR * 1.32, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#e1f5fe';
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * qR * 1.12, Math.sin(a) * qR * 1.12, qR * 0.16, 0, TAU);
          ctx.fill();
        }
      } else if (def.boss) {
        // Jemná hrozivá aura pod bossem
        ctx.fillStyle = id === 'rudy_arcisliz'
          ? 'rgba(255, 61, 0, 0.22)'
          : id === 'prastary_kral_slizu'
          ? 'rgba(255, 215, 64, 0.24)'
          : 'rgba(0, 229, 255, 0.18)';
        ctx.beginPath();
        ctx.arc(0, 0, qR * 1.18, 0, TAU);
        ctx.fill();
      }

      // 2. Definice tvaru těla (směr 0 = doprava)
      const traceBodyShape = function (rad) {
        ctx.beginPath();
        if (def.shape === 'drop') {
          // Kapička slizu (špička vzadu vlevo, baculatá hlava vepředu vpravo)
          ctx.moveTo(-rad * 1.3, 0);
          ctx.quadraticCurveTo(-rad * 0.45, -rad * 1.06, rad * 0.2, -rad * 0.96);
          ctx.arc(rad * 0.15, 0, rad * 0.96, -PI * 0.5, PI * 0.5);
          ctx.quadraticCurveTo(-rad * 0.45, rad * 1.06, -rad * 1.3, 0);
        } else if (def.shape === ' elongated') {
          // Bleskový aerodynamický sliz
          ctx.ellipse(0, 0, rad * 1.28, rad * 0.82, 0, 0, TAU);
        } else {
          // Klasický baculatý slizák
          ctx.ellipse(0, 0, rad * 1.04, rad * 0.96, 0, 0, TAU);
        }
        ctx.closePath();
      };

      // Základní tmavší barva těla (tvoří zastíněný okraj vpravo dole)
      traceBodyShape(qR);
      ctx.fillStyle = def.dark;
      ctx.fill();

      // Ořez na vnitřek těla pro bohaté vrstvení rosolu a vnitřních předmětů
      ctx.save();
      traceBodyShape(qR);
      ctx.clip();

      // Hlavní sytá barva rosolu posunutá mírně vlevo nahoru
      ctx.fillStyle = def.base;
      ctx.beginPath();
      ctx.ellipse(-qR * 0.08, -qR * 0.08, qR * 0.98, qR * 0.92, 0, 0, TAU);
      ctx.fill();

      // Prosvětlené vnitřní jádro rosolu (subsurface scattering efekt)
      ctx.fillStyle = def.mid || def.base;
      ctx.beginPath();
      ctx.ellipse(-qR * 0.16, -qR * 0.16, qR * 0.72, qR * 0.65, 0, 0, TAU);
      ctx.fill();

      // === SPECIFICKÉ VNITŘNÍ TEXTURY PODLE DRUHU SLIZÁKA ===
      if (def.inner === 'bubbles') {
        // Průsvitné bublinky v kapičce slizu
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(-qR * 0.45, qR * 0.15, qR * 0.18, 0, TAU);
        ctx.arc(-qR * 0.15, -qR * 0.25, qR * 0.12, 0, TAU);
        ctx.arc(-qR * 0.65, -qR * 0.08, qR * 0.10, 0, TAU);
        ctx.fill();
      } else if (def.inner === 'leaves') {
        // Detailní lístky s žilnatinou uvnitř lučního slizáka
        for (let i = 0; i < 3; i++) {
          const lx = (rng() - 0.55) * qR * 0.85;
          const ly = (rng() - 0.5) * qR * 0.85;
          const rot = rng() * PI;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, qR * 0.30, qR * 0.15, 0, 0, TAU);
          fillAndStroke(ctx, '#1b6e19', '#0f420e', 1.1);
          ctx.strokeStyle = '#76e35c';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-qR * 0.22, 0);
          ctx.lineTo(qR * 0.22, 0);
          ctx.stroke();
          ctx.restore();
        }
      } else if (def.inner === 'core') {
        // Žhnoucí jantarové jádro lesního slizáka s prstencem
        ctx.fillStyle = '#bf360c';
        ctx.beginPath();
        ctx.arc(-qR * 0.08, 0, qR * 0.52, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ff6d00';
        ctx.beginPath();
        ctx.arc(-qR * 0.12, -qR * 0.05, qR * 0.36, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#fff59d';
        ctx.beginPath();
        ctx.arc(-qR * 0.18, -qR * 0.12, qR * 0.18, 0, TAU);
        ctx.fill();
      } else if (def.inner === 'lightning') {
        // Ostrý elektrický blesk uvnitř bleskového slizu
        drawShape(ctx, c => {
          c.moveTo(qR * 0.65, -qR * 0.12);
          c.lineTo(-qR * 0.08, -qR * 0.48);
          c.lineTo(qR * 0.04, -qR * 0.06);
          c.lineTo(-qR * 0.82, qR * 0.28);
          c.lineTo(qR * 0.08, qR * 0.44);
          c.lineTo(-qR * 0.04, qR * 0.06);
          c.closePath();
        }, '#ffea00', '#ff6f00', 1.2, false);
        drawHighlight(ctx, c => {
          c.moveTo(qR * 0.4, -qR * 0.1);
          c.lineTo(-qR * 0.05, -qR * 0.32);
          c.lineTo(0, 0);
          c.closePath();
        }, '#ffffff');
      } else if (def.inner === 'tar') {
        // Husté dehtové bubliny s olejovým leskem
        const blobs = [[-0.25, 0.22, 0.28], [-0.42, -0.22, 0.20], [0.05, 0.35, 0.18]];
        for (const b of blobs) {
          ctx.beginPath();
          ctx.arc(qR * b[0], qR * b[1], qR * b[2], 0, TAU);
          fillAndStroke(ctx, '#181a20', '#4f5666', 1.5);
          ctx.fillStyle = '#90a4ae';
          ctx.beginPath();
          ctx.arc(qR * b[0] - qR * b[2] * 0.3, qR * b[1] - qR * b[2] * 0.3, qR * b[2] * 0.28, 0, TAU);
          ctx.fill();
        }
      } else if (def.inner === 'frost') {
        // Šesticípá sněhová vločka uvnitř sněžného slizu
        ctx.strokeStyle = '#4fc3f7';
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 3; i++) {
          const a = (i * PI) / 3;
          const dx = Math.cos(a) * qR * 0.48;
          const dy = Math.sin(a) * qR * 0.48;
          ctx.beginPath();
          ctx.moveTo(-dx, -dy);
          ctx.lineTo(dx, dy);
          ctx.stroke();
        }
      } else if (def.inner === 'rune') {
        // Zářící magický runový kruh a znak
        ctx.strokeStyle = 'rgba(234, 128, 252, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(-qR * 0.1, 0, qR * 0.56, 0, TAU);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2, qR * 0.15);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-qR * 0.36, -qR * 0.42);
        ctx.lineTo(qR * 0.22, 0);
        ctx.lineTo(-qR * 0.36, qR * 0.42);
        ctx.moveTo(-qR * 0.08, -qR * 0.52);
        ctx.lineTo(-qR * 0.08, qR * 0.52);
        ctx.stroke();
      } else if (def.inner === 'rainbow') {
        // Měňavé prolínání ohně, ledu a smaragdové magie
        ctx.fillStyle = '#ff6d00';
        ctx.beginPath();
        ctx.arc(-qR * 0.32, -qR * 0.25, qR * 0.68, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#00e5ff';
        ctx.beginPath();
        ctx.arc(qR * 0.28, qR * 0.28, qR * 0.68, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#76ff03';
        ctx.beginPath();
        ctx.arc(-qR * 0.05, qR * 0.05, qR * 0.48, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ea80fc';
        ctx.beginPath();
        ctx.arc(-qR * 0.35, qR * 0.25, qR * 0.38, 0, TAU);
        ctx.fill();
      } else if (def.inner === 'gold_crust') {
        // Fazety ryzího zlata a praskliny krusty
        ctx.fillStyle = '#ffe082';
        ctx.beginPath();
        ctx.moveTo(-qR * 0.7, -qR * 0.2);
        ctx.lineTo(-qR * 0.1, -qR * 0.75);
        ctx.lineTo(qR * 0.35, -qR * 0.45);
        ctx.lineTo(-qR * 0.08, 0);
        ctx.closePath();
        ctx.fill();

        // Tmavé praskliny se zlatým odleskem na hraně
        ctx.strokeStyle = '#5d3a00';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-qR * 0.75, -qR * 0.22);
        ctx.lineTo(-qR * 0.08, 0);
        ctx.lineTo(qR * 0.42, -qR * 0.58);
        ctx.moveTo(-qR * 0.08, 0);
        ctx.lineTo(-qR * 0.32, qR * 0.72);
        ctx.moveTo(-qR * 0.08, 0);
        ctx.lineTo(qR * 0.62, qR * 0.32);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-qR * 0.7, -qR * 0.17);
        ctx.lineTo(-qR * 0.08, 0.05 * qR);
        ctx.lineTo(qR * 0.38, -qR * 0.52);
        ctx.stroke();
      } else if (def.inner === 'club') {
        // Masivní dubový kyj pobitý železnými hřeby a obručí uvnitř Slizového obra
        ctx.save();
        ctx.translate(-qR * 0.08, qR * 0.06);
        ctx.rotate(-0.48);
        // Tělo kyje (rozšiřující se)
        drawShape(ctx, c => {
          c.moveTo(-qR * 0.68, -qR * 0.11);
          c.lineTo(qR * 0.48, -qR * 0.24);
          c.quadraticCurveTo(qR * 0.65, 0, qR * 0.48, qR * 0.24);
          c.lineTo(-qR * 0.68, qR * 0.11);
          c.closePath();
        }, '#795548', OUTLINE, 2, true, 2, 2);
        // Dřevěná léta / nasvícení
        drawHighlight(ctx, c => {
          c.moveTo(-qR * 0.6, -qR * 0.06);
          c.lineTo(qR * 0.42, -qR * 0.15);
          c.lineTo(qR * 0.42, -qR * 0.03);
          c.lineTo(-qR * 0.6, 0);
          c.closePath();
        }, '#a1887f');
        // Železná obruč a ostny
        rr(ctx, qR * 0.12, -qR * 0.22, qR * 0.16, qR * 0.44, 2);
        fillAndStroke(ctx, '#90a4ae', OUTLINE, 1.5);
        const spikes = [[0.2, -0.32], [0.2, 0.32], [0.42, -0.26], [0.42, 0.26]];
        for (const sp of spikes) {
          drawShape(ctx, c => {
            c.arc(qR * sp[0], qR * sp[1], qR * 0.08, 0, TAU);
          }, '#cfd8dc', OUTLINE, 1.4, false);
        }
        ctx.restore();
      } else if (def.inner === 'fire_core') {
        // Vířící magmatické jádro Rudého arcislizu s lávovými žilami
        ctx.strokeStyle = '#ff9100';
        ctx.lineWidth = 2.8;
        for (let v = 0; v < 5; v++) {
          const va = (v / 5) * TAU;
          ctx.beginPath();
          ctx.moveTo(-qR * 0.1, 0);
          ctx.quadraticCurveTo(
            Math.cos(va + 0.4) * qR * 0.45,
            Math.sin(va + 0.4) * qR * 0.45,
            Math.cos(va) * qR * 0.82,
            Math.sin(va) * qR * 0.82
          );
          ctx.stroke();
        }
        ctx.fillStyle = '#ff6d00';
        ctx.beginPath();
        ctx.arc(-qR * 0.1, 0, qR * 0.56, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ffca28';
        ctx.beginPath();
        ctx.arc(-qR * 0.12, -qR * 0.04, qR * 0.38, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-qR * 0.15, -qR * 0.08, qR * 0.18, 0, TAU);
        ctx.fill();
      } else if (def.inner === 'shadow_armor') {
        // Přízračné runové pláty a duše uvnitř Stínoslizu
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(-qR * 0.08, 0, qR * 0.68, PI * 0.55, PI * 1.45);
        ctx.stroke();
        ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
        ctx.beginPath();
        ctx.arc(-qR * 0.25, -qR * 0.15, qR * 0.22, 0, TAU);
        ctx.fill();
      } else if (def.inner === 'throne') {
        // Majestátny krystalový trůn se zlatým opěradlem uvnitř Prastarého krále slizů
        ctx.save();
        ctx.translate(-qR * 0.12, 0);
        // Zlatý rám trůnu
        rr(ctx, -qR * 0.48, -qR * 0.56, qR * 0.65, qR * 1.12, 6);
        fillAndStroke(ctx, '#ffb300', OUTLINE, 2.2);

        // Krystalické věže trůnu
        const shards = [
          { y: -qR * 0.42, len: qR * 0.68, w: qR * 0.24 },
          { y: 0, len: qR * 0.78, w: qR * 0.30 },
          { y: qR * 0.42, len: qR * 0.68, w: qR * 0.24 }
        ];
        for (const sh of shards) {
          drawShape(ctx, c => {
            c.moveTo(qR * 0.15, sh.y - sh.w);
            c.lineTo(-sh.len, sh.y);
            c.lineTo(qR * 0.15, sh.y + sh.w);
            c.closePath();
          }, '#00e5ff', OUTLINE, 2, false);
          drawHighlight(ctx, c => {
            c.moveTo(qR * 0.10, sh.y - sh.w * 0.7);
            c.lineTo(-sh.len * 0.85, sh.y);
            c.lineTo(qR * 0.10, sh.y);
            c.closePath();
          }, '#e0f7fa');
        }
        ctx.restore();
      }

      // 3. Dvoustupňový lesklý odlesk rosolu shora zleva + spodní rim-light
      ctx.fillStyle = def.hi;
      ctx.beginPath();
      ctx.ellipse(-qR * 0.32, -qR * 0.36, qR * 0.34, qR * 0.19, -0.48, 0, TAU);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.ellipse(-qR * 0.38, -qR * 0.40, qR * 0.17, qR * 0.09, -0.48, 0, TAU);
      ctx.arc(-qR * 0.12, -qR * 0.52, qR * 0.06, 0, TAU);
      ctx.fill();

      // Jemný odražený lesk na spodním okraji rosolu
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = Math.max(1.5, qR * 0.08);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, qR * 0.86, PI * 0.15, PI * 0.42);
      ctx.stroke();

      ctx.restore(); // Konec clipu těla

      // 4. Tmavý obrys těla (#111, 2–2.5 px)
      traceBodyShape(qR);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = qR > 20 ? 2.5 : 2;
      ctx.stroke();

      // 5. Koruna nebo přilba bosse (bohatě zdobená kovem, nýty a drahokamy)
      if (def.crown) {
        ctx.save();
        ctx.translate(-qR * 0.18, 0);
        if (def.crown === 'iron' || def.crown === 'gold' || def.crown === 'grand_gold') {
          const isGold = def.crown !== 'iron';
          const cFill = isGold ? '#ffc107' : '#78909c';
          const cDark = isGold ? '#ff8f00' : '#455a64';
          const cHi = isGold ? '#fff59d' : '#cfd8dc';
          const cw = qR * 0.56;
          const ch = qR * 0.66;

          // Stín koruny na rosolu
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.beginPath();
          ctx.ellipse(2, 3, cw * 0.7, ch * 0.85, 0, 0, TAU);
          ctx.fill();

          // Tělo koruny s hroty
          ctx.beginPath();
          ctx.moveTo(-cw * 0.62, -ch * 0.72);
          ctx.lineTo(cw * 0.58, -ch);
          ctx.lineTo(cw * 0.22, -ch * 0.34);
          ctx.lineTo(cw * 0.78, 0);
          ctx.lineTo(cw * 0.22, ch * 0.34);
          ctx.lineTo(cw * 0.58, ch);
          ctx.lineTo(-cw * 0.62, ch * 0.72);
          ctx.closePath();
          fillAndStroke(ctx, cFill, OUTLINE, 2.2);

          // Spodní obruč koruny
          rr(ctx, -cw * 0.68, -ch * 0.74, cw * 0.32, ch * 1.48, 3);
          fillAndStroke(ctx, cDark, OUTLINE, 1.8);

          // Kovový odlesk na horní části koruny
          drawHighlight(ctx, c => {
            c.moveTo(-cw * 0.3, -ch * 0.62);
            c.lineTo(cw * 0.42, -ch * 0.82);
            c.lineTo(cw * 0.15, -ch * 0.35);
            c.closePath();
          }, cHi);

          // Kuličky na špičkách koruny
          const tips = [[cw * 0.58, -ch], [cw * 0.78, 0], [cw * 0.58, ch]];
          for (const tp of tips) {
            ctx.beginPath();
            ctx.arc(tp[0], tp[1], qR * 0.07, 0, TAU);
            fillAndStroke(ctx, cHi, OUTLINE, 1.5);
          }

          // Broušené drahokamy na zlatých korunách
          if (isGold) {
            const gemCol = def.crown === 'grand_gold' ? '#d50000' : '#00e5ff';
            const gemHi = def.crown === 'grand_gold' ? '#ff8a80' : '#e0f7fa';
            ctx.beginPath();
            ctx.arc(-cw * 0.1, 0, cw * 0.24, 0, TAU);
            fillAndStroke(ctx, gemCol, OUTLINE, 1.6);
            ctx.fillStyle = gemHi;
            ctx.beginPath();
            ctx.arc(-cw * 0.16, -cw * 0.06, cw * 0.09, 0, TAU);
            ctx.fill();

            if (def.crown === 'grand_gold') {
              for (const gy of [-ch * 0.45, ch * 0.45]) {
                ctx.beginPath();
                ctx.arc(-cw * 0.25, gy, cw * 0.14, 0, TAU);
                fillAndStroke(ctx, '#00e676', OUTLINE, 1.4);
              }
            }
          }
        } else if (def.crown === 'dark_helmet') {
          // Temná rytířská přilba Stínoslizu s rohy a tyrkysovými runami
          // Rohy přilby
          drawShape(ctx, c => {
            c.moveTo(-qR * 0.1, -qR * 0.55);
            c.quadraticCurveTo(-qR * 0.65, -qR * 0.95, -qR * 0.95, -qR * 0.65);
            c.quadraticCurveTo(-qR * 0.55, -qR * 0.55, -qR * 0.25, -qR * 0.35);
            c.moveTo(-qR * 0.1, qR * 0.55);
            c.quadraticCurveTo(-qR * 0.65, qR * 0.95, -qR * 0.95, qR * 0.65);
            c.quadraticCurveTo(-qR * 0.55, qR * 0.55, -qR * 0.25, qR * 0.35);
          }, '#455a64', OUTLINE, 2, false);

          // Zvon přilby
          ctx.beginPath();
          ctx.arc(0, 0, qR * 0.74, PI * 0.42, PI * 1.58);
          ctx.lineTo(qR * 0.38, -qR * 0.36);
          ctx.lineTo(qR * 0.12, 0);
          ctx.lineTo(qR * 0.38, qR * 0.36);
          ctx.closePath();
          fillAndStroke(ctx, '#263238', OUTLINE, 2.2);

          // Hřeben a odlesk
          rr(ctx, -qR * 0.72, -qR * 0.12, qR * 0.82, qR * 0.24, 3);
          fillAndStroke(ctx, '#37474f', OUTLINE, 1.6);
          ctx.strokeStyle = '#00e5ff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-qR * 0.55, 0);
          ctx.lineTo(-qR * 0.05, 0);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
    });
  }

  /**
   * Předkreslená železná rytířská helma s nýty a odleskem (pro stav s.armored nebo prilbosliz)
   */
  function getHelmetSprite(r) {
    const qR = Math.max(6, Math.round(r));
    const key = `overlay_helmet_v2_${qR}`;
    const size = qR * 2 + 14;
    return getCached(key, size, size, function (ctx, w, h) {
      ctx.translate(w * 0.5, h * 0.5);

      // Kovový zvon helmy kryjící zadní a boční část slizáka (vpředu vpravo vykukují oči)
      ctx.beginPath();
      ctx.arc(-qR * 0.08, 0, qR * 0.94, PI * 0.30, PI * 1.70);
      ctx.lineTo(qR * 0.36, -qR * 0.42);
      ctx.lineTo(qR * 0.16, 0);
      ctx.lineTo(qR * 0.36, qR * 0.42);
      ctx.closePath();
      fillAndStroke(ctx, '#78909c', OUTLINE, 2);

      // Světlejší nasvícená horní polovina helmy
      drawHighlight(ctx, c => {
        c.arc(-qR * 0.12, -qR * 0.12, qR * 0.78, PI * 0.85, PI * 1.62);
      }, '#b0bec5');

      // Kovový lem s nýty po obvodu
      ctx.fillStyle = '#eceff1';
      const rivets = [-0.65, -0.35, 0.35, 0.65];
      for (const rv of rivets) {
        ctx.beginPath();
        ctx.arc(-qR * 0.45, qR * rv, Math.max(1.2, qR * 0.09), 0, TAU);
        ctx.fill();
      }

      // Středový vyvýšený hřeben helmy
      rr(ctx, -qR * 0.88, -qR * 0.16, qR * 0.98, qR * 0.32, 3);
      fillAndStroke(ctx, '#cfd8dc', OUTLINE, 1.6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-qR * 0.75, -qR * 0.10, qR * 0.70, qR * 0.08);
    });
  }

  /**
   * Předkreslený kamenný krunýř z jednotlivých kvádrů (pro stav s.fort)
   */
  function getFortSprite(r) {
    const qR = Math.max(6, Math.round(r));
    const key = `overlay_fort_v2_${qR}`;
    const size = qR * 2 + 16;
    return getCached(key, size, size, function (ctx, w, h) {
      ctx.translate(w * 0.5, h * 0.5);
      const segs = 8;
      const rOut = qR * 1.08;
      const rIn = qR * 0.80;

      for (let i = 0; i < segs; i++) {
        const a1 = (i / segs) * TAU + 0.04;
        const a2 = ((i + 1) / segs) * TAU - 0.04;
        const isLit = i >= 3 && i <= 6;
        ctx.beginPath();
        ctx.arc(0, 0, rOut, a1, a2);
        ctx.arc(0, 0, rIn, a2, a1, true);
        ctx.closePath();
        fillAndStroke(ctx, isLit ? '#9ea7b3' : '#707882', OUTLINE, 1.6);
      }
    });
  }

  /**
   * Předkreslený regenerační lísteček s žilnatinou na hlavě (pro stav s.regrow)
   */
  function getRegrowSprite(r) {
    const qR = Math.max(6, Math.round(r));
    const key = `overlay_regrow_v2_${qR}`;
    const size = qR * 2 + 14;
    return getCached(key, size, size, function (ctx, w, h) {
      ctx.translate(w * 0.5, h * 0.5);
      const s = Math.max(5.5, qR * 0.50);

      // Levý lístek
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-s * 1.25, -s * 1.15, -s * 0.2, -s * 1.45);
      ctx.quadraticCurveTo(s * 0.55, -s * 0.85, 0, 0);
      fillAndStroke(ctx, '#4ce63e', OUTLINE, 1.6);
      // Odlesk na lístku
      ctx.fillStyle = '#b2ff59';
      ctx.beginPath();
      ctx.arc(-s * 0.35, -s * 0.85, s * 0.22, 0, TAU);
      ctx.fill();

      // Pravý lístek
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(s * 1.15, -s * 0.95, s * 1.25, -s * 0.1);
      ctx.quadraticCurveTo(s * 0.65, s * 0.55, 0, 0);
      fillAndStroke(ctx, '#32b825', OUTLINE, 1.6);
    });
  }

  /**
   * Předkreslený krystalický ledový blok (pro stav s.frozen)
   */
  function getFrozenCubeSprite(r) {
    const qR = Math.max(6, Math.round(r));
    const key = `overlay_ice_v2_${qR}`;
    const size = qR * 2 + 18;
    return getCached(key, size, size, function (ctx, w, h) {
      ctx.translate(w * 0.5, h * 0.5);
      const ir = qR * 1.14;

      // Tělo ledové kostky
      rr(ctx, -ir, -ir, ir * 2, ir * 2, qR * 0.35);
      fillAndStroke(ctx, 'rgba(128, 222, 234, 0.58)', '#006064', 2);

      // Vnitřní krystalické fazety ledu
      ctx.fillStyle = 'rgba(224, 247, 250, 0.45)';
      ctx.beginPath();
      ctx.moveTo(-ir, -ir * 0.3);
      ctx.lineTo(-ir * 0.3, -ir);
      ctx.lineTo(ir * 0.4, -ir);
      ctx.lineTo(-ir, ir * 0.4);
      ctx.closePath();
      ctx.fill();

      // Jasný bílý odlesk v levém horním rohu
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.beginPath();
      ctx.moveTo(-ir * 0.78, -ir * 0.86);
      ctx.lineTo(-ir * 0.15, -ir * 0.86);
      ctx.lineTo(-ir * 0.86, -ir * 0.15);
      ctx.closePath();
      ctx.fill();
    });
  }

  // ============================================================================
  // API: VYKRESLENÍ SLIZÁKA A IKONY
  // ============================================================================

  /**
   * Vykreslí slizáka se všemi stavy, animací pohybu a případnými prvky bosse
   */
  TDS.slime = function (ctx, id, x, y, r, ang, ts, s) {
    ctx.save();

    const state = s || {};
    const def = SLIME_DEFS[id] || SLIME_DEFS.lucni_slizak;
    const rad = r || (def.boss ? 32 : 10);
    const time = ts || 0;
    const angle = ang || 0;
    const isImmobile = Boolean(state.frozen || state.stunned);

    // 1. Runová pečeť bosse na zemi pod slizákem (pokud má sealsTotal > 0)
    if (def.boss && state.sealsTotal > 0) {
      const total = state.sealsTotal;
      const left = state.sealsLeft || 0;
      const sealRad = rad * 1.44;
      const rot = time * 0.0008;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);

      // Dvojitý magický prstenec
      ctx.strokeStyle = 'rgba(255, 215, 64, 0.38)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, sealRad, 0, TAU);
      ctx.arc(0, 0, sealRad * 0.88, 0, TAU);
      ctx.stroke();

      // Dílky pečeti
      const gap = 0.14;
      const segAng = TAU / total;
      for (let i = 0; i < total; i++) {
        const a1 = i * segAng + gap * 0.5;
        const a2 = (i + 1) * segAng - gap * 0.5;
        const active = i < left;

        // Obrys dílku
        ctx.beginPath();
        ctx.arc(0, 0, sealRad, a1, a2);
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = active ? 8 : 5;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Výplň dílku
        ctx.beginPath();
        ctx.arc(0, 0, sealRad, a1, a2);
        ctx.strokeStyle = active ? '#ffd740' : '#455a64';
        ctx.lineWidth = active ? 5 : 2.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Zářící runový drahokam uprostřed aktivního dílku
        if (active) {
          const midA = (a1 + a2) * 0.5;
          const rx = Math.cos(midA) * sealRad;
          const ry = Math.sin(midA) * sealRad;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(rx, ry, 2.5, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 2. Zlatá záře pod/kolem slizáka (stav s.gold)
    if (state.gold) {
      const pulse = 1 + Math.sin(time * 0.008) * 0.08;
      ctx.fillStyle = 'rgba(255, 215, 40, 0.38)';
      ctx.beginPath();
      ctx.arc(x, y, rad * 1.38 * pulse, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ffea55';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 3. Měkký stín vpravo dole
    const wobblePhase = isImmobile ? 0 : time * 0.012 + (x + y) * 0.03;
    const stretch = isImmobile ? 1 : 1 + Math.sin(wobblePhase) * 0.11;
    const squash = isImmobile ? 1 : 1 - Math.sin(wobblePhase) * 0.09;

    ctx.fillStyle = SHADOW_COL;
    ctx.beginPath();
    ctx.ellipse(
      x + rad * 0.18 + 2,
      y + rad * 0.22 + 3,
      rad * 0.98 * stretch,
      rad * 0.88 * squash,
      angle,
      0,
      TAU
    );
    ctx.fill();

    // 4. Jiskry za bleskovým slizem
    if (id === 'bleskovy_sliz' && !isImmobile) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const sparkOff = ((time * 0.03) % 1) * rad * 0.85;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-rad - sparkOff, -3);
      ctx.lineTo(-rad - sparkOff - 5, 2.5);
      ctx.lineTo(-rad - sparkOff - 10, -2);
      ctx.stroke();

      ctx.strokeStyle = '#ffea00';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Transformace těla (pozice, natočení ve směru ang, houpání squash & stretch)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(stretch, squash);

    // Průhlednost pro camo ("duchsliz") nebo přirozeně průsvitné druhy
    let alpha = def.alpha || 1;
    if (state.camo && !state.revealed) {
      alpha = 0.38;
    } else if (state.camo && state.revealed) {
      alpha = 0.84;
    }
    ctx.globalAlpha = alpha;

    // Vykreslení předkresleného těla z offscreen cache
    const bodySprite = getSlimeBodySprite(id, rad);
    ctx.drawImage(bodySprite, -bodySprite.width * 0.5, -bodySprite.height * 0.5);

    // Odhalený camo slizák má jasný tyrkysový magický obrys
    if (state.camo && state.revealed) {
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, rad * 1.06, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Kamenný krunýř (s.fort)
    if (state.fort) {
      const fortSprite = getFortSprite(rad);
      ctx.drawImage(fortSprite, -fortSprite.width * 0.5, -fortSprite.height * 0.5);
    }

    // Železná rytířská helma (s.armored nebo prilbosliz)
    if (state.armored || def.inherentHelmet) {
      const helmSprite = getHelmetSprite(rad);
      ctx.drawImage(helmSprite, -helmSprite.width * 0.5, -helmSprite.height * 0.5);
    }

    // 6. Výrazné roztomilé / hrozivé oči koukající ve směru ang (směrem +X)
    const eyeX = rad * 0.38;
    const eyeSpread = rad * 0.32;
    const eyeR = Math.max(2.3, rad * 0.22);

    // Bělmo očí (u bossů nažloutlé)
    ctx.fillStyle = def.boss ? '#fff9c4' : '#ffffff';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(eyeX, -eyeSpread, eyeR, 0, TAU);
    ctx.arc(eyeX, eyeSpread, eyeR, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // Duhovka a zornička (koukají dopředu)
    const pupilR = eyeR * 0.58;
    ctx.fillStyle = def.boss ? '#d50000' : '#111111';
    ctx.beginPath();
    ctx.arc(eyeX + eyeR * 0.26, -eyeSpread, pupilR, 0, TAU);
    ctx.arc(eyeX + eyeR * 0.26, eyeSpread, pupilR, 0, TAU);
    ctx.fill();

    // Dvoustupňová jiskřička v oku pro živý výraz
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eyeX + eyeR * 0.08, -eyeSpread - eyeR * 0.26, pupilR * 0.44, 0, TAU);
    ctx.arc(eyeX + eyeR * 0.08, eyeSpread - eyeR * 0.26, pupilR * 0.44, 0, TAU);
    ctx.fill();

    // Roztomilé tvářičky u menších slizáků
    if (!def.boss && rad >= 8) {
      ctx.fillStyle = 'rgba(255, 105, 135, 0.35)';
      ctx.beginPath();
      ctx.ellipse(eyeX - eyeR * 0.3, -eyeSpread - eyeR * 1.15, eyeR * 0.55, eyeR * 0.35, 0, 0, TAU);
      ctx.ellipse(eyeX - eyeR * 0.3, eyeSpread + eyeR * 1.15, eyeR * 0.55, eyeR * 0.35, 0, 0, TAU);
      ctx.fill();
    }

    // Zamračené obočí pro bosse
    if (def.boss) {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = Math.max(2.6, rad * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(eyeX - eyeR * 0.85, -eyeSpread - eyeR * 1.15);
      ctx.lineTo(eyeX + eyeR * 0.95, -eyeSpread - eyeR * 0.32);
      ctx.moveTo(eyeX - eyeR * 0.85, eyeSpread + eyeR * 1.15);
      ctx.lineTo(eyeX + eyeR * 0.95, eyeSpread + eyeR * 0.32);
      ctx.stroke();
    }

    // Regenerační lísteček na hlavě (s.regrow)
    if (state.regrow) {
      const leafSprite = getRegrowSprite(rad);
      ctx.drawImage(leafSprite, -leafSprite.width * 0.5, -leafSprite.height * 0.5);
    }

    // Krátké bílé bliknutí při zásahu (s.hit)
    if (state.hit) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(0, 0, rad * 1.02, 0, TAU);
      ctx.fill();
    }

    ctx.restore(); // Konec rotovaného a škálovaného kontextu slizáka

    // 7. Efekty nezávislé na rotaci směru (led, oheň, kyselina, omráčení)
    if (state.frozen) {
      const iceSprite = getFrozenCubeSprite(rad);
      ctx.drawImage(iceSprite, x - iceSprite.width * 0.5, y - iceSprite.height * 0.5);
    }

    if (state.burn) {
      // Dvoubarevné plamínky ohně
      const fTime = time * 0.015;
      for (let i = 0; i < 3; i++) {
        const fx = x + Math.sin(fTime + i * 2.1) * (rad * 0.55);
        const fy = y - rad * 0.2 - ((fTime * 4 + i * 7) % (rad * 0.9));
        const fr = Math.max(3.2, rad * 0.28);

        ctx.beginPath();
        ctx.moveTo(fx - fr, fy);
        ctx.quadraticCurveTo(fx, fy - fr * 2.3, fx + fr, fy);
        ctx.arc(fx, fy, fr, 0, PI);
        ctx.closePath();
        fillAndStroke(ctx, '#ff5722', OUTLINE, 1.4);

        ctx.fillStyle = '#ffea00';
        ctx.beginPath();
        ctx.arc(fx, fy - fr * 0.2, fr * 0.5, 0, TAU);
        ctx.fill();
      }
    }

    if (state.acid) {
      // Zelené kyselinové bublinky s leskem
      const aTime = time * 0.01;
      for (let i = 0; i < 3; i++) {
        const bx = x + Math.cos(aTime + i * 2.2) * (rad * 0.65);
        const by = y - ((aTime * 6 + i * 5) % (rad * 1.1)) + rad * 0.3;
        const br = Math.max(2.4, rad * 0.19);
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, TAU);
        fillAndStroke(ctx, '#76ff03', OUTLINE, 1.3);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.35, 0, TAU);
        ctx.fill();
      }
    }

    if (state.stunned) {
      // Rotující zlaté hvězdičky omráčení
      const sTime = time * 0.006;
      const orbitR = rad * 0.85;
      for (let i = 0; i < 3; i++) {
        const sa = sTime + (i * TAU) / 3;
        const sx = x + Math.cos(sa) * orbitR;
        const sy = y - rad * 0.45 + Math.sin(sa) * (orbitR * 0.45);
        const sr = Math.max(3.6, rad * 0.22);

        ctx.beginPath();
        for (let p = 0; p < 8; p++) {
          const pa = (p * PI) / 4;
          const pr = p % 2 === 0 ? sr : sr * 0.45;
          const px = sx + Math.cos(pa) * pr;
          const py = sy + Math.sin(pa) * pr;
          if (p === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        fillAndStroke(ctx, '#ffee38', OUTLINE, 1.4);
      }
    }

    // 8. Lišta životů bosse s kovovým rámečkem a dílky (hpPct, žádný text)
    if (def.boss && typeof state.hpPct === 'number') {
      const hp = Math.max(0, Math.min(1, state.hpPct));
      const barW = Math.max(58, rad * 1.65);
      const barH = 9;
      const bx = x - barW * 0.5;
      const by = y - rad - 19;

      // Vnější kovový podklad lišty
      rr(ctx, bx - 1.5, by - 1.5, barW + 3, barH + 3, 5);
      fillAndStroke(ctx, '#546e7a', OUTLINE, 2);

      // Tmavý vnitřek lišty
      rr(ctx, bx, by, barW, barH, 3.5);
      ctx.fillStyle = '#1c2026';
      ctx.fill();

      // Výplň životů
      if (hp > 0) {
        const fillCol = hp > 0.5 ? '#43e048' : hp > 0.25 ? '#ffab00' : '#ff1744';
        const curW = Math.max(4, (barW - 2) * hp);
        rr(ctx, bx + 1, by + 1, curW, barH - 2, 2.5);
        ctx.fillStyle = fillCol;
        ctx.fill();

        // Lesklý proužek nahoře
        ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.fillRect(bx + 2.5, by + 1.8, Math.max(0, curW - 3), 2.2);

        // Dílky na liště pro přehlednost
        ctx.strokeStyle = 'rgba(17, 17, 17, 0.35)';
        ctx.lineWidth = 1.2;
        for (let d = 1; d < 4; d++) {
          const dx = bx + (barW * d) / 4;
          if (dx < bx + curW) {
            ctx.beginPath();
            ctx.moveTo(dx, by + 1);
            ctx.lineTo(dx, by + barH - 1);
            ctx.stroke();
          }
        }
      }
    }

    ctx.restore();
  };

  /**
   * Vrátí malý canvas s ikonou slizáka pro náhled vlny v UI (s cache)
   */
  TDS.slimeIcon = function (id, size) {
    const s = Math.max(16, size || 36);
    const key = `slime_icon_v2_${id}_${s}`;
    return getCached(key, s, s, function (ctx, w, h) {
      ctx.save();
      const def = SLIME_DEFS[id] || SLIME_DEFS.lucni_slizak;
      const r = def.boss ? s * 0.36 : s * 0.32;
      TDS.slime(ctx, id, w * 0.5, h * 0.5, r, -0.35, 0, {});
      ctx.restore();
    });
  };
})();

})();
/* ═══ td-sprites-b.js ═══ */
(function () {
/**
 * Obrana království - Kreslící knihovna (Část B: věže 1–5) — vylepšené textury
 * Od Gemini; jen kreslíře věží (TDS.drawers), pomocné funkce lokální. Společné API je na konci části C.
 */
/**
 * Obrana království - Kreslící knihovna (Část B: Věže 1–5)
 * Čistý HTML5 Canvas 2D, detailní kreslené fantasy textury (dřevo, kámen, kov, látka, runy, krystaly).
 * Všechny pomocné funkce jsou lokální v uzávěru, do TDS se přidává pouze TDS.drawers.<id>.
 */
(function () {
  const TDS = window.TDS || (window.TDS = {});
  TDS.drawers = TDS.drawers || {};

  // Lokální konstanty stylu
  const OUTLINE = '#111111';
  const SHADOW_COL = 'rgba(10, 15, 8, 0.28)';
  const PI = Math.PI;
  const TAU = PI * 2;

  // ============================================================================
  // LOKÁLNÍ POMOCNÉ FUNKCE (Náhoda, Tvary, Stíny, Odlesky, Materiály)
  // ============================================================================

  let m_w = 123456789;
  let m_z = 987654321;
  const mask = 0xffffffff;

  function seed(i) {
    m_w = (123456789 + i) & mask;
    m_z = (987654321 - i) & mask;
  }

  function rand() {
    m_z = (36969 * (m_z & 65535) + (m_z >> 16)) & mask;
    m_w = (18000 * (m_w & 65535) + (m_w >> 16)) & mask;
    let result = ((m_z << 16) + (m_w & 65535)) >>> 0;
    return result / 4294967296;
  }

  /**
   * Vlastní zaoblený obdélník (náhrada za ctx.roundRect)
   */
  function rr(ctx, x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    const maxR = Math.min(w, h) * 0.5;
    const rad = Math.max(0, Math.min(r || 0, maxR));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  /**
   * Vykreslí aktuální cestu s výplní a tmavým obrysem
   */
  function fillAndStroke(ctx, fillStyle, strokeStyle = OUTLINE, lineWidth = 2) {
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle && lineWidth > 0) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  /**
   * Vykreslí tvar s volitelným měkkým stínem vpravo dole a tmavým obrysem #111
   */
  function drawShape(ctx, pathFn, fillStyle, strokeStyle = OUTLINE, lineWidth = 2, hasShadow = true, shX = 2.5, shY = 3) {
    if (hasShadow) {
      ctx.save();
      ctx.translate(shX, shY);
      ctx.beginPath();
      pathFn(ctx);
      ctx.fillStyle = SHADOW_COL;
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    pathFn(ctx);
    fillAndStroke(ctx, fillStyle, strokeStyle, lineWidth);
    ctx.restore();
  }

  /**
   * Vykreslí odlesk nebo barevný detail bez obrysu
   */
  function drawHighlight(ctx, pathFn, fillStyle) {
    ctx.save();
    ctx.beginPath();
    pathFn(ctx);
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
  }

  /**
   * Vykreslí kruh se stínem, obrysem a volitelným horním levým odleskem
   */
  function drawDisk(ctx, x, y, r, fill, stroke = OUTLINE, lw = 2, hasShadow = true, hiFill = null) {
    drawShape(ctx, c => c.arc(x, y, r, 0, TAU), fill, stroke, lw, hasShadow);
    if (hiFill) {
      drawHighlight(ctx, c => c.arc(x - r * 0.22, y - r * 0.22, r * 0.65, 0, TAU), hiFill);
    }
  }

  /**
   * Vykreslí obdélník se zaoblením, stínem a volitelným proužkem odlesku
   */
  function drawBox(ctx, x, y, w, h, r, fill, stroke = OUTLINE, lw = 2, hasShadow = true, hiFill = null) {
    drawShape(ctx, c => rr(c, x, y, w, h, r), fill, stroke, lw, hasShadow);
    if (hiFill) {
      drawHighlight(ctx, c => rr(c, x + 1.5, y + 1.5, Math.max(1, w - 3), Math.max(1, h * 0.38), r * 0.6), hiFill);
    }
  }

  /**
   * Vykreslí pravidelný mnohoúhelník
   */
  function polyPath(ctx, x, y, r, sides, rotOffset = 0) {
    for (let i = 0; i < sides; i++) {
      const a = rotOffset + (i * TAU) / sides;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  /**
   * Vykreslí kamenný kruhový podstavec s kvádry po obvodu a spárami
   */
  function drawStoneCircleBase(ctx, r, baseCol, blockCol, hiCol, crackSeed = 1) {
    // Základní stín a kamenný kruh
    drawDisk(ctx, 0, 0, r, baseCol, OUTLINE, 2.2, true);

    // Vnitřní prosvětlení shora zleva
    drawHighlight(ctx, c => c.arc(-r * 0.12, -r * 0.12, r * 0.78, 0, TAU), hiCol);

    // Kamenné obrubníky po obvodu
    const segs = 8;
    for (let i = 0; i < segs; i++) {
      const a1 = (i / segs) * TAU + 0.05;
      const a2 = ((i + 1) / segs) * TAU - 0.05;
      const isLit = i >= 3 && i <= 6;
      drawShape(ctx, c => {
        c.arc(0, 0, r, a1, a2);
        c.arc(0, 0, r * 0.72, a2, a1, true);
        c.closePath();
      }, isLit ? hiCol : blockCol, OUTLINE, 1.6, false);
    }

    // Drobné praskliny ve středu
    seed(crackSeed);
    ctx.save();
    ctx.strokeStyle = 'rgba(17,17,17,0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.1);
    ctx.lineTo(0, r * 0.05);
    ctx.lineTo(r * 0.25, -r * 0.2);
    ctx.moveTo(0, r * 0.05);
    ctx.lineTo(-r * 0.1, r * 0.35);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Vykreslí broušený drahokam nebo krystal s fazetou a odleskem
   */
  function drawGem(ctx, x, y, r, baseCol, hiCol) {
    drawShape(ctx, c => polyPath(c, x, y, r, 6, 0), baseCol, OUTLINE, 1.5, false);
    drawHighlight(ctx, c => {
      c.arc(x - r * 0.25, y - r * 0.25, r * 0.42, 0, TAU);
    }, hiCol);
  }

  /**
   * Zjistí hlavní cestu vylepšení (cesta s úrovní >= 3, jinak nejvyšší)
   */
  function getMainPath(up) {
    const u0 = (up && up[0]) || 0;
    const u1 = (up && up[1]) || 0;
    const u2 = (up && up[2]) || 0;
    if (u0 >= 3) return { path: 1, level: u0, u0, u1, u2 };
    if (u1 >= 3) return { path: 2, level: u1, u0, u1, u2 };
    if (u2 >= 3) return { path: 3, level: u2, u0, u1, u2 };
    const maxL = Math.max(u0, u1, u2);
    const p = maxL === 0 ? 0 : (u0 === maxL ? 1 : (u1 === maxL ? 2 : 3));
    return { path: p, level: maxL, u0, u1, u2 };
  }

  // ============================================================================
  // 1. KRÁLOVSKÝ LUČIŠTNÍK (kralovsky_lucistnik, poloměr 18 px)
  // ============================================================================
  TDS.drawers.kralovsky_lucistnik = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      if (mp.path === 1 && mp.level >= 4) {
        // Cesta 1 Lvl 4-5: Královská mramorovo-zlatá bašta s větrnými runami
        const isLvl5 = mp.level >= 5;
        drawStoneCircleBase(
          ctx, 18,
          isLvl5 ? '#fff8e1' : '#cfd8dc',
          isLvl5 ? '#ffd54f' : '#90a4ae',
          '#ffffff',
          14
        );
        // Zlaté obrubníky a drahokamy
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i * PI) / 2 + PI / 4);
          drawBox(ctx, 13, -3.5, 6, 7, 1.5, '#ffb300', OUTLINE, 1.6, false, '#fff176');
          if (isLvl5) drawGem(ctx, 16, 0, 2.2, '#00e5ff', '#e0f7fa');
          ctx.restore();
        }
        // Větrný vír na podlaze u Lvl 5
        if (isLvl5) {
          ctx.strokeStyle = '#40c4ff';
          ctx.lineWidth = 1.6;
          for (let i = 0; i < 3; i++) {
            const a = (i * TAU) / 3;
            ctx.beginPath();
            ctx.arc(0, 0, 10, a, a + 1.3);
            ctx.stroke();
          }
        }
      } else if (mp.path === 2 && mp.level >= 4) {
        // Cesta 2 Lvl 4-5: Bouřná a větrná aréna s vírem listí/blesků
        drawStoneCircleBase(ctx, 18, '#607d8b', '#455a64', '#90a4ae', 24);
        const ringCol = mp.level >= 5 ? '#00e5ff' : '#ffab00';
        ctx.strokeStyle = ringCol;
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const a = (i * PI) / 2;
          ctx.beginPath();
          ctx.arc(0, 0, 14, a, a + 0.9);
          ctx.stroke();
        }
      } else if (u2 >= 1) {
        // Cesta 3 Lvl 1+: Dřevěný stupínek (Lvl 1-3) nebo temná arbalestová pevnost (Lvl 4-5)
        if (mp.path === 3 && mp.level >= 4) {
          const isLvl5 = mp.level >= 5;
          drawStoneCircleBase(
            ctx, 18,
            isLvl5 ? '#311b92' : '#37474f',
            isLvl5 ? '#4a148c' : '#263238',
            isLvl5 ? '#7c4dff' : '#546e7a',
            34
          );
          // Krystalové pilíře po obvodu na Lvl 5
          for (let i = 0; i < 4; i++) {
            ctx.save();
            ctx.rotate((i * PI) / 2);
            if (isLvl5) {
              drawGem(ctx, 16, 0, 3.5, '#e040fb', '#f3e5f5');
            } else {
              drawBox(ctx, 13, -3, 5, 6, 1, '#90a4ae', OUTLINE, 1.5, false);
            }
            ctx.restore();
          }
        } else {
          // Dřevěný vyvýšený stupínek s prkny a nýty
          drawDisk(ctx, 0, 0, 18, '#6d4c41', OUTLINE, 2.2, true);
          drawDisk(ctx, 0, 0, 15, '#8d6e63', OUTLINE, 1.8, false, '#a1887f');
          ctx.strokeStyle = '#3e2723';
          ctx.lineWidth = 1.4;
          for (let py = -10; py <= 10; py += 5) {
            ctx.beginPath();
            ctx.moveTo(-13, py);
            ctx.lineTo(13, py);
            ctx.stroke();
          }
          // Kovové hřeby v prknech
          ctx.fillStyle = '#cfd8dc';
          for (const nx of [-9, 9]) {
            for (const ny of [-7, 7]) {
              ctx.beginPath();
              ctx.arc(nx, ny, 1.2, 0, TAU);
              ctx.fill();
            }
          }
        }
      } else {
        // Základní kamenný podstavec s trávou u okraje
        drawStoneCircleBase(ctx, 17.5, '#78909c', '#546e7a', '#b0bec5', 1);
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // Určení barev pláště, zbroje a kapuce
      let cloakCol = '#2e7d32';
      let cloakHi = '#4caf50';
      let hoodCol = '#388e3c';
      let armorCol = null;

      if (u2 >= 2) { cloakCol = '#1b5e20'; cloakHi = '#388e3c'; hoodCol = '#1b5e20'; }
      if (mp.path === 1 && mp.level >= 3) { cloakCol = '#1565c0'; cloakHi = '#42a5f5'; hoodCol = '#1976d2'; }
      if (mp.path === 1 && mp.level >= 4) { armorCol = '#b0bec5'; cloakCol = '#0d47a1'; cloakHi = '#1e88e5'; }
      if (mp.path === 1 && mp.level >= 5) { armorCol = '#ffd54f'; cloakCol = '#fff8e1'; cloakHi = '#ffffff'; hoodCol = '#ffca28'; }

      if (mp.path === 2 && mp.level >= 3) { cloakCol = '#c62828'; cloakHi = '#ef5350'; hoodCol = '#d32f2f'; }
      if (mp.path === 2 && mp.level >= 5) { cloakCol = '#00838f'; cloakHi = '#26c6da'; hoodCol = '#00acc1'; }

      if (mp.path === 3 && mp.level >= 3) { armorCol = '#78909c'; cloakCol = '#4e342e'; cloakHi = '#795548'; }
      if (mp.path === 3 && mp.level >= 4) { armorCol = '#546e7a'; cloakCol = '#263238'; cloakHi = '#455a64'; }
      if (mp.path === 3 && mp.level >= 5) { armorCol = '#7b1fa2'; cloakCol = '#311b92'; cloakHi = '#6200ea'; hoodCol = '#4a148c'; }

      // Cesta 2 Lvl 5: Větrný vír kolem mistra tisíce šípů
      if (mp.path === 2 && mp.level >= 5) {
        ctx.save();
        ctx.strokeStyle = 'rgba(128, 222, 234, 0.85)';
        ctx.lineWidth = 2.5;
        for (let w = 0; w < 3; w++) {
          const wa = (w * TAU) / 3;
          ctx.beginPath();
          ctx.arc(0, 0, 16, wa, wa + 1.5);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 1. Vlající plášť se záhyby vzadu (vlevo na -X)
      const capeLen = (mp.path === 1 && mp.level >= 5) ? -16 : -11;
      drawShape(ctx, c => {
        c.moveTo(2, -9);
        c.quadraticCurveTo(-6, -11, capeLen, -8);
        c.lineTo(capeLen + 2, 0);
        c.lineTo(capeLen, 8);
        c.quadraticCurveTo(-6, 11, 2, 9);
        c.closePath();
      }, cloakCol, OUTLINE, 2, true);

      // Světlejší záhyb látky shora zleva
      drawHighlight(ctx, c => {
        c.moveTo(1, -7.5);
        c.quadraticCurveTo(-5, -9, capeLen + 1.5, -6);
        c.lineTo(capeLen + 3, -1);
        c.lineTo(0, -2);
        c.closePath();
      }, cloakHi);

      // Zlatý lem pláště pro Cestu 1 Lvl 4+
      if (mp.path === 1 && mp.level >= 4) {
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(capeLen, -7.5);
        ctx.lineTo(capeLen + 2, 0);
        ctx.lineTo(capeLen, 7.5);
        ctx.stroke();
      }

      // 2. Toulec se šípy na zádech (a druhý u pasu pro Cestu 2 Lvl 2+)
      const drawQuiver = (qx, qy, rot) => {
        ctx.save();
        ctx.translate(qx, qy);
        ctx.rotate(rot);
        drawBox(ctx, -4, -2.5, 8, 5, 2, '#5d4037', OUTLINE, 1.5, false, '#8d6e63');
        // Letky šípů vykukující z toulce
        const fletchCol = u1 >= 4 ? '#ffd740' : (u0 >= 1 ? '#b0bec5' : '#ffffff');
        ctx.fillStyle = fletchCol;
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1;
        for (let a = -1.5; a <= 1.5; a += 1.5) {
          ctx.beginPath();
          ctx.arc(-4.5, a, 1.6, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      };
      drawQuiver(-5, -6, -0.5);
      if (u1 >= 2) drawQuiver(-3, 7.5, 0.5); // Druhý otevřený toulec u pasu

      // 3. Tělo a nárameníky (zbroj)
      if (armorCol) {
        drawDisk(ctx, 0, 0, 8.5, armorCol, OUTLINE, 2, false, '#ffffff');
        // Nárameníky
        drawDisk(ctx, 1, -7.5, 4, armorCol, OUTLINE, 1.6, false);
        drawDisk(ctx, 1, 7.5, 4, armorCol, OUTLINE, 1.6, false);
      } else {
        drawDisk(ctx, 0, 0, 7.5, cloakCol, OUTLINE, 1.8, false, cloakHi);
      }

      // 4. Zbraň: Kuše / Arbalest (Cesta 3 Lvl 3+) NEBO Luk (ostatní)
      const isCrossbow = (mp.path === 3 && mp.level >= 3);
      if (isCrossbow) {
        const isLvl4 = mp.level >= 4;
        const isLvl5 = mp.level >= 5;
        const stockCol = isLvl5 ? '#311b92' : (isLvl4 ? '#37474f' : '#6d4c41');
        const bowCol = isLvl5 ? '#e040fb' : (isLvl4 ? '#90a4ae' : '#78909c');

        // Napínací rumpál vzadu na pažbě
        drawBox(ctx, 2, -4, 4, 8, 1, '#b0bec5', OUTLINE, 1.5, false);

        // Masivní pažba kuše
        drawBox(ctx, 4, -3, 18, 6, 2, stockCol, OUTLINE, 2, true);

        // Ocelové/krystalové lučiště
        drawShape(ctx, c => {
          c.moveTo(18, -15);
          c.quadraticCurveTo(25, 0, 18, 15);
          c.lineTo(15, 13);
          c.quadraticCurveTo(21, 0, 15, -13);
          c.closePath();
        }, bowCol, OUTLINE, 2, true);

        // Zářící runy na lučišti (Lvl 4+) a krystaly (Lvl 5)
        if (isLvl4) {
          ctx.strokeStyle = isLvl5 ? '#ea80fc' : '#00e5ff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(18, -11);
          ctx.lineTo(20, -4);
          ctx.moveTo(18, 11);
          ctx.lineTo(20, 4);
          ctx.stroke();
        }
        if (isLvl5) {
          drawGem(ctx, 13, 0, 3.5, '#aa00ff', '#ea80fc');
          drawGem(ctx, 18, -13, 2.5, '#00e5ff', '#e0f7fa');
          drawGem(ctx, 18, 13, 2.5, '#00e5ff', '#e0f7fa');
        }

        // Tětiva a založená střela
        ctx.strokeStyle = '#cfd8dc';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(17, -13);
        ctx.lineTo(8, 0);
        ctx.lineTo(17, 13);
        ctx.stroke();

        // Průrazná šipka v kuši
        drawShape(ctx, c => {
          c.moveTo(8, -1);
          c.lineTo(24, -1);
          c.lineTo(27, 0);
          c.lineTo(24, 1);
          c.lineTo(8, 1);
          c.closePath();
        }, isLvl5 ? '#ea80fc' : '#eceff1', OUTLINE, 1.4, false);

      } else {
        // LUK (Krátký, Dlouhý, Reflexní, Větrný)
        const bowHalfH = (u2 >= 1 || (mp.path === 1 && mp.level >= 4)) ? 15.5 : 12;
        let bowWood = '#8d6e63';
        let bowHi = '#bcaaa4';
        if (mp.path === 1 && mp.level >= 4) { bowWood = '#ffb300'; bowHi = '#fff176'; }
        if (mp.path === 1 && mp.level >= 5) { bowWood = '#e0f7fa'; bowHi = '#ffffff'; }
        if (mp.path === 2 && mp.level >= 4) { bowWood = '#ff6f00'; bowHi = '#ffd740'; }

        // Ruce lučištníka (kožený nátepník Cesta 1 Lvl 1+, zelené rukavice Cesta 2 Lvl 1+)
        const handCol = u1 >= 1 ? '#43a047' : (u0 >= 1 ? '#5d4037' : '#ffccbc');
        drawDisk(ctx, 11, -3, 2.8, handCol, OUTLINE, 1.4, false);
        drawDisk(ctx, 5, 3, 2.8, handCol, OUTLINE, 1.4, false);

        // Tětiva (zelené hedvábí pro Cestu 2 Lvl 1+)
        ctx.strokeStyle = u1 >= 1 ? '#69f0ae' : '#eceff1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(9, -bowHalfH + 1);
        ctx.lineTo(4, 0);
        ctx.lineTo(9, bowHalfH - 1);
        ctx.stroke();

        // Tělo luku (reflexní tvar)
        drawShape(ctx, c => {
          c.moveTo(9, -bowHalfH);
          c.quadraticCurveTo(19, -bowHalfH * 0.4, 15, 0);
          c.quadraticCurveTo(19, bowHalfH * 0.4, 9, bowHalfH);
          c.quadraticCurveTo(15, bowHalfH * 0.4, 12, 0);
          c.quadraticCurveTo(15, -bowHalfH * 0.4, 9, -bowHalfH);
          c.closePath();
        }, bowWood, OUTLINE, 2, true);

        // Odlesk dřeva luku
        drawHighlight(ctx, c => {
          c.moveTo(10, -bowHalfH * 0.8);
          c.quadraticCurveTo(16, -bowHalfH * 0.3, 14, 0);
          c.lineTo(12.5, 0);
          c.closePath();
        }, bowHi);

        // Kovové pláty na luku (Cesta 1 Lvl 2+)
        if (u0 >= 2) {
          drawBox(ctx, 11.5, -3.5, 4, 7, 1, '#b0bec5', OUTLINE, 1.4, false, '#ffffff');
        }

        // Oranžové jiskry kolem luku (Cesta 2 Lvl 4+)
        if (mp.path === 2 && mp.level >= 4) {
          ctx.strokeStyle = '#ffea00';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(14, -9); ctx.lineTo(18, -7); ctx.lineTo(15, -4);
          ctx.moveTo(14, 9); ctx.lineTo(18, 7); ctx.lineTo(15, 4);
          ctx.stroke();
        }

        // Šípy založené na tětivě (1, 3 pro Trojitou salvu, 5 pro Mistra tisíce šípů)
        let arrowCount = 1;
        if (mp.path === 1 && mp.level >= 3) arrowCount = 3;
        if (mp.path === 2 && mp.level >= 5) arrowCount = 5;

        for (let i = 0; i < arrowCount; i++) {
          const spread = (i - (arrowCount - 1) * 0.5) * 0.16;
          ctx.save();
          ctx.translate(4, 0);
          ctx.rotate(spread);

          // Dřík šípu
          ctx.strokeStyle = OUTLINE;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(16, 0);
          ctx.stroke();

          ctx.strokeStyle = (mp.path === 1 && mp.level >= 5) ? '#80d8ff' : '#d7ccc8';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(16, 0);
          ctx.stroke();

          // Hrot šípu (kovaný / zubatý se zpětnými háčky)
          const tipCol = (mp.path === 1 && mp.level >= 5) ? '#00e5ff' : (u0 >= 1 ? '#cfd8dc' : '#90a4ae');
          const barb = u0 >= 2 ? 4 : 2.5;
          drawShape(ctx, c => {
            c.moveTo(15, -barb);
            c.lineTo(21, 0);
            c.lineTo(15, barb);
            if (u0 >= 2) c.lineTo(16.8, 0);
            c.closePath();
          }, tipCol, OUTLINE, 1.3, false);

          ctx.restore();
        }
      }

      // 5. Hlava, kapuce, přilba nebo čelenka se sokolím perem
      drawDisk(ctx, 0, 0, 6.5, '#ffccbc', OUTLINE, 1.8, true);

      // Kapuce / Přilba kryjící zadní část hlavy
      drawShape(ctx, c => {
        c.arc(0, 0, 7, PI * 0.35, PI * 1.65);
        c.quadraticCurveTo(4, 0, 2, 6);
        c.closePath();
      }, hoodCol, OUTLINE, 1.8, false);

      // Odlesk na kapuci shora zleva
      drawHighlight(ctx, c => {
        c.arc(-1.5, -2, 3.8, 0, TAU);
      }, cloakHi);

      // Cesta 1 Lvl 4+: Zlatá korunka / čelenka velitele
      if (mp.path === 1 && mp.level >= 4) {
        drawShape(ctx, c => {
          c.moveTo(2, -5.5);
          c.lineTo(6, -3);
          c.lineTo(4, 0);
          c.lineTo(6, 3);
          c.lineTo(2, 5.5);
        }, '#ffd740', OUTLINE, 1.4, false);
      }

      // Cesta 2 Lvl 3+: Červená čelenka se sokolím perem
      if (mp.path === 2 && mp.level >= 3) {
        drawBox(ctx, 1, -6.5, 3, 13, 1, '#d32f2f', OUTLINE, 1.3, false);
        // Sokolí pero vzadu
        drawShape(ctx, c => {
          c.moveTo(-2, -5);
          c.quadraticCurveTo(-10, -13, -15, -9);
          c.quadraticCurveTo(-9, -5, -2, -3);
          c.closePath();
        }, '#ffca28', OUTLINE, 1.4, false);
      }

      // Oči (Sovy v očích na Cestě 3 Lvl 2+ svítí jantarově/fialově)
      const glowEyes = u2 >= 2;
      ctx.fillStyle = glowEyes ? (mp.level >= 5 ? '#ea80fc' : '#ffab00') : '#111111';
      ctx.beginPath();
      ctx.arc(4.2, -2.2, glowEyes ? 1.6 : 1.1, 0, TAU);
      ctx.arc(4.2, 2.2, glowEyes ? 1.6 : 1.1, 0, TAU);
      ctx.fill();

      ctx.restore();
    }
  };

  // ============================================================================
  // 2. ČEPOVÁ VĚŽ (cepova_vez, poloměr 20 px)
  // ============================================================================
  TDS.drawers.cepova_vez = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      if (mp.path === 1 && mp.level >= 4) {
        // Cesta 1 Lvl 4-5: Ohnivý prstenec / Sopečná čedičová výheň s lávou
        const isLava = mp.level >= 5;
        // Žhnoucí prstenec ohně/lávy kolem věže
        drawDisk(ctx, 0, 0, 23, isLava ? '#d50000' : '#ff6d00', OUTLINE, 2, true);
        drawHighlight(ctx, c => c.arc(0, 0, 20.5, 0, TAU), '#ffab00');
        drawHighlight(ctx, c => c.arc(0, 0, 18.5, 0, TAU), '#ffee58');

        // Čedičový osmiúhelník podstavce
        drawShape(ctx, c => polyPath(c, 0, 0, 18.5, 8, PI / 8), isLava ? '#212121' : '#37474f', OUTLINE, 2.2, false);
        // Lávové praskliny v podstavci
        if (isLava) {
          ctx.strokeStyle = '#ff3d00';
          ctx.lineWidth = 1.8;
          for (let i = 0; i < 4; i++) {
            const a = (i * PI) / 2 + 0.3;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
            ctx.lineTo(Math.cos(a) * 17, Math.sin(a) * 17);
            ctx.stroke();
          }
        }
      } else if (mp.path === 3 && mp.level >= 3) {
        // Cesta 3 Lvl 3-5: Černo-zlatá trpasličí bašta (Drtič obrů / Pevnost tisíce hrotů)
        drawStoneCircleBase(ctx, 20.5, '#263238', '#ffb300', '#ffe082', 33);
        // Zlaté výstražné šrafování / zuby po obvodu
        for (let i = 0; i < 8; i++) {
          ctx.save();
          ctx.rotate((i * PI) / 4);
          drawBox(ctx, 16, -3.5, 5, 7, 1.2, i % 2 === 0 ? '#ffb300' : '#212121', OUTLINE, 1.5, false);
          ctx.restore();
        }
      } else {
        // Standardní nebo ocelový podstavec s ozubenými patkami
        const bCol = u1 >= 2 ? '#455a64' : '#607d8b';
        const hiCol = u1 >= 2 ? '#90a4ae' : '#b0bec5';
        drawStoneCircleBase(ctx, 20, bCol, '#37474f', hiCol, 20);

        // Mosazná ozubená kola (Cesta 1 Lvl 1+) nebo ocelové patky po obvodu
        const gearCol = u0 >= 1 ? '#ffca28' : '#90a4ae';
        for (let i = 0; i < 8; i++) {
          ctx.save();
          ctx.rotate((i * PI) / 4);
          drawBox(ctx, 16, -3, 5.5, 6, 1.5, gearCol, OUTLINE, 1.6, false);
          ctx.restore();
        }
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // 1. Výběžky po obvodu: Dračí hlavy (C1), Pilové kotouče/Kosy (C2) nebo Hlavně a Hroty (C3/Základ)
      if (mp.path === 1 && mp.level >= 3) {
        // Cesta 1 Lvl 3-5: 8 měděných/zlatých dračích hlav chrlících plameny
        for (let i = 0; i < 8; i++) {
          ctx.save();
          ctx.rotate((i * PI) / 4);

          // Plamínek šlehající z tlamy draka
          drawShape(ctx, c => {
            c.moveTo(18, -3.5);
            c.quadraticCurveTo(25, -5, 29, 0);
            c.quadraticCurveTo(25, 5, 18, 3.5);
            c.closePath();
          }, '#ff3d00', OUTLINE, 1.3, false);
          drawHighlight(ctx, c => {
            c.moveTo(18, -1.8);
            c.lineTo(25, 0);
            c.lineTo(18, 1.8);
            c.closePath();
          }, '#ffea00');

          // Měděná dračí hlava s rohy
          const headCol = mp.level >= 5 ? '#ffb300' : '#d84315';
          const headHi = mp.level >= 5 ? '#fff176' : '#ff8a65';
          drawShape(ctx, c => {
            c.moveTo(11, -5);
            c.lineTo(19, -3.5);
            c.lineTo(20, 0);
            c.lineTo(19, 3.5);
            c.lineTo(11, 5);
            c.closePath();
          }, headCol, OUTLINE, 1.6, false);
          drawHighlight(ctx, c => c.rect(12, -3, 5, 2.5), headHi);

          // Žhnoucí oči draka
          ctx.fillStyle = '#ffff00';
          ctx.fillRect(14, -2.8, 1.6, 1.4);
          ctx.fillRect(14, 1.4, 1.6, 1.4);

          ctx.restore();
        }
      } else if (mp.path === 2 && mp.level >= 3) {
        // Cesta 2 Lvl 3-5: Vrhač čepelí / Smršť čepelí / Královský mlýnek s kosami
        const isScythe = mp.level >= 5;
        const sawCount = mp.level >= 4 ? 8 : 6;
        for (let i = 0; i < sawCount; i++) {
          ctx.save();
          ctx.rotate((i * TAU) / sawCount);
          if (isScythe) {
            // Obří zlatocerná zahnutá kosa Královského mlýnku
            drawShape(ctx, c => {
              c.moveTo(10, -3);
              c.quadraticCurveTo(22, -12, 28, 4);
              c.quadraticCurveTo(20, 0, 10, 3);
              c.closePath();
            }, '#eceff1', OUTLINE, 1.8, true);
            drawHighlight(ctx, c => {
              c.moveTo(12, -2);
              c.quadraticCurveTo(21, -8, 25, 1);
              c.closePath();
            }, '#ffffff');
            // Zlaté uchycení kosy
            drawBox(ctx, 10, -3.5, 5, 7, 1.5, '#ffb300', OUTLINE, 1.5, false);
          } else {
            // Ozubený pilový kotouč
            const sx = 17;
            drawDisk(ctx, sx, 0, 7, '#cfd8dc', OUTLINE, 1.6, true, '#ffffff');
            // Zuby pily
            for (let z = 0; z < 6; z++) {
              const za = (z * TAU) / 6;
              ctx.beginPath();
              ctx.arc(sx + Math.cos(za) * 7, Math.sin(za) * 7, 1.5, 0, TAU);
              ctx.fillStyle = '#90a4ae';
              ctx.fill();
            }
            drawDisk(ctx, sx, 0, 2.5, '#455a64', OUTLINE, 1.3, false);
          }
          ctx.restore();
        }
        // Druhé menší patro pilových kotoučů pro Lvl 4 (Smršť čepelí)
        if (mp.level === 4) {
          for (let i = 0; i < 6; i++) {
            ctx.save();
            ctx.rotate((i * TAU) / 6 + 0.5);
            drawDisk(ctx, 12, 0, 5, '#eceff1', OUTLINE, 1.4, false);
            ctx.restore();
          }
        }
      } else {
        // Hlavně a čepy (Základ + Cesta 3: 4, 8, 12, 16 nebo 24/32 zlatých hlavní)
        let spikeCount = 4;
        if (u2 >= 1) spikeCount = 8;
        if (u2 >= 2) spikeCount = 12;
        if (mp.path === 3 && mp.level >= 4) spikeCount = 16;
        if (mp.path === 3 && mp.level >= 5) spikeCount = 24;

        const spikeLen = (u1 >= 1 ? 12 : 8) + (mp.path === 3 && mp.level >= 3 ? 4 : 0);
        const isGoldSpike = mp.path === 3 && mp.level >= 5;
        const isHotSpike = u0 >= 2;

        for (let i = 0; i < spikeCount; i++) {
          ctx.save();
          ctx.rotate((i * TAU) / spikeCount);

          // Kovová hlaveň (střílna)
          const barrelCol = isGoldSpike ? '#ffb300' : '#546e7a';
          drawBox(ctx, 10, -2.6, 5.5, 5.2, 1, barrelCol, OUTLINE, 1.4, false);

          // Samotný ostrý hrot / kopí
          const tipCol = isHotSpike ? '#ff6d00' : (isGoldSpike ? '#ffe082' : '#cfd8dc');
          const tipHi = isHotSpike ? '#ffea00' : '#ffffff';
          drawShape(ctx, c => {
            c.moveTo(14, -2.5);
            c.lineTo(14 + spikeLen, 0);
            c.lineTo(14, 2.5);
            c.closePath();
          }, tipCol, OUTLINE, 1.4, false);

          drawHighlight(ctx, c => {
            c.moveTo(14, -2);
            c.lineTo(14 + spikeLen * 0.85, 0);
            c.lineTo(14, 0);
            c.closePath();
          }, tipHi);

          ctx.restore();
        }
      }

      // 2. Hlavní tělo věže (Dřevěný sud, Ocelový válcový plášť, Čedičový kráter nebo Trpasličí pevnost)
      let bodyCol = '#795548';
      let bodyHi = '#a1887f';
      let ringCol = '#455a64';

      if (u0 >= 1) ringCol = '#ffca28'; // Mosazné obruče
      if (u1 >= 2) { bodyCol = '#607d8b'; bodyHi = '#90a4ae'; ringCol = '#cfd8dc'; } // Ocelové pláty
      if (mp.path === 1 && mp.level >= 3) { bodyCol = '#bf360c'; bodyHi = '#e64a19'; ringCol = '#ffb300'; }
      if (mp.path === 1 && mp.level >= 5) { bodyCol = '#212121'; bodyHi = '#424242'; ringCol = '#ff3d00'; }
      if (mp.path === 2 && mp.level >= 5) { bodyCol = '#212121'; bodyHi = '#37474f'; ringCol = '#ffd740'; }
      if (mp.path === 3 && mp.level >= 3) { bodyCol = '#263238'; bodyHi = '#455a64'; ringCol = '#ffb300'; }

      // Hlavní buben věže
      drawDisk(ctx, 0, 0, 14.5, bodyCol, OUTLINE, 2.2, true, bodyHi);

      // Dřevěné spáry prken nebo ocelové nýty na plášti
      ctx.strokeStyle = 'rgba(17,17,17,0.45)';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 6; i++) {
        const a = (i * PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
        ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
        ctx.stroke();
      }

      // Kovová obruč s nýty
      ctx.strokeStyle = ringCol;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 11.5, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Nýty na obruči
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 11.5, Math.sin(a) * 11.5, 1.1, 0, TAU);
        ctx.fill();
      }

      // 3. Vrcholový střed věže (Kovářská výheň, Lávový kráter, Parní stroj nebo Královská koruna)
      if (mp.path === 3 && mp.level >= 5) {
        // Zlatá královská koruna s drahokamem
        drawDisk(ctx, 0, 0, 8, '#ffb300', OUTLINE, 2, false, '#fff176');
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6;
          drawDisk(ctx, Math.cos(a) * 6.5, Math.sin(a) * 6.5, 2, '#ffd740', OUTLINE, 1.3, false);
        }
        drawGem(ctx, 0, 0, 3.5, '#d50000', '#ff8a80');
      } else if (mp.path === 3 && mp.level === 4) {
        // Parní stroj s mosaznými písty a manometrem
        drawDisk(ctx, 0, 0, 7.5, '#b0bec5', OUTLINE, 1.8, false, '#eceff1');
        drawBox(ctx, -6, -2, 12, 4, 1, '#ffca28', OUTLINE, 1.4, false);
        drawDisk(ctx, 0, 0, 3.2, '#263238', OUTLINE, 1.4, false);
      } else if (u0 >= 2) {
        // Planoucí výheň nebo sopečný jícen
        drawDisk(ctx, 0, 0, 7.5, '#bf360c', OUTLINE, 2, false);
        drawDisk(ctx, 0, 0, 5.5, '#ff6d00', null, 0, false);
        drawDisk(ctx, -1, -1, 3, '#ffff00', null, 0, false);
      } else {
        // Středový čep s ozubeným kolem
        drawDisk(ctx, 0, 0, 6, '#37474f', OUTLINE, 1.8, false, '#78909c');
        drawDisk(ctx, 0, 0, 2.5, u0 >= 1 ? '#ffca28' : '#cfd8dc', OUTLINE, 1.4, false);
      }

      ctx.restore();
    }
  };

  // ============================================================================
  // 3. MRAZIVÝ MÁG (mrazivy_mag, poloměr 20 px)
  // ============================================================================
  TDS.drawers.mrazivy_mag = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // Cesta 2 Lvl 2+: Sněhová pokrývka / polární aura pod podstavcem
      if (u1 >= 2) {
        drawDisk(ctx, 0, 0, 22, '#e1f5fe', OUTLINE, 1.8, true, '#ffffff');
      }

      // Cesta 1 Lvl 5: Mrazem rozpukaná země kolem Krále věčné zimy
      if (mp.path === 1 && mp.level >= 5) {
        for (let i = 0; i < 8; i++) {
          ctx.save();
          ctx.rotate((i * PI) / 4 + 0.2);
          drawShape(ctx, c => {
            c.moveTo(14, -4);
            c.lineTo(25, 0);
            c.lineTo(14, 4);
            c.closePath();
          }, '#40c4ff', OUTLINE, 1.6, false);
          ctx.restore();
        }
      }

      // Ledový šestiúhelníkový podstavec s krystalickými fazetami
      const hexR = 19.5;
      drawShape(ctx, c => polyPath(c, 0, 0, hexR, 6, 0), '#4fc3f7', OUTLINE, 2.2, true);

      // Světlejší horní levé fazety ledu
      drawHighlight(ctx, c => {
        c.moveTo(0, 0);
        c.lineTo(Math.cos(PI) * hexR, Math.sin(PI) * hexR);
        c.lineTo(Math.cos((4 * PI) / 3) * hexR, Math.sin((4 * PI) / 3) * hexR);
        c.lineTo(Math.cos((5 * PI) / 3) * hexR, Math.sin((5 * PI) / 3) * hexR);
        c.closePath();
      }, '#b3e5fc');

      // Vnitřní ledová plocha
      drawShape(ctx, c => polyPath(c, 0, 0, hexR * 0.72, 6, 0), '#81d4fa', OUTLINE, 1.5, false);

      // Cesta 1 Lvl 3+: Zářící vytesané modré runy křehkosti
      if (mp.path === 1 && mp.level >= 3) {
        ctx.strokeStyle = '#e0f7fa';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = (i * PI) / 3;
          ctx.moveTo(Math.cos(a) * -11, Math.sin(a) * -11);
          ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
        }
        ctx.stroke();
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // SPECIÁLNÍ PŘÍPAD 1: Cesta 2 Lvl 5 — Posel doby ledové (Majestátní ledová svatyně s obřím krystalem)
      if (mp.path === 2 && mp.level >= 5) {
        // 6 ledových pilířů svatyně po obvodu
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((i * TAU) / 6);
          drawShape(ctx, c => {
            c.moveTo(11, -4);
            c.lineTo(21, 0);
            c.lineTo(11, 4);
            c.closePath();
          }, '#80d8ff', OUTLINE, 1.8, false);
          drawHighlight(ctx, c => {
            c.moveTo(11, -3);
            c.lineTo(19, 0);
            c.lineTo(11, 0);
            c.closePath();
          }, '#ffffff');
          ctx.restore();
        }
        // Obří centrální azurový krystal
        drawShape(ctx, c => polyPath(c, 0, 0, 12, 8, 0), '#00b0ff', OUTLINE, 2.2, true);
        drawShape(ctx, c => polyPath(c, 0, 0, 7.5, 8, PI / 8), '#80d8ff', OUTLINE, 1.5, false);
        drawHighlight(ctx, c => c.arc(-2.5, -2.5, 4, 0, TAU), '#ffffff');
        ctx.restore();
        return;
      }

      // SPECIÁLNÍ PŘÍPAD 2: Cesta 3 Lvl 5 — Titán ledovce (Obří ledový golem s runovým dělem na rameni)
      if (mp.path === 3 && mp.level >= 5) {
        // Masivní ledová ramena golema
        drawShape(ctx, c => polyPath(c, -2, -12, 8.5, 6, 0.2), '#4fc3f7', OUTLINE, 2, true);
        drawHighlight(ctx, c => c.arc(-4, -14, 4, 0, TAU), '#e1f5fe');
        drawShape(ctx, c => polyPath(c, -2, 12, 8.5, 6, -0.2), '#4fc3f7', OUTLINE, 2, true);

        // Trup golema z čistého ledu
        drawShape(ctx, c => polyPath(c, 0, 0, 11.5, 6, 0), '#0288d1', OUTLINE, 2.2, true);
        drawHighlight(ctx, c => polyPath(c, -1.5, -1.5, 7.5, 6, 0), '#81d4fa');

        // Runové ledové dělo na pravém rameni
        drawBox(ctx, 0, 6, 22, 8, 2, '#263238', OUTLINE, 2, true, '#546e7a');
        drawBox(ctx, 19, 5, 5, 10, 1.5, '#00e5ff', OUTLINE, 1.6, false, '#ffffff');
        // Zářící runy na hlavni děla
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(5, 10); ctx.lineTo(15, 10);
        ctx.stroke();

        // Hranatá krystalická hlava golema se žhnoucíma očima
        drawShape(ctx, c => polyPath(c, 3, 0, 6.5, 6, 0), '#e1f5fe', OUTLINE, 2, false);
        ctx.fillStyle = '#00e5ff';
        ctx.fillRect(5.5, -3.5, 2.5, 2);
        ctx.fillRect(5.5, 1.5, 2.5, 2);

        ctx.restore();
        return;
      }

      // STANDARDNÍ MÁG A OSTATNÍ VYLEPŠENÍ
      // Polární záře / hermelínový plášť (Cesta 1 Lvl 4+)
      const isHermelin = mp.path === 1 && mp.level === 4;
      const isIceKing = mp.path === 1 && mp.level >= 5;
      let robeCol = u0 >= 1 ? '#29b6f6' : '#0288d1';
      let robeHi = '#81d4fa';
      if (isHermelin) { robeCol = '#f5f5f5'; robeHi = '#ffffff'; }
      if (isIceKing) { robeCol = '#00e5ff'; robeHi = '#e0f7fa'; }
      if (mp.path === 3 && mp.level >= 3) { robeCol = '#01579b'; robeHi = '#0288d1'; }
      if (mp.path === 3 && mp.level === 4) { robeCol = '#90a4ae'; robeHi = '#cfd8dc'; } // Těžká ledová zbroj

      // 1. Plášť mága
      drawShape(ctx, c => {
        c.moveTo(3, -9);
        c.quadraticCurveTo(-7, -12, -13, -8);
        c.lineTo(-11, 0);
        c.lineTo(-13, 8);
        c.quadraticCurveTo(-7, 12, 3, 9);
        c.closePath();
      }, robeCol, OUTLINE, 2, true);

      drawHighlight(ctx, c => {
        c.moveTo(2, -7.5);
        c.quadraticCurveTo(-6, -9, -11, -6);
        c.lineTo(-9, 0);
        c.lineTo(1, -2);
        c.closePath();
      }, robeHi);

      // Černé tečky královského hermelínu (Cesta 1 Lvl 4)
      if (isHermelin) {
        ctx.fillStyle = '#111111';
        for (const pt of [[-9, -5], [-7, 0], [-9, 5], [-4, -6], [-4, 6]]) {
          ctx.beginPath();
          ctx.arc(pt[0], pt[1], 1.1, 0, TAU);
          ctx.fill();
        }
      }

      // Cesta 3 Lvl 3+: Ostré ledové ostny na rukávech
      if (mp.path === 3 && mp.level >= 3) {
        for (const side of [-1, 1]) {
          drawShape(ctx, c => {
            c.moveTo(-1, side * 8);
            c.lineTo(6, side * 15);
            c.lineTo(5, side * 8);
            c.closePath();
          }, '#e1f5fe', OUTLINE, 1.5, false);
        }
      }

      // 2. Levá ruka: Modrý magický vějíř (Cesta 2 Lvl 1+)
      if (u1 >= 1) {
        ctx.save();
        ctx.translate(6, -8);
        ctx.rotate(-0.4);
        drawShape(ctx, c => {
          c.moveTo(0, 0);
          c.arc(0, 0, 8.5, -1.1, 1.1);
          c.closePath();
        }, '#00b0ff', OUTLINE, 1.6, true);
        drawHighlight(ctx, c => {
          c.moveTo(0, 0);
          c.arc(0, 0, 6, -0.9, 0.2);
          c.closePath();
        }, '#b3e5fc');
        ctx.restore();
      }

      // 3. Pravá ruka: Hůl / Žezlo / Zkřížené čepele / Ledové kopí
      if (mp.path === 3 && mp.level === 4) {
        // Obří oštěp z čistého ledu (Kopí severu)
        drawShape(ctx, c => {
          c.moveTo(-4, 6);
          c.lineTo(14, 6);
          c.lineTo(14, 3);
          c.lineTo(26, 7.5);
          c.lineTo(14, 12);
          c.lineTo(14, 9);
          c.lineTo(-4, 9);
          c.closePath();
        }, '#80d8ff', OUTLINE, 1.8, true);
        drawHighlight(ctx, c => {
          c.moveTo(14, 4.5);
          c.lineTo(23, 7.5);
          c.lineTo(14, 7.5);
          c.closePath();
        }, '#ffffff');
      } else {
        // Žezlo nebo hůl
        const staffCol = u2 >= 1 ? '#4fc3f7' : '#6d4c41';
        drawBox(ctx, 2, 5.5, 16, 3, 1.2, staffCol, OUTLINE, 1.6, true);

        // Zkřížené ledové čepele na žezle (Cesta 3 Lvl 2+)
        if (u2 >= 2) {
          drawShape(ctx, c => {
            c.moveTo(15, 1);
            c.lineTo(21, 7);
            c.lineTo(15, 13);
            c.lineTo(13, 7);
            c.closePath();
          }, '#b3e5fc', OUTLINE, 1.5, false);
        }

        // Krystal na vrcholu hole
        const crSize = u0 >= 1 ? 5.5 : 3.8;
        drawGem(ctx, 19, 7, crSize, '#00e5ff', '#ffffff');
      }

      // 4. Hlava, kapuce a ledová koruna
      drawDisk(ctx, 0, 0, 6.8, isIceKing ? '#80d8ff' : robeCol, OUTLINE, 1.8, true, robeHi);
      if (!isIceKing) {
        drawDisk(ctx, 2.2, 0, 4.5, '#ffccbc', OUTLINE, 1.4, false);
      }

      // Modře zářící oči (Cesta 1 Lvl 2+ nebo Král věčné zimy)
      if (u0 >= 2 || isIceKing) {
        ctx.fillStyle = '#e0f7fa';
        ctx.beginPath();
        ctx.arc(4.2, -2, 1.6, 0, TAU);
        ctx.arc(4.2, 2, 1.6, 0, TAU);
        ctx.fill();
      }

      // Ledová koruna (Král věčné zimy C1 Lvl 5)
      if (isIceKing) {
        drawShape(ctx, c => {
          c.moveTo(-2, -6);
          c.lineTo(5, -8);
          c.lineTo(2, -3);
          c.lineTo(7, 0);
          c.lineTo(2, 3);
          c.lineTo(5, 8);
          c.lineTo(-2, 6);
          c.closePath();
        }, '#e0f7fa', OUTLINE, 1.6, false);
      }

      // Cesta 2 Lvl 4: Vznášející se sněhový mrak nad mágem
      if (mp.path === 2 && mp.level === 4) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.strokeStyle = '#4fc3f7';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(-2, -4, 6, 0, TAU);
        ctx.arc(4, -3, 5, 0, TAU);
        ctx.arc(1, 3, 5.5, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  };

  // ============================================================================
  // 4. ORLÍ OSTROSTŘELEC (orli_ostrostrelec, poloměr 18 px)
  // ============================================================================
  TDS.drawers.orli_ostrostrelec = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      const isStone = (mp.path === 1 && mp.level >= 3) || (mp.path === 2 && mp.level >= 5) || (mp.path === 3 && mp.level >= 4);
      const isGoldTower = mp.path === 2 && mp.level >= 5;
      const isDarkDragon = mp.path === 1 && mp.level >= 5;

      // 1. Hlavní čtvercový půdorys hlásky s rohy
      const wallCol = isGoldTower ? '#ffd54f' : (isDarkDragon ? '#263238' : (isStone ? '#607d8b' : '#6d4c41'));
      const floorCol = isGoldTower ? '#eceff1' : (isDarkDragon ? '#37474f' : (isStone ? '#78909c' : '#8d6e63'));
      const cornerCol = isGoldTower ? '#ffb300' : (isDarkDragon ? '#b71c1c' : (isStone ? '#455a64' : '#4e342e'));

      drawBox(ctx, -16.5, -16.5, 33, 33, 4, wallCol, OUTLINE, 2.2, true);
      drawBox(ctx, -13.5, -13.5, 27, 27, 2.5, floorCol, OUTLINE, 1.6, false);

      // Textura prken a křížového trámoví na podlaze
      ctx.strokeStyle = 'rgba(17,17,17,0.35)';
      ctx.lineWidth = 1.4;
      for (let i = -9; i <= 9; i += 6) {
        ctx.beginPath();
        ctx.moveTo(-13, i);
        ctx.lineTo(13, i);
        ctx.stroke();
      }

      // 4 rohové pilíře hlásky
      for (const cx of [-14.5, 10.5]) {
        for (const cy of [-14.5, 10.5]) {
          drawBox(ctx, cx, cy, 4, 4, 1, cornerCol, OUTLINE, 1.5, false);
        }
      }

      // Cesta 2 Lvl 4+: Prapor královské pokladnice na rohu hlásky
      if (mp.path === 2 && mp.level >= 4) {
        drawShape(ctx, c => {
          c.moveTo(-14, 14);
          c.lineTo(-24, 19);
          c.lineTo(-20, 13);
          c.lineTo(-24, 8);
          c.lineTo(-14, 10);
          c.closePath();
        }, '#d32f2f', OUTLINE, 1.6, true);
        drawDisk(ctx, -18, 13.5, 2, '#ffd740', OUTLINE, 1, false);
      }

      // Cesta 2 Lvl 3+: Bidýlko s cvičeným zlatým orlem nebo královským gryfem (Lvl 5)
      if (mp.path === 2 && mp.level >= 3) {
        const isGriffin = mp.level >= 5;
        ctx.save();
        ctx.translate(-15, -12);
        // Dřevěné/zlaté bidýlko
        drawBox(ctx, -3, -4, 6, 8, 1.5, isGriffin ? '#ffb300' : '#5d4037', OUTLINE, 1.5, false);
        // Rozpětí křídel orla / gryfa
        const wingSpan = isGriffin ? 10 : 7;
        drawShape(ctx, c => {
          c.moveTo(0, -wingSpan);
          c.quadraticCurveTo(-6, 0, 0, wingSpan);
          c.quadraticCurveTo(5, 0, 0, -wingSpan);
          c.closePath();
        }, isGriffin ? '#ffd54f' : '#ffb300', OUTLINE, 1.6, true);
        // Bílá hlava orla/gryfa se zlatým zobákem
        drawDisk(ctx, 2, 0, 3.2, '#ffffff', OUTLINE, 1.4, false);
        drawShape(ctx, c => {
          c.moveTo(4.5, -1.5);
          c.lineTo(8, 0);
          c.lineTo(4.5, 1.5);
          c.closePath();
        }, '#ff8f00', OUTLINE, 1.2, false);
        ctx.restore();
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // Cesta 3 Lvl 1+: Otevřený měšec se střelným prachem u ruky
      if (u2 >= 1) {
        drawDisk(ctx, -3, 8.5, 3.8, '#8d6e63', OUTLINE, 1.5, true);
        drawDisk(ctx, -3, 8.5, 2, '#212121', null, 0, false);
      }

      // 1. Zbraň: Puška / Arkebuza / Opakovací buben / Varhany / Parní rotační dělo
      const gunLen = (u0 >= 1 ? 23 : 19) + (mp.path === 1 && mp.level >= 4 ? 4 : 0);
      let gunMetal = u0 >= 1 ? '#ffca28' : '#90a4ae';
      let gunHi = u0 >= 1 ? '#fff59d' : '#eceff1';
      let stockCol = '#5d4037';

      if (mp.path === 1 && mp.level >= 3) { gunMetal = '#455a64'; gunHi = '#90a4ae'; stockCol = '#37474f'; }
      if (mp.path === 1 && mp.level >= 5) { gunMetal = '#212121'; gunHi = '#d50000'; stockCol = '#b71c1c'; }
      if (mp.path === 3 && mp.level >= 5) { gunMetal = '#cfd8dc'; gunHi = '#ffffff'; stockCol = '#607d8b'; }

      // Pažba pušky
      drawBox(ctx, 3, -2.5, 8, 5, 1.5, stockCol, OUTLINE, 1.8, true);

      if (mp.path === 3 && mp.level >= 4) {
        // Cesta 3 Lvl 4-5: Hradní varhany / Parní rotační dělo v platinovém krytu
        const isSteam = mp.level >= 5;
        // Parní kotel nebo klikový mechanismus
        drawBox(ctx, 8, -6, 8, 12, 2, isSteam ? '#ffb300' : '#546e7a', OUTLINE, 1.8, true, isSteam ? '#fff176' : '#90a4ae');
        // Svazek hlavní
        for (let b = -4; b <= 4; b += 2.6) {
          drawBox(ctx, 15, b - 1.1, 14, 2.2, 0.5, gunMetal, OUTLINE, 1.3, false, gunHi);
        }
        // Přední stahovací prstenec hlavní
        drawBox(ctx, 25, -5.5, 3, 11, 1, isSteam ? '#ffb300' : '#37474f', OUTLINE, 1.5, false);
      } else {
        // Ocelová opěrná vidlice pod arkebuzou (Cesta 1 Lvl 3+)
        if (mp.path === 1 && mp.level >= 3) {
          ctx.strokeStyle = '#cfd8dc';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(18, -6);
          ctx.lineTo(20, 0);
          ctx.lineTo(18, 6);
          ctx.stroke();
        }

        // Otočný buben na náboje (Cesta 3 Lvl 3)
        if (mp.path === 3 && mp.level === 3) {
          drawDisk(ctx, 11, 0, 4.5, '#78909c', OUTLINE, 1.6, false, '#cfd8dc');
        }

        // Hlaveň (nebo dvojhlaveň pro Cestu 3 Lvl 2+)
        const barrelW = (mp.path === 1 && mp.level >= 3) ? 4.8 : 3.4;
        if (u2 >= 2 && mp.path !== 1) {
          drawBox(ctx, 10, -3.2, gunLen, 2.8, 0.8, gunMetal, OUTLINE, 1.5, true, gunHi);
          drawBox(ctx, 10, 0.4, gunLen, 2.8, 0.8, gunMetal, OUTLINE, 1.5, true, gunHi);
        } else {
          drawBox(ctx, 10, -barrelW * 0.5, gunLen, barrelW, 1, gunMetal, OUTLINE, 1.8, true, gunHi);
        }

        // Zlaté/rudé runy na hlavni (Cesta 1 Lvl 4+)
        if (mp.path === 1 && mp.level >= 4) {
          ctx.strokeStyle = mp.level >= 5 ? '#ff1744' : '#ffd740';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([2.5, 2]);
          ctx.beginPath();
          ctx.moveTo(13, 0);
          ctx.lineTo(10 + gunLen - 3, 0);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Rozšířené zubaté ústí hlavně (Cesta 2 Lvl 2+)
        if (u1 >= 2) {
          const mx = 10 + gunLen;
          drawShape(ctx, c => {
            c.moveTo(mx - 2, -2.5);
            c.lineTo(mx + 3, -4.5);
            c.lineTo(mx + 2, 0);
            c.lineTo(mx + 3, 4.5);
            c.lineTo(mx - 2, 2.5);
            c.closePath();
          }, gunMetal, OUTLINE, 1.5, false);
        }

        // Dalekohled se zelenou alchymistickou čočkou (Cesta 2 Lvl 1+)
        if (u1 >= 1) {
          drawBox(ctx, 12, -5.5, 9, 3, 1, '#ffb300', OUTLINE, 1.4, false, '#fff176');
          drawDisk(ctx, 21, -4, 1.6, '#00e676', OUTLINE, 1, false);
        }
      }

      // 2. Postava střelce, klobouk a bandalír
      let coatCol = '#33691e';
      let hatCol = '#2e7d32';
      let hatHi = '#66bb6a';

      if (mp.path === 1 && mp.level >= 5) { coatCol = '#b71c1c'; hatCol = '#212121'; hatHi = '#d32f2f'; }
      if (mp.path === 2 && mp.level >= 5) { coatCol = '#1565c0'; hatCol = '#ffb300'; hatHi = '#fff176'; }
      if (mp.path === 3 && mp.level >= 5) { coatCol = '#455a64'; hatCol = '#90a4ae'; hatHi = '#eceff1'; }

      // Ramena střelce
      drawDisk(ctx, -1, 0, 8, coatCol, OUTLINE, 1.8, true);

      // Cesta 1 Lvl 2+: Pás přes hruď s velkými stříbrnými patronami
      if (u0 >= 2) {
        ctx.strokeStyle = '#4e342e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-5, -6);
        ctx.lineTo(4, 6);
        ctx.stroke();
        ctx.fillStyle = '#eceff1';
        for (let p = -3; p <= 3; p += 3) {
          ctx.beginPath();
          ctx.arc(p * 0.7, p * 0.9, 1.3, 0, TAU);
          ctx.fill();
        }
      }

      // Široký hraničářský klobouk s perem (nebo dračí přilba)
      drawDisk(ctx, -1, 0, 6.8, hatCol, OUTLINE, 1.8, false, hatHi);
      // Pírko za kloboukem
      drawShape(ctx, c => {
        c.moveTo(-3, -5);
        c.quadraticCurveTo(-10, -9, -12, -4);
        c.quadraticCurveTo(-8, -2, -3, -3);
        c.closePath();
      }, mp.path === 1 && mp.level >= 5 ? '#ff1744' : '#ffca28', OUTLINE, 1.3, false);

      ctx.restore();
    }
  };

  // ============================================================================
  // 5. OBLÉHACÍ KATAPULT (oblehaci_katapult, poloměr 22 px)
  // ============================================================================
  TDS.drawers.oblehaci_katapult = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      let frameCol = '#6d4c41';
      let frameHi = '#8d6e63';
      let metalCol = '#78909c';

      if (mp.path === 1 && mp.level >= 3) { frameCol = '#455a64'; frameHi = '#78909c'; metalCol = '#ff9800'; }
      if (mp.path === 1 && mp.level >= 5) { frameCol = '#212121'; frameHi = '#424242'; metalCol = '#ffb300'; }
      if (mp.path === 2 && mp.level >= 4) { frameCol = '#37474f'; frameHi = '#546e7a'; metalCol = '#cfd8dc'; }
      if (mp.path === 2 && mp.level >= 5) { frameCol = '#212121'; frameHi = '#b71c1c'; metalCol = '#ff1744'; }
      if (mp.path === 3 && mp.level >= 4) { frameCol = '#4e342e'; frameHi = '#6d4c41'; metalCol = '#ffb300'; }

      // Cesta 1 Lvl 4+: Těžké kovové vzpěry praskající do země kolem moždíře
      if (mp.path === 1 && mp.level >= 4) {
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i * PI) / 2 + PI / 4);
          // Prasklina v zemi pod vzpěrou
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(18, 0); ctx.lineTo(25, -4);
          ctx.moveTo(18, 0); ctx.lineTo(26, 3);
          ctx.stroke();
          // Kovová vzpěra
          drawBox(ctx, 12, -3.5, 10, 7, 1.5, metalCol, OUTLINE, 1.8, true);
          ctx.restore();
        }
      }

      // 4 masivní okovaná kola podvozku
      const wheelCol = (mp.path === 1 && mp.level >= 5) ? '#ffb300' : '#4e342e';
      for (const wx of [-12, 12]) {
        for (const wy of [-16.5, 13.5]) {
          drawBox(ctx, wx - 4, wy, 8, 3.5, 1.2, wheelCol, OUTLINE, 1.6, true);
        }
      }

      // Hlavní nosný H-rám stroje s kovovým kováním a nýty
      drawBox(ctx, -16, -14, 32, 6, 2, frameCol, OUTLINE, 2, true, frameHi);
      drawBox(ctx, -16, 8, 32, 6, 2, frameCol, OUTLINE, 2, true, frameHi);
      drawBox(ctx, -9, -10, 18, 20, 2, frameCol, OUTLINE, 2, false, frameHi);

      // Rohové kovové pláty s nýty
      for (const rx of [-15, 10]) {
        for (const ry of [-13, 9]) {
          drawBox(ctx, rx, ry, 5, 4, 1, metalCol, OUTLINE, 1.3, false);
        }
      }

      // Cesta 2 Lvl 1+: Dvě velká ozubená kola pro rychlý rumpál na boku
      if (u1 >= 1) {
        for (const gy of [-15, 15]) {
          drawDisk(ctx, -2, gy, 5, '#b0bec5', OUTLINE, 1.6, false, '#ffffff');
          drawDisk(ctx, -2, gy, 2, '#37474f', OUTLINE, 1.2, false);
        }
      }

      // Cesta 3 Lvl 5: Hromady zlatých soudků s prachem kolem baterie
      if (mp.path === 3 && mp.level >= 5) {
        for (const bPos of [[-17, -16], [17, -16], [-17, 16]]) {
          drawDisk(ctx, bPos[0], bPos[1], 4.8, '#ffb300', OUTLINE, 1.6, true, '#fff176');
          ctx.strokeStyle = '#b71c1c';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(bPos[0], bPos[1], 3, 0, TAU);
          ctx.stroke();
        }
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;
      const cock = (s && typeof s.cock === 'number') ? s.cock : 0.65;

      // Cesta 2 Lvl 2: Boční rampa s rudými ohňostrojovými raketami
      if (u1 >= 2 && !(mp.path === 2 && mp.level >= 3)) {
        drawBox(ctx, -6, -16, 12, 5, 1, '#5d4037', OUTLINE, 1.5, false);
        for (let r = -15; r <= -12; r += 2.5) {
          drawBox(ctx, -4, r, 9, 2, 0.5, '#d50000', OUTLINE, 1, false);
        }
      }

      // VARIANTA A: Cesta 1 Lvl 3+ — Hromový moždíř / Otřes země / Hněv titánů (Lví dělo)
      if (mp.path === 1 && mp.level >= 3) {
        const isTitan = mp.level >= 5;
        const recoil = (1 - cock) * -4;
        ctx.translate(recoil, 0);

        const bodyCol = isTitan ? '#212121' : '#e65100';
        const bodyHi = isTitan ? '#424242' : '#ff9800';
        const rimCol = isTitan ? '#ffd740' : '#ffb300';

        // Masivní kónická hlaveň moždíře
        drawShape(ctx, c => {
          c.moveTo(-13, -11);
          c.lineTo(15, -8.5);
          c.lineTo(15, 8.5);
          c.lineTo(-13, 11);
          c.closePath();
        }, bodyCol, OUTLINE, 2.2, true);

        drawHighlight(ctx, c => {
          c.moveTo(-11, -9);
          c.lineTo(14, -7);
          c.lineTo(14, -1);
          c.lineTo(-11, -1);
          c.closePath();
        }, bodyHi);

        // Zlaté obruče na moždíři
        drawBox(ctx, -6, -10.5, 4, 21, 1, rimCol, OUTLINE, 1.6, false);
        drawBox(ctx, 13, -10, 6, 20, 2, rimCol, OUTLINE, 2, false, '#fff59d');

        // Široké černé hrdlo moždíře s bombou uvnitř
        drawDisk(ctx, 16, 0, 5.5, '#111111', OUTLINE, 1.5, false);
        if (cock > 0.2) {
          drawDisk(ctx, 15, 0, 4, '#d84315', OUTLINE, 1.2, false, '#ff8a65');
        }

        // Zlatá hříva a reliéf lví hlavy pro Hněv titánů (Lvl 5)
        if (isTitan) {
          for (let m = -8; m <= 8; m += 4) {
            drawShape(ctx, c => {
              c.moveTo(2, m - 2.5);
              c.lineTo(-5, m);
              c.lineTo(2, m + 2.5);
              c.closePath();
            }, '#ffb300', OUTLINE, 1.3, false);
          }
          drawDisk(ctx, 3, 0, 5.5, '#ffd740', OUTLINE, 1.6, false, '#fff9c4');
          // Oči lva
          ctx.fillStyle = '#d50000';
          ctx.fillRect(4.5, -2.5, 1.8, 1.5);
          ctx.fillRect(4.5, 1, 1.8, 1.5);
        }

        ctx.restore();
        return;
      }

      // VARIANTA B: Cesta 2 Lvl 3+ — Drtič králů / Lovec obrů / Zhouba slizových králů (Těžká balista)
      if (mp.path === 2 && mp.level >= 3) {
        const isLvl4 = mp.level >= 4;
        const isLvl5 = mp.level >= 5;
        const pull = -cock * 9;

        // Tělo / pancíř balisty
        const bodyCol = isLvl5 ? '#212121' : (isLvl4 ? '#546e7a' : '#5d4037');
        if (isLvl5) {
          // Monumentální černo-rudý pancíř obléhací věže
          drawShape(ctx, c => {
            c.moveTo(-14, -12);
            c.lineTo(12, -9);
            c.lineTo(16, 0);
            c.lineTo(12, 9);
            c.lineTo(-14, 12);
            c.closePath();
          }, '#212121', OUTLINE, 2.2, true);
          drawShape(ctx, c => {
            c.moveTo(-10, -8);
            c.lineTo(10, -6);
            c.lineTo(10, 6);
            c.lineTo(-10, 8);
            c.closePath();
          }, '#b71c1c', OUTLINE, 1.6, false);
        } else {
          drawBox(ctx, -14, -4.5, 28, 9, 2, bodyCol, OUTLINE, 2, true);
        }

        // Lučiště balisty (dvojité ocelové pro Lvl 4+)
        const bowCol = isLvl5 ? '#ff1744' : (isLvl4 ? '#cfd8dc' : '#8d6e63');
        const drawBallistaArms = (ox) => {
          drawShape(ctx, c => {
            c.moveTo(ox, -4);
            c.quadraticCurveTo(ox - 2, -16, ox - 8 + pull * 0.3, -20);
            c.lineTo(ox - 11 + pull * 0.3, -18);
            c.quadraticCurveTo(ox - 5, -12, ox - 4, -4);
            c.closePath();
          }, bowCol, OUTLINE, 1.8, true);
          drawShape(ctx, c => {
            c.moveTo(ox, 4);
            c.quadraticCurveTo(ox - 2, 16, ox - 8 + pull * 0.3, 20);
            c.lineTo(ox - 11 + pull * 0.3, 18);
            c.quadraticCurveTo(ox - 5, 12, ox - 4, 4);
            c.closePath();
          }, bowCol, OUTLINE, 1.8, true);
        };
        drawBallistaArms(11);
        if (isLvl4) drawBallistaArms(5);

        // Namalovaná dračí tlama na přídi (Lvl 3+)
        drawBox(ctx, 10, -4, 6, 8, 1.5, '#d32f2f', OUTLINE, 1.5, false);

        // Tětiva
        ctx.strokeStyle = '#eceff1';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(2 + pull * 0.3, -19);
        ctx.lineTo(-2 + pull, 0);
        ctx.lineTo(2 + pull * 0.3, 19);
        ctx.stroke();

        // Založené výbušné kopí / zlatá harpuna / planoucí oštěp
        if (cock > 0.08) {
          const spearCol = isLvl5 ? '#ff6d00' : (isLvl4 ? '#ffd740' : '#cfd8dc');
          drawBox(ctx, -2 + pull, -1.8, 22, 3.6, 1, '#5d4037', OUTLINE, 1.5, false);
          drawShape(ctx, c => {
            c.moveTo(18 + pull, -5);
            c.lineTo(28 + pull, 0);
            c.lineTo(18 + pull, 5);
            c.lineTo(20 + pull, 0);
            c.closePath();
          }, spearCol, OUTLINE, 1.6, false);
          if (isLvl5) {
            drawHighlight(ctx, c => c.arc(21 + pull, 0, 3, 0, TAU), '#ffff00');
          }
        }

        ctx.restore();
        return;
      }

      // VARIANTA C: Cesta 3 Lvl 4+ — Řetězový výbuch / Kobercové bombardování (Trojhlavňové trpasličí dělo)
      if (mp.path === 3 && mp.level >= 4) {
        const isLvl5 = mp.level >= 5;
        const recoil = (1 - cock) * -3.5;
        ctx.translate(recoil, 0);

        // Pancéřová věž baterie
        drawBox(ctx, -12, -12, 18, 24, 3, isLvl5 ? '#ffb300' : '#37474f', OUTLINE, 2.2, true, isLvl5 ? '#ffe082' : '#607d8b');

        // Tři hlavně vedle sebe se zlatými runami hoření
        for (const by of [-7.5, 0, 7.5]) {
          drawBox(ctx, 2, by - 3, 18, 6, 1.5, '#263238', OUTLINE, 1.8, true, '#546e7a');
          drawBox(ctx, 17, by - 3.5, 4, 7, 1, '#ffb300', OUTLINE, 1.5, false);
          // Runy na hlavních
          ctx.strokeStyle = '#ffab00';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(6, by); ctx.lineTo(14, by);
          ctx.stroke();
        }

        ctx.restore();
        return;
      }

      // VARIANTA D: Klasický katapult s ramenem, lžící a soudkem (Základ + Cesta 3 Lvl 1-3)
      // 1. Těžké protizávaží vzadu (vpředu při natažení)
      const armLen = u2 >= 1 ? 21 : 16;
      const slide = (0.5 - cock) * 6; // Při cock=1 je lžíce vzadu (-X), při cock=0 švihne dopředu (+X)

      ctx.save();
      ctx.translate(slide, 0);

      // Kamenně-železné protizávaží na předním konci páky
      drawBox(ctx, 4, -6.5, 8, 13, 2, '#546e7a', OUTLINE, 1.8, true, '#90a4ae');

      // Dubové rameno katapultu (zpevněné železnými pláty pro Cestu 1 Lvl 2+)
      const armW = (mp.path === 3 && mp.level === 3) ? 7 : 4.5;
      drawBox(ctx, -armLen, -armW * 0.5, armLen + 6, armW, 1.5, '#795548', OUTLINE, 2, true, '#a1887f');
      if (u0 >= 2) {
        drawBox(ctx, -armLen * 0.6, -armW * 0.5 - 0.5, 8, armW + 1, 1, '#90a4ae', OUTLINE, 1.4, false);
      }

      // Velká okovaná lžíce katapultu vzadu na -armLen
      const spoonR = (mp.path === 3 && mp.level === 3) ? 9.5 : (u0 >= 1 ? 8 : 6.5);
      drawDisk(ctx, -armLen, 0, spoonR, '#4e342e', OUTLINE, 2, true);
      drawDisk(ctx, -armLen, 0, spoonR * 0.78, '#3e2723', null, 0, false);

      // Náboj ve lžíci (pokud je katapult aspoň trochu natažený)
      if (cock > 0.12) {
        if (mp.path === 3 && mp.level === 3) {
          // Hroznová střela: svazek 6 spojených soudků
          for (let i = 0; i < 6; i++) {
            const a = (i * TAU) / 6;
            drawDisk(ctx, -armLen + Math.cos(a) * 4.2, Math.sin(a) * 4.2, 3, '#d84315', OUTLINE, 1.3, false, '#ff8a65');
          }
          drawDisk(ctx, -armLen, 0, 3.2, '#ffb300', OUTLINE, 1.3, false);
        } else {
          // Jeden soudek (větší pro C1 Lvl 1+, obalený hřeby pro C3 Lvl 2+)
          const bRad = u0 >= 1 ? 6 : 4.5;
          const bCol = u2 >= 2 ? '#607d8b' : '#d84315';
          const bHi = u2 >= 2 ? '#b0bec5' : '#ff8a65';

          // Železné hřeby na soudku (Cesta 3 Lvl 2+)
          if (u2 >= 2) {
            for (let k = 0; k < 6; k++) {
              const ka = (k * TAU) / 6;
              drawDisk(ctx, -armLen + Math.cos(ka) * (bRad + 1), Math.sin(ka) * (bRad + 1), 1.6, '#cfd8dc', OUTLINE, 1.1, false);
            }
          }

          drawDisk(ctx, -armLen, 0, bRad, bCol, OUTLINE, 1.6, false, bHi);
          // Obruče soudku a hořící doutnák
          ctx.strokeStyle = '#212121';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(-armLen, 0, bRad * 0.65, 0, TAU);
          ctx.stroke();

          // Jiskřící doutnák
          drawDisk(ctx, -armLen - bRad * 0.5, -bRad * 0.5, 2, '#ffea00', '#ff3d00', 1.2, false);
        }
      }

      ctx.restore();
      ctx.restore();
    }
  };
})();

})();
/* ═══ td-sprites-c.js ═══ */
(function () {
/**
 * Obrana království - Kreslící knihovna (Část C: věže 6–10 a hrdinové) — vylepšené textury
 * Od Gemini; kreslíře věží a hrdinů + na konci společné API (TDS.tower, TDS.hero, ikony).
 */
/**
 * Obrana království - Kreslící knihovna (Část C: věže 6–10 a hrdinové)
 * Všechny věže 6–10 (ricni_galera, arkanni_carodej, kralovsky_alchymista, strazni_hlaska, zlaty_dul)
 * a všichni 3 hrdinové (lovec_bedrich, carodejka_radka, kronikar_oskar) mají kompletně vylepšené textury.
 * Všechny pomocné funkce jsou lokální v uzávěru, do TDS se přidává pouze TDS.drawers a TDS.heroDrawers.
 */
(function () {
  const TDS = window.TDS || (window.TDS = {});

  // Lokální konstanty stylu
  const OUTLINE = '#111111';
  const LINE_WIDTH = 2;
  const SHADOW_COL = 'rgba(10, 15, 8, 0.28)';
  const PI = Math.PI;
  const TAU = PI * 2;

  // ============================================================================
  // LOKÁLNÍ POMOCNÉ FUNKCE (Náhoda, Tvary, Stíny, Odlesky, Materiály)
  // ============================================================================

  let m_w = 123456789;
  let m_z = 987654321;
  const mask = 0xffffffff;

  function seed(i) {
    m_w = (123456789 + i) & mask;
    m_z = (987654321 - i) & mask;
  }

  function rand() {
    m_z = (36969 * (m_z & 65535) + (m_z >> 16)) & mask;
    m_w = (18000 * (m_w & 65535) + (m_w >> 16)) & mask;
    let result = ((m_z << 16) + (m_w & 65535)) >>> 0;
    return result / 4294967296;
  }

  /**
   * Vlastní zaoblený obdélník (náhrada za ctx.roundRect)
   */
  function roundRect(ctx, x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    const maxR = Math.min(w, h) * 0.5;
    const rad = Math.max(0, Math.min(r || 0, maxR));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function fillAndStroke(ctx, fillStyle, strokeStyle = OUTLINE, lineWidth = 2) {
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle && lineWidth > 0) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  function drawShape(ctx, pathFn, fillStyle, strokeStyle = OUTLINE, lineWidth = 2, hasShadow = true, shX = 2.5, shY = 3) {
    if (hasShadow) {
      ctx.save();
      ctx.translate(shX, shY);
      ctx.beginPath();
      pathFn(ctx);
      ctx.fillStyle = SHADOW_COL;
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    pathFn(ctx);
    fillAndStroke(ctx, fillStyle, strokeStyle, lineWidth);
    ctx.restore();
  }

  function drawHighlight(ctx, pathFn, fillStyle) {
    ctx.save();
    ctx.beginPath();
    pathFn(ctx);
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
  }

  function drawDisk(ctx, x, y, r, fill, stroke = OUTLINE, lw = 2, hasShadow = true, hiFill = null) {
    drawShape(ctx, c => c.arc(x, y, r, 0, TAU), fill, stroke, lw, hasShadow);
    if (hiFill) {
      drawHighlight(ctx, c => c.arc(x - r * 0.22, y - r * 0.22, r * 0.62, 0, TAU), hiFill);
    }
  }

  function drawBox(ctx, x, y, w, h, r, fill, stroke = OUTLINE, lw = 2, hasShadow = true, hiFill = null) {
    drawShape(ctx, c => roundRect(c, x, y, w, h, r), fill, stroke, lw, hasShadow);
    if (hiFill) {
      drawHighlight(ctx, c => roundRect(c, x + 1.5, y + 1.5, Math.max(1, w - 3), Math.max(1, h * 0.38), r * 0.6), hiFill);
    }
  }

  function polyPath(ctx, x, y, r, sides, rotOffset = 0) {
    for (let i = 0; i < sides; i++) {
      const a = rotOffset + (i * TAU) / sides;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawGem(ctx, x, y, r, baseCol, hiCol, sides = 6, rot = 0) {
    drawShape(ctx, c => polyPath(c, x, y, r, sides, rot), baseCol, OUTLINE, 1.5, false);
    drawHighlight(ctx, c => c.arc(x - r * 0.24, y - r * 0.24, r * 0.42, 0, TAU), hiCol);
  }

  function drawStarShape(ctx, x, y, rOuter, rInner, points, fill, stroke = OUTLINE, lw = 1.5) {
    drawShape(ctx, c => {
      for (let i = 0; i < points * 2; i++) {
        const a = (i * PI) / points;
        const rad = i % 2 === 0 ? rOuter : rInner;
        const px = x + Math.cos(a) * rad;
        const py = y + Math.sin(a) * rad;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    }, fill, stroke, lw, false);
  }

  function drawStoneCircleBase(ctx, r, baseCol, blockCol, hiCol, crackSeed = 1) {
    drawDisk(ctx, 0, 0, r, baseCol, OUTLINE, 2.2, true);
    drawHighlight(ctx, c => c.arc(-r * 0.12, -r * 0.12, r * 0.78, 0, TAU), hiCol);

    const segs = 8;
    for (let i = 0; i < segs; i++) {
      const a1 = (i / segs) * TAU + 0.05;
      const a2 = ((i + 1) / segs) * TAU - 0.05;
      const isLit = i >= 3 && i <= 6;
      drawShape(ctx, c => {
        c.arc(0, 0, r, a1, a2);
        c.arc(0, 0, r * 0.74, a2, a1, true);
        c.closePath();
      }, isLit ? hiCol : blockCol, OUTLINE, 1.5, false);
    }

    seed(crackSeed);
    ctx.save();
    ctx.strokeStyle = 'rgba(17,17,17,0.42)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, -r * 0.1);
    ctx.lineTo(0, r * 0.06);
    ctx.lineTo(r * 0.24, -r * 0.18);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Nakreslí skleněnou alchymistickou baňku s barevnou tekutinou, bublinkami a odleskem
   */
  function drawPotionFlask(ctx, x, y, r, liqCol, liqHi, hasClaw = false, hasMiniSlime = false) {
    drawBox(ctx, x - r * 0.38, y - r * 1.32, r * 0.76, r * 0.5, 1, '#a1887f', OUTLINE, 1.3, false);
    drawDisk(ctx, x, y, r, 'rgba(225, 245, 254, 0.88)', OUTLINE, 1.6, true);
    drawHighlight(ctx, c => {
      c.arc(x, y, r * 0.78, -0.15, PI + 0.15);
      c.closePath();
    }, liqCol);
    drawHighlight(ctx, c => {
      c.ellipse(x, y - r * 0.08, r * 0.72, r * 0.26, 0, 0, TAU);
    }, liqHi);

    if (hasClaw) {
      ctx.save();
      ctx.strokeStyle = '#ff1744';
      ctx.lineWidth = 1.3;
      for (let d = -1; d <= 1; d++) {
        ctx.beginPath();
        ctx.moveTo(x + d * 1.8 - 1, y - 2);
        ctx.lineTo(x + d * 1.8 + 1, y + 2.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (hasMiniSlime) {
      drawDisk(ctx, x, y + 0.8, r * 0.52, '#00e676', OUTLINE, 1.2, false, '#b9f6ca');
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(x + 0.8, y - 0.2, 0.9, 0, TAU);
      ctx.arc(x + 0.8, y + 1.6, 0.9, 0, TAU);
      ctx.fill();
    }

    drawHighlight(ctx, c => c.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, TAU), '#ffffff');
  }

  /**
   * Nakreslí dřevěnou nebo okovanou truhlu se zlatem
   */
  function drawTreasureChest(ctx, x, y, w, h, isOpen = false) {
    drawBox(ctx, x - w * 0.5, y - h * 0.5, w, h, 1.5, '#6d4c41', OUTLINE, 1.5, true, '#8d6e63');
    // Zlaté kování po stranách
    drawBox(ctx, x - w * 0.35, y - h * 0.5, w * 0.18, h, 0.5, '#ffb300', OUTLINE, 1.1, false);
    drawBox(ctx, x + w * 0.17, y - h * 0.5, w * 0.18, h, 0.5, '#ffb300', OUTLINE, 1.1, false);
    if (isOpen) {
      drawHighlight(ctx, c => c.ellipse(x, y, w * 0.35, h * 0.28, 0, 0, TAU), '#ffd740');
    } else {
      drawDisk(ctx, x, y, 1.5, '#ffd740', OUTLINE, 1, false);
    }
  }

  /**
   * Zjistí hlavní cestu vylepšení (cesta s úrovní >= 3, jinak nejvyšší)
   */
  function getMainPath(up) {
    const u0 = (up && up[0]) || 0;
    const u1 = (up && up[1]) || 0;
    const u2 = (up && up[2]) || 0;
    if (u0 >= 3) return { path: 1, level: u0, u0, u1, u2 };
    if (u1 >= 3) return { path: 2, level: u1, u0, u1, u2 };
    if (u2 >= 3) return { path: 3, level: u2, u0, u1, u2 };
    const maxL = Math.max(u0, u1, u2);
    const p = maxL === 0 ? 0 : (u0 === maxL ? 1 : (u1 === maxL ? 2 : 3));
    return { path: p, level: maxL, u0, u1, u2 };
  }

  // ============================================================================
  // VYKRESLOVÁNÍ VĚŽÍ 6 - 10
  // ============================================================================
  TDS.drawers = TDS.drawers || {};

  // ============================================================================
  // 6. ŘÍČNÍ GALÉRA (ricni_galera, poloměr 19 px, loď na vodě)
  // ============================================================================
  TDS.drawers.ricni_galera = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      const isSunWater = mp.path === 1 && mp.level >= 4;
      const isTempleShip = mp.path === 1 && mp.level >= 5;
      ctx.save();
      ctx.strokeStyle = isSunWater ? 'rgba(255, 215, 64, 0.85)' : 'rgba(225, 245, 254, 0.65)';
      ctx.lineWidth = isSunWater ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.ellipse(-1, 0, 26, 16.5, 0, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-2, 0, 25, 16, PI, -0.6, 0.6);
      ctx.stroke();
      if (isSunWater) {
        drawHighlight(ctx, c => c.ellipse(0, 0, 26, 17, 0, 0, TAU), 'rgba(255, 235, 59, 0.25)');
      }
      ctx.restore();

      // Cesta 3 Lvl 1+: Dvojitá vesla po obou bocích lodi
      if (u2 >= 1) {
        const oarCount = (mp.path === 3 && mp.level >= 4) ? 5 : 4;
        const oarBladeCol = (mp.path === 3 && mp.level >= 4) ? '#ffd54f' : '#d7ccc8';
        for (let i = 0; i < oarCount; i++) {
          const ox = -13 + i * (22 / (oarCount - 1));
          for (const side of [-1, 1]) {
            ctx.save();
            ctx.strokeStyle = OUTLINE;
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(ox, side * 9);
            ctx.lineTo(ox - 5, side * 18.5);
            ctx.stroke();

            ctx.strokeStyle = '#8d6e63';
            ctx.lineWidth = 1.6;
            ctx.stroke();

            drawShape(ctx, c => {
              c.ellipse(ox - 5.5, side * 19, 2.8, 1.5, side * -0.4, 0, TAU);
            }, oarBladeCol, OUTLINE, 1.3, false);
            ctx.restore();
          }
        }
      }

      // Cesta 1 Lvl 3+: Spuštěná železná/zlatá kotva na řetězu u přídě
      if (mp.path === 1 && mp.level >= 3) {
        ctx.save();
        ctx.translate(14, 14);
        ctx.strokeStyle = '#cfd8dc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4, -5);
        ctx.lineTo(0, 0);
        ctx.stroke();
        const ancCol = mp.level >= 4 ? '#ffd54f' : '#78909c';
        drawShape(ctx, c => {
          c.moveTo(-4, 2);
          c.quadraticCurveTo(0, 6, 4, 2);
          c.lineTo(5, 0);
          c.lineTo(0, 3.5);
          c.lineTo(-5, 0);
          c.closePath();
        }, ancCol, OUTLINE, 1.5, true);
        drawBox(ctx, -1, -3, 2, 7, 0.5, ancCol, OUTLINE, 1.3, false);
        ctx.restore();
      }

      let hullCol = '#795548';
      let hullHi = '#a1887f';
      let deckCol = '#8d6e63';
      let deckHi = '#bcaaa4';
      let railCol = '#4e342e';

      if (isTempleShip) {
        hullCol = '#fff8e1'; hullHi = '#ffffff';
        deckCol = '#ffe082'; deckHi = '#fff59d';
        railCol = '#ffb300';
      } else if (mp.path === 1 && mp.level === 4) {
        hullCol = '#8d6e63'; hullHi = '#d7ccc8';
        deckCol = '#a1887f'; railCol = '#ffb300';
      } else if (mp.path === 2 && mp.level >= 4) {
        hullCol = '#263238'; hullHi = '#455a64';
        deckCol = '#b71c1c'; deckHi = '#e53935';
        railCol = mp.level >= 5 ? '#ffb300' : '#d32f2f';
      } else if (u1 >= 2) {
        hullCol = '#c62828'; hullHi = '#ef5350';
        deckCol = '#6d4c41'; deckHi = '#8d6e63';
        railCol = '#ffb300';
      } else if (mp.path === 3 && mp.level >= 4) {
        hullCol = mp.level >= 5 ? '#1565c0' : '#4e342e';
        hullHi = mp.level >= 5 ? '#42a5f5' : '#795548';
        deckCol = '#8d6e63'; deckHi = '#bcaaa4';
        railCol = '#ffb300';
      }

      const hullPath = c => {
        c.moveTo(-22, -10.5);
        c.quadraticCurveTo(2, -15.5, 25, 0);
        c.quadraticCurveTo(2, 15.5, -22, 10.5);
        c.lineTo(-25, 0);
        c.closePath();
      };
      drawShape(ctx, hullPath, railCol, OUTLINE, 2.3, true, 3, 3.5);

      drawShape(ctx, c => {
        c.moveTo(-19.5, -8.5);
        c.quadraticCurveTo(1, -12.5, 20.5, 0);
        c.quadraticCurveTo(1, 12.5, -19.5, 8.5);
        c.lineTo(-21.5, 0);
        c.closePath();
      }, hullCol, OUTLINE, 1.6, false);

      drawShape(ctx, c => {
        c.moveTo(-16.5, -6.5);
        c.quadraticCurveTo(0, -9.5, 15, 0);
        c.quadraticCurveTo(0, 9.5, -16.5, 6.5);
        c.closePath();
      }, deckCol, OUTLINE, 1.5, false);

      drawHighlight(ctx, c => {
        c.moveTo(-15, -5.5);
        c.quadraticCurveTo(-1, -8, 12, -1);
        c.lineTo(-15, -1);
        c.closePath();
      }, deckHi);

      ctx.strokeStyle = 'rgba(17,17,17,0.35)';
      ctx.lineWidth = 1.2;
      for (let py = -4; py <= 4; py += 4) {
        ctx.beginPath();
        ctx.moveTo(-15, py);
        ctx.lineTo(10, py * 0.6);
        ctx.stroke();
      }

      drawBox(ctx, -23, -8.5, 6.5, 17, 2, hullCol, OUTLINE, 1.8, false, hullHi);

      if (u0 >= 2) {
        ctx.save();
        ctx.translate(16, -4);
        ctx.rotate(-0.2);
        drawBox(ctx, -3, -1.5, 7, 3, 1, '#ffb300', OUTLINE, 1.3, false, '#fff176');
        drawDisk(ctx, 4, 0, 1.4, '#80d8ff', OUTLINE, 1, false);
        ctx.restore();
      }

      if (mp.path === 2 && mp.level >= 5) {
        for (const cx of [-7, 4]) {
          for (const side of [-1, 1]) {
            drawBox(ctx, cx - 2, side * 11 - 2, 4, 4, 1, '#ffb300', OUTLINE, 1.4, false, '#fff176');
          }
        }
        drawShape(ctx, c => {
          c.moveTo(21, -4.5);
          c.lineTo(29, -2.5);
          c.lineTo(31, 0);
          c.lineTo(29, 2.5);
          c.lineTo(21, 4.5);
          c.closePath();
        }, '#ffb300', OUTLINE, 1.7, true);
        drawHighlight(ctx, c => c.rect(22, -2.5, 6, 2), '#fff59d');
        ctx.fillStyle = '#ff1744';
        ctx.fillRect(25, -2.2, 1.6, 1.4);
        ctx.fillRect(25, 0.8, 1.6, 1.4);
      } else {
        drawShape(ctx, c => {
          c.moveTo(22, -2.5);
          c.lineTo(27.5, 0);
          c.lineTo(22, 2.5);
          c.closePath();
        }, (mp.path === 3 && mp.level >= 4) || isTempleShip ? '#ffb300' : '#90a4ae', OUTLINE, 1.5, false);
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;
      const state = s || {};

      if (mp.path === 1) {
        const isLighthouse = state.mode === 'lighthouse' || mp.level >= 3;

        if (isLighthouse) {
          ctx.save();
          ctx.fillStyle = mp.level >= 4 ? 'rgba(255, 215, 64, 0.42)' : 'rgba(255, 241, 118, 0.35)';
          ctx.beginPath();
          ctx.moveTo(2, -4);
          ctx.lineTo(35, -18);
          ctx.arc(0, 0, 39, -0.48, 0.48);
          ctx.lineTo(2, 4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        if (mp.level >= 5) {
          drawDisk(ctx, 0, 0, 15.5, 'rgba(255, 248, 225, 0.82)', '#ffb300', 2, true, '#ffffff');
          ctx.strokeStyle = '#ffca28';
          ctx.lineWidth = 1.6;
          for (let i = 0; i < 4; i++) {
            const a = (i * PI) / 4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * -14, Math.sin(a) * -14);
            ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
            ctx.stroke();
          }
          drawGem(ctx, 0, 0, 6, '#00e5ff', '#ffffff', 8);
        } else {
          drawDisk(ctx, 0, 0, 10.5, '#8d6e63', OUTLINE, 2, true, '#bcaaa4');
          drawDisk(ctx, 0, 0, 7.5, '#5d4037', OUTLINE, 1.5, false);
          drawDisk(ctx, 0, 0, 4.5, '#4e342e', OUTLINE, 1.6, false, '#795548');

          if (mp.level >= 3) {
            drawShape(ctx, c => polyPath(c, 0, 0, 7.5, 6, 0), '#ffb300', OUTLINE, 1.8, false);
            drawDisk(ctx, 0, 0, 4.8, mp.level >= 4 ? '#ffff00' : '#fff59d', OUTLINE, 1.2, false, '#ffffff');
            if (mp.level >= 4) {
              ctx.strokeStyle = '#ffab00';
              ctx.lineWidth = 2;
              for (let i = 0; i < 8; i++) {
                const a = (i * PI) / 4;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
                ctx.lineTo(Math.cos(a) * 13.5, Math.sin(a) * 13.5);
                ctx.stroke();
              }
            }
          }
        }

        if (mp.level >= 2) {
          for (const dPos of [[-9, -11, -0.5], [10, 10, 2.4]]) {
            ctx.save();
            ctx.translate(dPos[0], dPos[1]);
            ctx.rotate(dPos[2]);
            drawShape(ctx, c => {
              c.moveTo(0, -4.5);
              c.quadraticCurveTo(-3, 0, 0, 4.5);
              c.quadraticCurveTo(3.5, 0, 0, -4.5);
              c.closePath();
            }, '#ffffff', OUTLINE, 1.3, true);
            ctx.restore();
          }
        }

        ctx.restore();
        return;
      }

      if (mp.path === 2) {
        if (mp.level >= 3) {
          const isLvl4 = mp.level >= 4;
          const isLvl5 = mp.level >= 5;

          drawDisk(ctx, -1, 0, 10.5, isLvl5 ? '#263238' : '#5d4037', OUTLINE, 2, true, isLvl5 ? '#546e7a' : '#8d6e63');

          const barrelCol = isLvl5 ? '#ffb300' : (isLvl4 ? '#212121' : '#455a64');
          const barrelHi = isLvl5 ? '#fff176' : (isLvl4 ? '#616161' : '#90a4ae');
          const trimCol = isLvl5 ? '#fff59d' : (isLvl4 ? '#d32f2f' : '#ffca28');

          const bLen = isLvl4 ? 21 : 16;
          const bW = isLvl4 ? 11 : 12.5;
          drawBox(ctx, -7, -bW * 0.5, bLen, bW, 2.5, barrelCol, OUTLINE, 2.2, true, barrelHi);

          drawBox(ctx, -2, -bW * 0.5 - 0.8, 3.5, bW + 1.6, 1, trimCol, OUTLINE, 1.5, false);
          drawBox(ctx, bLen - 9, -bW * 0.5 - 1.2, 4.5, bW + 2.4, 1.2, trimCol, OUTLINE, 1.6, false);

          drawDisk(ctx, bLen - 5.5, 0, bW * 0.35, '#111111', OUTLINE, 1.4, false);

          if (isLvl5) {
            drawGem(ctx, -3, 0, 3.2, '#d50000', '#ff8a80', 6);
          }
        } else {
          drawDisk(ctx, 0, 0, 7.5, '#5d4037', OUTLINE, 1.8, true, '#8d6e63');
          drawShape(ctx, c => {
            c.moveTo(6, -11);
            c.quadraticCurveTo(13, 0, 6, 11);
            c.lineTo(3.5, 9.5);
            c.quadraticCurveTo(9, 0, 3.5, -9.5);
            c.closePath();
          }, '#78909c', OUTLINE, 1.8, true);

          drawBox(ctx, -5, -2.5, 16, 5, 1.2, '#455a64', OUTLINE, 1.6, false, '#90a4ae');
          const isFire = mp.level >= 2;
          drawShape(ctx, c => {
            c.moveTo(11, -4.5);
            c.lineTo(22, 0);
            c.lineTo(11, 4.5);
            c.lineTo(13.5, 0);
            c.closePath();
          }, isFire ? '#ff3d00' : '#cfd8dc', OUTLINE, 1.5, false);
          if (isFire) {
            drawHighlight(ctx, c => c.arc(15, 0, 2.5, 0, TAU), '#ffea00');
          }
        }

        ctx.restore();
        return;
      }

      if (mp.path === 3 && mp.level >= 3) {
        const isLvl4 = mp.level >= 4;
        const isLvl5 = mp.level >= 5;

        const towerCol = isLvl5 ? '#1565c0' : (isLvl4 ? '#5d4037' : '#6d4c41');
        const trimCol = isLvl4 ? '#ffb300' : '#8d6e63';
        drawBox(ctx, -9, -10, 17, 20, 3, towerCol, OUTLINE, 2, true, trimCol);

        for (const sy of [-6, 0, 6]) {
          drawBox(ctx, 5, sy - 1.6, 11, 3.2, 0.8, isLvl4 ? '#ffb300' : '#455a64', OUTLINE, 1.4, false);
          drawShape(ctx, c => {
            c.moveTo(15, sy - 2.6);
            c.lineTo(23, sy);
            c.lineTo(15, sy + 2.6);
            c.closePath();
          }, isLvl4 ? '#ffffff' : '#cfd8dc', OUTLINE, 1.3, false);
        }

        if (isLvl5) {
          drawShape(ctx, c => {
            c.moveTo(-2, -16);
            c.quadraticCurveTo(10, 0, -2, 16);
            c.quadraticCurveTo(3, 0, -2, -16);
            c.closePath();
          }, '#1e88e5', OUTLINE, 2, true);
          ctx.strokeStyle = '#ffd54f';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          drawShape(ctx, c => {
            c.moveTo(0, -4);
            c.lineTo(5, -5.5);
            c.lineTo(3, 0);
            c.lineTo(5, 5.5);
            c.lineTo(0, 4);
            c.closePath();
          }, '#ffd740', OUTLINE, 1.3, false);
        }

        ctx.restore();
        return;
      }

      drawDisk(ctx, -2, 0, 7, u0 >= 1 ? '#8d6e63' : '#5d4037', OUTLINE, 1.8, true, '#a1887f');

      if (u2 >= 2) {
        for (const by of [-5.5, 5.5]) {
          drawBox(ctx, -1, by - 1.8, 13, 3.6, 1, '#6d4c41', OUTLINE, 1.4, false);
          drawShape(ctx, c => {
            c.moveTo(9, by - 5);
            c.quadraticCurveTo(14, by, 9, by + 5);
          }, null, '#8d6e63', 2.2, false);
          drawShape(ctx, c => {
            c.moveTo(11, by - 2);
            c.lineTo(18, by);
            c.lineTo(11, by + 2);
            c.closePath();
          }, '#cfd8dc', OUTLINE, 1.2, false);
        }
      } else if (u1 >= 1) {
        drawBox(ctx, -1, -2.5, 15, 5, 1, '#546e7a', OUTLINE, 1.6, false, '#90a4ae');
        drawShape(ctx, c => {
          c.moveTo(13, -4);
          c.lineTo(21, 0);
          c.lineTo(13, 4);
          c.closePath();
        }, u1 >= 2 ? '#ff3d00' : '#cfd8dc', OUTLINE, 1.4, false);
      } else {
        drawBox(ctx, -1, -2.5, 13, 5, 1.2, '#795548', OUTLINE, 1.6, false, '#a1887f');
        drawShape(ctx, c => {
          c.moveTo(8, -7.5);
          c.quadraticCurveTo(14, 0, 8, 7.5);
        }, null, '#90a4ae', 2.4, false);
        drawShape(ctx, c => {
          c.moveTo(11, -2.5);
          c.lineTo(18, 0);
          c.lineTo(11, 2.5);
          c.closePath();
        }, '#eceff1', OUTLINE, 1.3, false);
      }

      ctx.restore();
    }
  };

  // ============================================================================
  // 7. ARKÁNNÍ ČARODĚJ (arkanni_carodej, poloměr 20 px)
  // ============================================================================
  TDS.drawers.arkanni_carodej = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      if (mp.path === 3 && mp.level >= 4) {
        const isKing = mp.level >= 5;
        drawStoneCircleBase(ctx, 19.5, '#212121', '#111111', '#424242', 75);

        ctx.strokeStyle = '#00e676';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 15.5, 0, TAU);
        ctx.stroke();

        if (isKing) {
          drawBox(ctx, -14, -13, 12, 26, 2.5, '#263238', OUTLINE, 2, true, '#455a64');
          drawBox(ctx, -15, -14, 5, 6, 1, '#00e676', OUTLINE, 1.4, false);
          drawBox(ctx, -15, 8, 5, 6, 1, '#00e676', OUTLINE, 1.4, false);

          for (let i = 0; i < 3; i++) {
            const ga = (i * TAU) / 3 + 0.5;
            const gx = Math.cos(ga) * 17;
            const gy = Math.sin(ga) * 17;
            drawDisk(ctx, gx, gy, 3.8, 'rgba(0, 230, 118, 0.78)', OUTLINE, 1.3, false, '#b9f6ca');
          }
        }
      } else if (mp.path === 2 && mp.level >= 5) {
        drawStoneCircleBase(ctx, 20, '#5d4037', '#ffb300', '#ffe082', 72);
        for (let i = 0; i < 8; i++) {
          ctx.save();
          ctx.rotate((i * PI) / 4);
          drawShape(ctx, c => {
            c.moveTo(11, -3);
            c.lineTo(19, 0);
            c.lineTo(11, 3);
            c.closePath();
          }, '#ff6d00', OUTLINE, 1.4, false);
          ctx.restore();
        }
        drawDisk(ctx, 0, 0, 11.5, '#ffb300', OUTLINE, 1.8, false, '#fff59d');
      } else {
        const isArcaneMaster = mp.path === 1 && mp.level >= 4;
        drawStoneCircleBase(
          ctx, 18.5,
          isArcaneMaster ? '#4a148c' : '#78909c',
          isArcaneMaster ? '#ffb300' : '#546e7a',
          isArcaneMaster ? '#ba68c8' : '#b0bec5',
          71
        );

        if (u2 >= 1) {
          ctx.strokeStyle = '#69f0ae';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 14.5, 0, TAU);
          ctx.stroke();
        }

        if (u1 >= 2 && mp.path !== 3) {
          ctx.strokeStyle = '#ff6d00';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(0, 0, 13.5, 0, TAU);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (u0 >= 2) {
          const isGoldRings = mp.path === 1 && mp.level >= 4;
          ctx.strokeStyle = isGoldRings ? '#ffd740' : '#e040fb';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(0, 0, 20.5, 15, 0.35, 0, TAU);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(0, 0, 20.5, 15, -0.35, 0, TAU);
          ctx.stroke();
          if (isGoldRings) {
            ctx.strokeStyle = '#00e5ff';
            ctx.beginPath();
            ctx.arc(0, 0, 21.5, 0, TAU);
            ctx.stroke();
          }
        }
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      if (mp.path === 2 && mp.level >= 5) {
        drawShape(ctx, c => {
          c.moveTo(4, 0);
          c.quadraticCurveTo(-4, -20, -14, -22);
          c.quadraticCurveTo(-8, -9, -12, -3);
          c.lineTo(-22, 0);
          c.lineTo(-12, 3);
          c.quadraticCurveTo(-8, 9, -14, 22);
          c.quadraticCurveTo(-4, 20, 4, 0);
          c.closePath();
        }, '#ff3d00', OUTLINE, 2, true);

        drawHighlight(ctx, c => {
          c.moveTo(3, 0);
          c.quadraticCurveTo(-2, -13, -9, -15);
          c.lineTo(-7, 0);
          c.lineTo(-9, 15);
          c.quadraticCurveTo(-2, 13, 3, 0);
          c.closePath();
        }, '#ffea00');

        drawDisk(ctx, 5, 0, 5.5, '#ff9100', OUTLINE, 1.8, false, '#ffff00');
        drawShape(ctx, c => {
          c.moveTo(9.5, -2.2);
          c.lineTo(15, 0);
          c.lineTo(9.5, 2.2);
          c.closePath();
        }, '#ffd740', OUTLINE, 1.4, false);

        ctx.restore();
        return;
      }

      if (mp.path === 2 && mp.level === 4) {
        for (const side of [-1, 1]) {
          drawShape(ctx, c => {
            c.moveTo(0, side * 5);
            c.quadraticCurveTo(-8, side * 19, -16, side * 16);
            c.quadraticCurveTo(-10, side * 8, -4, side * 4);
            c.closePath();
          }, '#ff6d00', OUTLINE, 1.7, true);
          drawHighlight(ctx, c => {
            c.moveTo(-1, side * 6);
            c.quadraticCurveTo(-7, side * 14, -12, side * 12);
            c.closePath();
          }, '#ffea00');
        }
      }

      if (mp.path === 1 && mp.level >= 5) {
        for (const bPos of [[-12, -12, -0.4], [-12, 12, 0.4]]) {
          ctx.save();
          ctx.translate(bPos[0], bPos[1]);
          ctx.rotate(bPos[2]);
          drawBox(ctx, -4.5, -5.5, 9, 11, 1.2, '#6a1b9a', OUTLINE, 1.5, true);
          drawBox(ctx, -3, -4.2, 6, 8.4, 0.5, '#fff9c4', OUTLINE, 1, false);
          ctx.restore();
        }
      }

      let robeCol = '#6a1b9a';
      let robeHi = '#9c27b0';
      let trimCol = u1 >= 2 ? '#ff3d00' : '#ffd54f';

      if (mp.path === 1 && mp.level === 4) { robeCol = '#ffb300'; robeHi = '#ffe082'; trimCol = '#aa00ff'; }
      if (mp.path === 1 && mp.level >= 5) { robeCol = '#4a148c'; robeHi = '#7b1fa2'; trimCol = '#ffd740'; }
      if (mp.path === 2 && mp.level >= 3) { robeCol = '#b71c1c'; robeHi = '#e53935'; trimCol = '#ffb300'; }
      if (mp.path === 3 && mp.level >= 4) { robeCol = '#1b5e20'; robeHi = '#2e7d32'; trimCol = '#00e676'; }
      if (mp.path === 3 && mp.level >= 5) { robeCol = '#111111'; robeHi = '#37474f'; trimCol = '#00e676'; }

      drawShape(ctx, c => {
        c.moveTo(3, -9.5);
        c.quadraticCurveTo(-7, -12, -13, -8.5);
        c.lineTo(-10.5, 0);
        c.lineTo(-13, 8.5);
        c.quadraticCurveTo(-7, 12, 3, 9.5);
        c.closePath();
      }, robeCol, OUTLINE, 2, true);

      drawHighlight(ctx, c => {
        c.moveTo(2, -7.5);
        c.quadraticCurveTo(-6, -9.5, -11, -6.5);
        c.lineTo(-9, 0);
        c.lineTo(1, -2);
        c.closePath();
      }, robeHi);

      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-12.5, -8);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-12.5, 8);
      ctx.stroke();

      if (mp.path === 3 && mp.level >= 3) {
        drawHighlight(ctx, c => c.arc(9, 9.5, 8, 0, TAU), 'rgba(224, 64, 251, 0.32)');
        drawBox(ctx, 6, 6.5, 6, 6, 1.2, '#ffb300', OUTLINE, 1.5, true, '#fff59d');
        drawDisk(ctx, 9, 9.5, 2.2, '#ea80fc', null, 0, false);
      } else if (u1 >= 1) {
        drawDisk(ctx, 8, 9.5, 4.8, '#ff3d00', OUTLINE, 1.5, true);
        drawDisk(ctx, 7.5, 9, 2.8, '#ffea00', null, 0, false);
      }

      const staffCol = (mp.path === 3 && mp.level >= 4) ? '#263238' : '#5d4037';
      drawBox(ctx, 2, -10, 17, 3.2, 1.2, staffCol, OUTLINE, 1.6, true);

      if (mp.path === 3 && mp.level >= 4) {
        drawDisk(ctx, 20.5, -8.4, 4.5, '#eceff1', OUTLINE, 1.6, true, '#ffffff');
        drawBox(ctx, 22, -10.4, 3, 4, 0.8, '#cfd8dc', OUTLINE, 1.3, false);
        ctx.fillStyle = '#00e676';
        ctx.beginPath();
        ctx.arc(21.5, -10, 1.5, 0, TAU);
        ctx.arc(21.5, -6.8, 1.5, 0, TAU);
        ctx.fill();
      } else if (mp.path === 1 && mp.level >= 3) {
        drawGem(ctx, 21, -8.4, 5.5, '#d500f9', '#f3e5f5', 6);
        ctx.strokeStyle = '#80d8ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(21, -14); ctx.lineTo(25, -17); ctx.lineTo(23, -11);
        ctx.moveTo(25, -8); ctx.lineTo(29, -5);
        ctx.stroke();
      } else {
        const orbR = u0 >= 1 ? 4.8 : 3.8;
        drawDisk(ctx, 20, -8.4, orbR, '#ab47bc', OUTLINE, 1.6, true, '#f3e5f5');
      }

      if (mp.path === 2 && mp.level >= 3) {
        drawShape(ctx, c => {
          c.moveTo(-5, -7);
          c.lineTo(9, -4);
          c.lineTo(12, 0);
          c.lineTo(9, 4);
          c.lineTo(-5, 7);
          c.lineTo(-3, 0);
          c.closePath();
        }, '#ffb300', OUTLINE, 1.8, true);
        drawHighlight(ctx, c => c.rect(-2, -4, 8, 3), '#fff59d');
        drawDisk(ctx, 13.5, 0, 3, '#ff3d00', OUTLINE, 1.2, false, '#ffea00');
      } else if (mp.path === 3 && mp.level >= 5) {
        drawDisk(ctx, 0, 0, 7, '#263238', OUTLINE, 1.8, true);
        drawShape(ctx, c => {
          c.moveTo(-2, -6);
          c.lineTo(6, -7.5);
          c.lineTo(3, 0);
          c.lineTo(6, 7.5);
          c.lineTo(-2, 6);
          c.closePath();
        }, '#00e676', OUTLINE, 1.5, false);
      } else {
        const hatCol = (mp.path === 1 && mp.level >= 5) ? '#ffd54f' : robeCol;
        const hatHi = (mp.path === 1 && mp.level >= 5) ? '#ffffff' : robeHi;
        drawDisk(ctx, 0, 0, 8.5, hatCol, OUTLINE, 1.8, true, hatHi);
        drawShape(ctx, c => {
          c.moveTo(3, -5.5);
          c.lineTo(-13, 0);
          c.lineTo(3, 5.5);
          c.closePath();
        }, hatCol, OUTLINE, 1.8, false);

        if (u2 >= 2) {
          drawGem(ctx, 5, 0, 3, '#00e676', '#b9f6ca', 6);
        }
      }

      ctx.restore();
    }
  };

  // ============================================================================
  // 8. KRÁLOVSKÝ ALCHYMISTA (kralovsky_alchymista, poloměr 19 px)
  // ============================================================================
  TDS.drawers.kralovsky_alchymista = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      const isCrystalShrine = mp.path === 1 && mp.level >= 5;
      const isGoldTower = mp.path === 3 && mp.level >= 4;
      const isMirrorLab = mp.path === 2 && mp.level >= 5;

      drawStoneCircleBase(
        ctx, 18.5,
        isCrystalShrine ? '#e0f7fa' : (isGoldTower ? '#ffd54f' : (isMirrorLab ? '#311b92' : '#78909c')),
        isCrystalShrine ? '#80deea' : (isGoldTower ? '#ffb300' : (isMirrorLab ? '#4a148c' : '#546e7a')),
        isCrystalShrine ? '#ffffff' : (isGoldTower ? '#fff9c4' : '#b0bec5'),
        81
      );

      if (u2 >= 2) {
        for (const pPos of [[14, -10, 4.5], [12, 12, 4], [-13, 12, 3.5]]) {
          drawDisk(ctx, pPos[0], pPos[1], pPos[2], '#76ff03', OUTLINE, 1.3, false, '#ccff90');
        }
      }

      if (isCrystalShrine) {
        drawShape(ctx, c => polyPath(c, -9, 0, 8.5, 6, 0), '#80deea', OUTLINE, 1.8, true);
        drawDisk(ctx, -9, 0, 6, '#ffd740', OUTLINE, 1.4, false, '#ffff00');
        drawGem(ctx, -9, 0, 4, '#ff1744', '#ff8a80', 6);
      } else if (isMirrorLab) {
        for (let i = 0; i < 5; i++) {
          const a = PI * 0.55 + (i * PI * 0.9) / 4;
          ctx.save();
          ctx.translate(Math.cos(a) * 14.5, Math.sin(a) * 14.5);
          ctx.rotate(a);
          drawBox(ctx, -2, -4.5, 4, 9, 1.2, '#ffb300', OUTLINE, 1.5, true);
          drawBox(ctx, -1, -3.5, 2.2, 7, 0.8, '#e040fb', null, 0, false, '#f3e5f5');
          ctx.restore();
        }
      } else {
        const tableCol = isGoldTower ? '#ffb300' : '#6d4c41';
        const tableHi = isGoldTower ? '#ffe082' : '#8d6e63';
        drawBox(ctx, -16, -11, 11, 22, 2.5, tableCol, OUTLINE, 2, true, tableHi);

        if (mp.path === 1 && mp.level === 4) {
          drawDisk(ctx, -10.5, -4.5, 5, '#ffb300', OUTLINE, 1.6, true, '#fff176');
          drawDisk(ctx, -10.5, -4.5, 3.2, '#ff4081', null, 0, false, '#ff80ab');
          ctx.strokeStyle = '#ffd740';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-10.5, -1);
          ctx.lineTo(-10.5, 5);
          ctx.stroke();
          drawDisk(ctx, -10.5, 6.5, 4, '#ff4081', OUTLINE, 1.5, false, '#ff80ab');
        } else if (mp.path === 1 && mp.level === 3) {
          drawDisk(ctx, -10.5, 3, 6, '#37474f', OUTLINE, 1.8, true);
          drawDisk(ctx, -10.5, 3, 4.2, '#aa00ff', null, 0, false, '#ea80fc');
          drawDisk(ctx, -12, -5, 3.5, 'rgba(234, 128, 252, 0.75)', OUTLINE, 1.2, false);
        } else if (mp.path === 2 && mp.level >= 3) {
          for (const sy of [-5.5, 4.5]) {
            drawBox(ctx, -14.5, sy - 3.5, 8, 7, 1.5, '#d32f2f', OUTLINE, 1.5, false, '#ff8a80');
            ctx.strokeStyle = '#212121';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(-12, sy - 3.5); ctx.lineTo(-12, sy + 3.5);
            ctx.moveTo(-9, sy - 3.5); ctx.lineTo(-9, sy + 3.5);
            ctx.stroke();
          }
        } else {
          const tblLiq = u1 >= 1 ? '#ffea00' : '#76ff03';
          drawDisk(ctx, -10.5, -5, 3.8, 'rgba(225,245,254,0.85)', OUTLINE, 1.4, false);
          drawDisk(ctx, -10.5, -5, 2.4, tblLiq, null, 0, false);
          drawBox(ctx, -13.5, 2, 6, 7, 1, '#fff9c4', OUTLINE, 1.3, false);
        }

        if (isGoldTower) {
          drawBox(ctx, -6, 10.5, 11, 7, 1.5, '#5d4037', OUTLINE, 1.6, true);
          drawHighlight(ctx, c => c.ellipse(-0.5, 14, 4, 2.2, 0, 0, TAU), '#ffd740');
        }
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      let coatCol = '#6d4c41';
      let coatHi = '#8d6e63';
      const hasApron = u1 >= 2;
      const isGoldRobe = mp.path === 3 && mp.level >= 3;
      const isDiamondArmor = mp.path === 3 && mp.level >= 5;

      if (mp.path === 1 && mp.level >= 4) { coatCol = '#880e4f'; coatHi = '#ad1457'; }
      if (mp.path === 1 && mp.level >= 5) { coatCol = '#ffffff'; coatHi = '#e0f7fa'; }
      if (isGoldRobe) { coatCol = '#ffb300'; coatHi = '#fff176'; }
      if (isDiamondArmor) { coatCol = '#80deea'; coatHi = '#ffffff'; }

      drawDisk(ctx, 2, 0, 8.5, coatCol, OUTLINE, 2, true, coatHi);

      if (hasApron && !isDiamondArmor) {
        drawShape(ctx, c => {
          c.arc(2, 0, 8.6, -PI * 0.42, PI * 0.42);
          c.closePath();
        }, '#3e2723', OUTLINE, 1.6, false);
      }

      if (isDiamondArmor) {
        drawGem(ctx, 2, -8, 4.2, '#00e5ff', '#ffffff', 6);
        drawGem(ctx, 2, 8, 4.2, '#00e5ff', '#ffffff', 6);
      }

      if (u0 >= 2) {
        for (const vy of [-6.5, -4, 4, 6.5]) {
          drawDisk(ctx, 5, vy, 2, '#ff1744', OUTLINE, 1.1, false, '#ff8a80');
        }
      }

      if (u2 >= 1) {
        ctx.save();
        ctx.translate(2, -9.5);
        ctx.strokeStyle = '#5d4037';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-2, 0); ctx.lineTo(4, -3.5);
        ctx.moveTo(-2, 0); ctx.lineTo(4, 2.5);
        ctx.stroke();
        ctx.restore();
      }

      drawBox(ctx, 5, 5, 9, 4.2, 2, coatCol, OUTLINE, 1.6, true);

      const flaskR = u0 >= 1 ? 5.6 : 4.2;
      let liqCol = '#76ff03';
      let liqHi = '#ccff90';

      if (u1 >= 1) { liqCol = '#ffea00'; liqHi = '#ffff8d'; }
      if (mp.path === 1 && mp.level >= 3) { liqCol = '#aa00ff'; liqHi = '#ea80fc'; }
      if (mp.path === 1 && mp.level >= 4) { liqCol = '#ff4081'; liqHi = '#ff80ab'; }
      if (mp.path === 1 && mp.level >= 5) { liqCol = '#ffd740'; liqHi = '#ffff00'; }
      if (mp.path === 2 && mp.level === 3) { liqCol = '#ff3d00'; liqHi = '#ff9e80'; }
      if (mp.path === 2 && mp.level >= 4) { liqCol = '#aa00ff'; liqHi = '#ea80fc'; }
      if (isGoldRobe) { liqCol = '#ffb300'; liqHi = '#fff59d'; }
      if (isDiamondArmor) { liqCol = '#80deea'; liqHi = '#e0f7fa'; }

      const hasClaw = mp.path === 2 && mp.level >= 4;
      const hasMiniSlime = isDiamondArmor;
      drawPotionFlask(ctx, 15.5, 7.5, flaskR, liqCol, liqHi, hasClaw, hasMiniSlime);

      if (mp.path === 2 && mp.level === 3) {
        drawDisk(ctx, 15.5, 7.5 - flaskR - 2.5, 2.2, '#ff1744', '#ffea00', 1.2, false);
      }

      drawDisk(ctx, 2, 0, 5.8, '#ffccbc', OUTLINE, 1.8, false);
      drawShape(ctx, c => {
        c.arc(2, 0, 6, PI * 0.45, PI * 1.55);
        c.closePath();
      }, isGoldRobe ? '#fff59d' : '#cfd8dc', OUTLINE, 1.5, false);

      if (u1 >= 2 || mp.level >= 3) {
        ctx.strokeStyle = '#212121';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(4, -5.5);
        ctx.lineTo(4, 5.5);
        ctx.stroke();

        const lensCol = (mp.path === 2 && mp.level >= 4) ? '#ea80fc' : '#40c4ff';
        drawDisk(ctx, 5.5, -2.4, 2.3, lensCol, OUTLINE, 1.3, false, '#ffffff');
        drawDisk(ctx, 5.5, 2.4, 2.3, lensCol, OUTLINE, 1.3, false, '#ffffff');
      } else {
        ctx.fillStyle = '#111111';
        ctx.beginPath();
        ctx.arc(5.5, -2, 1.1, 0, TAU);
        ctx.arc(5.5, 2, 1.1, 0, TAU);
        ctx.fill();
      }

      ctx.restore();
    }
  };

  // ============================================================================
  // 9. STRÁŽNÍ HLÁSKA (strazni_hlaska, poloměr 26 px) — KOMPLETNĚ VYLEPŠENO
  // ============================================================================
  TDS.drawers.strazni_hlaska = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // 1. Vnější prvky kolem paty věže podle cest vylepšení
      // Cesta 1 Lvl 3+: Cvičiště základních vojsk (terč vlevo nahoře a stojan se zbraněmi vlevo dole)
      if (mp.path === 1 && mp.level >= 3) {
        // Cvičný lukostřelecký terč
        drawDisk(ctx, -23, -15, 6.5, '#d7ccc8', OUTLINE, 1.6, true);
        drawDisk(ctx, -23, -15, 4.6, '#e53935', null, 0, false);
        drawDisk(ctx, -23, -15, 2.6, '#ffffff', null, 0, false);
        drawDisk(ctx, -23, -15, 1.2, '#e53935', null, 0, false);

        // Stojan s cvičnými meči a kopími
        drawBox(ctx, -26, 9, 7, 13, 1.5, '#5d4037', OUTLINE, 1.6, true, '#8d6e63');
        ctx.strokeStyle = '#cfd8dc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-24, 11); ctx.lineTo(-18, 11);
        ctx.moveTo(-24, 15.5); ctx.lineTo(-17, 15.5);
        ctx.moveTo(-24, 19.5); ctx.lineTo(-18, 19.5);
        ctx.stroke();
      }

      // Cesta 2 Lvl 3+: Královská zbrojnice (kovářská dílna se zářící kovadlinou a výhní u paty věže)
      if (mp.path === 2 && mp.level >= 3) {
        // Kamenná podlážka kovárny dole
        drawBox(ctx, -14, 17, 28, 10, 2.5, '#455a64', OUTLINE, 1.8, true, '#78909c');
        // Rozžhavená výheň vlevo dole
        drawDisk(ctx, -8, 22, 4.2, '#ff3d00', OUTLINE, 1.4, false, '#ffea00');
        // Zářící ocelová kovadlina vpravo dole
        drawShape(ctx, c => {
          c.moveTo(1, 20);
          c.lineTo(11, 20);
          c.lineTo(14, 22);
          c.lineTo(10, 24.5);
          c.lineTo(2, 24.5);
          c.closePath();
        }, '#cfd8dc', OUTLINE, 1.5, true);
        drawHighlight(ctx, c => c.rect(3, 20.5, 6, 1.8), '#ffffff');
      }

      // Cesta 3 Lvl 1+: Smlouvání s cechy (kupecký stánek s pruhovanou stříškou a zlatými váhami u vchodu vpravo)
      if (u2 >= 1) {
        drawBox(ctx, 18, -13, 9, 13, 1.5, '#8d6e63', OUTLINE, 1.6, true);
        // Červeno-bílá markýza stánku
        for (let i = 0; i < 3; i++) {
          drawBox(ctx, 18.5, -12.5 + i * 4, 8, 4, 0.5, i % 2 === 0 ? '#e53935' : '#ffffff', OUTLINE, 1.1, false);
        }
        // Zlaté kupecké váhy na pultu
        drawDisk(ctx, 24.5, -6.5, 2.2, '#ffd740', OUTLINE, 1.1, false, '#ffff00');
      }

      // Cesta 3 Lvl 3+: Městská pokladnice (okované truhlice vyskládané kolem zdí)
      if (mp.path === 3 && mp.level >= 3) {
        drawTreasureChest(ctx, -23, -11, 7, 9, false);
        drawTreasureChest(ctx, -23, 1, 7, 9, true);
        drawTreasureChest(ctx, -23, 13, 7, 9, false);
      }

      // 2. Hlavní kamenná/mramorová základna věže
      let wallCol = '#78909c';
      let wallHi = '#b0bec5';
      let cornerCol = '#546e7a';
      let roofCol = '#6d4c41';
      let roofHi = '#8d6e63';

      if (mp.path === 1 && mp.level >= 4) {
        // C1 Lvl 4-5: Pevnost mistrů / Citadela království (zlatá střecha, světlé kvádry)
        wallCol = '#90a4ae'; wallHi = '#cfd8dc';
        cornerCol = mp.level >= 5 ? '#ffb300' : '#607d8b';
        roofCol = '#ffb300'; roofHi = '#fff176';
      } else if (mp.path === 2 && mp.level >= 5) {
        // C2 Lvl 5: Domobrana celé říše (monumentální bílo-zlatá válečná katedrála)
        wallCol = '#eceff1'; wallHi = '#ffffff';
        cornerCol = '#ffb300';
        roofCol = '#1565c0'; roofHi = '#64b5f6';
      } else if (mp.path === 3 && mp.level === 3) {
        // C3 Lvl 3: Městská pokladnice (měděná střecha)
        roofCol = '#d84315'; roofHi = '#ff8a65';
      } else if (mp.path === 3 && mp.level === 4) {
        // C3 Lvl 4: Knihovna moudrosti (modrofialová břidlice s vitrážemi)
        wallCol = '#5c6bc0'; wallHi = '#9fa8da';
        cornerCol = '#3949ab';
        roofCol = '#4a148c'; roofHi = '#ab47bc';
      } else if (mp.path === 3 && mp.level >= 5) {
        // C3 Lvl 5: Velká akademie (zářící mramor se zlatou kopulí)
        wallCol = '#fff8e1'; wallHi = '#ffffff';
        cornerCol = '#ffd54f';
        roofCol = '#ffb300'; roofHi = '#ffff8d';
      }

      // Čtvercový půdorys hradby
      drawBox(ctx, -20, -20, 40, 40, 4.5, wallCol, OUTLINE, 2.4, true, wallHi);

      // Spáry kamenného zdiva
      ctx.strokeStyle = 'rgba(17, 17, 17, 0.28)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-19, -8); ctx.lineTo(19, -8);
      ctx.moveTo(-19, 8); ctx.lineTo(19, 8);
      ctx.moveTo(-6, -19); ctx.lineTo(-6, 19);
      ctx.moveTo(6, -19); ctx.lineTo(6, 19);
      ctx.stroke();

      // 4 rohové bašty / pilíře
      const bastionR = (mp.path === 1 && mp.level >= 5) ? 7.5 : 6;
      for (const bx of [-18.5, 18.5]) {
        for (const by of [-18.5, 18.5]) {
          drawDisk(ctx, bx, by, bastionR, cornerCol, OUTLINE, 1.8, false, wallHi);
        }
      }

      // Cesta 1 Lvl 4+: Sochy rytířů se štíty v předních rozích Pevnosti mistrů
      if (mp.path === 1 && mp.level >= 4) {
        for (const sy of [-15, 15]) {
          drawDisk(ctx, 16, sy, 4.2, '#cfd8dc', OUTLINE, 1.5, false, '#ffffff');
          // Zlatý štít a kopí sochy
          drawBox(ctx, 18.5, sy - 2.5, 2.5, 5, 1, '#ffd740', OUTLINE, 1.2, false);
        }
      }

      // Cesta 3 Lvl 2+: Královské výsady — Zlatá pečeť s korunou nad vchodem vpravo
      if (u2 >= 2) {
        drawDisk(ctx, 19.5, 4, 4.5, '#ffd740', OUTLINE, 1.5, true, '#ffff00');
        drawDisk(ctx, 19.5, 4, 2.2, '#d50000', null, 0, false);
      }

      // Cesta 3 Lvl 4+: Vitrážová barevná okna Knihovny moudrosti / Akademie po stranách
      if (mp.path === 3 && mp.level >= 4) {
        for (const wy of [-18.5, 18.5]) {
          drawBox(ctx, -7, wy - 2, 14, 4, 1.5, '#00e5ff', OUTLINE, 1.4, false);
          drawBox(ctx, -2, wy - 2, 4, 4, 0.5, '#ea80fc', OUTLINE, 1.1, false);
        }
      }

      // 3. Vnitřní vyvýšená střecha / ochoz hlásky
      if (mp.path === 3 && mp.level >= 5) {
        // Zlatá kruhová kopule Velké akademie s nebeskými poledníky
        drawDisk(ctx, 0, 0, 15, roofCol, OUTLINE, 2.2, true, roofHi);
        ctx.strokeStyle = '#fffde7';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0, TAU);
        ctx.moveTo(-14, 0); ctx.lineTo(14, 0);
        ctx.moveTo(0, -14); ctx.lineTo(0, 14);
        ctx.stroke();
      } else {
        drawBox(ctx, -13.5, -13.5, 27, 27, 3.5, roofCol, OUTLINE, 2, true, roofHi);
        // Prkna nebo tašky střechy
        ctx.strokeStyle = 'rgba(17, 17, 17, 0.32)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-13, -13); ctx.lineTo(13, 13);
        ctx.moveTo(13, -13); ctx.lineTo(-13, 13);
        ctx.stroke();
        drawBox(ctx, -7.5, -7.5, 15, 15, 2, wallCol, OUTLINE, 1.6, false, wallHi);
      }

      // Cesta 1 Lvl 2+: Dva válečné okované bubny s bubeníky na ochozu
      if (u0 >= 2) {
        for (const dy of [-13.5, 13.5]) {
          // Okovaný válečný buben
          drawDisk(ctx, -11, dy, 5.2, '#d32f2f', OUTLINE, 1.6, true);
          drawDisk(ctx, -11, dy, 3.8, '#fff8e1', OUTLINE, 1.2, false, '#ffffff');
          // Bubeník s paličkami vedle bubnu
          drawDisk(ctx, -17.5, dy, 3.6, '#1976d2', OUTLINE, 1.4, false, '#64b5f6');
          ctx.strokeStyle = '#ffca28';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-15, dy - 1.5); ctx.lineTo(-11, dy - 1);
          ctx.moveTo(-15, dy + 1.5); ctx.lineTo(-11, dy + 1);
          ctx.stroke();
        }
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // CESTA 1: Vysoký prapor -> Bubny -> Cvičiště -> Pevnost mistrů -> Citadela království (Obří zlatá balista)
      if (mp.path === 1 && mp.level >= 5) {
        // Lvl 5: Obří zlatá balista na vrcholu hlavní věže Citadely
        drawDisk(ctx, 0, 0, 9.5, '#455a64', OUTLINE, 2, true, '#90a4ae');

        // Masivní zlatá ramena balisty
        drawShape(ctx, c => {
          c.moveTo(6, -18);
          c.quadraticCurveTo(16, 0, 6, 18);
          c.lineTo(2, 15);
          c.quadraticCurveTo(10, 0, 2, -15);
          c.closePath();
        }, '#ffb300', OUTLINE, 2, true);
        drawHighlight(ctx, c => c.rect(5, -14, 3, 10), '#ffff8d');

        // Tětiva balisty
        ctx.strokeStyle = '#eceff1';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(4, -16.5);
        ctx.lineTo(-7, 0);
        ctx.lineTo(4, 16.5);
        ctx.stroke();

        // Tělo balisty a obří zlatobílé kopí
        drawBox(ctx, -9, -3.5, 22, 7, 1.8, '#ff8f00', OUTLINE, 1.8, false, '#ffd54f');
        drawBox(ctx, -5, -1.5, 23, 3, 1, '#ffffff', OUTLINE, 1.3, false);
        drawShape(ctx, c => {
          c.moveTo(16, -5);
          c.lineTo(26, 0);
          c.lineTo(16, 5);
          c.lineTo(18.5, 0);
          c.closePath();
        }, '#00e5ff', OUTLINE, 1.6, true);

        ctx.restore();
        return;
      }

      // CESTA 2: Ostražitá hlídka -> Světlomet -> Zbrojnice -> Volání do zbraně -> Domobrana celé říše
      if (mp.path === 2) {
        if (mp.level >= 5) {
          // Lvl 5: Dva monumentální zlaté zvony katedrály a prapory
          drawBox(ctx, -6, -13, 12, 26, 2.5, '#ffb300', OUTLINE, 2, true, '#fff59d');
          for (const by of [-7.5, 7.5]) {
            drawShape(ctx, c => {
              c.moveTo(-4, by - 4);
              c.lineTo(6, by - 6);
              c.lineTo(6, by + 6);
              c.lineTo(-4, by + 4);
              c.closePath();
            }, '#ffd740', OUTLINE, 1.8, true);
            // Srdce zvonu
            drawDisk(ctx, 6.5, by, 2.4, '#ff6d00', OUTLINE, 1.2, false);
          }
          // Královský prapor uprostřed
          drawShape(ctx, c => {
            c.moveTo(2, -4);
            c.lineTo(22, -7);
            c.lineTo(17, 0);
            c.lineTo(22, 7);
            c.lineTo(2, 4);
            c.closePath();
          }, '#d32f2f', OUTLINE, 1.6, true);
          drawDisk(ctx, 9, 0, 2.5, '#ffd740', null, 0, false);

          ctx.restore();
          return;
        }

        if (mp.level === 4) {
          // Lvl 4: Volání do zbraně — Dva obří zlaté válečné rohy vyčnívající z ochozu
          drawDisk(ctx, -2, 0, 7, '#546e7a', OUTLINE, 1.8, true, '#90a4ae');
          for (const side of [-1, 1]) {
            drawShape(ctx, c => {
              c.moveTo(-1, side * 3);
              c.quadraticCurveTo(9, side * 4, 19, side * 12);
              c.lineTo(21, side * 6);
              c.quadraticCurveTo(10, side * 1.5, -1, side * 1);
              c.closePath();
            }, '#ffb300', OUTLINE, 1.8, true);
            // Ústí válečného rohu
            drawDisk(ctx, 20, side * 9, 3.5, '#ff6d00', OUTLINE, 1.4, false, '#fff176');
          }
          ctx.restore();
          return;
        }

        if (mp.level >= 2) {
          // Lvl 2-3: Světlomet — Otočné parabolické zrcadlo se zářícím krystalem
          ctx.save();
          ctx.fillStyle = 'rgba(128, 216, 255, 0.32)';
          ctx.beginPath();
          ctx.moveTo(2, -5);
          ctx.lineTo(26, -14);
          ctx.lineTo(26, 14);
          ctx.lineTo(2, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          drawDisk(ctx, 0, 0, 8, '#ffb300', OUTLINE, 1.8, true, '#ffe082');
          // Parabolické zrcadlo
          drawShape(ctx, c => {
            c.arc(0, 0, 9.5, PI * 0.45, PI * 1.55);
            c.closePath();
          }, '#cfd8dc', OUTLINE, 1.8, false);
          // Zářící azurový krystal uprostřed
          drawGem(ctx, 2.5, 0, 5.2, '#00e5ff', '#ffffff', 6);
          ctx.restore();
          return;
        }
      }

      // CESTA 3: Smlouvání -> Výsady -> Pokladnice -> Knihovna moudrosti -> Velká akademie
      if (mp.path === 3 && mp.level >= 4) {
        if (mp.level >= 5) {
          // Lvl 5: Velká akademie — Obří levitující Krystal moudrosti se zlatými prstenci
          ctx.strokeStyle = '#ffd740';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, 14, 7, 0.45, 0, TAU);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(0, 0, 14, 7, -0.45, 0, TAU);
          ctx.stroke();

          drawGem(ctx, 0, 0, 9.5, '#00e5ff', '#e0f7fa', 8);
          drawGem(ctx, 0, 0, 5.5, '#ffffff', '#ffffff', 4);
        } else {
          // Lvl 4: Knihovna moudrosti — Otočný pult s otevřenou velkou kronikou a svitky
          drawDisk(ctx, 0, 0, 8.5, '#5d4037', OUTLINE, 1.8, true, '#8d6e63');
          drawBox(ctx, -6, -7.5, 12, 15, 1.5, '#ffb300', OUTLINE, 1.6, true);
          drawBox(ctx, -4.5, -6, 9, 12, 0.8, '#fff9c4', OUTLINE, 1.2, false);
          // Runové písmo na stránkách
          ctx.strokeStyle = '#6a1b9a';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-2, -3.5); ctx.lineTo(2, -3.5);
          ctx.moveTo(-2, 0); ctx.lineTo(2, 0);
          ctx.moveTo(-2, 3.5); ctx.lineTo(2, 3.5);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      // ZÁKLADNÍ VĚŽIČKA (nebo Cesta 1 Lvl 1-4 / Cesta 2 Lvl 1 / Cesta 3 Lvl 1-3)
      // Strážný na věži
      drawDisk(ctx, -2, 0, 6.5, u0 >= 4 ? '#ffb300' : '#546e7a', OUTLINE, 1.8, true, '#cfd8dc');
      drawDisk(ctx, -1, 0, 4.2, '#ffccbc', OUTLINE, 1.5, false);

      // Cesta 2 Lvl 1+: Ostražitá hlídka — Louč se zeleným magickým plamenem v levé ruce
      if (u1 >= 1) {
        drawBox(ctx, 0, 5, 8, 2.8, 1, '#5d4037', OUTLINE, 1.4, false);
        drawDisk(ctx, 9.5, 6.4, 4.2, '#00e676', OUTLINE, 1.5, true, '#b9f6ca');
      }

      // Cesta 1 Lvl 1+ (nebo základní praporečník): Dlouhý modrozlatý královský prapor vlající doprava
      const bannerLen = u0 >= 1 ? 22 : 14;
      const bannerCol = u0 >= 4 ? '#d32f2f' : '#1565c0';
      // Žerď praporu
      drawBox(ctx, -2, -7.5, bannerLen + 4, 2.4, 1, '#8d6e63', OUTLINE, 1.4, true);
      // Vlající látka praporu se zlatým lemem
      drawShape(ctx, c => {
        c.moveTo(2, -6);
        c.quadraticCurveTo(bannerLen * 0.5, -10, bannerLen, -5);
        c.lineTo(bannerLen - 4, 0);
        c.lineTo(bannerLen, 5);
        c.quadraticCurveTo(bannerLen * 0.5, 2, 2, 3);
        c.closePath();
      }, bannerCol, OUTLINE, 1.7, true);

      // Zlatý erb na praporu
      if (u0 >= 1) {
        drawDisk(ctx, 9, -1.5, 2.6, '#ffd740', OUTLINE, 1.1, false, '#ffff00');
      }

      ctx.restore();
    }
  };

  // ============================================================================
  // 10. ZLATÝ DŮL (zlaty_dul, poloměr 32 px) — KOMPLETNĚ VYLEPŠENO
  // ============================================================================
  TDS.drawers.zlaty_dul = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // 1. CESTA 2 LVL 3–5: Mramorová Královská banka / Půjčka koruny / Císařská klenotnice
      if (mp.path === 2 && mp.level >= 3) {
        const isLvl4 = mp.level >= 4;
        const isLvl5 = mp.level >= 5;

        const bldgCol = isLvl5 ? '#ffb300' : '#eceff1';
        const bldgHi = isLvl5 ? '#fff59d' : '#ffffff';
        const roofCol = isLvl5 ? '#ffd740' : (isLvl4 ? '#1565c0' : '#78909c');

        // Široké mramorové / zlaté schodiště vpravo u vchodu
        drawBox(ctx, 14, -15, 13, 30, 2, '#cfd8dc', OUTLINE, 1.8, true, '#ffffff');
        // Hlavní budova banky / pevnosti
        drawBox(ctx, -24, -23, 42, 46, 4.5, bldgCol, OUTLINE, 2.4, true, bldgHi);

        // Vnitřní střecha
        drawBox(ctx, -18, -17, 30, 34, 3, roofCol, OUTLINE, 1.8, false, isLvl5 ? '#ffffff' : '#b0bec5');

        // Pozlacené nebo mramorové sloupy u průčelí vpravo
        for (const py of [-16, -6, 6, 16]) {
          drawDisk(ctx, 17, py, 3.6, isLvl4 ? '#ffd740' : '#b0bec5', OUTLINE, 1.5, true, '#ffffff');
        }

        // Lvl 4: Královský znak koruny na střeše
        if (isLvl4 && !isLvl5) {
          drawDisk(ctx, -3, 0, 7.5, '#ffd740', OUTLINE, 1.6, false, '#ffff00');
        }

        // Lvl 5: Obří broušené rubíny v rozích Císařské klenotnice
        if (isLvl5) {
          for (const rx of [-19, 13]) {
            for (const ry of [-18, 18]) {
              drawGem(ctx, rx, ry, 4.8, '#d50000', '#ff8a80', 6);
            }
          }
        }

        ctx.restore();
        return;
      }

      // 2. CESTA 3 LVL 4–5: Velký bazar / Srdce obchodních cest (Zlatý kupecký palác)
      if (mp.path === 3 && mp.level >= 4) {
        const isLvl5 = mp.level >= 5;

        // Zlatavě písková dlažba paláce
        drawDisk(ctx, 0, 0, 27.5, isLvl5 ? '#ffd54f' : '#fff8e1', OUTLINE, 2.4, true, '#ffffff');
        drawDisk(ctx, 0, 0, 21, isLvl5 ? '#ffb300' : '#ffe082', OUTLINE, 1.6, false);

        // Hedvábné barevné baldachýny a stany po obvodu
        const canopies = [
          { x: -16, y: -17, col: '#d32f2f', hi: '#ff8a80' },
          { x: -16, y: 5, col: '#1976d2', hi: '#82b1ff' },
          { x: 4, y: -22, col: '#7b1fa2', hi: '#ea80fc' },
          { x: 4, y: 11, col: '#00897b', hi: '#a7ffeb' }
        ];
        for (const cn of canopies) {
          drawBox(ctx, cn.x, cn.y, 13, 11, 2.5, cn.col, OUTLINE, 1.7, true, cn.hi);
        }

        // Koleje pro kupecký vůz / karavanu vpravo
        ctx.strokeStyle = '#5d4037';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(10, -4.5); ctx.lineTo(30, -4.5);
        ctx.moveTo(10, 4.5); ctx.lineTo(30, 4.5);
        ctx.stroke();

        ctx.restore();
        return;
      }

      // 3. SKALNÍ HORA DOLU (Základ, Cesta 1 Lvl 1-5, Cesta 2 Lvl 1-2, Cesta 3 Lvl 1-3)
      const isDragonMt = mp.path === 1 && mp.level >= 5;
      const isMint = mp.path === 1 && mp.level === 4;
      const isQuarry = mp.path === 1 && mp.level >= 3;

      // Dvanáctiúhelníkový skalní masiv hory
      const rockCol = isDragonMt ? '#4e342e' : '#607d8b';
      const rockHi = isDragonMt ? '#ffb300' : '#90a4ae';
      const rockDark = isDragonMt ? '#3e2723' : '#455a64';

      drawShape(ctx, c => polyPath(c, -2, 0, 26.5, 10, 0.15), rockDark, OUTLINE, 2.5, true, 3.5, 4);
      drawShape(ctx, c => polyPath(c, -3.5, -1.5, 22, 9, 0.3), rockCol, OUTLINE, 1.6, false);
      drawHighlight(ctx, c => polyPath(c, -6, -4, 14, 7, 0.2), rockHi);

      // Cesta 1 Lvl 3: Trpasličí kamenolom — Dřevěné vodní kolo nahoře a parní kladivo dole
      if (isQuarry && !isMint && !isDragonMt) {
        // Vodní koryto a lopatkové kolo nahoře (-Y)
        drawBox(ctx, -14, -27, 22, 6, 1.5, '#29b6f6', OUTLINE, 1.5, false);
        drawDisk(ctx, -3, -24, 6.5, '#6d4c41', OUTLINE, 1.8, true, '#a1887f');
        // Parní beranidlo / kladivo drtící rudu dole (+Y)
        drawBox(ctx, -10, 17, 16, 8, 2, '#37474f', OUTLINE, 1.8, true, '#78909c');
      }

      // Cesta 1 Lvl 4: Královská mincovna — Budova se zlatou střechou vestavěná do hory
      if (isMint) {
        drawBox(ctx, -19, -16, 26, 32, 3.5, '#ffb300', OUTLINE, 2.2, true, '#fff59d');
        ctx.strokeStyle = '#e65100';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-18, -8); ctx.lineTo(6, -8);
        ctx.moveTo(-18, 0); ctx.lineTo(6, 0);
        ctx.moveTo(-18, 8); ctx.lineTo(6, 8);
        ctx.stroke();
      }

      // Cesta 1 Lvl 5: Pokladnice dračí hory — Zlaté žíly, hromady zlata a drahokamy po svazích hory
      if (isDragonMt) {
        for (const gPos of [[-14, -12, '#ff1744'], [-16, 9, '#00e676'], [2, -16, '#00e5ff'], [0, 15, '#d500f9']]) {
          drawGem(ctx, gPos[0], gPos[1], 4.5, gPos[2], '#ffffff', 6);
        }
        drawDisk(ctx, -6, 2, 11, '#ffd740', OUTLINE, 1.8, false, '#ffff00');
      }

      // Cesta 2 Lvl 1–2: Dřevěná / ocelovými pásy pobitá pokladnice se zámkem a strážným vedle dolu
      if (u1 >= 1) {
        const isSteel = u1 >= 2;
        drawBox(ctx, -16, 15, 16, 11, 2, isSteel ? '#546e7a' : '#6d4c41', OUTLINE, 1.8, true, isSteel ? '#90a4ae' : '#8d6e63');
        // Visací zlatý zámek
        drawDisk(ctx, -8, 20.5, 2.5, '#ffd740', OUTLINE, 1.2, false);
        if (isSteel) {
          // Strážný s kopím vedle úschovny
          drawDisk(ctx, 4, 22, 4.2, '#cfd8dc', OUTLINE, 1.5, true, '#ffffff');
          drawBox(ctx, 7, 17, 2, 9, 0.5, '#8d6e63', OUTLINE, 1.1, false);
        }
      }

      // Cesta 3 Lvl 3: Kupecké tržiště — Barevné stany a dřevěné sudy kolem dolu
      if (mp.path === 3 && mp.level === 3) {
        drawBox(ctx, -23, -24, 15, 11, 2, '#d32f2f', OUTLINE, 1.7, true, '#ff8a80');
        drawBox(ctx, -23, 13, 15, 11, 2, '#1976d2', OUTLINE, 1.7, true, '#82b1ff');
        drawDisk(ctx, -6, -21, 3.8, '#8d6e63', OUTLINE, 1.4, true, '#bcaaa4');
      }

      // 4. Železné koleje a vchod do šachty vpravo (+X)
      if (u0 >= 1 || u2 >= 1 || mp.path === 0) {
        // Dřevěné pražce
        ctx.strokeStyle = '#4e342e';
        ctx.lineWidth = 2.2;
        for (let tx = 13; tx <= 29; tx += 4) {
          ctx.beginPath();
          ctx.moveTo(tx, -6.5);
          ctx.lineTo(tx, 6.5);
          ctx.stroke();
        }
        // Ocelové kolejnice
        ctx.strokeStyle = '#b0bec5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(10, -4.5); ctx.lineTo(31, -4.5);
        ctx.moveTo(10, 4.5); ctx.lineTo(31, 4.5);
        ctx.stroke();
      }

      // Temné ústí šachty s dubovým portálem (C1 Lvl 1+: vyztužené dubové trámy)
      const portalCol = isDragonMt ? '#ffb300' : (u0 >= 1 ? '#6d4c41' : '#4e342e');
      drawBox(ctx, 6, -11, 11, 22, 2.5, portalCol, OUTLINE, 2, true, isDragonMt ? '#fff59d' : '#8d6e63');
      drawBox(ctx, 9, -8, 8, 16, 2, '#161b1e', OUTLINE, 1.6, false);

      // Cesta 1 Lvl 2+: Velké třpytivé hroudy ryzího zlata u vchodu do dolu
      if (u0 >= 2) {
        drawDisk(ctx, 21, 11, 4.5, '#ffd740', OUTLINE, 1.5, true, '#ffff00');
        drawDisk(ctx, 26, 13, 3.4, '#ffb300', OUTLINE, 1.4, true, '#fff59d');
        drawDisk(ctx, 22, -11, 3.8, '#ffd740', OUTLINE, 1.4, true, '#ffff00');
      }

      // Cesta 3 Lvl 2+: Modré safíry a zelené smaragdy třpytící se u kolejí
      if (u2 >= 2) {
        drawGem(ctx, 18, -12, 3.6, '#00e5ff', '#ffffff', 6);
        drawGem(ctx, 17, 13, 3.6, '#00e676', '#b9f6ca', 6);
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // CESTA 1: Hlubší šachty -> Bohatá žíla -> Kamenolom -> Královská mincovna -> Pokladnice dračí hory
      if (mp.path === 1 && mp.level >= 3) {
        if (mp.level >= 5) {
          // Lvl 5: Monumentální zlatá trpasličí koruna s drahokamy na vrcholu Dračí hory
          drawShape(ctx, c => {
            c.moveTo(-11, 6);
            c.lineTo(-13, -8);
            c.lineTo(-6, -2);
            c.lineTo(0, -12);
            c.lineTo(6, -2);
            c.lineTo(13, -8);
            c.lineTo(11, 6);
            c.closePath();
          }, '#ffd740', OUTLINE, 2.2, true);
          drawHighlight(ctx, c => c.rect(-8, 1, 16, 3.5), '#ffff8d');
          drawGem(ctx, 0, 1, 3.2, '#ff1744', '#ffffff', 6);
          drawGem(ctx, -6, 2, 2.2, '#00e5ff', '#ffffff', 6);
          drawGem(ctx, 6, 2, 2.2, '#00e676', '#ffffff', 6);
        } else {
          // Lvl 3-4: Parní komín kamenolomu / Komín mincovny chrlící zlaté jiskry
          const isMint = mp.level >= 4;
          drawDisk(ctx, -3, 0, 8.5, isMint ? '#b71c1c' : '#37474f', OUTLINE, 2, true, isMint ? '#ef5350' : '#78909c');
          drawDisk(ctx, -3, 0, 5, '#212121', OUTLINE, 1.5, false);
          drawDisk(ctx, -3, 0, 3, '#ff6d00', null, 0, false, '#ffea00');

          if (isMint) {
            // Zlaté jiskry a mince stoupající z komína mincovny
            for (const sp of [[-11, -8], [5, -9], [4, 9], [-10, 8]]) {
              drawStarShape(ctx, sp[0], sp[1], 4.2, 1.8, 4, '#ffd740', OUTLINE, 1.1);
            }
          }
        }
      }

      // CESTA 2: Úrok -> Úschovna -> Královská banka -> Půjčka koruny -> Císařská klenotnice
      if (mp.path === 2 && mp.level >= 3) {
        if (mp.level >= 5) {
          // Lvl 5: Vznášející se zlaté královské žezlo s rubínem nad Císařskou klenotnicí
          drawHighlight(ctx, c => c.arc(-2, 0, 12, 0, TAU), 'rgba(255, 235, 59, 0.35)');
          drawBox(ctx, -14, -2.5, 24, 5, 2, '#ffd740', OUTLINE, 1.8, true, '#ffff8d');
          drawGem(ctx, 11, 0, 6.5, '#ff1744', '#ff8a80', 8);
          drawGem(ctx, -14, 0, 4, '#00e5ff', '#ffffff', 6);
        } else {
          // Lvl 3-4: Masivní kruhové železné/zlaté dveře trezoru s otočným kolem
          const isGoldVault = mp.level >= 4;
          drawDisk(ctx, -3, 0, 11, isGoldVault ? '#ffb300' : '#546e7a', OUTLINE, 2.2, true, isGoldVault ? '#fff59d' : '#90a4ae');
          drawDisk(ctx, -3, 0, 7.5, '#263238', OUTLINE, 1.6, false);
          // Paprsky kola trezoru
          ctx.strokeStyle = isGoldVault ? '#ffd740' : '#cfd8dc';
          ctx.lineWidth = 2.2;
          for (let i = 0; i < 4; i++) {
            const a = (i * PI) / 4;
            ctx.beginPath();
            ctx.moveTo(-3 + Math.cos(a) * -6.5, Math.sin(a) * -6.5);
            ctx.lineTo(-3 + Math.cos(a) * 6.5, Math.sin(a) * 6.5);
            ctx.stroke();
          }
          drawDisk(ctx, -3, 0, 3, isGoldVault ? '#ffd740' : '#cfd8dc', OUTLINE, 1.4, false);
        }
        ctx.restore();
        return;
      }

      // CESTA 3 LVL 5: Srdce obchodních cest — Fontána života a zlatá socha bohyně hojnosti uprostřed
      if (mp.path === 3 && mp.level >= 5) {
        drawDisk(ctx, -2, 0, 12, '#00e5ff', OUTLINE, 2, true, '#b2ebf2');
        drawDisk(ctx, -2, 0, 8, '#40c4ff', null, 0, false, '#e0f7fa');
        // Zlatá socha bohyně hojnosti s rohem hojnosti
        drawDisk(ctx, -2, 0, 5.2, '#ffd740', OUTLINE, 1.6, true, '#ffff00');
        drawStarShape(ctx, -2, 0, 8, 3, 4, '#fffde7', OUTLINE, 1.2);
      }

      // DŮLNÍ VOZÍK NA KOLEJÍCH VPRAVO (pro Základ, Cestu 1 a Cestu 3)
      if (mp.path !== 2) {
        const cartX = 22.5;
        // Kola vozíku
        drawBox(ctx, cartX - 5, -6.5, 3.5, 2, 0.5, '#263238', OUTLINE, 1.2, false);
        drawBox(ctx, cartX + 1.5, -6.5, 3.5, 2, 0.5, '#263238', OUTLINE, 1.2, false);
        drawBox(ctx, cartX - 5, 4.5, 3.5, 2, 0.5, '#263238', OUTLINE, 1.2, false);
        drawBox(ctx, cartX + 1.5, 4.5, 3.5, 2, 0.5, '#263238', OUTLINE, 1.2, false);

        // Korba vozíku
        drawBox(ctx, cartX - 6, -5, 12, 10, 2, '#455a64', OUTLINE, 1.8, true, '#78909c');

        // Náklad zlata ve vozíku
        if (u0 >= 2 || u2 >= 1 || mp.level >= 1) {
          drawDisk(ctx, cartX - 1.5, -1, 3.5, '#ffd740', OUTLINE, 1.2, false, '#ffff00');
          drawDisk(ctx, cartX + 2, 1.5, 3, '#ffb300', OUTLINE, 1.2, false, '#fff59d');
        }

        // Cesta 3 Lvl 2+: Drahokamy (safír a smaragd) ve vozíku
        if (u2 >= 2) {
          drawGem(ctx, cartX + 1.5, -1.5, 3, '#00e5ff', '#ffffff', 6);
          drawGem(ctx, cartX - 2, 2, 2.8, '#00e676', '#ffffff', 6);
        }

        // Cesta 3 Lvl 1+: Bílá větrná plachta na samojízdném vozíku
        if (u2 >= 1) {
          drawShape(ctx, c => {
            c.moveTo(cartX, -7.5);
            c.quadraticCurveTo(cartX + 6, 0, cartX, 7.5);
            c.quadraticCurveTo(cartX + 2.5, 0, cartX, -7.5);
            c.closePath();
          }, '#ffffff', OUTLINE, 1.5, true);
        }
      }

      ctx.restore();
    }
  };

  // ============================================================================
  // HRDINOVÉ (TDS.heroDrawers) — KOMPLETNĚ VYLEPŠENO (Úrovně 1, 3, 10, 20 + stavy)
  // ============================================================================
  TDS.heroDrawers = Object.assign(TDS.heroDrawers || {}, {

    // -------------------------------------------------------------------------
    // 1. KRÁLOVSKÝ LOVEC BEDŘICH (lovec_bedrich, poloměr 20 px)
    // -------------------------------------------------------------------------
    lovec_bedrich: function (ctx, lvl, s) {
      ctx.save();
      const state = s || {};
      const isLvl3 = lvl >= 3;
      const isLvl10 = lvl >= 10;
      const isLvl20 = lvl >= 20;

      // 1. Zlatá šampiónská aura na úrovni 20
      if (isLvl20) {
        drawDisk(ctx, 0, 0, 24, 'rgba(255, 215, 64, 0.28)', '#ffd740', 1.6, false);
        for (let i = 0; i < 8; i++) {
          const a = (i * PI) / 4;
          drawShape(ctx, c => {
            c.moveTo(Math.cos(a - 0.12) * 19, Math.sin(a - 0.12) * 19);
            c.lineTo(Math.cos(a) * 25.5, Math.sin(a) * 25.5);
            c.lineTo(Math.cos(a + 0.12) * 19, Math.sin(a + 0.12) * 19);
            c.closePath();
          }, 'rgba(255, 235, 59, 0.55)', null, 0, false);
        }
      }

      // 2. Hraničářský plášť se záhyby (vlaje dozadu na -X)
      const cloakCol = isLvl20 ? '#b71c1c' : (isLvl10 ? '#1b5e20' : '#2e7d32');
      const cloakHi = isLvl20 ? '#ef5350' : (isLvl10 ? '#43a047' : '#66bb6a');
      drawShape(ctx, c => {
        c.moveTo(2, -10.5);
        c.quadraticCurveTo(-9, -14, -17, -10.5);
        c.lineTo(-13.5, 0);
        c.lineTo(-17, 10.5);
        c.quadraticCurveTo(-9, 14, 2, 10.5);
        c.closePath();
      }, cloakCol, OUTLINE, 2, true);

      drawHighlight(ctx, c => {
        c.moveTo(1, -8.5);
        c.quadraticCurveTo(-7, -11, -14, -8);
        c.lineTo(-11, -1);
        c.lineTo(0, -2);
        c.closePath();
      }, cloakHi);

      if (isLvl10) {
        // Zlaté lemování pláště od Lvl 10
        ctx.strokeStyle = '#ffd740';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-16, -9.5);
        ctx.lineTo(-12.5, 0);
        ctx.lineTo(-16, 9.5);
        ctx.stroke();
      }

      // 3. Toulec se šípy / šipkami na zádech
      drawBox(ctx, -9, -11.5, 6.5, 4.5, 1.2, '#4e342e', OUTLINE, 1.5, false);
      ctx.fillStyle = isLvl20 ? '#00e5ff' : (isLvl10 ? '#ffd740' : '#ffffff');
      ctx.fillRect(-11.5, -11, 2.8, 1.4);
      ctx.fillRect(-11.5, -9, 2.8, 1.4);

      // 4. Tělo a nárameníky (Lvl 1: kůže, Lvl 3: vybíjená kůže, Lvl 10: smaragdově-zlatá zbroj, Lvl 20: zlatá dračí zbroj)
      const armorCol = isLvl20 ? '#ffb300' : (isLvl10 ? '#388e3c' : (isLvl3 ? '#6d4c41' : '#8d6e63'));
      const armorHi = isLvl20 ? '#fff59d' : (isLvl10 ? '#81c784' : '#a1887f');
      drawDisk(ctx, -1, 0, 9.2, armorCol, OUTLINE, 2, true, armorHi);

      if (isLvl3) {
        const padCol = isLvl20 ? '#ffd740' : (isLvl10 ? '#ffb300' : '#78909c');
        const padHi = isLvl20 ? '#ffffff' : '#ffe082';
        drawDisk(ctx, 0, -8.5, 4.2, padCol, OUTLINE, 1.6, false, padHi);
        drawDisk(ctx, 0, 8.5, 4.2, padCol, OUTLINE, 1.6, false, padHi);
      }

      // 5. Zbraň: Lvl 1–9 Lovecký luk, Lvl 10–19 Těžká kuše, Lvl 20 Mistrovský zlatý arbalest
      if (isLvl10) {
        const stockCol = isLvl20 ? '#37474f' : '#5d4037';
        const prodCol = isLvl20 ? '#ffd740' : '#cfd8dc';

        // Socha kuše
        drawBox(ctx, 4, -2.8, 19, 5.6, 1.5, stockCol, OUTLINE, 1.8, true);

        // Mohutné ocelové / zlaté lučiště
        drawShape(ctx, c => {
          c.moveTo(18, -16);
          c.quadraticCurveTo(25, 0, 18, 16);
          c.lineTo(14.5, 13.5);
          c.quadraticCurveTo(20.5, 0, 14.5, -13.5);
          c.closePath();
        }, prodCol, OUTLINE, 2, true);

        // Druhé předsazené lučiště na Lvl 20
        if (isLvl20) {
          drawShape(ctx, c => {
            c.moveTo(22, -11);
            c.quadraticCurveTo(27, 0, 22, 11);
            c.lineTo(19.5, 9);
            c.quadraticCurveTo(23.5, 0, 19.5, -9);
            c.closePath();
          }, '#ffffff', OUTLINE, 1.6, false);
        }

        // Tětiva kuše
        ctx.strokeStyle = '#eceff1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(16, -14.5);
        ctx.lineTo(7, 0);
        ctx.lineTo(16, 14.5);
        ctx.stroke();
      } else {
        // Lovecký luk (Lvl 3+ zesílený reflexní luk)
        const bowCol = isLvl3 ? '#5d4037' : '#8d6e63';
        drawShape(ctx, c => {
          c.moveTo(9, -14);
          c.quadraticCurveTo(20, 0, 9, 14);
          c.lineTo(6.5, 12);
          c.quadraticCurveTo(15.5, 0, 6.5, -12);
          c.closePath();
        }, bowCol, OUTLINE, 1.8, true);

        if (isLvl3) {
          drawBox(ctx, 12.5, -3.5, 3, 7, 1, '#ffb300', OUTLINE, 1.3, false);
        }

        ctx.strokeStyle = '#eceff1';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(7.5, -13);
        ctx.lineTo(3, 0);
        ctx.lineTo(7.5, 13);
        ctx.stroke();
      }

      // 6. Šíp / Průrazná střela (při s.crit obří rudozlatý průrazný výstřel s jiskrami)
      if (state.crit) {
        drawHighlight(ctx, c => c.ellipse(17, 0, 13, 5, 0, 0, TAU), 'rgba(255, 23, 68, 0.38)');
        drawBox(ctx, 4, -1.8, 22, 3.6, 1, '#ffea00', OUTLINE, 1.4, false);
        drawShape(ctx, c => {
          c.moveTo(22, -5.5);
          c.lineTo(32, 0);
          c.lineTo(22, 5.5);
          c.lineTo(24.5, 0);
          c.closePath();
        }, '#ff1744', OUTLINE, 1.6, true);
      } else {
        drawBox(ctx, 5, -1, 17, 2, 0.5, '#d7ccc8', OUTLINE, 1.2, false);
        drawShape(ctx, c => {
          c.moveTo(20, -3);
          c.lineTo(26, 0);
          c.lineTo(20, 3);
          c.closePath();
        }, isLvl10 ? '#ffd740' : '#cfd8dc', OUTLINE, 1.3, false);
      }

      // 7. Hlava, hraničářský klobouk s perem / zlatá koruna lovce králů
      drawDisk(ctx, 1.5, 0, 5.6, '#ffccbc', OUTLINE, 1.7, false);

      const hatCol = isLvl20 ? '#263238' : (isLvl10 ? '#1b5e20' : '#33691e');
      drawShape(ctx, c => {
        c.moveTo(5.5, -5.5);
        c.quadraticCurveTo(-5, -8, -10.5, 0);
        c.quadraticCurveTo(-5, 8, 5.5, 5.5);
        c.closePath();
      }, hatCol, OUTLINE, 1.8, true);

      if (isLvl3) {
        // Červené nebo zlaté sokolí pero za kloboukem
        drawShape(ctx, c => {
          c.moveTo(-2, -4.5);
          c.quadraticCurveTo(-9, -11, -14, -7);
          c.quadraticCurveTo(-8, -4, -2, -4.5);
          c.closePath();
        }, isLvl20 ? '#ffd740' : '#ff1744', OUTLINE, 1.3, false);
      }

      if (isLvl20) {
        // Zlatá čelenka lovce králů
        drawShape(ctx, c => {
          c.moveTo(2, -5);
          c.lineTo(6.5, -6);
          c.lineTo(4.5, 0);
          c.lineTo(6.5, 6);
          c.lineTo(2, 5);
          c.closePath();
        }, '#ffd740', OUTLINE, 1.4, false);
      }

      ctx.restore();
    },

    // -------------------------------------------------------------------------
    // 2. RUNOVÁ ČARODĚJKA RADKA (carodejka_radka, poloměr 18 px)
    // -------------------------------------------------------------------------
    carodejka_radka: function (ctx, lvl, s) {
      ctx.save();
      const state = s || {};
      const isLvl3 = lvl >= 3;
      const isLvl10 = lvl >= 10;
      const isLvl20 = lvl >= 20;

      // 1. Zlatofialová runová aura na úrovni 20
      if (isLvl20) {
        drawDisk(ctx, 0, 0, 22.5, 'rgba(224, 64, 251, 0.26)', '#ffd740', 1.8, false);
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, 19.5, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 2. Magický plášť a suknice
      const robeCol = isLvl20 ? '#212121' : (isLvl10 ? '#7b1fa2' : '#1565c0');
      const robeHi = isLvl20 ? '#455a64' : (isLvl10 ? '#ab47bc' : '#42a5f5');
      const trimCol = isLvl20 ? '#ffd740' : (isLvl10 ? '#ea80fc' : '#80d8ff');

      drawShape(ctx, c => {
        c.moveTo(2, -9.5);
        c.quadraticCurveTo(-8, -13, -14.5, -9);
        c.lineTo(-11.5, 0);
        c.lineTo(-14.5, 9);
        c.quadraticCurveTo(-8, 13, 2, 9.5);
        c.closePath();
      }, robeCol, OUTLINE, 2, true);

      drawHighlight(ctx, c => {
        c.moveTo(1, -7.5);
        c.quadraticCurveTo(-6, -10, -12, -6.5);
        c.lineTo(-9, 0);
        c.lineTo(0, -2);
        c.closePath();
      }, robeHi);

      // Runový lem pláště (od Lvl 3)
      if (isLvl3) {
        ctx.strokeStyle = trimCol;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-13.5, -8);
        ctx.lineTo(-10.5, 0);
        ctx.lineTo(-13.5, 8);
        ctx.stroke();
      }

      // Lvl 10+: Dva levitující runové kameny za rameny
      if (isLvl10) {
        const gemCol = isLvl20 ? '#ffd740' : '#ea80fc';
        drawGem(ctx, -10, -11.5, 3.2, gemCol, '#ffffff', 6);
        drawGem(ctx, -10, 11.5, 3.2, gemCol, '#ffffff', 6);
      }

      // 3. Levá ruka (dole na +Y): Runové zaklínadlo při s.casting nebo připravená jiskra
      if (state.casting) {
        drawDisk(ctx, 8, 9, 5.5, 'rgba(0, 229, 255, 0.45)', '#00e5ff', 1.4, false);
        drawGem(ctx, 8, 9, 3.2, '#ffff00', '#ffffff', 4);
      } else if (isLvl3) {
        drawDisk(ctx, 6.5, 8.5, 2.8, '#00e5ff', OUTLINE, 1.2, false, '#ffffff');
      }

      // 4. Pravá ruka (nahoře na -Y): Runová hůl
      const staffCol = isLvl20 ? '#ffd740' : (isLvl10 ? '#cfd8dc' : '#6d4c41');
      drawBox(ctx, 2, -10.5, 16, 3, 1.2, staffCol, OUTLINE, 1.6, true);

      // Hlavice hole a krystal
      if (isLvl10) {
        // Půlměsícová hlavice kolem krystalu
        drawShape(ctx, c => {
          c.arc(18, -9, 6, PI * 0.4, PI * 1.6);
        }, null, isLvl20 ? '#ffd740' : '#e0e0e0', 2.2, false);
      }

      const crysR = state.casting ? 6.8 : (isLvl10 ? 5.2 : 4.2);
      const crysCol = isLvl20 ? '#ffea00' : (isLvl10 ? '#e040fb' : '#00e5ff');
      drawGem(ctx, 19.5, -9, crysR, crysCol, '#ffffff', 6);

      // 5. Efekty sesílání řetězových blesků (s.casting)
      if (state.casting) {
        ctx.save();
        ctx.strokeStyle = isLvl20 ? '#ffff00' : '#80d8ff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        // Horní větev blesku
        ctx.moveTo(22, -9);
        ctx.lineTo(27, -15);
        ctx.lineTo(25, -18);
        ctx.lineTo(31, -21);
        // Střední a dolní větev blesku
        ctx.moveTo(23, -9);
        ctx.lineTo(29, -4);
        ctx.lineTo(26, 1);
        ctx.lineTo(32, 6);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Hlava, dlouhé ohnivě zrzavé vlasy a čelenka/diadém
      drawDisk(ctx, 2, 0, 5.5, '#ffccbc', OUTLINE, 1.7, false);

      // Bohaté zrzavé vlasy splývající dozadu
      drawShape(ctx, c => {
        c.moveTo(3, -5.5);
        c.quadraticCurveTo(-6, -9, -12, -5.5);
        c.lineTo(-9, 0);
        c.lineTo(-12, 5.5);
        c.quadraticCurveTo(-6, 9, 3, 5.5);
        c.arc(2, 0, 5.5, PI * 0.4, -PI * 0.4, true);
        c.closePath();
      }, '#ff6d00', OUTLINE, 1.7, true);

      drawHighlight(ctx, c => {
        c.ellipse(-3, -3.2, 4.5, 2, -0.2, 0, TAU);
      }, '#ffab40');

      // Čelenka / korunka s runovým drahokamem (od Lvl 3)
      if (isLvl3) {
        drawShape(ctx, c => {
          c.moveTo(3, -4.8);
          c.lineTo(7, 0);
          c.lineTo(3, 4.8);
        }, null, isLvl20 ? '#ffd740' : '#cfd8dc', 2.2, false);
        drawGem(ctx, 5.8, 0, 2.4, crysCol, '#ffffff', 4);
      }

      ctx.restore();
    },

    // -------------------------------------------------------------------------
    // 3. KRÁLOVSKÝ KRONIKÁŘ OSKAR (kronikar_oskar, poloměr 20 px)
    // -------------------------------------------------------------------------
    kronikar_oskar: function (ctx, lvl, s) {
      ctx.save();
      const state = s || {};
      const isLvl3 = lvl >= 3;
      const isLvl10 = lvl >= 10;
      const isLvl20 = lvl >= 20;

      // 1. Zlatobílá aura moudrosti na úrovni 20
      if (isLvl20) {
        drawDisk(ctx, 0, 0, 24, 'rgba(255, 249, 196, 0.35)', '#ffd740', 1.8, false);
        ctx.strokeStyle = '#ffca28';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 20.5, 0, TAU);
        ctx.stroke();
      }

      // 2. Učenecký plášť a štóla
      const robeCol = isLvl20 ? '#fff8e1' : (isLvl10 ? '#1b5e20' : '#bf360c');
      const robeHi = isLvl20 ? '#ffffff' : (isLvl10 ? '#43a047' : '#e64a19');
      const stoleCol = isLvl20 ? '#ffd740' : (isLvl10 ? '#ffca28' : '#d7ccc8');

      drawDisk(ctx, -1, 0, 10.5, robeCol, OUTLINE, 2, true, robeHi);

      // Učenecká štóla přes ramena
      drawShape(ctx, c => {
        c.arc(-1, 0, 10.5, -PI * 0.38, PI * 0.38);
        c.lineTo(-4, 6);
        c.lineTo(-4, -6);
        c.closePath();
      }, stoleCol, OUTLINE, 1.6, false);

      // Lvl 3+: Pouzdro se svitky a pečetěmi na zádech
      if (isLvl3) {
        drawBox(ctx, -13, -7, 5, 14, 2, '#5d4037', OUTLINE, 1.6, true, '#8d6e63');
        drawDisk(ctx, -10.5, -4, 2.2, '#fff9c4', OUTLINE, 1.1, false);
        drawDisk(ctx, -10.5, 4, 2.2, '#fff9c4', OUTLINE, 1.1, false);
        if (isLvl10) {
          // Červená královská pečeť na stuze
          drawDisk(ctx, -13, 0, 2.6, '#d50000', OUTLINE, 1.2, false, '#ff8a80');
        }
      }

      // 3. Velká otevřená Královská kronika v rukou před Oskarem (+X)
      const bookCov = isLvl20 ? '#ffb300' : (isLvl10 ? '#1565c0' : '#4e342e');
      drawBox(ctx, 6.5, -9.5, 11.5, 19, 2, bookCov, OUTLINE, 2, true, isLvl20 ? '#fff59d' : null);
      // Dvojstrana pergamenu
      drawBox(ctx, 8, -8, 8.8, 16, 1, '#fff9c4', OUTLINE, 1.3, false, '#ffffff');
      // Hřbet knihy uprostřed
      ctx.strokeStyle = '#8d6e63';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(16.8, 0);
      ctx.stroke();

      // Zlaté iluminace a runy na stránkách kroniky
      ctx.strokeStyle = isLvl10 ? '#d50000' : '#5d4037';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(10, -5); ctx.lineTo(15, -5);
      ctx.moveTo(10, -2.5); ctx.lineTo(14, -2.5);
      ctx.moveTo(10, 2.5); ctx.lineTo(15, 2.5);
      ctx.moveTo(10, 5); ctx.lineTo(14, 5);
      ctx.stroke();

      // 4. Brk v pravé ruce (nahoře na -Y): Lvl 1 bílý husí brk, Lvl 10+ zlaté fénixovo pero
      const quillCol = isLvl10 ? '#ffd740' : '#ffffff';
      drawShape(ctx, c => {
        c.moveTo(6, -10);
        c.quadraticCurveTo(13, -16, 19, -12);
        c.quadraticCurveTo(14, -9, 6, -10);
        c.closePath();
      }, quillCol, OUTLINE, 1.5, true);

      // 5. Efekty čtení ze svitků / kouzlení (s.casting nebo s.crit)
      if (state.casting || state.crit) {
        drawHighlight(ctx, c => c.arc(14, 0, 12, -PI * 0.45, PI * 0.45), 'rgba(255, 215, 64, 0.35)');
        // Tři vznášející se zlaté mince / magické pečetě před knihou
        for (const mPos of [[21, -6.5], [24, 0], [21, 6.5]]) {
          drawDisk(ctx, mPos[0], mPos[1], 3.2, '#ffd740', OUTLINE, 1.3, true, '#ffff00');
        }
        drawStarShape(ctx, 19, -11, 3.8, 1.5, 4, '#ffffff', OUTLINE, 1);
        drawStarShape(ctx, 19, 11, 3.8, 1.5, 4, '#ffffff', OUTLINE, 1);
      }

      // 6. Hlava, bílý plnovous mudrce, kulaté brýle a čapka/korunka
      drawDisk(ctx, 0.5, 0, 5.8, '#ffccbc', OUTLINE, 1.7, false);

      // Bílý vous vpředu kolem tváře
      drawShape(ctx, c => {
        c.arc(1, 0, 6.2, -PI * 0.4, PI * 0.4);
        c.lineTo(3, 0);
        c.closePath();
      }, '#eceff1', OUTLINE, 1.4, false);

      // Učenecký baret / čapka (na Lvl 20 se zlatým vavřínovým věncem)
      const capCol = isLvl20 ? '#ffb300' : (isLvl10 ? '#1b5e20' : '#b71c1c');
      drawDisk(ctx, -1.5, 0, 5.5, capCol, OUTLINE, 1.7, true, isLvl20 ? '#ffff8d' : null);

      // Kulaté učenecké brýle se zlatými obroučkami
      drawDisk(ctx, 4.2, -2.3, 2.2, '#e1f5fe', '#ffb300', 1.4, false, '#ffffff');
      drawDisk(ctx, 4.2, 2.3, 2.2, '#e1f5fe', '#ffb300', 1.4, false, '#ffffff');

      ctx.restore();
    }
  });
})();

// ─── Společné API věží a hrdinů (volá ho td-render.js) ─────────────────────
// Kreslíře dodávají části B a C (TDS.drawers, TDS.heroDrawers). Podstavec a
// věžička se předkreslí do cache podle úrovní; katapult (nabíjení), čepová věž
// (otáčení) a mrazivý mág se kreslí živě. TDS.cache a TDS._iconCache maže hra
// po ztrátě grafického kontextu.
(function () {
const TDS = window.TDS || (window.TDS = {});
TDS.cache = TDS.cache || {};
TDS._iconCache = TDS._iconCache || {};
function cached(key, size, draw) {
    let cvs = TDS.cache[key];
    if (!cvs) {
        cvs = document.createElement('canvas'); cvs.width = size; cvs.height = size;
        const ctx = cvs.getContext('2d'); ctx.translate(size / 2, size / 2); draw(ctx);
        TDS.cache[key] = cvs;
    }
    return cvs;
}
const LIVE = { oblehaci_katapult: 1, cepova_vez: 1, mrazivy_mag: 1 };
TDS.tower = function (ctx, id, x, y, r, ang, ts, up, s) {
    const drawer = TDS.drawers && TDS.drawers[id];
    if (!drawer) return;
    s = s || {};
    const size = Math.ceil(r * 4);
    const base = cached([id, 'base', up.join(), size].join('|'), size, c => drawer.base(c, up));
    ctx.save();
    if (s.buffed) { ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255, 64, 129, 0.3)'; ctx.fill(); }
    ctx.drawImage(base, x - size / 2, y - size / 2);
    ctx.translate(x, y);
    if (id === 'cepova_vez') ctx.rotate(ang + ts * ((up[1] >= 4 || up[2] >= 4) ? 0.005 : 0.002));
    else ctx.rotate(ang);
    if (LIVE[id]) drawer.turret(ctx, up, s);
    else ctx.drawImage(cached([id, 'turret', up.join(), s.mode || '', size].join('|'), size, c => drawer.turret(c, up, s)), -size / 2, -size / 2);
    if (s.beast) {   // proměna v běsa: pulzující růžová záře
        ctx.globalAlpha = 0.35 + Math.sin(ts * 0.012) * 0.15;
        ctx.fillStyle = '#e879f9';
        ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
    }
    if (s.firing > 0) {   // záblesk výstřelu před hlavní
        const d = id === 'orli_ostrostrelec' ? r + 15 : id === 'oblehaci_katapult' ? r + 5 : r;
        ctx.globalAlpha = s.firing;
        ctx.fillStyle = '#ffeb3b';
        ctx.beginPath(); ctx.arc(d, 0, 8 + s.firing * 4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
    }
    ctx.restore();
};
function icon(key, size, draw) {
    if (TDS._iconCache[key]) return TDS._iconCache[key];
    const cvs = document.createElement('canvas'); cvs.width = size; cvs.height = size;
    const ctx = cvs.getContext('2d');
    ctx.scale(size / 60, size / 60); ctx.translate(30, 30);   // věž/hrdina má poloměr kolem 20 → plocha 60×60
    draw(ctx);
    return (TDS._iconCache[key] = cvs);
}
TDS.towerIcon = function (id, size) {
    return icon(id + size, size, ctx => { const d = TDS.drawers && TDS.drawers[id]; if (d) { d.base(ctx, [0, 0, 0]); d.turret(ctx, [0, 0, 0], {}); } });
};
TDS.hero = function (ctx, id, x, y, r, ang, ts, lvl, s) {
    const draw = TDS.heroDrawers && TDS.heroDrawers[id];
    if (!draw) return;
    s = s || {};
    const size = Math.ceil(r * 4);
    const cvs = cached([id, 'hero', lvl, s.crit ? 1 : 0, s.casting ? 1 : 0, size].join('|'), size, c => draw(c, lvl, s));
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.drawImage(cvs, -size / 2, -size / 2); ctx.restore();
};
TDS.heroIcon = function (id, size) {
    return icon('h' + id + size, size, ctx => { const d = TDS.heroDrawers && TDS.heroDrawers[id]; if (d) d(ctx, 1, {}); });
};
})();

})();
/* ═══ td-sprites-d.js ═══ */
(function () {
/**
 * Obrana království - Kreslící knihovna (Část D: střely, efekty, zóny, spojenci, fénix) — vylepšené textury
 * Od Gemini; zabaleno do vlastního rozsahu s vlastními pomocnými funkcemi, aby nepřepsalo
 * TDS.getCache / TDS.drawPath / TDS.cache z částí A–C.
 */
(function () {
const TDS = window.TDS || (window.TDS = {});
const OUTLINE = '#111111', LINE_WIDTH = 2;
// Vlastní generátor náhody (stav nesdílí s ostatními částmi)
let mw = 123456789, mz = 987654321;
const seed = i => { mw = (123456789 + i) & 0xffffffff; mz = (987654321 - i) & 0xffffffff; };
const rand = () => { mz = (36969 * (mz & 65535) + (mz >> 16)) & 0xffffffff; mw = (18000 * (mw & 65535) + (mw >> 16)) & 0xffffffff; return (((mz << 16) + (mw & 65535)) >>> 0) / 4294967296; };
function roundRect(ctx, x, y, w, h, r) {
    if (w < 2 * r) r = w / 2;
    if (h < 2 * r) r = h / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
}
// Tvar se stínem vpravo dole a tmavým obrysem
function drawPath(ctx, pathFunc, fillStyle, strokeStyle = OUTLINE, lineWidth = LINE_WIDTH, hasShadow = true) {
    if (hasShadow) {
        ctx.save(); ctx.translate(2, 2.5); ctx.beginPath(); pathFunc(ctx);
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fill(); ctx.restore();
    }
    ctx.save(); ctx.beginPath(); pathFunc(ctx);
    if (fillStyle) { ctx.fillStyle = fillStyle; ctx.fill(); }
    if (strokeStyle && lineWidth > 0) { ctx.strokeStyle = strokeStyle; ctx.lineWidth = lineWidth; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
    ctx.restore();
}
// Odlesk (světlo shora zleva) bez obrysu a stínu
function drawHighlight(ctx, pathFunc, fillStyle = 'rgba(255,255,255,0.45)') {
    ctx.save(); ctx.beginPath(); pathFunc(ctx); ctx.fillStyle = fillStyle; ctx.fill(); ctx.restore();
}
const cacheD = new Map();
TDS.clearCacheD = () => cacheD.clear();
function getCacheD(id, size, drawFunc) {
    let cvs = cacheD.get(id);
    if (!cvs) {
        cvs = document.createElement('canvas'); cvs.width = size; cvs.height = size;
        const ctx = cvs.getContext('2d'); ctx.translate(size / 2, size / 2); drawFunc(ctx);
        cacheD.set(id, cvs);
    }
    return cvs;
}

// ==========================================
// STŘELY (Projectiles) - Vylepšené detailní textury
// ==========================================
TDS.projectileDrawers = {
    arrow: (ctx) => {
        // Křidélka (letky) s zářezy
        drawPath(ctx, c => {
            c.moveTo(-12, 0); c.lineTo(-15, -4); c.lineTo(-7, -4); c.lineTo(-5, 0);
            c.lineTo(-7, 4); c.lineTo(-15, 4); c.closePath();
        }, '#eceff1', OUTLINE, 1.5);
        drawHighlight(ctx, c => { c.moveTo(-13, -1); c.lineTo(-14, -3); c.lineTo(-8, -3); c.lineTo(-7, -1); c.closePath(); }, '#ffffff');
        // Dřevěné tělo šípu
        drawPath(ctx, c => { roundRect(c, -10, -1.5, 16, 3, 1); }, '#8d6e63', OUTLINE, 1.5);
        drawHighlight(ctx, c => { c.rect(-9, -1, 14, 1); }, '#bcaaa4');
        // Kovový hrot s odleskem
        drawPath(ctx, c => {
            c.moveTo(4, -4.5); c.lineTo(13, 0); c.lineTo(4, 4.5); c.lineTo(6, 0); c.closePath();
        }, '#b0bec5', OUTLINE, 1.8);
        drawHighlight(ctx, c => { c.moveTo(5.5, -2.5); c.lineTo(11, 0); c.lineTo(6.5, 0); c.closePath(); }, '#ffffff');
    },
    arrowCrit: (ctx) => {
        // Zlatá aura kolem šípu
        drawHighlight(ctx, c => {
            c.moveTo(-16, 0); c.lineTo(4, -8); c.lineTo(17, 0); c.lineTo(4, 8); c.closePath();
        }, 'rgba(255, 215, 64, 0.35)');
        // Zlaté letky
        drawPath(ctx, c => {
            c.moveTo(-12, 0); c.lineTo(-16, -5); c.lineTo(-7, -5); c.lineTo(-4, 0);
            c.lineTo(-7, 5); c.lineTo(-16, 5); c.closePath();
        }, '#ffab00', OUTLINE, 1.5);
        // Zářivé tělo
        drawPath(ctx, c => { roundRect(c, -10, -2, 16, 4, 1.5); }, '#ffd740', OUTLINE, 1.5);
        // Diamantový zlatobílý hrot
        drawPath(ctx, c => {
            c.moveTo(3, -6); c.lineTo(15, 0); c.lineTo(3, 6); c.lineTo(6, 0); c.closePath();
        }, '#ffff00', OUTLINE, 1.8);
        drawHighlight(ctx, c => { c.moveTo(5, -3); c.lineTo(13, 0); c.lineTo(7, 0); c.closePath(); }, '#ffffff');
    },
    ballista: (ctx) => {
        // Stabilizační křidélka
        drawPath(ctx, c => {
            c.moveTo(-16, -2); c.lineTo(-19, -7); c.lineTo(-10, -5); c.lineTo(-8, -2);
            c.moveTo(-16, 2); c.lineTo(-19, 7); c.lineTo(-10, 5); c.lineTo(-8, 2);
        }, '#546e7a', OUTLINE, 1.5);
        // Těžký dubový trám
        drawPath(ctx, c => { roundRect(c, -16, -3, 24, 6, 2); }, '#5d4037', OUTLINE, 2);
        drawHighlight(ctx, c => { c.rect(-14, -2, 20, 1.8); }, '#8d6e63');
        // Kovové obruče
        drawPath(ctx, c => { c.rect(-10, -3.2, 3, 6.4); c.rect(0, -3.2, 3, 6.4); }, '#78909c', OUTLINE, 1.2, false);
        // Masivní ocelový hrot
        drawPath(ctx, c => {
            c.moveTo(6, -7); c.lineTo(19, 0); c.lineTo(6, 7); c.lineTo(8, 0); c.closePath();
        }, '#cfd8dc', OUTLINE, 2);
        drawHighlight(ctx, c => { c.moveTo(7.5, -4.5); c.lineTo(16.5, 0); c.lineTo(8.5, 0); c.closePath(); }, '#ffffff');
    },
    spike: (ctx) => {
        // Kovaný železný hrot s fazetou
        drawPath(ctx, c => {
            c.moveTo(-9, 0); c.lineTo(-5, -5); c.lineTo(11, 0); c.lineTo(-5, 5); c.closePath();
        }, '#78909c', OUTLINE, 1.8);
        // Horní světlejší ploška
        drawHighlight(ctx, c => {
            c.moveTo(-7, 0); c.lineTo(-4.5, -3.5); c.lineTo(9, 0); c.closePath();
        }, '#cfd8dc');
        // Spodní tmavší ploška
        drawHighlight(ctx, c => {
            c.moveTo(-7, 0); c.lineTo(-4.5, 3.5); c.lineTo(9, 0); c.closePath();
        }, 'rgba(0,0,0,0.2)');
    },
    blade: (ctx) => {
        // Ozubený pilový kotouč
        drawPath(ctx, c => {
            for (let i = 0; i < 8; i++) {
                let a = (i * Math.PI) / 4;
                let a2 = a + 0.28;
                if (i === 0) c.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
                else c.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
                c.lineTo(Math.cos(a2) * 7.5, Math.sin(a2) * 7.5);
            }
            c.closePath();
        }, '#cfd8dc', OUTLINE, 2);
        // Kovový lesk na zubech
        drawHighlight(ctx, c => { c.arc(-2, -2, 7, 0, Math.PI * 2); }, 'rgba(255,255,255,0.5)');
        // Vnitřní mosazný prstenec a střed
        drawPath(ctx, c => { c.arc(0, 0, 5, 0, Math.PI * 2); }, '#ffb300', OUTLINE, 1.5, false);
        drawPath(ctx, c => { c.arc(0, 0, 2, 0, Math.PI * 2); }, '#263238', null, 0, false);
    },
    flame: (ctx) => {
        // Vnější rudý plamen
        drawPath(ctx, c => {
            c.moveTo(11, 0);
            c.quadraticCurveTo(2, -9, -10, -5);
            c.quadraticCurveTo(-5, 0, -12, 3);
            c.quadraticCurveTo(0, 10, 11, 0);
            c.closePath();
        }, '#ff3d00', OUTLINE, 1.5);
        // Oranžový střed
        drawHighlight(ctx, c => {
            c.moveTo(8, 0); c.quadraticCurveTo(1, -5, -6, -2); c.quadraticCurveTo(-2, 1, -6, 3); c.quadraticCurveTo(1, 5, 8, 0);
        }, '#ff9100');
        // Žlutobílé jádro
        drawHighlight(ctx, c => { c.arc(3, 0, 3, 0, Math.PI * 2); }, '#ffff8d');
    },
    iceball: (ctx) => {
        // Mrazivá aura
        drawHighlight(ctx, c => { c.arc(0, 0, 10, 0, Math.PI * 2); }, 'rgba(0, 229, 255, 0.25)');
        // Hrbolatá ledová koule
        drawPath(ctx, c => {
            for (let i = 0; i < 8; i++) {
                let a = (i / 8) * Math.PI * 2;
                let r = i % 2 === 0 ? 7.5 : 6.5;
                if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
                else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            c.closePath();
        }, '#4fc3f7', OUTLINE, 1.8);
        // Krystalický odlesk shora zleva
        drawHighlight(ctx, c => {
            c.moveTo(-4, -4); c.lineTo(1, -5); c.lineTo(-1, -1); c.lineTo(-5, 1); c.closePath();
        }, '#e1f5fe');
        drawHighlight(ctx, c => { c.arc(-2, -2, 1.8, 0, Math.PI * 2); }, '#ffffff');
    },
    icicle: (ctx) => {
        // Ostrý krystalický rampouch
        drawPath(ctx, c => {
            c.moveTo(-10, -5); c.lineTo(-6, -6); c.lineTo(13, 0); c.lineTo(-6, 6); c.lineTo(-10, 5); c.lineTo(-7, 0); c.closePath();
        }, '#29b6f6', OUTLINE, 1.8);
        // Horní ledová hrana
        drawHighlight(ctx, c => {
            c.moveTo(-7, 0); c.lineTo(-6, -4.5); c.lineTo(10, 0); c.closePath();
        }, '#b3e5fc');
        drawHighlight(ctx, c => {
            c.moveTo(-4, -1); c.lineTo(-3, -3); c.lineTo(5, -0.5); c.closePath();
        }, '#ffffff');
    },
    shard: (ctx) => {
        // Asymetrický ledový střep
        drawPath(ctx, c => {
            c.moveTo(9, 0); c.lineTo(1, -6); c.lineTo(-8, -3); c.lineTo(-5, 4); c.lineTo(2, 6); c.closePath();
        }, '#00e5ff', OUTLINE, 1.6);
        drawHighlight(ctx, c => {
            c.moveTo(7, 0); c.lineTo(1, -4.5); c.lineTo(-5, -2); c.lineTo(0, 1); c.closePath();
        }, '#e0f7fa');
    },
    barrel: (ctx) => {
        // Baculatý dřevěný soudek
        drawPath(ctx, c => {
            c.moveTo(-7, -7);
            c.quadraticCurveTo(0, -9, 7, -7);
            c.quadraticCurveTo(10, 0, 7, 7);
            c.quadraticCurveTo(0, 9, -7, 7);
            c.quadraticCurveTo(-10, 0, -7, -7);
            c.closePath();
        }, '#8d6e63', OUTLINE, 2);
        // Dřevěné plaňky (čáry)
        drawPath(ctx, c => {
            c.moveTo(-8, -2.5); c.lineTo(8, -2.5);
            c.moveTo(-8, 2.5); c.lineTo(8, 2.5);
        }, null, '#4e342e', 1.2, false);
        // Světlo shora zleva
        drawHighlight(ctx, c => {
            c.ellipse(-1, -4.5, 5, 1.5, 0, 0, Math.PI * 2);
        }, 'rgba(255,255,255,0.28)');
        // Železné obruče s nýty
        drawPath(ctx, c => {
            c.rect(-6, -7.5, 2.8, 15);
            c.rect(3.2, -7.5, 2.8, 15);
        }, '#78909c', OUTLINE, 1.5, false);
        // Doutnák a jiskra
        drawPath(ctx, c => {
            c.moveTo(0, 0); c.quadraticCurveTo(3, -6, 6, -9);
        }, null, '#d7ccc8', 2, false);
        drawPath(ctx, c => { c.arc(6, -9, 3.5, 0, Math.PI * 2); }, '#ff3d00', '#ffea00', 1.5, false);
        drawHighlight(ctx, c => { c.arc(6, -9, 1.5, 0, Math.PI * 2); }, '#ffffff');
    },
    harpoonBolt: (ctx) => {
        // Lano za harpunou
        drawPath(ctx, c => {
            c.moveTo(-18, 2); c.quadraticCurveTo(-15, -3, -12, 0);
        }, null, '#a1887f', 2, false);
        // Kovové tělo harpuny
        drawPath(ctx, c => { roundRect(c, -14, -2, 20, 4, 1.5); }, '#455a64', OUTLINE, 1.6);
        drawHighlight(ctx, c => { c.rect(-12, -1.2, 16, 1.2); }, '#90a4ae');
        // Zpětné háky harpuny
        drawPath(ctx, c => {
            c.moveTo(4, -2); c.lineTo(2, -7); c.lineTo(18, 0); c.lineTo(2, 7); c.lineTo(4, 2); c.closePath();
        }, '#cfd8dc', OUTLINE, 1.8);
        drawHighlight(ctx, c => {
            c.moveTo(4, -1); c.lineTo(3.5, -4.5); c.lineTo(15, 0); c.closePath();
        }, '#ffffff');
    },
    cannon: (ctx) => {
        // Těžká litinová dělová koule
        drawPath(ctx, c => { c.arc(0, 0, 8, 0, Math.PI * 2); }, '#263238', OUTLINE, 2);
        // Tmavší stín zespodu
        drawHighlight(ctx, c => {
            c.arc(1.5, 1.5, 6.5, 0, Math.PI * 2);
        }, 'rgba(0,0,0,0.35)');
        // Výrazný kovový odlesk vlevo nahoře
        drawHighlight(ctx, c => { c.arc(-2.5, -2.5, 3, 0, Math.PI * 2); }, 'rgba(255,255,255,0.45)');
        drawHighlight(ctx, c => { c.arc(-3, -3, 1.3, 0, Math.PI * 2); }, '#ffffff');
    },
    dart: (ctx) => {
        // Křidélka šipky
        drawPath(ctx, c => {
            c.moveTo(-10, 0); c.lineTo(-13, -4); c.lineTo(-6, -3); c.lineTo(-4, 0);
            c.lineTo(-6, 3); c.lineTo(-13, 4); c.closePath();
        }, '#26c6da', OUTLINE, 1.4);
        // Dřevěné tělo
        drawPath(ctx, c => { roundRect(c, -7, -1.5, 11, 3, 1); }, '#8d6e63', OUTLINE, 1.4);
        // Ostrá jehla
        drawPath(ctx, c => {
            c.moveTo(3, -3); c.lineTo(11, 0); c.lineTo(3, 3); c.closePath();
        }, '#eceff1', OUTLINE, 1.5);
    },
    dartSmall: (ctx) => {
        drawPath(ctx, c => {
            c.moveTo(-7, 0); c.lineTo(-9, -3); c.lineTo(-3, -2); c.lineTo(-3, 2); c.lineTo(-9, 3); c.closePath();
        }, '#ffca28', OUTLINE, 1.2);
        drawPath(ctx, c => {
            c.moveTo(-4, -1.8); c.lineTo(7, 0); c.lineTo(-4, 1.8); c.closePath();
        }, '#cfd8dc', OUTLINE, 1.4);
    },
    bolt: (ctx) => {
        // Fialová magická aura
        drawHighlight(ctx, c => { c.ellipse(0, 0, 13, 7, 0, 0, Math.PI * 2); }, 'rgba(171, 71, 188, 0.35)');
        // Klikatý energetický projektil
        drawPath(ctx, c => {
            c.moveTo(12, 0); c.lineTo(2, -6); c.lineTo(4, -2); c.lineTo(-10, -4);
            c.lineTo(-5, 0); c.lineTo(-10, 4); c.lineTo(4, 2); c.lineTo(2, 6); c.closePath();
        }, '#ab47bc', '#4a148c', 1.6);
        drawHighlight(ctx, c => {
            c.moveTo(9, 0); c.lineTo(3, -3); c.lineTo(-4, 0); c.lineTo(3, 3); c.closePath();
        }, '#f3e5f5');
    },
    boltTrue: (ctx) => {
        // Silná arkánní záře
        drawHighlight(ctx, c => { c.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2); }, 'rgba(234, 128, 252, 0.45)');
        drawPath(ctx, c => {
            c.moveTo(15, 0); c.lineTo(3, -8); c.lineTo(5, -3); c.lineTo(-13, -6);
            c.lineTo(-7, 0); c.lineTo(-13, 6); c.lineTo(5, 3); c.lineTo(3, 8); c.closePath();
        }, '#ea80fc', '#4a148c', 1.8);
        drawHighlight(ctx, c => {
            c.moveTo(12, 0); c.lineTo(4, -4); c.lineTo(-6, 0); c.lineTo(4, 4); c.closePath();
        }, '#ffffff');
    },
    phoenixFire: (ctx) => {
        //Střela ve tvaru ohnivého ptáka / křídel
        drawPath(ctx, c => {
            c.moveTo(14, 0);
            c.quadraticCurveTo(4, -4, -4, -13);
            c.quadraticCurveTo(-2, -4, -14, -5);
            c.lineTo(-8, 0);
            c.lineTo(-14, 5);
            c.quadraticCurveTo(-2, 4, -4, 13);
            c.quadraticCurveTo(4, 4, 14, 0);
            c.closePath();
        }, '#ff3d00', OUTLINE, 1.8);
        drawHighlight(ctx, c => {
            c.moveTo(10, 0); c.quadraticCurveTo(2, -3, -2, -8); c.lineTo(-5, 0); c.lineTo(-2, 8); c.quadraticCurveTo(2, 3, 10, 0);
        }, '#ffab00');
        drawHighlight(ctx, c => { c.arc(4, 0, 3.5, 0, Math.PI * 2); }, '#ffff8d');
    },
    fireball: (ctx) => {
        // Plamenný ohon s výstupky
        drawPath(ctx, c => {
            c.moveTo(5, -7);
            c.quadraticCurveTo(-4, -8, -14, -4);
            c.lineTo(-9, 0);
            c.lineTo(-15, 4);
            c.quadraticCurveTo(-4, 8, 5, 7);
            c.arc(5, 0, 7, Math.PI / 2, -Math.PI / 2, true);
            c.closePath();
        }, '#ff5722', OUTLINE, 1.8);
        // Vnitřní žhavé jádro
        drawHighlight(ctx, c => {
            c.moveTo(5, -4.5); c.lineTo(-8, 0); c.lineTo(5, 4.5); c.arc(5, 0, 4.5, Math.PI / 2, -Math.PI / 2, true);
        }, '#ffca28');
        drawHighlight(ctx, c => { c.arc(6, -1, 3, 0, Math.PI * 2); }, '#ffffff');
    },
    flask: (ctx) => {
        // Skleněná baňka
        drawPath(ctx, c => {
            c.moveTo(-2.5, -8); c.lineTo(2.5, -8); c.lineTo(2.5, -4);
            c.quadraticCurveTo(8, -1, 7, 5);
            c.quadraticCurveTo(6, 9, 0, 9);
            c.quadraticCurveTo(-6, 9, -7, 5);
            c.quadraticCurveTo(-8, -1, -2.5, -4);
            c.closePath();
        }, '#e0f7fa', OUTLINE, 1.8);
        // Zelená kyselina uvnitř s hladinou
        drawHighlight(ctx, c => {
            c.moveTo(-5.5, 1);
            c.quadraticCurveTo(0, 2.5, 5.5, 1);
            c.quadraticCurveTo(6.5, 5, 5.5, 6.5);
            c.quadraticCurveTo(0, 8, -5.5, 6.5);
            c.quadraticCurveTo(-6.5, 5, -5.5, 1);
            c.closePath();
        }, '#64dd17');
        // Bublinky v kyselině
        drawHighlight(ctx, c => {
            c.arc(-2, 5, 1.5, 0, Math.PI * 2);
            c.arc(2, 3.5, 1, 0, Math.PI * 2);
        }, '#ccff90');
        // Korková zátka
        drawPath(ctx, c => { roundRect(c, -3, -11, 6, 4, 1); }, '#8d6e63', OUTLINE, 1.5, false);
        // Odlesk na skle
        drawHighlight(ctx, c => {
            c.moveTo(-4.5, 0); c.quadraticCurveTo(-5.5, 3, -4, 6); c.lineTo(-2.5, 5); c.quadraticCurveTo(-3.5, 2.5, -3, 0); c.closePath();
        }, 'rgba(255,255,255,0.75)');
    },
    scroll: (ctx) => {
        // Zlaté koncovky svitku
        drawPath(ctx, c => {
            roundRect(c, -7, -8.5, 3, 17, 1);
            roundRect(c, 4, -8.5, 3, 17, 1);
        }, '#ffb300', OUTLINE, 1.5);
        // Pergamen
        drawPath(ctx, c => {
            roundRect(c, -8.5, -6.5, 17, 13, 2.5);
        }, '#fff8e1', OUTLINE, 1.8);
        drawHighlight(ctx, c => { c.rect(-7, -5, 14, 3); }, '#ffffff');
        // Červená stuha a vosková pečeť
        drawPath(ctx, c => { c.rect(-2, -6.8, 4, 13.6); }, '#d32f2f', OUTLINE, 1.4, false);
        drawPath(ctx, c => { c.arc(0, 0, 3.8, 0, Math.PI * 2); }, '#b71c1c', OUTLINE, 1.5, false);
        drawHighlight(ctx, c => { c.arc(-1, -1, 1.3, 0, Math.PI * 2); }, '#ef5350');
    }
};

TDS.projectile = function(ctx, kind, x, y, ang, ts) {
    if (!TDS.projectileDrawers[kind]) return;
    const cvs = getCacheD('proj_v2_' + kind, 48, TDS.projectileDrawers[kind]);
    
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    
    // Plynulá rotace u vybraných střel
    if (kind === 'blade') ctx.rotate(ts * 0.025);
    if (kind === 'barrel' || kind === 'flask' || kind === 'scroll') ctx.rotate(ts * 0.012);
    
    ctx.drawImage(cvs, -24, -24);
    ctx.restore();
};

// ==========================================
// EFEKTY (FX) - Bohaté vrstvené efekty a částice
// ==========================================
TDS.fx = function(ctx, kind, x, y, r, p, ts, o = {}) {
    ctx.save();
    ctx.translate(x, y);

    const fade = Math.max(0, Math.min(1, 1 - p));
    const size = Math.max(0.1, r * p);
    const seedVal = Math.floor(x * 13 + y * 37);

    switch(kind) {
        case 'boom':
        case 'boomFire':
        case 'boomGold': {
            const isFire = kind === 'boomFire';
            const isGold = kind === 'boomGold';
            const colOuter = isGold ? '#ff8f00' : (isFire ? '#d50000' : '#e64a19');
            const colMid = isGold ? '#ffc107' : (isFire ? '#ff6d00' : '#ff9800');
            const colCore = isGold ? '#ffff8d' : '#fff9c4';

            ctx.globalAlpha = fade;
            // Tlaková vlna
            ctx.strokeStyle = colMid;
            ctx.lineWidth = Math.max(1, 3 * fade);
            ctx.beginPath(); ctx.arc(0, 0, size * 1.15, 0, Math.PI * 2); ctx.stroke();

            // Obláčky kouře po obvodu
            seed(seedVal);
            ctx.fillStyle = isGold ? '#ffe082' : '#455a64';
            for (let i = 0; i < 6; i++) {
                let a = (i / 6) * Math.PI * 2 + p * 0.6;
                let dist = size * (0.75 + rand() * 0.25);
                let puffR = Math.max(0.5, r * 0.28 * fade);
                ctx.beginPath(); ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, puffR, 0, Math.PI * 2); ctx.fill();
            }

            // Hvězdicový výbuch s černým obrysem
            ctx.beginPath();
            const spikes = 10;
            for (let i = 0; i < spikes * 2; i++) {
                let a = (i / (spikes * 2)) * Math.PI * 2;
                let rad = (i % 2 === 0) ? size : size * 0.62;
                if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
                else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
            }
            ctx.closePath();
            ctx.fillStyle = colOuter;
            ctx.fill();
            ctx.strokeStyle = OUTLINE;
            ctx.lineWidth = 2 * fade;
            ctx.stroke();

            // Vnitřní žhavá vrstva
            ctx.fillStyle = colMid;
            ctx.beginPath(); ctx.arc(0, 0, size * 0.65, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = colCore;
            ctx.beginPath(); ctx.arc(-size * 0.1, -size * 0.1, size * 0.35, 0, Math.PI * 2); ctx.fill();
            break;
        }
        case 'boomSmall': {
            ctx.globalAlpha = fade;
            let sR = Math.max(0.5, 14 * (0.3 + p * 0.7));
            ctx.beginPath();
            for (let i = 0; i < 12; i++) {
                let a = (i / 12) * Math.PI * 2;
                let rad = (i % 2 === 0) ? sR : sR * 0.45;
                if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
                else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
            }
            ctx.closePath();
            ctx.fillStyle = '#ffca28';
            ctx.fill();
            ctx.strokeStyle = OUTLINE;
            ctx.lineWidth = 1.5 * fade;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(0, 0, sR * 0.4, 0, Math.PI * 2); ctx.fill();
            break;
        }
        case 'frost': {
            ctx.globalAlpha = fade;
            // Ledová hvězdice s krystaly
            ctx.beginPath();
            for (let i = 0; i < 12; i++) {
                let a = (i / 12) * Math.PI * 2;
                let rad = (i % 2 === 0) ? size * 1.1 : size * 0.45;
                if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
                else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
            }
            ctx.closePath();
            ctx.fillStyle = '#4fc3f7';
            ctx.fill();
            ctx.strokeStyle = OUTLINE;
            ctx.lineWidth = 1.8 * fade;
            ctx.stroke();

            ctx.fillStyle = '#e1f5fe';
            ctx.beginPath(); ctx.arc(0, 0, size * 0.45, 0, Math.PI * 2); ctx.fill();
            break;
        }
        case 'frostRing': {
            ctx.globalAlpha = fade;
            ctx.strokeStyle = OUTLINE;
            ctx.lineWidth = 6 * fade;
            ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.stroke();

            ctx.strokeStyle = '#00e5ff';
            ctx.lineWidth = 3.5 * fade;
            ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.stroke();

            // Drobné ledové hroty na prstenci
            for (let i = 0; i < 8; i++) {
                let a = (i / 8) * Math.PI * 2 + p * 0.5;
                let px = Math.cos(a) * size;
                let py = Math.sin(a) * size;
                ctx.fillStyle = '#e0f7fa';
                ctx.beginPath(); ctx.arc(px, py, 3 * fade, 0, Math.PI * 2); ctx.fill();
            }
            break;
        }
        case 'acid': {
            ctx.globalAlpha = fade;
            seed(seedVal);
            // Kyselinové cákance s obrysem
            for (let i = 0; i < 6; i++) {
                let a = rand() * Math.PI * 2;
                let d = rand() * size * 0.9;
                let sr = Math.max(1, (0.2 + rand() * 0.25) * r * fade);
                let bx = Math.cos(a) * d;
                let by = Math.sin(a) * d;
                ctx.fillStyle = '#76ff03';
                ctx.strokeStyle = OUTLINE;
                ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.arc(bx, by, sr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#ccff90';
                ctx.beginPath(); ctx.arc(bx - sr * 0.25, by - sr * 0.25, sr * 0.35, 0, Math.PI * 2); ctx.fill();
            }
            break;
        }
        case 'ring': {
            ctx.globalAlpha = fade;
            ctx.strokeStyle = '#dd2c00';
            ctx.lineWidth = 6 * fade;
            ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#ffab00';
            ctx.lineWidth = 3 * fade;
            ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.stroke();
            break;
        }
        case 'reveal': {
            ctx.globalAlpha = fade * 0.75;
            ctx.fillStyle = 'rgba(225, 190, 231, 0.35)';
            ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#ab47bc';
            ctx.lineWidth = 3 * fade;
            ctx.stroke();
            // Magické oko uprostřed
            let eyeS = Math.max(1, r * 0.35 * fade);
            ctx.fillStyle = '#fff9c4';
            ctx.beginPath();
            ctx.moveTo(-eyeS, 0);
            ctx.quadraticCurveTo(0, -eyeS * 0.8, eyeS, 0);
            ctx.quadraticCurveTo(0, eyeS * 0.8, -eyeS, 0);
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#8e24aa';
            ctx.beginPath(); ctx.arc(0, 0, eyeS * 0.35, 0, Math.PI * 2); ctx.fill();
            break;
        }
        case 'horn': {
            ctx.globalAlpha = fade;
            ctx.lineCap = 'round';
            for (let i = 0; i < 3; i++) {
                let rad = size * (0.55 + i * 0.22);
                ctx.strokeStyle = OUTLINE;
                ctx.lineWidth = (6 - i) * fade + 2;
                ctx.beginPath(); ctx.arc(0, 0, rad, -Math.PI / 3, Math.PI / 3); ctx.stroke();
                ctx.strokeStyle = i === 0 ? '#ffff00' : '#ffca28';
                ctx.lineWidth = (5 - i) * fade;
                ctx.beginPath(); ctx.arc(0, 0, rad, -Math.PI / 3, Math.PI / 3); ctx.stroke();
            }
            break;
        }
        case 'rune': {
            ctx.globalAlpha = fade;
            ctx.strokeStyle = '#ea80fc';
            ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, 0, size * 0.78, 0, Math.PI * 2); ctx.stroke();

            // Rotující šesticípý hexagram uvnitř
            ctx.save();
            ctx.rotate(p * Math.PI);
            for (let t = 0; t < 2; t++) {
                ctx.rotate(Math.PI / 3);
                ctx.beginPath();
                for (let i = 0; i < 3; i++) {
                    let a = (i / 3) * Math.PI * 2;
                    let rx = Math.cos(a) * size * 0.78;
                    let ry = Math.sin(a) * size * 0.78;
                    if (i === 0) ctx.moveTo(rx, ry);
                    else ctx.lineTo(rx, ry);
                }
                ctx.closePath();
                ctx.stroke();
            }
            ctx.restore();
            break;
        }
        case 'tracer':
        case 'beam':
        case 'missile': {
            if (o.tx !== undefined && o.ty !== undefined) {
                let dx = o.tx - x;
                let dy = o.ty - y;
                ctx.globalAlpha = fade;
                ctx.lineCap = 'round';
                if (kind === 'tracer') {
                    // Kouřová a zlatá stopa výstřelu
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
                    ctx.lineWidth = 5 * fade;
                    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx, dy); ctx.stroke();
                    ctx.strokeStyle = '#ffd740';
                    ctx.lineWidth = 2 * fade;
                    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx, dy); ctx.stroke();
                    // Záblesk na hlavni
                    ctx.fillStyle = '#ffab00';
                    ctx.beginPath(); ctx.arc(0, 0, 6 * fade, 0, Math.PI * 2); ctx.fill();
                } else if (kind === 'beam') {
                    let bw = (r || 5) * fade;
                    ctx.strokeStyle = '#00b0ff';
                    ctx.lineWidth = bw * 2.2;
                    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx, dy); ctx.stroke();
                    ctx.strokeStyle = '#e1f5fe';
                    ctx.lineWidth = bw * 0.9;
                    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx, dy); ctx.stroke();
                } else if (kind === 'missile') {
                    let startF = Math.max(0, p - 0.25);
                    let hx = dx * p;
                    let hy = dy * p;
                    // Kouřová stopa za raketou
                    ctx.strokeStyle = 'rgba(255, 152, 0, 0.6)';
                    ctx.lineWidth = 4;
                    ctx.beginPath(); ctx.moveTo(dx * startF, dy * startF); ctx.lineTo(hx, hy); ctx.stroke();
                    // Hlavice střely
                    ctx.save();
                    ctx.translate(hx, hy);
                    ctx.rotate(Math.atan2(dy, dx));
                    drawPath(ctx, c => {
                        c.moveTo(8, 0); c.lineTo(-5, -4); c.lineTo(-3, 0); c.lineTo(-5, 4); c.closePath();
                    }, '#ff1744', OUTLINE, 1.5, false);
                    ctx.restore();
                }
            }
            break;
        }
        case 'zap': {
            if (o.tx !== undefined && o.ty !== undefined) {
                let dx = o.tx - x;
                let dy = o.ty - y;
                let dist = Math.hypot(dx, dy);
                let steps = Math.max(3, Math.floor(dist / 12));
                
                ctx.globalAlpha = fade;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                
                // Vnější fialová záře a vnitřní bílý blesk
                for (let pass = 0; pass < 2; pass++) {
                    seed(Math.floor(ts / 45) + seedVal);
                    ctx.strokeStyle = pass === 0 ? '#aa00ff' : '#ffffff';
                    ctx.lineWidth = pass === 0 ? 5 * fade : 2 * fade;
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    for (let i = 1; i < steps; i++) {
                        let f = i / steps;
                        let nx = dx * f + (rand() - 0.5) * 22;
                        let ny = dy * f + (rand() - 0.5) * 22;
                        ctx.lineTo(nx, ny);
                    }
                    ctx.lineTo(dx, dy);
                    ctx.stroke();
                }
            }
            break;
        }
        case 'meteor': {
            if (o.tx !== undefined && o.ty !== undefined) {
                let tx = o.tx - x;
                let ty = o.ty - y;
                // Varovný stín na zemi v místě dopadu
                ctx.fillStyle = 'rgba(0,0,0,0.35)';
                ctx.beginPath(); ctx.ellipse(tx, ty, r * (0.4 + p * 0.8), r * (0.25 + p * 0.5), 0, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#ff3d00';
                ctx.lineWidth = 1.5;
                ctx.stroke();

                // Samotný padající meteorit
                let curX = tx * p - (1 - p) * 90;
                let curY = ty - (1 - p) * 260;
                ctx.translate(curX, curY);
                ctx.rotate(Math.atan2(260, 90));

                // Plamenný ohon
                drawPath(ctx, c => {
                    c.moveTo(0, -r * 0.9);
                    c.lineTo(-r * 3.8, -r * 0.3);
                    c.lineTo(-r * 2.5, 0);
                    c.lineTo(-r * 4.2, r * 0.4);
                    c.lineTo(0, r * 0.9);
                    c.closePath();
                }, '#ff6d00', OUTLINE, 1.5, false);
                drawHighlight(ctx, c => {
                    c.moveTo(0, -r * 0.5); c.lineTo(-r * 2.2, 0); c.lineTo(0, r * 0.5); c.closePath();
                }, '#ffea00');

                // Čedičová skála s lávovými puklinami
                drawPath(ctx, c => {
                    for (let i = 0; i < 7; i++) {
                        let a = (i / 7) * Math.PI * 2;
                        let rad = r * (i % 2 === 0 ? 1.05 : 0.85);
                        if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
                        else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
                    }
                    c.closePath();
                }, '#3e2723', OUTLINE, 2, false);
                drawHighlight(ctx, c => { c.arc(-r * 0.2, -r * 0.2, r * 0.4, 0, Math.PI * 2); }, '#ff3d00');
            }
            break;
        }
        case 'splat':
        case 'bossdie': {
            ctx.globalAlpha = fade;
            const col = o.col || '#7cb342';
            const blobs = kind === 'bossdie' ? 14 : 7;
            seed(seedVal);
            for (let i = 0; i < blobs; i++) {
                let a = (i / blobs) * Math.PI * 2 + rand() * 0.5;
                let d = (0.2 + rand() * 0.8) * size * (kind === 'bossdie' ? 1.8 : 1.1);
                let sr = Math.max(1.2, (0.2 + rand() * 0.35) * r * fade);
                let bx = Math.cos(a) * d;
                let by = Math.sin(a) * d;
                drawPath(ctx, c => { c.arc(bx, by, sr, 0, Math.PI * 2); }, col, OUTLINE, 1.5, false);
                drawHighlight(ctx, c => { c.arc(bx - sr * 0.28, by - sr * 0.28, sr * 0.32, 0, Math.PI * 2); }, 'rgba(255,255,255,0.55)');
            }
            break;
        }
        case 'sealbreak': {
            ctx.globalAlpha = fade;
            // Rozpadající se úlomky zlaté runové pečeti
            for (let i = 0; i < 6; i++) {
                let a = (i / 6) * Math.PI * 2 + p * 0.4;
                let dist = size * 0.9;
                ctx.save();
                ctx.translate(Math.cos(a) * dist, Math.sin(a) * dist);
                ctx.rotate(a + p * 2);
                drawPath(ctx, c => {
                    c.moveTo(-5 * fade, -4 * fade); c.lineTo(6 * fade, 0); c.lineTo(-3 * fade, 5 * fade); c.closePath();
                }, '#ffd740', OUTLINE, 1.5, false);
                ctx.restore();
            }
            break;
        }
        case 'upgrade':
        case 'levelup': {
            ctx.globalAlpha = fade;
            seed(seedVal);
            let count = kind === 'levelup' ? 10 : 6;
            for (let i = 0; i < count; i++) {
                let a = (i / count) * Math.PI * 2;
                let d = p * r * (0.6 + rand() * 0.6);
                let sx = Math.cos(a) * d;
                let sy = Math.sin(a) * d - p * 24;
                let sr = (kind === 'levelup' ? 5 : 3.8) * fade;
                // Čtyřcípá hvězdička
                drawPath(ctx, c => {
                    c.moveTo(sx, sy - sr);
                    c.quadraticCurveTo(sx, sy, sx + sr, sy);
                    c.quadraticCurveTo(sx, sy, sx, sy + sr);
                    c.quadraticCurveTo(sx, sy, sx - sr, sy);
                    c.quadraticCurveTo(sx, sy, sx, sy - sr);
                    c.closePath();
                }, '#ffff00', '#ff6f00', 1, false);
            }
            break;
        }
        case 'place':
        case 'sell': {
            ctx.globalAlpha = fade;
            const isSell = kind === 'sell';
            seed(seedVal);
            for (let i = 0; i < 9; i++) {
                let a = (i / 9) * Math.PI * 2 + rand() * 0.4;
                let d = (0.3 + p * 0.7) * r;
                let pr = Math.max(1, (5 + rand() * 4) * fade);
                let px = Math.cos(a) * d;
                let py = Math.sin(a) * d;
                drawPath(ctx, c => { c.arc(px, py, pr, 0, Math.PI * 2); }, isSell ? '#ffe082' : '#eceff1', OUTLINE, 1.4, false);
                drawHighlight(ctx, c => { c.arc(px - pr * 0.25, py - pr * 0.25, pr * 0.35, 0, Math.PI * 2); }, '#ffffff');
            }
            break;
        }
        case 'gold':
        case 'goldSplash': {
            ctx.globalAlpha = fade;
            seed(seedVal);
            let coins = kind === 'goldSplash' ? 6 : 1;
            for (let i = 0; i < coins; i++) {
                let px = 0;
                let py = -p * 32;
                if (kind === 'goldSplash') {
                    let a = (i / coins) * Math.PI * 2 + rand() * 0.4;
                    px = Math.cos(a) * p * 26;
                    py = Math.sin(a) * p * 18 - Math.sin(p * Math.PI) * 24;
                }
                drawPath(ctx, c => { c.arc(px, py, 5.5, 0, Math.PI * 2); }, '#ffd740', OUTLINE, 1.5, false);
                drawPath(ctx, c => { c.arc(px, py, 3.2, 0, Math.PI * 2); }, null, '#ff8f00', 1, false);
                drawHighlight(ctx, c => { c.arc(px - 1.5, py - 1.5, 1.5, 0, Math.PI * 2); }, '#ffffff');
            }
            break;
        }
        case 'blade': {
            // Efekt seknutí čepelí
            ctx.globalAlpha = fade;
            TDS.projectile(ctx, 'blade', 0, 0, p * Math.PI * 4, ts);
            break;
        }
        case 'trap': {
            ctx.globalAlpha = fade;
            let jawOffset = (1 - Math.min(1, p * 2.5)) * 8;
            // Horní a spodní ozubená čelist železné pasti
            for (let dir of [-1, 1]) {
                ctx.save();
                ctx.translate(0, dir * jawOffset);
                drawPath(ctx, c => {
                    c.arc(0, 0, 14, dir === -1 ? Math.PI : 0, dir === -1 ? 0 : Math.PI);
                    for (let t = -10; t <= 10; t += 5) {
                        c.lineTo(t, -dir * 4);
                        c.lineTo(t - 2.5, 0);
                    }
                    c.closePath();
                }, '#78909c', OUTLINE, 1.8, false);
                ctx.restore();
            }
            break;
        }
        case 'shrink': {
            ctx.globalAlpha = fade;
            let sRad = Math.max(1, r * (1 - p));
            ctx.strokeStyle = '#d500f9';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(0, 0, sRad, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#00e5ff';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(0, 0, sRad * 0.65, 0, Math.PI * 2); ctx.stroke();
            break;
        }
        case 'potion': {
            if (o.tx !== undefined && o.ty !== undefined) {
                let dx = o.tx - x;
                let dy = o.ty - y;
                let arch = Math.sin(p * Math.PI) * 45;
                // Stín baňky na zemi
                ctx.fillStyle = 'rgba(0,0,0,0.22)';
                ctx.beginPath(); ctx.ellipse(dx * p, dy * p, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
                // Letící baňka po oblouku
                ctx.translate(dx * p, dy * p - arch);
                TDS.projectile(ctx, 'flask', 0, 0, p * Math.PI * 4, ts);
            }
            break;
        }
        case 'regrow': {
            ctx.globalAlpha = fade;
            let sy = -p * 18;
            let sr = Math.max(2, r * 0.45 * fade);
            // Zelený léčivý kříž / krystal
            drawPath(ctx, c => {
                roundRect(c, -sr * 0.35, sy - sr, sr * 0.7, sr * 2, 2);
                roundRect(c, -sr, sy - sr * 0.35, sr * 2, sr * 0.7, 2);
            }, '#64dd17', OUTLINE, 1.6, false);
            drawHighlight(ctx, c => { c.arc(-sr * 0.15, sy - sr * 0.4, sr * 0.25, 0, Math.PI * 2); }, '#ccff90');
            break;
        }
        case 'flame': {
            ctx.globalAlpha = fade;
            ctx.rotate(o.ang || 0);
            // Vrstvený kužel plamenů
            drawPath(ctx, c => {
                c.moveTo(0, 0);
                c.lineTo(size, -size * 0.48);
                c.arc(size, 0, size * 0.48, -Math.PI / 2, Math.PI / 2);
                c.closePath();
            }, '#ff3d00', OUTLINE, 1.8, false);
            drawHighlight(ctx, c => {
                c.moveTo(2, 0);
                c.lineTo(size * 0.75, -size * 0.3);
                c.arc(size * 0.75, 0, size * 0.3, -Math.PI / 2, Math.PI / 2);
                c.closePath();
            }, '#ffab00');
            drawHighlight(ctx, c => {
                c.arc(size * 0.4, 0, size * 0.18, 0, Math.PI * 2);
            }, '#ffff8d');
            break;
        }
        case 'leak': {
            ctx.globalAlpha = fade * 0.85;
            // Výstražný rudý pulz a lebka
            ctx.fillStyle = 'rgba(211, 47, 47, 0.35)';
            ctx.beginPath(); ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#d50000';
            ctx.lineWidth = 3 * fade;
            ctx.stroke();

            drawPath(ctx, c => {
                c.arc(0, -3, 9, Math.PI, 0, false);
                c.lineTo(7, 5); c.lineTo(4, 5); c.lineTo(4, 9);
                c.lineTo(-4, 9); c.lineTo(-4, 5); c.lineTo(-7, 5); c.closePath();
            }, '#ffebee', OUTLINE, 1.8, false);
            ctx.fillStyle = '#d50000';
            ctx.beginPath(); ctx.arc(-3.5, -2, 2.2, 0, Math.PI * 2); ctx.arc(3.5, -2, 2.2, 0, Math.PI * 2); ctx.fill();
            break;
        }
    }
    
    ctx.restore();
};

// ==========================================
// ZÓNY (Zones) - Vylepšené plošné efekty na cestě
// ==========================================
TDS.zone = function(ctx, kind, x, y, r, ts, fade) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = Math.max(0, Math.min(1, fade));

    if (kind === 'fire') {
        // Spálená žhnoucí země s lávovým okrajem
        drawPath(ctx, c => { c.ellipse(0, 0, r, r * 0.82, 0, 0, Math.PI * 2); }, '#3e2723', '#dd2c00', 2.5, false);
        drawHighlight(ctx, c => { c.ellipse(0, 0, r * 0.78, r * 0.62, 0, 0, Math.PI * 2); }, 'rgba(255, 87, 34, 0.55)');

        // Tančící plamínky uvnitř zóny
        seed(Math.floor(x + y));
        for (let i = 0; i < 9; i++) {
            let a = (i / 9) * Math.PI * 2 + ts * 0.0015 * (i % 2 === 0 ? 1 : -1);
            let dist = (0.2 + rand() * 0.55) * r;
            let fx = Math.cos(a) * dist;
            let fy = Math.sin(a) * dist * 0.8;
            let fh = 8 + Math.sin(ts * 0.008 + i * 2) * 4;

            drawPath(ctx, c => {
                c.moveTo(fx - 5, fy);
                c.quadraticCurveTo(fx - 5, fy - fh, fx, fy - fh * 1.4);
                c.quadraticCurveTo(fx + 5, fy - fh, fx + 5, fy);
                c.closePath();
            }, '#ff6d00', OUTLINE, 1.4, false);
            drawHighlight(ctx, c => {
                c.moveTo(fx - 2.5, fy); c.lineTo(fx, fy - fh * 0.9); c.lineTo(fx + 2.5, fy); c.closePath();
            }, '#ffff00');
        }
    } else if (kind === 'acid') {
        // Organická kyselinová louže s tmavým obrysem
        seed(Math.floor(x * 7 + y * 13));
        drawPath(ctx, c => {
            for (let i = 0; i < 12; i++) {
                let a = (i / 12) * Math.PI * 2;
                let rad = r * (0.85 + Math.sin(i * 3) * 0.12);
                let px = Math.cos(a) * rad;
                let py = Math.sin(a) * rad * 0.85;
                if (i === 0) c.moveTo(px, py);
                else c.quadraticCurveTo(Math.cos(a - 0.25) * r, Math.sin(a - 0.25) * r * 0.85, px, py);
            }
            c.closePath();
        }, '#64dd17', OUTLINE, 2, true);

        // Světlejší střed louže
        drawHighlight(ctx, c => { c.ellipse(-r * 0.1, -r * 0.1, r * 0.65, r * 0.5, 0, 0, Math.PI * 2); }, '#b2ff59');

        // Animované praskající bubliny
        for (let i = 0; i < 6; i++) {
            let bx = (rand() - 0.5) * r * 1.1;
            let by = (rand() - 0.5) * r * 0.9;
            let pulse = (Math.sin(ts * 0.005 + i * 1.7) + 1) * 0.5;
            let br = 2 + pulse * 4.5;
            drawPath(ctx, c => { c.arc(bx, by, br, 0, Math.PI * 2); }, '#76ff03', OUTLINE, 1.4, false);
            drawHighlight(ctx, c => { c.arc(bx - br * 0.3, by - br * 0.3, br * 0.35, 0, Math.PI * 2); }, '#ffffff');
        }
    } else if (kind === 'storm') {
        // Vířící bouře živlů
        drawPath(ctx, c => { c.arc(0, 0, r, 0, Math.PI * 2); }, 'rgba(41, 182, 246, 0.35)', '#0288d1', 2, false);
        
        ctx.save();
        ctx.rotate(ts * 0.003);
        for (let i = 0; i < 4; i++) {
            ctx.rotate(Math.PI / 2);
            ctx.strokeStyle = i % 2 === 0 ? '#e1f5fe' : '#80d8ff';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.72, 0, Math.PI * 0.65);
            ctx.stroke();
        }
        ctx.restore();

        // Drobné elektrické výboje uvnitř bouře
        seed(Math.floor(ts / 80));
        ctx.strokeStyle = '#ffff8d';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        let sx = (rand() - 0.5) * r * 0.8;
        let sy = (rand() - 0.5) * r * 0.8;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (rand() - 0.5) * 18, sy + (rand() - 0.5) * 18);
        ctx.lineTo(sx + (rand() - 0.5) * 28, sy + (rand() - 0.5) * 28);
        ctx.stroke();
    }

    ctx.restore();
};

// ==========================================
// SPOJENCI (Allies) - Detailní kostlivec a kostěný drak
// ==========================================
TDS.ally = function(ctx, big, x, y, ang, ts) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);

    const step = Math.sin(ts * 0.01) * 3.5;

    if (big) {
        // --- KOSTĚNÝ DRAK ---
        const wingAng = Math.sin(ts * 0.007) * 0.38;

        // Křídla s kostěnými prsty a potrhanou blánou
        for (let dir of [-1, 1]) {
            ctx.save();
            ctx.scale(1, dir);
            ctx.translate(2, 7);
            ctx.rotate(wingAng);
            // Tmavá blána křídla
            drawPath(ctx, c => {
                c.moveTo(0, 0);
                c.lineTo(-6, 28);
                c.quadraticCurveTo(-12, 20, -18, 22);
                c.quadraticCurveTo(-14, 12, -12, 2);
                c.closePath();
            }, 'rgba(55, 71, 79, 0.85)', OUTLINE, 1.8, true);
            // Kostěné žebroví křídla
            drawPath(ctx, c => {
                c.moveTo(0, 0); c.lineTo(-6, 28);
                c.moveTo(-2, 8); c.lineTo(-18, 22);
            }, null, '#eceff1', 2.5, false);
            ctx.restore();
        }

        // Ocas a páteř složená z jednotlivých obratlů
        for (let i = -22; i <= 10; i += 5) {
            let sway = Math.sin(ts * 0.008 + i * 0.2) * (i < 0 ? 2.5 : 0.5);
            let w = i < -10 ? 3 : 4.5;
            // Žebra u hrudníku
            if (i >= -6 && i <= 6) {
                drawPath(ctx, c => {
                    c.moveTo(i, sway - 9); c.quadraticCurveTo(i + 2, sway, i, sway + 9);
                }, null, '#cfd8dc', 2.2, false);
            }
            drawPath(ctx, c => {
                roundRect(c, i - 2, sway - w / 2, 4, w, 1.5);
            }, '#f5f5f5', OUTLINE, 1.5, true);
        }

        // Rohatá dračí lebka
        drawPath(ctx, c => {
            // Rohy dozadu
            c.moveTo(12, -6); c.quadraticCurveTo(4, -14, -2, -12); c.quadraticCurveTo(6, -8, 10, -4);
            c.moveTo(12, 6); c.quadraticCurveTo(4, 14, -2, 12); c.quadraticCurveTo(6, 8, 10, 4);
        }, '#cfd8dc', OUTLINE, 1.8, true);

        drawPath(ctx, c => {
            c.moveTo(10, -7);
            c.lineTo(18, -6);
            c.lineTo(28, -3);
            c.lineTo(30, 0);
            c.lineTo(28, 3);
            c.lineTo(18, 6);
            c.lineTo(10, 7);
            c.closePath();
        }, '#f5f5f5', OUTLINE, 2, true);
        drawHighlight(ctx, c => { c.ellipse(16, -2, 5, 2.5, 0, 0, Math.PI * 2); }, '#ffffff');

        // Planoucí rudé oči
        ctx.fillStyle = '#ff1744';
        ctx.beginPath(); ctx.arc(19, -3, 2.2, 0, Math.PI * 2); ctx.arc(19, 3, 2.2, 0, Math.PI * 2); ctx.fill();
    } else {
        // --- PŘÁTELSKÝ KOSTLIVEC BOJOVNÍK ---
        // Pravá ruka s mečem
        ctx.save();
        ctx.translate(2, 6);
        ctx.rotate(step * 0.08);
        // Kost paže
        drawPath(ctx, c => { c.moveTo(0, 0); c.lineTo(8, 2); }, null, '#e0e0e0', 3, true);
        // Čepel meče
        drawPath(ctx, c => {
            c.moveTo(8, 0); c.lineTo(21, -1); c.lineTo(24, 1.5); c.lineTo(21, 4); c.lineTo(8, 3); c.closePath();
        }, '#cfd8dc', OUTLINE, 1.6, true);
        drawHighlight(ctx, c => { c.rect(9, 0.2, 11, 1.2); }, '#ffffff');
        // Záštita meče
        drawPath(ctx, c => { roundRect(c, 6.5, -2.5, 3, 8, 1); }, '#ffb300', OUTLINE, 1.4, false);
        ctx.restore();

        // Levá ruka s dřevěným okovaným štítem
        ctx.save();
        ctx.translate(3, -7);
        ctx.rotate(-step * 0.06);
        drawPath(ctx, c => {
            c.ellipse(3, 0, 3.5, 8, 0.2, 0, Math.PI * 2);
        }, '#6d4c41', OUTLINE, 1.8, true);
        drawPath(ctx, c => { c.arc(4, 0, 2.5, 0, Math.PI * 2); }, '#90a4ae', OUTLINE, 1.2, false);
        ctx.restore();

        // Ramena / hrudní koš
        drawPath(ctx, c => {
            roundRect(c, -4, -9, 8, 18, 4);
        }, '#cfd8dc', OUTLINE, 1.8, true);

        // Lebka kostlivce
        drawPath(ctx, c => { c.arc(0, 0, 7, 0, Math.PI * 2); }, '#f5f5f5', OUTLINE, 2, true);
        drawHighlight(ctx, c => { c.arc(-2, -2, 3.5, 0, Math.PI * 2); }, '#ffffff');
        // Prasklina na lebce
        drawPath(ctx, c => { c.moveTo(-4, -3); c.lineTo(-1, -1); c.lineTo(-3, 1); }, null, '#757575', 1.2, false);
        // Oční důlky se tyrkysovou jiskrou
        ctx.fillStyle = '#111111';
        ctx.beginPath(); ctx.arc(3.5, -2.5, 1.8, 0, Math.PI * 2); ctx.arc(3.5, 2.5, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#00e5ff';
        ctx.beginPath(); ctx.arc(3.8, -2.5, 0.9, 0, Math.PI * 2); ctx.arc(3.8, 2.5, 0.9, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
};

// ==========================================
// OHNIVÝ FÉNIX (Phoenix)
// ==========================================
TDS.phoenix = function(ctx, x, y, ts, ang) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang || 0);   // směr letu (pohyb po mapě řídí hra)

    let wingSweep = Math.sin(ts * 0.012) * 8;

    // Měkký stín hluboko pod letícím fénixem
    ctx.save();
    ctx.translate(10, 14);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Dlouhé vlající ocasní stuhy
    drawPath(ctx, c => {
        let wave = Math.sin(ts * 0.015) * 4;
        c.moveTo(-6, -4);
        c.quadraticCurveTo(-18, -8 + wave, -30, -5 - wave);
        c.lineTo(-22, 0);
        c.lineTo(-32, 6 - wave);
        c.quadraticCurveTo(-18, 8 + wave, -6, 4);
        c.closePath();
    }, '#ff3d00', OUTLINE, 1.8, false);

    // Rozpětí křídel s vrstveným ohnivým peřím
    drawPath(ctx, c => {
        // Levé a pravé křídlo
        c.moveTo(4, -3);
        c.quadraticCurveTo(2 - wingSweep * 0.4, -20, -6 - wingSweep, -32);
        c.lineTo(-10 - wingSweep * 0.7, -22);
        c.lineTo(-15 - wingSweep * 0.5, -25);
        c.quadraticCurveTo(-10, -12, -6, -3);

        c.moveTo(4, 3);
        c.quadraticCurveTo(2 - wingSweep * 0.4, 20, -6 - wingSweep, 32);
        c.lineTo(-10 - wingSweep * 0.7, 22);
        c.lineTo(-15 - wingSweep * 0.5, 25);
        c.quadraticCurveTo(-10, 12, -6, 3);
        c.closePath();
    }, '#ff6d00', OUTLINE, 2, false);

    // Zlatavé vnitřní peří křídel
    drawHighlight(ctx, c => {
        c.moveTo(2, -2);
        c.quadraticCurveTo(0, -14, -5 - wingSweep * 0.6, -21);
        c.lineTo(-5, -2);
        c.moveTo(2, 2);
        c.quadraticCurveTo(0, 14, -5 - wingSweep * 0.6, 21);
        c.lineTo(-5, 2);
        c.closePath();
    }, '#ffd740');

    // Tělo, hlava a zlatý zobák
    drawPath(ctx, c => {
        c.ellipse(0, 0, 10, 6, 0, 0, Math.PI * 2);
    }, '#ffab00', OUTLINE, 2, false);
    drawHighlight(ctx, c => { c.ellipse(2, -1.5, 6, 3, 0, 0, Math.PI * 2); }, '#ffff8d');

    // Zobák a korunka
    drawPath(ctx, c => {
        c.moveTo(9, -3); c.lineTo(16, 0); c.lineTo(9, 3); c.closePath();
    }, '#ffff00', OUTLINE, 1.6, false);

    ctx.restore();
};
})();

})();
/* ═══ td-sprites-e.js ═══ */
(function () {
/**
 * Obrana království - Kreslící knihovna (Část E: nové věže) — od Gemini
 * Kladeč pastí, Lesní druid, Stínový zvěd (+ pasti, tornáda, nálože a střely),
 * Gryfí jezdec, Obléhací moždíř, Trpasličí inženýr (+ gryf, terč, střílny, pěna, klec).
 * Načítá se až po části D (přidává do TDS.projectileDrawers).
 */
(function () {
  const TDS = window.TDS || (window.TDS = {});

  // Lokální konstanty kresleného stylu
  const OUTLINE = '#111111';
  const SHADOW_COL = 'rgba(10, 15, 8, 0.28)';
  const PI = Math.PI;
  const TAU = PI * 2;

  // Lokální offscreen cache pro statické části extra objektů (pasti na cestě)
  const localCache = new Map();

  // ============================================================================
  // LOKÁLNÍ POMOCNÉ FUNKCE (Seedovaná náhoda, Tvary, Stíny, Odlesky, Materiály)
  // ============================================================================

  let m_w = 123456789;
  let m_z = 987654321;
  const mask = 0xffffffff;

  function seed(i) {
    m_w = (123456789 + i) & mask;
    m_z = (987654321 - i) & mask;
  }

  function rand() {
    m_z = (36969 * (m_z & 65535) + (m_z >> 16)) & mask;
    m_w = (18000 * (m_w & 65535) + (m_w >> 16)) & mask;
    const result = ((m_z << 16) + (m_w & 65535)) >>> 0;
    return result / 4294967296;
  }

  function getCachedCanvas(key, w, h, drawFn) {
    let c = localCache.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(w));
      c.height = Math.max(1, Math.ceil(h));
      const cctx = c.getContext('2d');
      cctx.translate(c.width * 0.5, c.height * 0.5);
      drawFn(cctx);
      localCache.set(key, c);
    }
    return c;
  }

  /**
   * Vlastní zaoblený obdélník (náhrada za zakázaný ctx.roundRect)
   */
  function roundRect(ctx, x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    const maxR = Math.min(w, h) * 0.5;
    const rad = Math.max(0, Math.min(r || 0, maxR));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function fillAndStroke(ctx, fillStyle, strokeStyle = OUTLINE, lineWidth = 2) {
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle && lineWidth > 0) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  function drawShape(ctx, pathFn, fillStyle, strokeStyle = OUTLINE, lineWidth = 2, hasShadow = true, shX = 2.5, shY = 3) {
    if (hasShadow) {
      ctx.save();
      ctx.translate(shX, shY);
      ctx.beginPath();
      pathFn(ctx);
      ctx.fillStyle = SHADOW_COL;
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    pathFn(ctx);
    fillAndStroke(ctx, fillStyle, strokeStyle, lineWidth);
    ctx.restore();
  }

  function drawHighlight(ctx, pathFn, fillStyle) {
    ctx.save();
    ctx.beginPath();
    pathFn(ctx);
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
  }

  function drawDisk(ctx, x, y, r, fill, stroke = OUTLINE, lw = 2, hasShadow = true, hiFill = null) {
    drawShape(ctx, c => c.arc(x, y, r, 0, TAU), fill, stroke, lw, hasShadow);
    if (hiFill) {
      drawHighlight(ctx, c => c.arc(x - r * 0.22, y - r * 0.22, r * 0.58, 0, TAU), hiFill);
    }
  }

  function drawBox(ctx, x, y, w, h, r, fill, stroke = OUTLINE, lw = 2, hasShadow = true, hiFill = null) {
    drawShape(ctx, c => roundRect(c, x, y, w, h, r), fill, stroke, lw, hasShadow);
    if (hiFill) {
      drawHighlight(ctx, c => roundRect(c, x + 1.5, y + 1.5, Math.max(1, w - 3), Math.max(1, h * 0.38), r * 0.6), hiFill);
    }
  }

  function polyPath(ctx, x, y, r, sides, rotOffset = 0) {
    for (let i = 0; i < sides; i++) {
      const a = rotOffset + (i * TAU) / sides;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawGem(ctx, x, y, r, baseCol, hiCol, sides = 6, rot = 0) {
    drawShape(ctx, c => polyPath(c, x, y, r, sides, rot), baseCol, OUTLINE, 1.5, false);
    drawHighlight(ctx, c => c.arc(x - r * 0.24, y - r * 0.24, r * 0.42, 0, TAU), hiCol);
  }

  function drawStar(ctx, x, y, rOuter, rInner, points, fill, stroke = OUTLINE, lw = 1.5, rot = 0) {
    drawShape(ctx, c => {
      for (let i = 0; i < points * 2; i++) {
        const a = rot + (i * PI) / points;
        const rad = i % 2 === 0 ? rOuter : rInner;
        const px = x + Math.cos(a) * rad;
        const py = y + Math.sin(a) * rad;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    }, fill, stroke, lw, false);
  }

  /**
   * Nakreslí kamenný kruhový podstavec s dlaždicemi, odleskem shora zleva a prasklinou
   */
  function drawStoneCircleBase(ctx, r, baseCol, blockCol, hiCol, crackSeed = 1) {
    drawDisk(ctx, 0, 0, r, baseCol, OUTLINE, 2.2, true);
    drawHighlight(ctx, c => c.arc(-r * 0.14, -r * 0.14, r * 0.76, 0, TAU), hiCol);

    const segs = 8;
    for (let i = 0; i < segs; i++) {
      const a1 = (i / segs) * TAU + 0.05;
      const a2 = ((i + 1) / segs) * TAU - 0.05;
      const isLit = i >= 3 && i <= 6;
      drawShape(ctx, c => {
        c.arc(0, 0, r, a1, a2);
        c.arc(0, 0, r * 0.74, a2, a1, true);
        c.closePath();
      }, isLit ? hiCol : blockCol, OUTLINE, 1.5, false);
    }

    seed(crackSeed);
    ctx.save();
    ctx.strokeStyle = 'rgba(17, 17, 17, 0.4)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.12);
    ctx.lineTo(0, r * 0.08);
    ctx.lineTo(r * 0.25, -r * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Nakreslí dřevěnou podlahu z prken s hřebíky a kresbou dřeva
   */
  function drawWoodDeckBase(ctx, r, woodCol, woodHi, rimCol) {
    drawDisk(ctx, 0, 0, r, rimCol, OUTLINE, 2.2, true);
    drawDisk(ctx, 0, 0, r - 2.5, woodCol, OUTLINE, 1.6, false, woodHi);

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.5, 0, TAU);
    ctx.clip();

    ctx.strokeStyle = 'rgba(17, 17, 17, 0.38)';
    ctx.lineWidth = 1.3;
    for (let py = -r + 6; py <= r - 6; py += 6.5) {
      ctx.beginPath();
      ctx.moveTo(-r, py);
      ctx.lineTo(r, py);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Nakreslí jednotlivého železného čtyřhrotého ježka (caltrop)
   */
  function drawSingleCaltrop(ctx, x, y, r, metalCol = '#90a4ae', hiCol = '#eceff1', isHot = false) {
    ctx.save();
    ctx.translate(x, y);
    const col = isHot ? '#ff5722' : metalCol;
    const tipCol = isHot ? '#ffea00' : hiCol;

    // 3 spodní hroty
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3 + 0.35;
      drawShape(ctx, c => {
        c.moveTo(Math.cos(a + 1.4) * (r * 0.28), Math.sin(a + 1.4) * (r * 0.28));
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        c.lineTo(Math.cos(a - 1.4) * (r * 0.28), Math.sin(a - 1.4) * (r * 0.28));
        c.closePath();
      }, col, OUTLINE, 1.5, false);

      // Odlesk nebo žhnoucí špička
      drawHighlight(ctx, c => {
        c.moveTo(0, 0);
        c.lineTo(Math.cos(a) * (r * 0.85), Math.sin(a) * (r * 0.85));
        c.lineTo(Math.cos(a - 0.5) * (r * 0.3), Math.sin(a - 0.5) * (r * 0.3));
        c.closePath();
      }, tipCol);
    }

    // 4. středový hrot mířící vzhůru ke kameře
    drawDisk(ctx, -0.5, -0.5, r * 0.34, tipCol, OUTLINE, 1.3, false);
    ctx.restore();
  }

  /**
   * Zjistí hlavní cestu vylepšení (cesta s úrovní >= 3, jinak nejvyšší)
   */
  function getMainPath(up) {
    const u0 = (up && up[0]) || 0;
    const u1 = (up && up[1]) || 0;
    const u2 = (up && up[2]) || 0;
    if (u0 >= 3) return { path: 1, level: u0, u0, u1, u2 };
    if (u1 >= 3) return { path: 2, level: u1, u0, u1, u2 };
    if (u2 >= 3) return { path: 3, level: u2, u0, u1, u2 };
    const maxL = Math.max(u0, u1, u2);
    const p = maxL === 0 ? 0 : (u0 === maxL ? 1 : (u1 === maxL ? 2 : 3));
    return { path: p, level: maxL, u0, u1, u2 };
  }

  // ============================================================================
  // 1. NOVÉ STŘELY (TDS.projectileDrawers)
  // Střela míří doprava (+X) kolem bodu 0,0 a vejde se do 48 × 48 px.
  // ============================================================================

  TDS.projectileDrawers = Object.assign(TDS.projectileDrawers || {}, {

    /**
     * 'thorn' — Zelenohnědý dřevěný trn se světle zelenou špičkou a drobným lístečkem na konci (Lesní druid)
     */
    thorn: function (ctx) {
      ctx.save();
      // Měkký stín
      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(1.5, 3, 10, 3.2, 0, 0, TAU);
      ctx.fill();

      // Drobné zelené křidélko / lísteček na konci trnu (-X)
      drawShape(ctx, c => {
        c.moveTo(-6, 0);
        c.quadraticCurveTo(-11, -5.5, -14, -2.5);
        c.quadraticCurveTo(-11, 1, -6, 0);
        c.closePath();
      }, '#43a047', OUTLINE, 1.4, false);

      drawShape(ctx, c => {
        c.moveTo(-6, 0);
        c.quadraticCurveTo(-10, 5, -13, 2.5);
        c.quadraticCurveTo(-10, -0.5, -6, 0);
        c.closePath();
      }, '#66bb6a', OUTLINE, 1.4, false);

      // Tělo dřevěného trnu
      drawShape(ctx, c => {
        c.moveTo(-9, -2.8);
        c.quadraticCurveTo(0, -3.5, 12, 0);
        c.quadraticCurveTo(0, 3.5, -9, 2.8);
        c.quadraticCurveTo(-7, 0, -9, -2.8);
        c.closePath();
      }, '#6d4c41', OUTLINE, 1.8, false);

      // Světle zelená jedovatá/živá špička trnu (+X)
      drawHighlight(ctx, c => {
        c.moveTo(1, -2.2);
        c.lineTo(11.5, 0);
        c.lineTo(1, 2.2);
        c.quadraticCurveTo(3, 0, 1, -2.2);
        c.closePath();
      }, '#76ff03');

      // Odlesk shora zleva
      drawHighlight(ctx, c => {
        c.moveTo(-7, -1.8);
        c.lineTo(8, -0.4);
        c.lineTo(-7, -0.3);
        c.closePath();
      }, '#ccff90');

      ctx.restore();
    },

    /**
     * 'shuriken' — Rotující čtyřcípá ocelová hvězdice s modrostříbrným odleskem a otvorem uprostřed (Stínový zvěd)
     */
    shuriken: function (ctx) {
      ctx.save();
      // Stín
      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.arc(2, 2.5, 10, 0, TAU);
      ctx.fill();

      // 4 zahnuté ocelové čepele
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * PI) / 2);
        drawShape(ctx, c => {
          c.moveTo(2, -2);
          c.quadraticCurveTo(7, -4.5, 12, 0);
          c.quadraticCurveTo(7, 2.5, 2, 2);
          c.closePath();
        }, '#546e7a', OUTLINE, 1.7, false);

        // Modrostříbrné broušené ostří
        drawHighlight(ctx, c => {
          c.moveTo(3, -1.5);
          c.lineTo(11, 0);
          c.lineTo(3, 0.2);
          c.closePath();
        }, '#e1f5fe');
        ctx.restore();
      }

      // Středový prstenec a kruhový otvor uprostřed
      drawDisk(ctx, 0, 0, 4.2, '#37474f', OUTLINE, 1.5, false, '#90a4ae');
      drawDisk(ctx, 0, 0, 1.8, '#161d24', OUTLINE, 1.2, false);

      ctx.restore();
    },

    /**
     * 'dagger' — Naváděná stínová dýka s temně fialovo-zlatou čepelí (Stínový zvěd Lvl 5)
     */
    dagger: function (ctx) {
      ctx.save();
      // Stínová aura kolem dýky
      drawHighlight(ctx, c => c.ellipse(0, 0, 15, 5.5, 0, 0, TAU), 'rgba(170, 0, 255, 0.28)');

      // Rukojeť a zlatá hlavice (-X)
      drawBox(ctx, -13, -1.8, 6, 3.6, 1, '#311b92', OUTLINE, 1.5, false);
      drawDisk(ctx, -13.5, 0, 2.4, '#ffd740', OUTLINE, 1.3, false, '#ffff8d');

      // Záštita
      drawShape(ctx, c => {
        c.moveTo(-7, -5.5);
        c.lineTo(-4.5, 0);
        c.lineTo(-7, 5.5);
        c.lineTo(-8.5, 0);
        c.closePath();
      }, '#ffb300', OUTLINE, 1.5, false);

      // Čepel stínové dýky (+X)
      drawShape(ctx, c => {
        c.moveTo(-5.5, -3.5);
        c.lineTo(13, 0);
        c.lineTo(-5.5, 3.5);
        c.closePath();
      }, '#4a148c', OUTLINE, 1.8, true, 1.5, 2);

      // Zářící fialovo-bílý břit
      drawHighlight(ctx, c => {
        c.moveTo(-4.5, -2.2);
        c.lineTo(11.5, 0);
        c.lineTo(-4.5, 0);
        c.closePath();
      }, '#ea80fc');

      ctx.restore();
    },

    /**
     * 'flashBomb' — Kulatá černá oslepující bomba s jiskřícím doutnákem (Stínový zvěd Cesta 3)
     */
    flashBomb: function (ctx) {
      ctx.save();
      // Tělo černé pumy s fialovo-stříbrným pruhem
      drawDisk(ctx, -1, 1, 8.5, '#263238', OUTLINE, 2, true, '#546e7a');

      // Kovový pásek s nýty
      drawBox(ctx, -9, -0.5, 16, 3, 1, '#78909c', OUTLINE, 1.3, false, '#cfd8dc');

      // Hrdlo a doutnák nahoře
      drawBox(ctx, 3, -7, 4, 3.5, 1, '#455a64', OUTLINE, 1.4, false);
      ctx.strokeStyle = '#d7ccc8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(5, -7);
      ctx.quadraticCurveTo(9, -11, 12, -9);
      ctx.stroke();

      // Jiskra na konci doutnáku
      drawStar(ctx, 12, -9, 5, 2, 5, '#ffff00', '#ff3d00', 1.2);
      ctx.restore();
    }
  });

  // ============================================================================
  // 2. EXTRA OBJEKTY NA CESTĚ A EFEKTY VĚŽÍ (<id>Extra)
  // ============================================================================

  /**
   * TDS.kladec_pastiExtra(ctx, kind, x, y, ang, ts, s)
   * Podporované hodnoty kind:
   * - 'spike'   : Hromádka pěti šedých železných čtyřhrotých ježků (caltrops) s kovovým odleskem (případně žhnoucích při s.hot).
   * - 'jaw'     : Těžké ocelové medvědí čelisti s pružinou (Cesta 1 Lvl 3+).
   * - 'mine'    : Trpasličí výbušná či zlatá runová mina s blikajícím rubínem (Cesta 1 Lvl 4–5).
   * - 'crystal' : Nezničitelné azurové diamantové hroty / runová barikáda (Cesta 3 Lvl 3–5).
   */
  TDS.kladec_pastiExtra = function (ctx, kind, x, y, ang, ts, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang || 0);
    const state = s || {};
    const time = ts || 0;

    if (kind === 'jaw') {
      // Statická ocelová čelist z offscreen cache
      const jawCvs = getCachedCanvas('extra_kp_jaw', 36, 36, c => {
        // Stín pod pastí
        c.fillStyle = SHADOW_COL;
        c.beginPath();
        c.ellipse(1.5, 2, 13, 11, 0, 0, TAU);
        c.fill();

        // Řetízek a napružená péra po stranách
        drawBox(c, -13, -2.5, 26, 5, 1.5, '#455a64', OUTLINE, 1.5, false, '#90a4ae');

        // Horní a dolní půlkruhový oblouk čelistí se zuby
        for (const side of [-1, 1]) {
          drawShape(c, ctx2 => {
            ctx2.arc(0, side * 1.5, 10.5, side > 0 ? 0.15 : PI + 0.15, side > 0 ? PI - 0.15 : TAU - 0.15);
            ctx2.lineTo(0, side * 3);
            ctx2.closePath();
          }, '#78909c', OUTLINE, 1.8, false);

          // Ostré ocelové zuby mířící ke středu
          for (let zx = -6; zx <= 6; zx += 4) {
            drawShape(c, ctx2 => {
              ctx2.moveTo(zx - 1.8, side * 7.5);
              ctx2.lineTo(zx, side * 2.2);
              ctx2.lineTo(zx + 1.8, side * 7.5);
              ctx2.closePath();
            }, '#eceff1', OUTLINE, 1.2, false);
          }
        }

        // Středová nášlapná spoušť (měděný talířek)
        drawDisk(c, 0, 0, 4.2, '#d84315', OUTLINE, 1.5, false, '#ff8a65');
      });
      ctx.drawImage(jawCvs, -18, -18);

    } else if (kind === 'mine') {
      // Statický základ miny z cache + živě pulzující rubínový střed
      const isTier5 = Boolean(state.tier5);
      const mineKey = isTier5 ? 'extra_kp_mine5' : 'extra_kp_mine4';
      const mineCvs = getCachedCanvas(mineKey, 36, 36, c => {
        const bodyCol = isTier5 ? '#ffb300' : '#37474f';
        const bodyHi = isTier5 ? '#fff59d' : '#78909c';
        const lugCol = isTier5 ? '#263238' : '#b71c1c';

        // 6 přítlačných patek po obvodu
        for (let i = 0; i < 6; i++) {
          c.save();
          c.rotate((i * TAU) / 6);
          drawBox(c, 8, -2.2, 5.5, 4.4, 1, lugCol, OUTLINE, 1.4, false);
          c.restore();
        }

        drawDisk(c, 0, 0, 11, bodyCol, OUTLINE, 2, true, bodyHi);
        drawDisk(c, 0, 0, 7, '#212121', OUTLINE, 1.5, false);
      });
      ctx.drawImage(mineCvs, -18, -18);

      // Blikající rubínová rozbuška uprostřed
      const blink = 0.5 + 0.5 * Math.sin(time * 0.012);
      drawDisk(ctx, 0, 0, 4.2, blink > 0.5 ? '#ff1744' : '#b71c1c', OUTLINE, 1.3, false, '#ff8a80');
      if (blink > 0.65) {
        drawHighlight(ctx, c => c.arc(0, 0, 7.5, 0, TAU), 'rgba(255, 23, 68, 0.32)');
      }

    } else if (kind === 'crystal') {
      // Azurově-diamantová krystalová barikáda (Cesta 3 Lvl 3–5)
      const crysCvs = getCachedCanvas('extra_kp_crystal', 38, 38, c => {
        c.fillStyle = SHADOW_COL;
        c.beginPath();
        c.ellipse(2, 2.5, 13, 11, 0, 0, TAU);
        c.fill();

        // Zlatoorámovaný runový podstavec pod krystaly
        drawDisk(c, 0, 0, 11, '#37474f', OUTLINE, 1.8, false, '#ffd54f');

        // 5 trčících broušených diamantových hrotů
        const spikes = [
          { ang: -0.4, len: 13, w: 4.2, col: '#00e5ff' },
          { ang: 0.8, len: 12.5, w: 4, col: '#40c4ff' },
          { ang: 2.1, len: 13, w: 4.2, col: '#00b0ff' },
          { ang: 3.3, len: 12, w: 3.8, col: '#00e5ff' },
          { ang: 4.7, len: 12.5, w: 4, col: '#80d8ff' }
        ];
        for (const sp of spikes) {
          c.save();
          c.rotate(sp.ang);
          drawShape(c, ctx2 => {
            ctx2.moveTo(0, -sp.w);
            ctx2.lineTo(sp.len, 0);
            ctx2.lineTo(0, sp.w);
            ctx2.closePath();
          }, sp.col, OUTLINE, 1.5, false);
          drawHighlight(c, ctx2 => {
            ctx2.moveTo(1, -sp.w * 0.65);
            ctx2.lineTo(sp.len * 0.85, 0);
            ctx2.lineTo(1, 0);
            ctx2.closePath();
          }, '#e0f7fa');
          c.restore();
        }
        drawGem(c, 0, 0, 5.2, '#ffffff', '#e0f7fa', 6);
      });
      ctx.drawImage(crysCvs, -19, -19);

    } else {
      // Výchozí 'spike': Svazek pěti šedých železných čtyřhrotých ježků (caltrops)
      const isHot = Boolean(state.hot);
      const spkKey = isHot ? 'extra_kp_spike_hot' : 'extra_kp_spike';
      const spkCvs = getCachedCanvas(spkKey, 36, 36, c => {
        c.fillStyle = SHADOW_COL;
        c.beginPath();
        c.ellipse(1.5, 2, 12, 10, 0, 0, TAU);
        c.fill();

        const offsets = [[-5.5, -4.5], [5.5, -4], [-5, 5], [5.5, 4.5], [0, 0]];
        for (const [ox, oy] of offsets) {
          drawSingleCaltrop(c, ox, oy, 5.8, '#78909c', '#eceff1', isHot);
        }
      });
      ctx.drawImage(spkCvs, -18, -18);
    }

    ctx.restore();
  };

  /**
   * TDS.lesni_druidExtra(ctx, kind, x, y, ang, ts, s)
   * Podporované hodnoty kind:
   * - 'tornado' : Větrný vír jedoucí po cestě s poletujícím listím (Cesta 1 Lvl 3–5).
   * - 'ball'    : Kulový blesk s elektrickými výboji, s.r = poloměr účinku (Cesta 1 Lvl 4–5).
   * - 'vine'    : Živý trnitý šlahoun s červenými květy omotaný kolem slizáka či na cestě (Cesta 2 Lvl 3–5).
   */
  TDS.lesni_druidExtra = function (ctx, kind, x, y, ang, ts, s) {
    ctx.save();
    ctx.translate(x, y);
    const state = s || {};
    const time = ts || 0;

    if (kind === 'tornado') {
      const spin = time * 0.008;
      // Stín pod tornádem
      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(3, 5, 18, 12, 0, 0, TAU);
      ctx.fill();

      // 3 vrstvy rotujícího větrného trychtýře
      const rings = [
        { r: 19, col: 'rgba(179, 229, 252, 0.55)', stroke: '#81d4fa', off: -2 },
        { r: 13.5, col: 'rgba(225, 245, 254, 0.72)', stroke: '#29b6f6', off: -4 },
        { r: 7.5, col: '#ffffff', stroke: '#0288d1', off: -6 }
      ];
      for (let i = 0; i < rings.length; i++) {
        const rg = rings[i];
        const wobbleX = Math.cos(spin * (i + 1)) * 2.2;
        const wobbleY = Math.sin(spin * (i + 1)) * 2.2 + rg.off * 0.4;
        drawDisk(ctx, wobbleX, wobbleY, rg.r, rg.col, OUTLINE, 1.6, false);

        // Vnitřní větrné spirály
        ctx.save();
        ctx.translate(wobbleX, wobbleY);
        ctx.rotate(spin * (1.2 + i * 0.4));
        ctx.strokeStyle = rg.stroke;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, rg.r * 0.75, 0, PI * 1.1);
        ctx.stroke();
        ctx.restore();
      }

      // Poletující zelené lístky ve větru
      for (let i = 0; i < 4; i++) {
        const la = spin * 1.3 + (i * TAU) / 4;
        const lx = Math.cos(la) * 15;
        const ly = Math.sin(la) * 15;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(la + PI * 0.5);
        drawShape(ctx, c => c.ellipse(0, 0, 3.8, 2, 0, 0, TAU), '#66bb6a', OUTLINE, 1.2, false);
        ctx.restore();
      }

    } else if (kind === 'ball') {
      const effectR = state.r || 32;
      const pulse = 1 + 0.08 * Math.sin(time * 0.015);

      // Elektrické pole dosahu (s.r)
      drawHighlight(ctx, c => c.arc(0, 0, effectR * 0.55 * pulse, 0, TAU), 'rgba(0, 229, 255, 0.22)');
      ctx.strokeStyle = 'rgba(128, 216, 255, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, effectR * 0.55, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);

      // Klikaté blesky šlehající ze středu k okraji
      ctx.strokeStyle = '#80d8ff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const ba = time * 0.005 + (i * TAU) / 5;
        const rMid = effectR * 0.28;
        const rEnd = effectR * 0.52;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ba + 0.25) * rMid, Math.sin(ba + 0.25) * rMid);
        ctx.lineTo(Math.cos(ba - 0.15) * rEnd, Math.sin(ba - 0.15) * rEnd);
        ctx.stroke();
      }

      // Jádro kulového blesku
      drawDisk(ctx, 0, 0, 10 * pulse, '#00e5ff', OUTLINE, 1.8, false, '#ffffff');
      drawStar(ctx, 0, 0, 12, 4.5, 4, '#ffffff', '#00b0ff', 1.2, time * 0.006);

    } else if (kind === 'vine') {
      // Živý trnitý šlahoun s červenými květy
      const sway = Math.sin(time * 0.006) * 0.12;
      ctx.rotate((ang || 0) + sway);

      // 2 propletené zelené kořeny
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0.2, PI * 1.75);
      ctx.stroke();

      ctx.strokeStyle = '#2e7d32';
      ctx.lineWidth = 4.5;
      ctx.stroke();

      ctx.strokeStyle = '#66bb6a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-1, -1, 12, 0.4, PI * 1.4);
      ctx.stroke();

      // Ostré trny a 2 červené pralesní květy
      for (let i = 0; i < 4; i++) {
        const va = (i * TAU) / 4 + 0.4;
        const vx = Math.cos(va) * 12;
        const vy = Math.sin(va) * 12;
        if (i % 2 === 0) {
          drawDisk(ctx, vx, vy, 3.8, '#e53935', OUTLINE, 1.3, false, '#ff8a80');
          drawDisk(ctx, vx, vy, 1.5, '#ffea00', null, 0, false);
        } else {
          drawShape(ctx, c => {
            c.moveTo(vx, vy);
            c.lineTo(vx * 1.35, vy * 1.35);
            c.lineTo(vx * 0.85, vy * 1.15);
            c.closePath();
          }, '#dce775', OUTLINE, 1.2, false);
        }
      }
    }

    ctx.restore();
  };

  /**
   * TDS.stinovy_zvedExtra(ctx, kind, x, y, ang, ts, s)
   * Podporované hodnoty kind:
   * - 'caltrop' : Železný ježek hozený zvědem na nejbližší cestu (Cesta 3 Lvl 2+).
   * - 'sticky'  : Přísavná runová nálož přilepená na slizovém králi, s.left = sekundy do výbuchu (Cesta 3 Lvl 4–5).
   */
  TDS.stinovy_zvedExtra = function (ctx, kind, x, y, ang, ts, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang || 0);
    const state = s || {};
    const time = ts || 0;

    if (kind === 'sticky') {
      const left = typeof state.left === 'number' ? state.left : 1.5;
      const freq = left < 0.7 ? 0.035 : 0.014;
      const blink = Math.sin(time * freq) > 0;

      // Fialovo-žlutá lepkavá pryskyřice pod náloží
      drawShape(ctx, c => {
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8;
          const r = i % 2 === 0 ? 11.5 : 8;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.closePath();
      }, '#ab47bc', OUTLINE, 1.5, false);

      // Tělo runové patrony
      drawBox(ctx, -6.5, -5, 13, 10, 2.5, '#263238', OUTLINE, 1.8, true, '#546e7a');
      drawBox(ctx, -2.5, -5.5, 5, 11, 1, '#ffb300', OUTLINE, 1.3, false);

      // Blikající výstražná runa uprostřed
      drawDisk(ctx, 0, 0, 3.5, blink ? '#ff1744' : '#ffea00', OUTLINE, 1.2, false, '#ffffff');
      if (blink) {
        drawHighlight(ctx, c => c.arc(0, 0, 9, 0, TAU), 'rgba(255, 23, 68, 0.35)');
      }

    } else {
      // 'caltrop' — Jednotlivý kovový ježek zvěda na cestě
      const calCvs = getCachedCanvas('extra_sz_caltrop', 24, 24, c => {
        c.fillStyle = SHADOW_COL;
        c.beginPath();
        c.ellipse(1.5, 2, 7.5, 6, 0, 0, TAU);
        c.fill();
        drawSingleCaltrop(c, 0, 0, 7.2, '#607d8b', '#cfd8dc', false);
      });
      ctx.drawImage(calCvs, -12, -12);
    }

    ctx.restore();
  };

  // ============================================================================
  // 3. KRESLÍŘI VĚŽÍ (TDS.drawers.<id> = { base(ctx, up), turret(ctx, up, s) })
  // ============================================================================

  TDS.drawers = TDS.drawers || {};

  // ============================================================================
  // VĚŽ 1: KLADEČ PASTÍ (kladec_pasti, poloměr 20 px)
  // ============================================================================
  TDS.drawers.kladec_pasti = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // 1. Podklad dílny / pevnosti podle hlavní cesty
      if (mp.path === 1 && mp.level >= 5) {
        // C1 Lvl 5: Pevnost věčných min — Černo-zlatá trpasličí osmiboká pevnost s dýmajícím komínem
        drawShape(ctx, c => polyPath(c, 0, 0, 21.5, 8, PI / 8), '#212121', OUTLINE, 2.4, true);
        drawShape(ctx, c => polyPath(c, 0, 0, 17.5, 8, PI / 8), '#37474f', OUTLINE, 1.6, false);
        // Zlaté rohové pláty
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i * PI) / 2 + PI / 4);
          drawBox(ctx, 13, -3.5, 6, 7, 1.2, '#ffb300', OUTLINE, 1.5, false, '#fff59d');
          ctx.restore();
        }
        // Dýmající trpasličí komín vlevo nahoře
        drawDisk(ctx, -13, -12, 5.5, '#263238', OUTLINE, 1.8, true, '#546e7a');
        drawDisk(ctx, -13, -12, 3, '#ff3d00', null, 0, false, '#ffea00');
      } else if (mp.path === 1 && mp.level === 4) {
        // C1 Lvl 4: Trpasličí minové pole — Kamenná zbrojnice s červenými výbušnými soudky
        drawStoneCircleBase(ctx, 19.5, '#607d8b', '#455a64', '#b0bec5', 14);
        for (const [bx, by] of [[-14, -12], [-15, 11]]) {
          drawDisk(ctx, bx, by, 5, '#d32f2f', OUTLINE, 1.6, true, '#ff8a80');
          drawDisk(ctx, bx, by, 2, '#ffb300', OUTLINE, 1, false);
        }
      } else if (mp.path === 2 && mp.level >= 3) {
        // C2 Lvl 3–5: Tmavé železo / Ocelová baterie / Monumentální parní baterie
        const isLvl5 = mp.level >= 5;
        drawStoneCircleBase(
          ctx, 19.8,
          isLvl5 ? '#ffb300' : '#263238',
          isLvl5 ? '#ff8f00' : '#37474f',
          isLvl5 ? '#fff59d' : '#78909c',
          23
        );
        if (mp.level === 3) {
          // Těžké kotvy a rudý prapor lovců obrů
          drawShape(ctx, c => {
            c.moveTo(-16, -6); c.lineTo(-24, -11); c.lineTo(-21, 0); c.lineTo(-24, 11); c.lineTo(-16, 6); c.closePath();
          }, '#c62828', OUTLINE, 1.6, true);
        }
      } else if (mp.path === 3 && mp.level >= 3) {
        // C3 Lvl 3–5: Kamenná pevnost s azurovou střechou / 4 levitující runové pilíře / Platinovo-zlatá citadela
        const isLvl5 = mp.level >= 5;
        drawStoneCircleBase(
          ctx, 19.8,
          isLvl5 ? '#eceff1' : '#546e7a',
          isLvl5 ? '#ffd54f' : '#0288d1',
          isLvl5 ? '#ffffff' : '#81d4fa',
          33
        );
        if (mp.level >= 4) {
          // 4 levitující kamenné pilíře se zářícími modrými runami v rozích
          for (let i = 0; i < 4; i++) {
            const pa = (i * PI) / 2 + PI / 4;
            const px = Math.cos(pa) * 18.5;
            const py = Math.sin(pa) * 18.5;
            drawBox(ctx, px - 3.5, py - 3.5, 7, 7, 1.5, isLvl5 ? '#ffd740' : '#37474f', OUTLINE, 1.6, true);
            drawDisk(ctx, px, py, 2.2, '#00e5ff', null, 0, false, '#ffffff');
          }
        }
      } else {
        // Základní dřevěno-kamenná obranná dílna (nebo Lvl 1–2)
        drawStoneCircleBase(ctx, 19, '#78909c', '#546e7a', '#b0bec5', 11);
        const roofCol = u2 >= 1 ? '#5c6bc0' : '#795548';
        const roofHi = u2 >= 1 ? '#9fa8da' : '#a1887f';
        drawWoodDeckBase(ctx, 14.5, roofCol, roofHi, '#4e342e');
      }

      // 2. Doplňky úrovní 1–2 (sčítají se i jako vedlejší cesta)
      // Cesta 1 Lvl 1+: Dřevěná bedna plná čerstvě vykovaných železných hrotů u paty dílny
      if (u0 >= 1 && !(mp.path === 1 && mp.level >= 5)) {
        drawBox(ctx, -18, 9, 10, 8, 1.5, '#6d4c41', OUTLINE, 1.5, true, '#8d6e63');
        const spikeCol = u0 >= 2 ? '#ff6d00' : '#cfd8dc';
        drawDisk(ctx, -14.5, 13, 2, spikeCol, OUTLINE, 1, false);
        drawDisk(ctx, -11.5, 13, 2, spikeCol, OUTLINE, 1, false);
      }

      // Cesta 1 Lvl 2+: Kovářská výheň s měchem uvnitř dílny
      if (u0 >= 2 && mp.level < 4) {
        drawDisk(ctx, -12, -10, 5.2, '#37474f', OUTLINE, 1.6, true);
        drawDisk(ctx, -12, -10, 3.2, '#ff3d00', null, 0, false, '#ffea00');
      }

      // Cesta 1 Lvl 3: Medvědí čelisti visící na řetězech kolem dílny
      if (mp.path === 1 && mp.level === 3) {
        for (const cy of [-15, 15]) {
          drawDisk(ctx, 2, cy, 4.8, '#90a4ae', OUTLINE, 1.5, true, '#eceff1');
          drawDisk(ctx, 2, cy, 2, '#d84315', null, 0, false);
        }
      }

      // Cesta 3 Lvl 1+: Sud s modravým kalicím olejem vedle dílny
      if (u2 >= 1 && mp.level < 4) {
        drawDisk(ctx, 11, -13, 4.8, '#5d4037', OUTLINE, 1.6, true);
        drawDisk(ctx, 11, -13, 3.2, '#29b6f6', null, 0, false, '#b3e5fc');
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // CESTA 1 (Lvl 3–5): Těžký vrhač čelistí -> Minomet -> Jeřáb s kolosální rubínovou minou
      if (mp.path === 1 && mp.level >= 3) {
        if (mp.level >= 5) {
          // Lvl 5: Pevnost věčných min — Zlatý otočný jeřáb nesoucí žhnoucí magickou minu s rubínem
          drawDisk(ctx, -3, 0, 9.5, '#263238', OUTLINE, 2, true, '#546e7a');
          drawBox(ctx, -6, -3.5, 20, 7, 2, '#ffb300', OUTLINE, 1.8, true, '#fff59d');
          // Kolosální zlatá runová mina v čelistech jeřábu vpředu (+X)
          drawDisk(ctx, 12, 0, 7.5, '#ffd740', OUTLINE, 1.8, true, '#ffff8d');
          drawGem(ctx, 12, 0, 4.2, '#ff1744', '#ff8a80', 6);
        } else if (mp.level === 4) {
          // Lvl 4: Trpasličí minové pole — Těžký minový katapult s červenou minou a mosaznou rozbuškou
          drawDisk(ctx, -2, 0, 8.5, '#455a64', OUTLINE, 1.8, true, '#90a4ae');
          drawBox(ctx, -4, -4, 18, 8, 2, '#5d4037', OUTLINE, 1.8, true, '#8d6e63');
          drawDisk(ctx, 11, 0, 6, '#b71c1c', OUTLINE, 1.6, false, '#ff8a80');
          drawDisk(ctx, 11, 0, 2.8, '#ffd740', OUTLINE, 1.2, false);
        } else {
          // Lvl 3: Medvědí čelisti — Katapult s napruženou zubatou ocelovou čelistí
          drawBox(ctx, -6, -3.5, 18, 7, 1.8, '#4e342e', OUTLINE, 1.8, true, '#795548');
          drawDisk(ctx, 10, 0, 6.5, '#78909c', OUTLINE, 1.8, true, '#eceff1');
          drawDisk(ctx, 10, 0, 2.5, '#d84315', OUTLINE, 1.1, false);
        }
        ctx.restore();
        return;
      }

      // CESTA 2 (Lvl 3–5): Trhač králů -> Kobercový výsev -> Bouře oceli
      if (mp.path === 2 && mp.level >= 3) {
        if (mp.level >= 5) {
          // Lvl 5: Bouře oceli — Monumentální parní baterie se 4 zlatými hlavněmi sršícími jiskry
          drawDisk(ctx, 0, 0, 12.5, '#263238', OUTLINE, 2.2, true, '#546e7a');
          for (let i = 0; i < 4; i++) {
            ctx.save();
            ctx.rotate((i * PI) / 2);
            drawBox(ctx, 4, -3.2, 13, 6.4, 1.5, '#ffb300', OUTLINE, 1.7, true, '#fff59d');
            drawBox(ctx, 15, -4, 3, 8, 1, '#ff6d00', OUTLINE, 1.4, false);
            ctx.restore();
          }
          drawDisk(ctx, 0, 0, 6.5, '#ffd740', OUTLINE, 1.8, false, '#ffffff');
          drawStar(ctx, 0, 0, 5, 2, 4, '#ff3d00', null, 0);
        } else if (mp.level === 4) {
          // Lvl 4: Kobercový výsev — 4 ocelové výmetnice a mosazný hodinový stroj uprostřed
          drawDisk(ctx, 0, 0, 11, '#37474f', OUTLINE, 2, true, '#78909c');
          for (const [bx, by] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
            drawDisk(ctx, bx, by, 4.2, '#212121', OUTLINE, 1.5, false, '#607d8b');
          }
          // Ozubené kolo hodinového stroje
          drawStar(ctx, 0, 0, 6.5, 4.5, 8, '#ffb300', OUTLINE, 1.3);
          drawDisk(ctx, 0, 0, 2.5, '#eceff1', OUTLINE, 1, false);
        } else {
          // Lvl 3: Trhač králů — Těžký harpunový vrhač s kotvami a řetězy
          drawDisk(ctx, -1, 0, 9, '#263238', OUTLINE, 2, true, '#546e7a');
          drawBox(ctx, -3, -4.5, 17, 9, 2, '#37474f', OUTLINE, 1.8, true, '#90a4ae');
          // Zpětné harpunové háky na ústí
          drawShape(ctx, c => {
            c.moveTo(14, -7); c.lineTo(20, 0); c.lineTo(14, 7); c.lineTo(16, 0); c.closePath();
          }, '#cfd8dc', OUTLINE, 1.6, true);
        }
        ctx.restore();
        return;
      }

      // CESTA 3 (Lvl 3–5): Diamantové hroty -> Runová barikáda -> Neprostupná brána království
      if (mp.path === 3 && mp.level >= 3) {
        const isLvl5 = mp.level >= 5;
        // Krystalový brus / Runový oltář uprostřed
        drawDisk(ctx, 0, 0, 10.5, isLvl5 ? '#ffd740' : '#0277bd', OUTLINE, 2, true, isLvl5 ? '#ffff8d' : '#4fc3f7');
        drawStar(ctx, 0, 0, 13, 6.5, 6, '#00e5ff', OUTLINE, 1.6, 0.2);
        drawGem(ctx, 0, 0, 6, '#ffffff', '#e0f7fa', 6);

        // Rameno pokládající diamantový hrot doprava (+X)
        drawBox(ctx, 5, -2.5, 11, 5, 1.2, isLvl5 ? '#ffb300' : '#78909c', OUTLINE, 1.5, false);
        drawGem(ctx, 16, 0, 4.5, '#00e5ff', '#ffffff', 4);
        ctx.restore();
        return;
      }

      // ZÁKLADNÍ VĚŽIČKA (a úrovně 1–2 všech cest)
      // Cesta 2 Lvl 2: Otočná mosazná hlaveň s dvojitým bubnem
      if (u1 >= 2) {
        drawDisk(ctx, -3, -5.5, 4.5, '#5d4037', OUTLINE, 1.5, true, '#8d6e63');
        drawDisk(ctx, -3, 5.5, 4.5, '#5d4037', OUTLINE, 1.5, true, '#8d6e63');
        drawBox(ctx, -4, -3.5, 17, 7, 2, '#ffb300', OUTLINE, 1.8, true, '#ffe082');
        drawBox(ctx, 11, -4.2, 3.5, 8.4, 1, '#ff8f00', OUTLINE, 1.4, false);
      } else if (u1 === 1) {
        // Cesta 2 Lvl 1: Dvojitý katapult (dvě dřevěná házecí ramena s pružinou)
        drawDisk(ctx, -3, 0, 7, '#5d4037', OUTLINE, 1.8, true, '#8d6e63');
        for (const ry of [-4.2, 4.2]) {
          drawBox(ctx, -4, ry - 1.8, 15, 3.6, 1, '#8d6e63', OUTLINE, 1.5, true, '#bcaaa4');
          drawDisk(ctx, 11, ry, 3.8, '#455a64', OUTLINE, 1.4, false);
          drawSingleCaltrop(ctx, 11, ry, 3, '#cfd8dc', '#ffffff', u0 >= 2);
        }
      } else {
        // Jedno vrhací rameno s košem plným ježků
        drawDisk(ctx, -3, 0, 7, '#5d4037', OUTLINE, 1.8, true, '#8d6e63');
        drawBox(ctx, -4, -2.2, 16, 4.4, 1.2, '#8d6e63', OUTLINE, 1.6, true, '#bcaaa4');
        drawDisk(ctx, 12, 0, 5, '#455a64', OUTLINE, 1.6, true, '#90a4ae');
        drawSingleCaltrop(ctx, 12, 0, 4, '#cfd8dc', '#ffffff', u0 >= 2);
      }

      // Cesta 3 Lvl 2: Trpasličí pozorovatel s mosazným kukátkem na střeše
      if (u2 >= 2) {
        drawDisk(ctx, -5, -1, 4.5, '#ffccbc', OUTLINE, 1.5, false);
        drawDisk(ctx, -6, -1, 4.2, '#37474f', OUTLINE, 1.4, false, '#78909c');
        drawBox(ctx, -2, -2.5, 7, 2.6, 0.8, '#ffb300', OUTLINE, 1.2, false, '#fff59d');
      }

      ctx.restore();
    }
  };

  // ============================================================================
  // VĚŽ 2: LESNÍ DRUID (lesni_druid, poloměr 20 px)
  // ============================================================================
  TDS.drawers.lesni_druid = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // 1. Podstavec podle hlavní cesty a křížových vylepšení
      if (mp.path === 1 && mp.level >= 4) {
        // C1 Lvl 4–5: Kamenný kruh bouře se zlatomodrými bleskovými runami
        const isLvl5 = mp.level >= 5;
        drawStoneCircleBase(
          ctx, 19.5,
          isLvl5 ? '#fff8e1' : '#546e7a',
          isLvl5 ? '#ffd54f' : '#37474f',
          '#ffffff',
          41
        );
        // Vzdušný vír / hurikán kolem podstavce
        ctx.strokeStyle = isLvl5 ? '#ffd740' : '#80d8ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 15.5, 0.2, PI * 0.85);
        ctx.moveTo(-15.5, -2);
        ctx.arc(0, 0, 15.5, PI + 0.2, PI * 1.85);
        ctx.stroke();
      } else if (mp.path === 2 && mp.level >= 4) {
        // C2 Lvl 4–5: Dar úrody / Duch prastarého hvozdu (kvetoucí oltář se zlatými jabloněmi)
        drawStoneCircleBase(ctx, 19.5, '#33691e', '#1b5e20', '#7cb342', 42);
        for (let i = 0; i < 4; i++) {
          const a = (i * PI) / 2 + PI / 4;
          const bx = Math.cos(a) * 16.5;
          const by = Math.sin(a) * 16.5;
          drawDisk(ctx, bx, by, 5, '#43a047', OUTLINE, 1.5, true, '#81c784');
          drawDisk(ctx, bx + 1, by - 1, 2, '#ffd740', OUTLINE, 1, false, '#ffff00');
        }
      } else if (u2 >= 1 || mp.path === 3) {
        // C3 Lvl 1+: Vyvýšený dubový pařez s letokruhy a kořeny
        for (let i = 0; i < 5; i++) {
          const ra = (i * TAU) / 5 + 0.2;
          drawShape(ctx, c => {
            c.moveTo(Math.cos(ra - 0.25) * 14, Math.sin(ra - 0.25) * 14);
            c.lineTo(Math.cos(ra) * 20.5, Math.sin(ra) * 20.5);
            c.lineTo(Math.cos(ra + 0.25) * 14, Math.sin(ra + 0.25) * 14);
            c.closePath();
          }, '#5d4037', OUTLINE, 1.6, true);
        }
        drawDisk(ctx, 0, 0, 16.5, '#6d4c41', OUTLINE, 2, false);
        drawDisk(ctx, 0, 0, 13.5, '#d7ccc8', OUTLINE, 1.4, false, '#efebe9');
        // Letokruhy na pařezu
        ctx.strokeStyle = '#8d6e63';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 8.5, 0, TAU);
        ctx.stroke();

        // C3 Lvl 4+: Vlčí totem a duchovní vlk u nohou druida
        if (mp.path === 3 && mp.level >= 4) {
          drawBox(ctx, -17, -14, 6, 10, 1.5, '#4e342e', OUTLINE, 1.5, true);
          drawDisk(ctx, -14, -11, 1.8, '#00e5ff', null, 0, false);
          // Duchovní vlk dole
          drawDisk(ctx, -11, 13, 4.8, 'rgba(128, 216, 255, 0.78)', OUTLINE, 1.4, false, '#ffffff');
        }
      } else {
        // Základní mechový kamenný podstavec
        drawStoneCircleBase(ctx, 18.5, '#689f38', '#33691e', '#9ccc65', 40);
      }

      // 2. Doplňky Cesty 2 (Lvl 1–3): Kapradiny a živé kořeny s červenými květy
      if (u1 >= 1) {
        const fernCount = (mp.path === 2 && mp.level >= 3) ? 6 : 4;
        for (let i = 0; i < fernCount; i++) {
          const fa = (i * TAU) / fernCount + 0.4;
          const fx = Math.cos(fa) * 17;
          const fy = Math.sin(fa) * 17;
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(fa);
          drawShape(ctx, c => c.ellipse(0, 0, 5, 2.6, 0, 0, TAU), '#2e7d32', OUTLINE, 1.4, false);
          if (mp.path === 2 && mp.level >= 3 && i % 2 === 0) {
            drawDisk(ctx, 2, 0, 2.6, '#e53935', OUTLINE, 1.1, false, '#ff8a80');
          }
          ctx.restore();
        }
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // CESTA 2 LVL 5: Duch prastarého hvozdu — Obří živoucí stromový titán (Ent) se smaragdovou korunou
      if (mp.path === 2 && mp.level >= 5) {
        // Masivní dřevěná ramena s větvemi a zlatými runami
        drawShape(ctx, c => {
          c.moveTo(4, -14);
          c.lineTo(-12, -16);
          c.lineTo(-15, 0);
          c.lineTo(-12, 16);
          c.lineTo(4, 14);
          c.closePath();
        }, '#4e342e', OUTLINE, 2.2, true, '#795548');

        // Zlaté runy v kůře
        ctx.strokeStyle = '#ffd740';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-8, -8); ctx.lineTo(-3, -4);
        ctx.moveTo(-8, 8); ctx.lineTo(-3, 4);
        ctx.stroke();

        // Pravá pracka Enta svírající prastarou kvetoucí hůl (+X)
        drawBox(ctx, 2, -12, 18, 4.5, 1.8, '#5d4037', OUTLINE, 1.8, true);
        drawGem(ctx, 20, -9.8, 5.5, '#00e676', '#b9f6ca', 6);

        // Hlava Enta se smaragdovou korunou a žhnoucíma očima
        drawDisk(ctx, 0, 0, 9.5, '#2e7d32', OUTLINE, 2, true, '#66bb6a');
        drawGem(ctx, 3, 0, 5, '#00e676', '#ffffff', 6);
        ctx.restore();
        return;
      }

      // CESTA 3 LVL 5: Vtělení prastaré šelmy — Obří černo-rudý medvědodlak ve zlaté runové zbroji
      if (mp.path === 3 && mp.level >= 5) {
        // Rudá aura zuřivosti
        drawHighlight(ctx, c => c.arc(0, 0, 17, 0, TAU), 'rgba(255, 23, 68, 0.28)');

        // Tělo v černo-rudé srsti a zlatých náramenících
        drawDisk(ctx, -1, 0, 11.5, '#212121', OUTLINE, 2.2, true, '#424242');
        drawDisk(ctx, 1, -9.5, 5, '#ffb300', OUTLINE, 1.6, false, '#fff59d');
        drawDisk(ctx, 1, 9.5, 5, '#ffb300', OUTLINE, 1.6, false, '#fff59d');

        // Drápy na obou prackách mířící dopředu (+X)
        for (const side of [-1, 1]) {
          drawBox(ctx, 5, side * 7 - 2.5, 8, 5, 1.5, '#b71c1c', OUTLINE, 1.5, false);
          ctx.strokeStyle = '#ffd740';
          ctx.lineWidth = 1.8;
          for (let d = -1.5; d <= 1.5; d += 1.5) {
            ctx.beginPath();
            ctx.moveTo(13, side * 7 + d);
            ctx.lineTo(19, side * 7 + d * 1.2);
            ctx.stroke();
          }
        }

        // Medvědí hlava s tesáky a rudě planoucíma očima
        drawDisk(ctx, 2, 0, 7.5, '#3e2723', OUTLINE, 2, true, '#5d4037');
        drawDisk(ctx, -1, -6, 2.8, '#3e2723', OUTLINE, 1.4, false);
        drawDisk(ctx, -1, 6, 2.8, '#3e2723', OUTLINE, 1.4, false);
        ctx.fillStyle = '#ff1744';
        ctx.beginPath();
        ctx.arc(5.5, -2.5, 1.6, 0, TAU);
        ctx.arc(5.5, 2.5, 1.6, 0, TAU);
        ctx.fill();
        ctx.restore();
        return;
      }

      // STANDARDNÍ POSTAVA DRUIDA (Základ a Cesty 1, 2, 3 do Lvl 4 + Cesta 1 Lvl 5)
      let cloakCol = '#2e7d32';
      let cloakHi = '#66bb6a';
      let trimCol = u2 >= 2 ? '#d50000' : '#81c784';

      if (mp.path === 1 && mp.level === 3) { cloakCol = '#0288d1'; cloakHi = '#4fc3f7'; trimCol = '#ffffff'; }
      if (mp.path === 1 && mp.level === 4) { cloakCol = '#e1f5fe'; cloakHi = '#ffffff'; trimCol = '#00b0ff'; }
      if (mp.path === 1 && mp.level >= 5) { cloakCol = '#fff8e1'; cloakHi = '#ffffff'; trimCol = '#ffd740'; }
      if (mp.path === 2 && mp.level === 4) { cloakCol = '#388e3c'; cloakHi = '#81c784'; trimCol = '#ffd740'; }
      if (mp.path === 3 && mp.level === 3) { cloakCol = '#5d4037'; cloakHi = '#8d6e63'; }
      if (mp.path === 3 && mp.level === 4) { cloakCol = '#37474f'; cloakHi = '#90a4ae'; trimCol = '#cfd8dc'; }

      // Plášť druida
      drawShape(ctx, c => {
        c.moveTo(3, -9.5);
        c.quadraticCurveTo(-7, -12.5, -13.5, -8.5);
        c.lineTo(-10.5, 0);
        c.lineTo(-13.5, 8.5);
        c.quadraticCurveTo(-7, 12.5, 3, 9.5);
        c.closePath();
      }, cloakCol, OUTLINE, 2, true);

      drawHighlight(ctx, c => {
        c.moveTo(2, -7.5);
        c.quadraticCurveTo(-6, -9.5, -11, -6.5);
        c.lineTo(-8.5, 0);
        c.lineTo(1, -2);
        c.closePath();
      }, cloakHi);

      // Lem pláště (u2 >= 2 krvavě rudé lemování)
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-12.5, -8);
      ctx.lineTo(-9.8, 0);
      ctx.lineTo(-12.5, 8);
      ctx.stroke();

      // Cesta 1 Lvl 1+: Dubová kůra na ramenou
      if (u0 >= 1) {
        drawDisk(ctx, 1, -8.2, 3.6, '#5d4037', OUTLINE, 1.4, false, '#8d6e63');
        drawDisk(ctx, 1, 8.2, 3.6, '#5d4037', OUTLINE, 1.4, false, '#8d6e63');
      }

      // Cesta 2 Lvl 2+: Zelený smaragd na hrudi
      if (u1 >= 2) {
        drawGem(ctx, 5.5, 0, 2.8, '#00e676', '#ffffff', 4);
      }

      // Levá ruka s připravenými trny (dole +Y)
      drawDisk(ctx, 7, 7.5, 3.2, '#ffccbc', OUTLINE, 1.4, false);
      ctx.strokeStyle = u1 >= 2 ? '#ffd740' : '#76ff03';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(8, 6); ctx.lineTo(14, 4);
      ctx.moveTo(8, 7.5); ctx.lineTo(15, 7.5);
      ctx.moveTo(8, 9); ctx.lineTo(14, 11);
      ctx.stroke();

      // Pravá ruka a druidská hůl (nahoře -Y)
      const staffLen = u2 >= 1 ? 19 : 15;
      if (u2 >= 2) {
        drawHighlight(ctx, c => c.ellipse(10, -8.5, 10, 4.5, 0, 0, TAU), 'rgba(255, 23, 68, 0.3)');
      }
      drawBox(ctx, 1, -10, staffLen, 3, 1.2, '#5d4037', OUTLINE, 1.6, true);

      // Hlavice hole (parohová koruna u0 >= 1, jiskřící drahokam u0 >= 2)
      const tipX = 1 + staffLen;
      if (u0 >= 1) {
        ctx.strokeStyle = '#d7ccc8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(tipX - 2, -8.5);
        ctx.quadraticCurveTo(tipX + 3, -14, tipX + 6, -11);
        ctx.moveTo(tipX - 2, -8.5);
        ctx.quadraticCurveTo(tipX + 3, -3, tipX + 6, -6);
        ctx.stroke();
      }
      const gemCol = u0 >= 2 ? (mp.level >= 5 ? '#ffd740' : '#00e5ff') : '#76ff03';
      drawGem(ctx, tipX + 2, -8.5, u0 >= 2 ? 4.2 : 3.2, gemCol, '#ffffff', 6);

      // Hlava / Kápě / Kožešina / Bouřkový mrak
      drawDisk(ctx, 1, 0, 5.5, '#ffccbc', OUTLINE, 1.6, false);
      drawShape(ctx, c => {
        c.moveTo(3, -5.8);
        c.quadraticCurveTo(-6, -8, -10, 0);
        c.quadraticCurveTo(-6, 8, 3, 5.8);
        c.closePath();
      }, cloakCol, OUTLINE, 1.8, true);

      // Cesta 2 Lvl 4: Koruna ze zlatého obilí a květů
      if (mp.path === 2 && mp.level === 4) {
        drawShape(ctx, c => c.arc(1, 0, 6.2, -PI * 0.5, PI * 0.5), null, '#ffd740', 2.4, false);
      }

      // Cesta 1 Lvl 4–5: Bouřkový mrak s blesky vznášející se nad hlavou
      if (mp.path === 1 && mp.level >= 4) {
        const cloudCol = mp.level >= 5 ? '#fff8e1' : '#cfd8dc';
        drawDisk(ctx, -3, -3, 4.5, cloudCol, OUTLINE, 1.3, false);
        drawDisk(ctx, -1, 2, 5, cloudCol, OUTLINE, 1.3, false, '#ffffff');
      }

      ctx.restore();
    }
  };

  // ============================================================================
  // VĚŽ 3: STÍNOVÝ ZVĚD (stinovy_zved, poloměr 18 px)
  // ============================================================================
  TDS.drawers.stinovy_zved = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      if (mp.path === 2 && mp.level >= 5) {
        // C2 Lvl 5: Pán noční sabotáže — Černo-červený pagodový podstavec, fialová mlha a 4 lucerny
        drawHighlight(ctx, c => c.arc(0, 0, 21, 0, TAU), 'rgba(170, 0, 255, 0.28)');
        drawBox(ctx, -15.5, -15.5, 31, 31, 4, '#212121', OUTLINE, 2.2, true, '#424242');
        drawBox(ctx, -12, -12, 24, 24, 2.5, '#b71c1c', OUTLINE, 1.6, false, '#e53935');
        // 4 vznášející se noční lucerny v rozích
        for (const lx of [-15, 15]) {
          for (const ly of [-15, 15]) {
            drawDisk(ctx, lx, ly, 3.8, '#ffd740', OUTLINE, 1.4, true, '#ffff8d');
            drawDisk(ctx, lx, ly, 1.8, '#ea80fc', null, 0, false);
          }
        }
      } else {
        // Tmavá břidlicová / dřevěná podložka špeha
        drawStoneCircleBase(
          ctx, 17,
          (mp.path === 1 && mp.level >= 4) ? '#37474f' : '#455a64',
          '#263238',
          '#78909c',
          55
        );
      }

      // Cesta 2 Lvl 2+: Jemný šedofialový dýmový opar kolem nohou
      if (u1 >= 2) {
        drawHighlight(ctx, c => c.arc(-2, 2, 14.5, 0, TAU), 'rgba(176, 190, 197, 0.32)');
      }

      // Cesta 2 Lvl 3–4: Škola stínů — Stojan s katanou a černým praporem cechu špehů za zády
      if (mp.path === 2 && mp.level >= 3 && mp.level < 5) {
        drawBox(ctx, -16, -9, 5, 18, 1.2, '#4e342e', OUTLINE, 1.5, true);
        // Černý prapor
        drawShape(ctx, c => {
          c.moveTo(-14, -11); c.lineTo(-22, -15); c.lineTo(-19, -6); c.lineTo(-14, -6); c.closePath();
        }, '#212121', OUTLINE, 1.4, true);
        // Katana ve stojanu
        drawBox(ctx, -14.5, -7, 2.2, 14, 0.8, '#cfd8dc', OUTLINE, 1.2, false);
      }

      // Cesta 3 Lvl 2+: Kožený váček s vysypanými kovovými ježky vedle zvěda
      if (u2 >= 2) {
        drawDisk(ctx, -11, 11, 4.2, '#6d4c41', OUTLINE, 1.5, true, '#8d6e63');
        drawSingleCaltrop(ctx, -6, 13, 3, '#cfd8dc', '#ffffff', false);
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // Cesta 1 Lvl 5: Velmistr stínů — Dva poloprůhlední stínoví kloni po boku hlavní postavy
      if (mp.path === 1 && mp.level >= 5) {
        ctx.save();
        ctx.globalAlpha = 0.52;
        for (const cy of [-12.5, 12.5]) {
          drawDisk(ctx, -3, cy, 6.5, '#1a237e', OUTLINE, 1.5, false, '#534bae');
          drawStar(ctx, 6, cy, 5, 2, 4, '#ffd740', OUTLINE, 1.1);
        }
        ctx.restore();
      }

      // Barva šatu a kukly podle cesty
      let suitCol = '#263238';
      let suitHi = '#455a64';
      let maskCol = '#37474f';

      if (u0 >= 1) { suitCol = '#1a237e'; suitHi = '#3949ab'; }
      if (mp.path === 1 && mp.level === 4) { suitCol = '#eceff1'; suitHi = '#ffffff'; maskCol = '#ffd740'; }
      if (mp.path === 1 && mp.level >= 5) { suitCol = '#212121'; suitHi = '#ffb300'; maskCol = '#ffd740'; }
      if (mp.path === 2 && mp.level >= 4) { suitCol = '#880e4f'; suitHi = '#c2185b'; maskCol = '#212121'; }
      if (mp.path === 3 && mp.level >= 5) { suitCol = '#4a148c'; suitHi = '#7b1fa2'; maskCol = '#ffd740'; }

      // Tělo a plášť zvěda
      drawShape(ctx, c => {
        c.moveTo(2, -8.5);
        c.quadraticCurveTo(-7, -10.5, -11.5, -7);
        c.lineTo(-9, 0);
        c.lineTo(-11.5, 7);
        c.quadraticCurveTo(-7, 10.5, 2, 8.5);
        c.closePath();
      }, suitCol, OUTLINE, 2, true);

      drawHighlight(ctx, c => {
        c.moveTo(1, -6.5);
        c.lineTo(-9, -5);
        c.lineTo(-7, 0);
        c.closePath();
      }, suitHi);

      // Doplňky na zádech a u pasu
      // Cesta 1 Lvl 3+: Stříbrný nárameník
      if (mp.path === 1 && mp.level >= 3) {
        drawDisk(ctx, 0, -8, 3.8, '#cfd8dc', OUTLINE, 1.4, false, '#ffffff');
      }

      // Cesta 2 Lvl 1+: Fialové váčky s omamným prachem u pasu
      if (u1 >= 1) {
        drawDisk(ctx, -4, 7.5, 2.8, '#ab47bc', OUTLINE, 1.2, false, '#ea80fc');
        drawDisk(ctx, -1, 8.2, 2.5, '#8e24aa', OUTLINE, 1.2, false);
      }

      // Cesta 2 Lvl 4+: Svitek tajných rozkazů na zádech
      if (mp.path === 2 && mp.level >= 4) {
        drawBox(ctx, -10.5, -6, 4, 12, 1.5, '#fff9c4', OUTLINE, 1.4, true);
        drawBox(ctx, -10.5, -2, 4, 4, 0.5, '#d50000', OUTLINE, 1.1, false);
      }

      // Cesta 3 Lvl 4–5: Bedna s přísavnými náložemi / Obří zlatá runová bomba na zádech
      if (mp.path === 3 && mp.level >= 4) {
        if (mp.level >= 5) {
          drawDisk(ctx, -9, 0, 6.8, '#ffb300', OUTLINE, 1.8, true, '#ffff8d');
          drawGem(ctx, -9, 0, 3.5, '#d500f9', '#ffffff', 6);
        } else {
          drawBox(ctx, -11.5, -5.5, 6, 11, 1.5, '#6d4c41', OUTLINE, 1.5, true, '#8d6e63');
          drawDisk(ctx, -8.5, -2.5, 2, '#ab47bc', OUTLINE, 1, false);
          drawDisk(ctx, -8.5, 2.5, 2, '#ab47bc', OUTLINE, 1, false);
        }
      }

      // Zbraně v rukou zvěda
      const starCol = (mp.path === 1 && mp.level >= 4) ? '#ffd740' : (u2 >= 1 ? '#69f0ae' : '#cfd8dc');
      const centerCol = u0 >= 2 ? '#ff1744' : '#263238';

      // Levá ruka (-Y): Druhá hvězdice (C1 Lvl 3+), kouřová bomba (C2 Lvl 4+) nebo oslepující puma (C3 Lvl 3+)
      if (mp.path === 3 && mp.level >= 3) {
        // Černá oslepující bomba s jiskřícím doutnákem
        drawDisk(ctx, 7, -7.5, 4.5, '#212121', OUTLINE, 1.6, true, '#546e7a');
        drawStar(ctx, 10, -10, 3.5, 1.5, 4, '#ffff00', '#ff3d00', 1);
      } else if (mp.path === 1 && mp.level >= 3) {
        drawStar(ctx, 9, -7.5, 5.5, 2.2, 4, starCol, OUTLINE, 1.4);
        drawDisk(ctx, 9, -7.5, 1.5, centerCol, null, 0, false);
      }

      // Pravá ruka (+Y): Hlavní hvězdice nebo vějíř 5 čepelí (C1 Lvl 4+)
      if (mp.path === 1 && mp.level >= 4) {
        for (let i = -2; i <= 2; i++) {
          const a = i * 0.22;
          const sx = 10 + Math.cos(a) * 4;
          const sy = Math.sin(a) * 9;
          drawStar(ctx, sx, sy, 4.8, 1.8, 4, '#ffd740', OUTLINE, 1.2, a);
        }
      } else {
        drawStar(ctx, 10.5, 6.5, 6, 2.4, 4, starCol, OUTLINE, 1.5);
        drawDisk(ctx, 10.5, 6.5, 1.6, centerCol, null, 0, false);
      }

      // Hlava, kukla a maska
      drawDisk(ctx, 1, 0, 5.8, suitCol, OUTLINE, 1.8, true, suitHi);
      // Výřez pro oči a maska přes ústa
      drawBox(ctx, 2.5, -4, 4, 8, 1.5, '#ffccbc', OUTLINE, 1.3, false);
      drawBox(ctx, 3.5, -4.2, 3.5, 8.4, 1.5, maskCol, OUTLINE, 1.3, false);

      // Ochranné stínítko (C3 Lvl 3+) nebo planoucí oči (C3 Lvl 5)
      if (mp.path === 3 && mp.level >= 3) {
        drawBox(ctx, 3, -4.5, 3, 9, 1, mp.level >= 5 ? '#ea80fc' : '#80d8ff', OUTLINE, 1.3, false, '#ffffff');
      } else {
        ctx.fillStyle = '#111111';
        ctx.beginPath();
        ctx.arc(4.2, -2, 1.1, 0, TAU);
        ctx.arc(4.2, 2, 1.1, 0, TAU);
        ctx.fill();
      }

      ctx.restore();
    }
  };
})();

// ── 2. část: Gryfí jezdec, Obléhací moždíř, Trpasličí inženýr ──
(function () {
  const TDS = window.TDS || (window.TDS = {});

  // Lokální konstanty kresleného stylu
  const OUTLINE = '#111111';
  const SHADOW_COL = 'rgba(10, 15, 8, 0.28)';
  const PI = Math.PI;
  const TAU = PI * 2;

  // Lokální offscreen cache pro statické části extra objektů (pěna, podstavce střílen)
  const localCache = new Map();

  // ============================================================================
  // LOKÁLNÍ POMOCNÉ FUNKCE (Seedovaná náhoda, Tvary, Stíny, Odlesky, Materiály)
  // ============================================================================

  let m_w = 123456789;
  let m_z = 987654321;
  const mask = 0xffffffff;

  function seed(i) {
    m_w = (123456789 + i) & mask;
    m_z = (987654321 - i) & mask;
  }

  function rand() {
    m_z = (36969 * (m_z & 65535) + (m_z >> 16)) & mask;
    m_w = (18000 * (m_w & 65535) + (m_w >> 16)) & mask;
    const result = ((m_z << 16) + (m_w & 65535)) >>> 0;
    return result / 4294967296;
  }

  function getCachedCanvas(key, w, h, drawFn) {
    let c = localCache.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(w));
      c.height = Math.max(1, Math.ceil(h));
      const cctx = c.getContext('2d');
      cctx.translate(c.width * 0.5, c.height * 0.5);
      drawFn(cctx);
      localCache.set(key, c);
    }
    return c;
  }

  /**
   * Vlastní zaoblený obdélník (náhrada za zakázaný ctx.roundRect)
   */
  function roundRect(ctx, x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    const maxR = Math.min(w, h) * 0.5;
    const rad = Math.max(0, Math.min(r || 0, maxR));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function fillAndStroke(ctx, fillStyle, strokeStyle = OUTLINE, lineWidth = 2) {
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle && lineWidth > 0) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  function drawShape(ctx, pathFn, fillStyle, strokeStyle = OUTLINE, lineWidth = 2, hasShadow = true, shX = 2.5, shY = 3) {
    if (hasShadow) {
      ctx.save();
      ctx.translate(shX, shY);
      ctx.beginPath();
      pathFn(ctx);
      ctx.fillStyle = SHADOW_COL;
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    pathFn(ctx);
    fillAndStroke(ctx, fillStyle, strokeStyle, lineWidth);
    ctx.restore();
  }

  function drawHighlight(ctx, pathFn, fillStyle) {
    ctx.save();
    ctx.beginPath();
    pathFn(ctx);
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
  }

  function drawDisk(ctx, x, y, r, fill, stroke = OUTLINE, lw = 2, hasShadow = true, hiFill = null) {
    drawShape(ctx, c => c.arc(x, y, r, 0, TAU), fill, stroke, lw, hasShadow);
    if (hiFill) {
      drawHighlight(ctx, c => c.arc(x - r * 0.22, y - r * 0.22, r * 0.58, 0, TAU), hiFill);
    }
  }

  function drawBox(ctx, x, y, w, h, r, fill, stroke = OUTLINE, lw = 2, hasShadow = true, hiFill = null) {
    drawShape(ctx, c => roundRect(c, x, y, w, h, r), fill, stroke, lw, hasShadow);
    if (hiFill) {
      drawHighlight(ctx, c => roundRect(c, x + 1.5, y + 1.5, Math.max(1, w - 3), Math.max(1, h * 0.38), r * 0.6), hiFill);
    }
  }

  function polyPath(ctx, x, y, r, sides, rotOffset = 0) {
    for (let i = 0; i < sides; i++) {
      const a = rotOffset + (i * TAU) / sides;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawGem(ctx, x, y, r, baseCol, hiCol, sides = 6, rot = 0) {
    drawShape(ctx, c => polyPath(c, x, y, r, sides, rot), baseCol, OUTLINE, 1.5, false);
    drawHighlight(ctx, c => c.arc(x - r * 0.24, y - r * 0.24, r * 0.42, 0, TAU), hiCol);
  }

  function drawStar(ctx, x, y, rOuter, rInner, points, fill, stroke = OUTLINE, lw = 1.5, rot = 0) {
    drawShape(ctx, c => {
      for (let i = 0; i < points * 2; i++) {
        const a = rot + (i * PI) / points;
        const rad = i % 2 === 0 ? rOuter : rInner;
        const px = x + Math.cos(a) * rad;
        const py = y + Math.sin(a) * rad;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    }, fill, stroke, lw, false);
  }

  function drawStoneCircleBase(ctx, r, baseCol, blockCol, hiCol, crackSeed = 1) {
    drawDisk(ctx, 0, 0, r, baseCol, OUTLINE, 2.2, true);
    drawHighlight(ctx, c => c.arc(-r * 0.14, -r * 0.14, r * 0.76, 0, TAU), hiCol);

    const segs = 8;
    for (let i = 0; i < segs; i++) {
      const a1 = (i / segs) * TAU + 0.05;
      const a2 = ((i + 1) / segs) * TAU - 0.05;
      const isLit = i >= 3 && i <= 6;
      drawShape(ctx, c => {
        c.arc(0, 0, r, a1, a2);
        c.arc(0, 0, r * 0.74, a2, a1, true);
        c.closePath();
      }, isLit ? hiCol : blockCol, OUTLINE, 1.5, false);
    }

    seed(crackSeed);
    ctx.save();
    ctx.strokeStyle = 'rgba(17, 17, 17, 0.4)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.12);
    ctx.lineTo(0, r * 0.08);
    ctx.lineTo(r * 0.25, -r * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  function drawWoodDeckBase(ctx, r, woodCol, woodHi, rimCol) {
    drawDisk(ctx, 0, 0, r, rimCol, OUTLINE, 2.2, true);
    drawDisk(ctx, 0, 0, r - 2.5, woodCol, OUTLINE, 1.6, false, woodHi);

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.5, 0, TAU);
    ctx.clip();

    ctx.strokeStyle = 'rgba(17, 17, 17, 0.38)';
    ctx.lineWidth = 1.3;
    for (let py = -r + 6; py <= r - 6; py += 6.5) {
      ctx.beginPath();
      ctx.moveTo(-r, py);
      ctx.lineTo(r, py);
      ctx.stroke();
    }
    ctx.restore();
  }

  function getMainPath(up) {
    const u0 = (up && up[0]) || 0;
    const u1 = (up && up[1]) || 0;
    const u2 = (up && up[2]) || 0;
    if (u0 >= 3) return { path: 1, level: u0, u0, u1, u2 };
    if (u1 >= 3) return { path: 2, level: u1, u0, u1, u2 };
    if (u2 >= 3) return { path: 3, level: u2, u0, u1, u2 };
    const maxL = Math.max(u0, u1, u2);
    const p = maxL === 0 ? 0 : (u0 === maxL ? 1 : (u1 === maxL ? 2 : 3));
    return { path: p, level: maxL, u0, u1, u2 };
  }

  // ============================================================================
  // 1. NOVÉ STŘELY (TDS.projectileDrawers)
  // Střela míří doprava (+X) kolem bodu 0,0 a vejde se do 48 × 48 px.
  // ============================================================================

  TDS.projectileDrawers = Object.assign(TDS.projectileDrawers || {}, {

    /**
     * 'gryfDart' — Opeřená ocelová šipka se zlatými letkami vystřelená ze vzduchu (Gryfí jezdec)
     */
    gryfDart: function (ctx) {
      ctx.save();
      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(1.5, 3, 12, 3, 0, 0, TAU);
      ctx.fill();

      // Zlaté opeření vzadu (-X)
      for (const side of [-1, 1]) {
        drawShape(ctx, c => {
          c.moveTo(-5, 0);
          c.lineTo(-13, side * 5);
          c.lineTo(-10, 0);
          c.closePath();
        }, '#ffd740', OUTLINE, 1.4, false);
      }

      // Dřík šipky
      drawBox(ctx, -10, -1.5, 14, 3, 1, '#8d6e63', OUTLINE, 1.4, false, '#bcaaa4');

      // Ocelový hrot (+X)
      drawShape(ctx, c => {
        c.moveTo(2, -4);
        c.lineTo(13, 0);
        c.lineTo(2, 4);
        c.lineTo(4, 0);
        c.closePath();
      }, '#cfd8dc', OUTLINE, 1.6, false);

      drawHighlight(ctx, c => {
        c.moveTo(3.5, -2.5);
        c.lineTo(11.5, 0);
        c.lineTo(3.5, 0);
        c.closePath();
      }, '#ffffff');
      ctx.restore();
    },

    /**
     * 'rocket' — Naváděná dračí raketa s mosazným tělem a plamennou tryskou (Gryfí jezdec Cesta 1)
     */
    rocket: function (ctx) {
      ctx.save();
      // Plamen z trysky (-X)
      drawShape(ctx, c => {
        c.moveTo(-9, -3.5);
        c.lineTo(-19, 0);
        c.lineTo(-9, 3.5);
        c.closePath();
      }, '#ff6d00', OUTLINE, 1.3, false);
      drawHighlight(ctx, c => {
        c.moveTo(-9, -1.8);
        c.lineTo(-15, 0);
        c.lineTo(-9, 1.8);
        c.closePath();
      }, '#ffff00');

      // Křidélka stabilizátoru
      for (const side of [-1, 1]) {
        drawShape(ctx, c => {
          c.moveTo(-4, side * 3);
          c.lineTo(-11, side * 7.5);
          c.lineTo(-10, side * 3);
          c.closePath();
        }, '#b71c1c', OUTLINE, 1.4, false);
      }

      // Mosazné tělo rakety
      drawBox(ctx, -10, -4, 16, 8, 2, '#ffb300', OUTLINE, 1.8, true, '#fff59d');

      // Rudá dračí hlavice (+X)
      drawShape(ctx, c => {
        c.moveTo(5, -4.2);
        c.quadraticCurveTo(11, -3, 15, 0);
        c.quadraticCurveTo(11, 3, 5, 4.2);
        c.closePath();
      }, '#d50000', OUTLINE, 1.7, false);
      drawHighlight(ctx, c => {
        c.moveTo(6, -2.6);
        c.lineTo(13, 0);
        c.lineTo(6, 0);
        c.closePath();
      }, '#ff8a80');
      ctx.restore();
    },

    /**
     * 'shell' — Výbušný dělostřelecký granát s mosaznou špičkou (Gryfí jezdec Cesta 3)
     */
    shell: function (ctx) {
      ctx.save();
      drawBox(ctx, -11, -4.5, 13, 9, 2, '#455a64', OUTLINE, 1.8, true, '#90a4ae');
      // Mosazný vodicí kroužek
      drawBox(ctx, -2, -5, 3.5, 10, 1, '#ffd740', OUTLINE, 1.3, false, '#ffff8d');
      // Špičatá výbušná hlavice (+X)
      drawShape(ctx, c => {
        c.moveTo(1.5, -4.5);
        c.quadraticCurveTo(9, -3.5, 14, 0);
        c.quadraticCurveTo(9, 3.5, 1.5, 4.5);
        c.closePath();
      }, '#ff3d00', OUTLINE, 1.7, false);
      drawHighlight(ctx, c => {
        c.moveTo(2.5, -2.8);
        c.lineTo(12, 0);
        c.lineTo(2.5, 0);
        c.closePath();
      }, '#ffcc80');
      ctx.restore();
    },

    /**
     * 'mortarShell' — Velká černá litinová puma s kouřovou stopou a jiskřícím doutnákem (Obléhací moždíř)
     */
    mortarShell: function (ctx) {
      ctx.save();
      // Kouřová stopa vzadu (-X)
      drawDisk(ctx, -14, 1, 4.5, 'rgba(176, 190, 197, 0.55)', null, 0, false);
      drawDisk(ctx, -9, -1, 6, 'rgba(207, 216, 220, 0.7)', null, 0, false);

      // Litinová koule pumy
      drawDisk(ctx, 2, 0, 10.5, '#263238', OUTLINE, 2.2, true, '#607d8b');
      drawHighlight(ctx, c => c.arc(-1.5, -3.5, 3.5, 0, TAU), '#b0bec5');

      // Mosazné hrdlo a hořící doutnák
      drawBox(ctx, -9, -2.5, 4, 5, 1, '#ffb300', OUTLINE, 1.4, false);
      drawStar(ctx, -11, 0, 5.5, 2.2, 5, '#ffff00', '#ff3d00', 1.2);
      ctx.restore();
    },

    /**
     * 'nail' — Dlouhý kovový hřebík s plochou hlavičkou vystřelený stlačenou párou (Trpasličí inženýr)
     */
    nail: function (ctx) {
      ctx.save();
      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(1, 2.5, 11, 2.5, 0, 0, TAU);
      ctx.fill();

      // Plochá hlavička hřebu (-X)
      drawBox(ctx, -12, -4.5, 3.5, 9, 1.2, '#78909c', OUTLINE, 1.6, false, '#eceff1');

      // Dřík a ostrá špička hřebu (+X)
      drawShape(ctx, c => {
        c.moveTo(-8.5, -2.2);
        c.lineTo(6, -2.2);
        c.lineTo(13, 0);
        c.lineTo(6, 2.2);
        c.lineTo(-8.5, 2.2);
        c.closePath();
      }, '#b0bec5', OUTLINE, 1.6, false);

      // Kovový odlesk a závit
      drawHighlight(ctx, c => {
        c.moveTo(-7.5, -1.3);
        c.lineTo(10, 0);
        c.lineTo(-7.5, 0);
        c.closePath();
      }, '#ffffff');
      ctx.restore();
    },

    /**
     * 'plasma' — Zářící fialovo-modrý plazmový výboj z automatů (Trpasličí inženýr Lvl 5)
     */
    plasma: function (ctx) {
      ctx.save();
      // Vnější energetická záře
      drawHighlight(ctx, c => c.ellipse(-1, 0, 14, 7.5, 0, 0, TAU), 'rgba(213, 0, 249, 0.35)');

      // Plazmový ohon
      drawShape(ctx, c => {
        c.moveTo(-14, 0);
        c.quadraticCurveTo(-2, -6.5, 7, -4.5);
        c.arc(5, 0, 5.5, -PI * 0.4, PI * 0.4);
        c.quadraticCurveTo(-2, 6.5, -14, 0);
        c.closePath();
      }, '#aa00ff', OUTLINE, 1.6, false);

      // Bílo-azurové jádro
      drawDisk(ctx, 4, 0, 4.5, '#00e5ff', null, 0, false, '#ffffff');
      ctx.restore();
    }
  });

  // ============================================================================
  // 2. EXTRA OBJEKTY NA CESTĚ A VE VZDUCHU (<id>Extra)
  // ============================================================================

  /**
   * TDS.gryfi_jezdecExtra(ctx, kind, x, y, ang, ts, s)
   * Podporované hodnoty kind:
   * - 'gryf' : Letící gryf s rytířem v sedle kreslený shora (ang = směr letu, s.up = [a,b,c] úrovně vylepšení věže).
   *            Mění vzhled podle úrovní všech tří cest (rozpětí a počet křídel, zbroj, raketomety, pumy, arbalest či 3 věžičky).
   */
  TDS.gryfi_jezdecExtra = function (ctx, kind, x, y, ang, ts, s) {
    if (kind !== 'gryf') return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang || 0);

    const state = s || {};
    const up = state.up || [0, 0, 0];
    const mp = getMainPath(up);
    const { u0, u1, u2 } = mp;
    const time = ts || 0;

    // Plynulý mávavý pohyb křídel za letu
    const flapSpeed = u0 >= 1 ? 0.014 : 0.01;
    const flap = Math.sin(time * flapSpeed) * 0.22;

    // 1. Stín letícího gryfa hluboko pod ním na zemi
    ctx.save();
    ctx.translate(10, 14);
    ctx.fillStyle = 'rgba(10, 15, 8, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 24, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 2. Vzdušná či ohnivá stopa za křídly (C1 Lvl 4+ nebo C2 Lvl 5)
    if (mp.path === 1 && mp.level >= 4) {
      drawHighlight(ctx, c => c.ellipse(-18, 0, 14, 9, 0, 0, TAU), 'rgba(128, 216, 255, 0.35)');
      if (mp.level >= 5) {
        // Zářící svatozář Pána nebeské pevnosti
        ctx.strokeStyle = '#ffd740';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, TAU);
        ctx.stroke();
      }
    } else if (mp.path === 2 && mp.level >= 5) {
      drawHighlight(ctx, c => c.ellipse(-18, 0, 16, 11, 0, 0, TAU), 'rgba(255, 109, 0, 0.38)');
    }

    // Určení barev peří a zbroje podle hlavní cesty
    let bodyCol = '#8d6e63';
    let wingCol = '#a1887f';
    let tipCol = u0 >= 1 ? '#ffffff' : '#d7ccc8';
    let armorCol = null;

    if (mp.path === 1 && mp.level >= 4) {
      bodyCol = '#e1f5fe'; wingCol = '#ffffff'; tipCol = '#ffd740'; armorCol = '#ffd740';
    } else if (mp.path === 2 && mp.level === 4) {
      bodyCol = '#37474f'; wingCol = '#263238'; tipCol = '#d50000'; armorCol = '#b71c1c';
    } else if (mp.path === 2 && mp.level >= 5) {
      bodyCol = '#ff6d00'; wingCol = '#ff3d00'; tipCol = '#ffff00'; armorCol = '#ffd740';
    } else if (mp.path === 3 && mp.level >= 4) {
      bodyCol = '#607d8b'; wingCol = '#78909c'; tipCol = '#ffd740'; armorCol = '#ffb300';
    }

    // 3. Křídla gryfa (u C1 Lvl 5 čtyři křídla arcigryfa, jinak dvě mohutná křídla)
    const wingSpan = u0 >= 1 ? 26 : 22;
    const drawWingPair = (xOff, scaleW, flapAdd) => {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(xOff, side * 5);
        ctx.rotate(side * (flap + flapAdd));

        // Hlavní peruť
        drawShape(ctx, c => {
          c.moveTo(5, 0);
          c.quadraticCurveTo(2, side * wingSpan * scaleW * 0.6, -7, side * wingSpan * scaleW);
          c.lineTo(-13, side * wingSpan * scaleW * 0.75);
          c.lineTo(-9, side * wingSpan * scaleW * 0.45);
          c.lineTo(-12, side * wingSpan * scaleW * 0.25);
          c.lineTo(-6, 0);
          c.closePath();
        }, wingCol, OUTLINE, 2, false);

        // Světlé letky na koncích křídel
        drawHighlight(ctx, c => {
          c.moveTo(2, side * 3);
          c.quadraticCurveTo(0, side * wingSpan * scaleW * 0.55, -7, side * wingSpan * scaleW * 0.92);
          c.lineTo(-11, side * wingSpan * scaleW * 0.68);
          c.closePath();
        }, tipCol);

        // C1 Lvl 3+: Mosazné odpalovače raket pod křídly
        if (mp.path === 1 && mp.level >= 3) {
          drawBox(ctx, -3, side * 9 - 2, 11, 4, 1, '#ffb300', OUTLINE, 1.4, false);
          drawDisk(ctx, 8, side * 9, 1.8, '#d50000', OUTLINE, 1, false);
        }
        ctx.restore();
      }
    };

    if (mp.path === 1 && mp.level >= 5) {
      drawWingPair(-7, 0.82, -0.18);
      drawWingPair(3, 1.08, 0.1);
    } else {
      drawWingPair(0, 1.0, 0);
    }

    // 4. Ocas a lví zadní část těla (-X)
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.quadraticCurveTo(-18, Math.sin(time * 0.008) * 4, -22, 0);
    ctx.stroke();
    drawDisk(ctx, -22, 0, 3.2, tipCol, OUTLINE, 1.4, false);

    // Trup gryfa
    drawShape(ctx, c => c.ellipse(0, 0, 14, 8.5, 0, 0, TAU), bodyCol, OUTLINE, 2.2, false);
    if (armorCol) {
      drawShape(ctx, c => c.ellipse(1, 0, 11, 6.5, 0, 0, TAU), armorCol, OUTLINE, 1.6, false);
    }

    // Přední pařáty (u2 >= 1 okované ocelovými drápy)
    const clawCol = u2 >= 1 ? '#cfd8dc' : '#ffb300';
    for (const side of [-1, 1]) {
      drawBox(ctx, 9, side * 6 - 1.8, 6, 3.6, 1, clawCol, OUTLINE, 1.4, false);
    }

    // Cesta 2 Lvl 1–4: Náklad pum nebo obří sud pod břichem / v pařátech
    if (u1 >= 1) {
      if (mp.path === 2 && mp.level >= 4) {
        drawBox(ctx, 6, -9, 8, 5, 1.5, '#ffb300', OUTLINE, 1.5, false);
        drawBox(ctx, 6, 4, 8, 5, 1.5, '#ffb300', OUTLINE, 1.5, false);
      } else {
        drawDisk(ctx, -4, -7.5, 3.2, '#212121', OUTLINE, 1.3, false);
        drawDisk(ctx, -4, 7.5, 3.2, '#212121', OUTLINE, 1.3, false);
      }
    }

    // 5. Hlava gryfa (+X) s orlím zobákem
    drawDisk(ctx, 12, 0, 6.2, tipCol, OUTLINE, 2, false, '#ffffff');
    if ((mp.path === 1 && mp.level >= 3) || armorCol) {
      // Přilbice gryfa
      drawShape(ctx, c => {
        c.moveTo(8, -5.5); c.lineTo(16, 0); c.lineTo(8, 5.5); c.closePath();
      }, armorCol || '#90a4ae', OUTLINE, 1.5, false);
    }
    // Zahnutý zlatý zobák
    drawShape(ctx, c => {
      c.moveTo(16, -3); c.lineTo(22, 0); c.lineTo(16, 3); c.closePath();
    }, '#ffb300', OUTLINE, 1.6, false);

    // Oči gryfa (u1 >= 2 jasně zlatě svítí)
    ctx.fillStyle = u1 >= 2 ? '#ffff00' : '#111111';
    ctx.beginPath();
    ctx.arc(14.5, -2.6, 1.4, 0, TAU);
    ctx.arc(14.5, 2.6, 1.4, 0, TAU);
    ctx.fill();

    // 6. Sedlo, jezdec nebo střelecká nástavba na hřbetě
    // C1 Lvl 2+: Bubnové toulce po stranách sedla
    if (u0 >= 2) {
      drawDisk(ctx, -3, -7, 3.2, '#5d4037', OUTLINE, 1.3, false, '#ffd740');
      drawDisk(ctx, -3, 7, 3.2, '#5d4037', OUTLINE, 1.3, false, '#ffd740');
    }

    if (mp.path === 3 && mp.level >= 5) {
      // C3 Lvl 5: Létající citadela — Pancéřovaná věž se třemi zlatými kanóny na zádech gryfa
      drawBox(ctx, -8, -7.5, 14, 15, 3, '#37474f', OUTLINE, 2, false, '#78909c');
      for (const cy of [-4.5, 0, 4.5]) {
        drawBox(ctx, 2, cy - 1.6, 10, 3.2, 1, '#ffd740', OUTLINE, 1.4, false);
      }
      drawDisk(ctx, -1, 0, 5, '#ffb300', OUTLINE, 1.6, false, '#ffff8d');
    } else if (mp.path === 3 && mp.level === 4) {
      // C3 Lvl 4: Přízrak oblohy — Dvojhlavňové mechanické dělo na hřbetě
      drawDisk(ctx, -1, 0, 6.5, '#455a64', OUTLINE, 1.8, false, '#90a4ae');
      drawBox(ctx, 2, -4, 11, 3, 1, '#ffd740', OUTLINE, 1.4, false);
      drawBox(ctx, 2, 1, 11, 3, 1, '#ffd740', OUTLINE, 1.4, false);
    } else {
      // Královský jezdec v sedle
      const cloakCol = u0 >= 1 ? '#1976d2' : '#c62828';
      drawShape(ctx, c => {
        c.moveTo(0, -5); c.lineTo(-9, -6.5); c.lineTo(-7, 0); c.lineTo(-9, 6.5); c.lineTo(0, 5); c.closePath();
      }, cloakCol, OUTLINE, 1.5, false);

      // Přilba jezdce
      drawDisk(ctx, 0, 0, 4.8, armorCol || '#cfd8dc', OUTLINE, 1.6, false, '#ffffff');

      // C3 Lvl 3: Opakovací trpasličí arbalest na otočném kloubu
      if (mp.path === 3 && mp.level === 3) {
        drawBox(ctx, 3, -1.5, 9, 3, 1, '#5d4037', OUTLINE, 1.3, false);
        ctx.strokeStyle = '#cfd8dc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(8, -6.5); ctx.quadraticCurveTo(12, 0, 8, 6.5);
        ctx.stroke();
      }
    }

    ctx.restore();
  };

  /**
   * TDS.oblehaci_mozdirExtra(ctx, kind, x, y, ang, ts, s)
   * Podporované hodnoty kind:
   * - 'target' : Zaměřovací terč dopadu na zemi (s.r = poloměr výbuchu v px, s.sel = boolean zda je věž vybraná).
   */
  TDS.oblehaci_mozdirExtra = function (ctx, kind, x, y, ang, ts, s) {
    if (kind !== 'target') return;
    ctx.save();
    ctx.translate(x, y);

    const state = s || {};
    const rad = state.r || 52;
    const isSel = Boolean(state.sel);
    const time = ts || 0;
    const spin = time * 0.0018;

    // Pokud je věž vybraná (s.sel) nebo jako jemná indikace poloměru výbuchu (s.r)
    ctx.save();
    ctx.rotate(spin);
    ctx.strokeStyle = isSel ? '#ff5252' : 'rgba(255, 82, 82, 0.42)';
    ctx.lineWidth = isSel ? 2.5 : 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    if (isSel) {
      drawHighlight(ctx, c => c.arc(0, 0, rad, 0, TAU), 'rgba(255, 23, 68, 0.10)');
    }

    // Vnitřní kreslený zaměřovací kříž s tmavým obrysem
    const pulse = 1 + Math.sin(time * 0.008) * 0.08;
    ctx.scale(pulse, pulse);

    // Vnější červeno-žlutý prstenec terče
    drawShape(ctx, c => {
      c.arc(0, 0, 14, 0, TAU);
      c.arc(0, 0, 9.5, TAU, 0, true);
      c.closePath();
    }, '#ff1744', OUTLINE, 1.6, false);

    // 4 střelecké rysky po obvodu
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * PI) / 2);
      drawBox(ctx, 11, -1.8, 6, 3.6, 1, '#ffd740', OUTLINE, 1.3, false);
      ctx.restore();
    }

    // Středová tečka terče
    drawDisk(ctx, 0, 0, 3.5, '#ffea00', OUTLINE, 1.4, false, '#ffffff');
    ctx.restore();
  };

  /**
   * TDS.trpaslici_inzenyrExtra(ctx, kind, x, y, ang, ts, s)
   * Podporované hodnoty kind:
   * - 'foam'                 : Alchymistická bělostná čisticí pěna na cestě s bublinkami (Cesta 2 Lvl 3+).
   * - 'cage'                 : Mechanická trpasličí klec na cestě (s.fill = 0–1 naplnění, s.tier5 = diamantová klec).
   * - 'sentry_basic'         : Základní automatická hřebíková střílna (Cesta 1 Lvl 1–3, ang = míření, s.firing = 0–1).
   * - 'sentry_crushing_mace' : Střílna Drtící palcát proti Zlatým slizům (Cesta 1 Lvl 4).
   * - 'sentry_explosion_bomb': Střílna Pumomet pro plošné výbuchy (Cesta 1 Lvl 4).
   * - 'sentry_laser_beam'    : Střílna Ohnivý paprsek s rubínovou čočkou (Cesta 1 Lvl 4).
   * - 'sentry_frost_pulse'   : Střílna Mrazicí věžička s ledovým krystalem (Cesta 1 Lvl 4).
   * - 'sentry_plasma'        : Runová plazmová střílna s trojitou hlavní (Cesta 1 Lvl 5).
   */
  TDS.trpaslici_inzenyrExtra = function (ctx, kind, x, y, ang, ts, s) {
    ctx.save();
    ctx.translate(x, y);

    const state = s || {};
    const time = ts || 0;
    const firing = state.firing || 0;

    if (kind === 'foam') {
      // Statický podklad pěny z offscreen cache + živé bublinky
      const foamCvs = getCachedCanvas('extra_eng_foam', 44, 44, c => {
        const blobs = [
          [0, 0, 14], [-9, -5, 10], [9, -4, 10.5], [-7, 6, 10], [8, 6, 9.5], [0, -8, 9]
        ];
        c.fillStyle = OUTLINE;
        for (const [bx, by, br] of blobs) {
          c.beginPath(); c.arc(bx, by, br + 2, 0, TAU); c.fill();
        }
        c.fillStyle = '#e1f5fe';
        for (const [bx, by, br] of blobs) {
          c.beginPath(); c.arc(bx, by, br, 0, TAU); c.fill();
        }
        c.fillStyle = '#ffffff';
        for (const [bx, by, br] of blobs) {
          c.beginPath(); c.arc(bx - 1.5, by - 1.5, br * 0.72, 0, TAU); c.fill();
        }
      });
      ctx.rotate(ang || 0);
      ctx.drawImage(foamCvs, -22, -22);

      // Animované praskající bublinky na pěně
      for (let i = 0; i < 3; i++) {
        const bPhase = (time * 0.004 + i * 0.33) % 1;
        const bx = Math.cos(i * 2.1) * 8;
        const by = Math.sin(i * 2.1) * 6;
        const br = 1.5 + bPhase * 2.8;
        drawDisk(ctx, bx, by, br, '#80d8ff', OUTLINE, 1.1, false, '#ffffff');
      }
      ctx.restore();
      return;
    }

    if (kind === 'cage') {
      // Mechanická klecová past na cestě (s.fill = 0..1)
      ctx.rotate(ang || 0);
      const fill = Math.max(0, Math.min(1, state.fill || 0));
      const isTier5 = Boolean(state.tier5);

      // Třesení klece, když je téměř plná
      if (fill > 0.7) {
        ctx.translate(Math.sin(time * 0.05) * 1.5, Math.cos(time * 0.04) * 1.5);
      }

      const frameCol = isTier5 ? '#00e5ff' : '#ffb300';
      const innerCol = '#263238';

      // Podstavec klece
      drawBox(ctx, -14, -14, 28, 28, 4, frameCol, OUTLINE, 2.2, true, isTier5 ? '#e0f7fa' : '#fff59d');
      drawBox(ctx, -10.5, -10.5, 21, 21, 2, innerCol, OUTLINE, 1.6, false);

      // Uvězněný slizovo-zlatý obsah uvnitř klece podle s.fill
      if (fill > 0.02) {
        const slR = 3 + fill * 7.2;
        drawDisk(ctx, 0, 0, slR, fill >= 0.95 ? '#ffd740' : '#00e676', OUTLINE, 1.5, false, '#ffffff');
      }

      // Ozubené čelisti / mříže klece, které se svírají s rostoucím s.fill
      const jawClose = fill * 5.5;
      for (const side of [-1, 1]) {
        const jy = side * (9.5 - jawClose);
        drawBox(ctx, -10, jy - 2.2, 20, 4.4, 1, '#90a4ae', OUTLINE, 1.5, false, '#eceff1');
      }
      ctx.restore();
      return;
    }

    // Automatické střílny inženýra (kind = 'sentry_*')
    const isPlasma = kind === 'sentry_plasma';
    const baseKey = isPlasma ? 'sentry_base_plasma' : 'sentry_base_std';
    const baseCvs = getCachedCanvas(baseKey, 34, 34, c => {
      // 3 kovové nožky trojnožky
      for (let i = 0; i < 3; i++) {
        c.save();
        c.rotate((i * TAU) / 3 + PI / 6);
        drawBox(c, 4, -2.2, 10, 4.4, 1.2, isPlasma ? '#ffb300' : '#455a64', OUTLINE, 1.5, true);
        c.restore();
      }
      drawDisk(c, 0, 0, 9.5, isPlasma ? '#ffd740' : '#607d8b', OUTLINE, 1.8, false, isPlasma ? '#ffff8d' : '#b0bec5');
    });
    ctx.drawImage(baseCvs, -17, -17);

    // Otočná hlava střílny podle úhlu ang
    ctx.rotate(ang || 0);
    const recoil = firing * -2.5;
    ctx.translate(recoil, 0);

    if (kind === 'sentry_crushing_mace') {
      // Drtící palcát (žlutooranžová střílna s ostnatou koulí)
      drawBox(ctx, -4, -3, 14, 6, 1.5, '#ffb300', OUTLINE, 1.6, false);
      drawStar(ctx, 12, 0, 7.5, 4.5, 8, '#37474f', OUTLINE, 1.4);
      drawDisk(ctx, 0, 0, 6.5, '#ff8f00', OUTLINE, 1.8, false, '#ffe082');

    } else if (kind === 'sentry_explosion_bomb') {
      // Pumomet (červeno-černý moždířek na trojnožce)
      drawBox(ctx, -2, -5, 13, 10, 2, '#263238', OUTLINE, 1.8, false, '#546e7a');
      drawBox(ctx, 9, -6, 3.5, 12, 1, '#d50000', OUTLINE, 1.5, false);
      drawDisk(ctx, -1, 0, 6.5, '#b71c1c', OUTLINE, 1.8, false, '#ff8a80');

    } else if (kind === 'sentry_laser_beam') {
      // Ohnivý paprsek (červeno-zlatá věžička s rubínovou čočkou)
      drawBox(ctx, -2, -3.2, 14, 6.4, 1.5, '#cfd8dc', OUTLINE, 1.6, false);
      drawGem(ctx, 12, 0, 4.2, '#ff1744', '#ff8a80', 6);
      drawDisk(ctx, 0, 0, 6.5, '#d50000', OUTLINE, 1.8, false, '#ff8a80');

    } else if (kind === 'sentry_frost_pulse') {
      // Mrazicí věžička (azurová s ledovým krystalem)
      drawBox(ctx, -2, -3.5, 13, 7, 1.5, '#4fc3f7', OUTLINE, 1.6, false);
      drawStar(ctx, 11, 0, 6.5, 3, 6, '#e1f5fe', OUTLINE, 1.3);
      drawDisk(ctx, 0, 0, 6.5, '#0288d1', OUTLINE, 1.8, false, '#81d4fa');

    } else if (kind === 'sentry_plasma') {
      // Lvl 5: Runová plazmová střílna
      for (const py of [-3.5, 0, 3.5]) {
        drawBox(ctx, 2, py - 1.3, 12, 2.6, 1, '#aa00ff', OUTLINE, 1.3, false);
      }
      drawDisk(ctx, 0, 0, 7.5, '#4a148c', OUTLINE, 1.8, false, '#ea80fc');
      drawGem(ctx, 0, 0, 4, '#00e5ff', '#ffffff', 6);

    } else {
      // 'sentry_basic' — Automatická hřebíková střílna
      drawBox(ctx, 0, -2.5, 13, 5, 1.2, '#37474f', OUTLINE, 1.6, false, '#90a4ae');
      drawDisk(ctx, -1, 0, 6.5, '#fdd835', OUTLINE, 1.8, false, '#fff59d');
    }

    // Záblesk výstřelu střílny (s.firing 0–1)
    if (firing > 0) {
      ctx.globalAlpha = firing;
      drawDisk(ctx, 16, 0, 4 + firing * 3, isPlasma ? '#00e5ff' : '#ffff00', null, 0, false, '#ffffff');
    }

    ctx.restore();
  };

  // ============================================================================
  // 3. KRESLÍŘI VĚŽÍ (TDS.drawers.<id> = { base(ctx, up), turret(ctx, up, s) })
  // ============================================================================

  TDS.drawers = TDS.drawers || {};

  // ============================================================================
  // VĚŽ 4: GRYFÍ JEZDEC (gryfi_jezdec, poloměr 24 px — Hnízdo a základna na zemi)
  // ============================================================================
  TDS.drawers.gryfi_jezdec = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // 1. Skalní či pevnostní podklad pod hnízdem
      if (mp.path === 1 && mp.level >= 4) {
        // C1 Lvl 4–5: Zlatomodrá královská přistávací svatyně / Nebeská pevnost
        const isLvl5 = mp.level >= 5;
        drawStoneCircleBase(
          ctx, 23,
          isLvl5 ? '#ffd740' : '#0288d1',
          isLvl5 ? '#ffb300' : '#01579b',
          '#ffffff',
          61
        );
      } else if (mp.path === 2 && mp.level >= 4) {
        // C2 Lvl 4–5: Černo-červená bombardovací základna se 4 runovými pumami v rozích
        drawStoneCircleBase(ctx, 23, '#263238', '#b71c1c', '#78909c', 62);
        if (mp.level >= 5) {
          for (let i = 0; i < 4; i++) {
            const a = (i * PI) / 2 + PI / 4;
            const bx = Math.cos(a) * 20;
            const by = Math.sin(a) * 20;
            drawDisk(ctx, bx, by, 5, '#212121', OUTLINE, 1.6, true, '#ff6d00');
            drawDisk(ctx, bx, by, 2, '#ffff00', null, 0, false);
          }
        }
      } else if (mp.path === 3 && mp.level >= 4) {
        // C3 Lvl 4–5: Pancéřovaná bašta Létající citadely
        drawShape(ctx, c => polyPath(c, 0, 0, 23, 8, PI / 8), '#455a64', OUTLINE, 2.2, true);
        drawDisk(ctx, 0, 0, 18.5, '#37474f', OUTLINE, 1.6, false, '#90a4ae');
      } else {
        // Přírodní skalní plošina pod hnízdem gryfa
        drawStoneCircleBase(ctx, 22.5, '#78909c', '#546e7a', '#cfd8dc', 60);
      }

      // 2. Propletené hnízdo gryfa uprostřed
      const nestCol = (mp.path === 1 && mp.level >= 5) ? '#ffe082' : '#795548';
      const nestHi = (mp.path === 1 && mp.level >= 5) ? '#ffffff' : '#a1887f';
      drawDisk(ctx, 0, 0, 16.5, nestCol, OUTLINE, 2, true, nestHi);

      // Větvičky po obvodu hnízda
      ctx.strokeStyle = '#4e342e';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
        ctx.lineTo(Math.cos(a + 0.35) * 16, Math.sin(a + 0.35) * 16);
        ctx.stroke();
      }

      // Vnitřní měkká výstelka hnízda s pírky a vejcem/erbem
      drawDisk(ctx, 0, 0, 11, '#5d4037', OUTLINE, 1.5, false);
      drawShape(ctx, c => c.ellipse(-2, -1, 4.5, 3.5, 0.3, 0, TAU), '#fff8e1', OUTLINE, 1.4, false);

      // 3. Doplňky na hnízdě podle vylepšení
      // Cesta 1 Lvl 2+: Zásobní toulce se šipkami u hnízda
      if (u0 >= 2) {
        drawDisk(ctx, -15, -12, 4.5, '#5d4037', OUTLINE, 1.5, true, '#ffd740');
      }

      // Cesta 2 Lvl 1+: Koš s černými pumami u hnízda
      if (u1 >= 1 && mp.level < 5) {
        drawDisk(ctx, -14, 13, 5.5, '#6d4c41', OUTLINE, 1.6, true);
        drawDisk(ctx, -15, 12, 2.5, '#212121', OUTLINE, 1, false);
        drawDisk(ctx, -12, 14, 2.5, '#212121', OUTLINE, 1, false);
      }

      // Cesta 3 Lvl 2+: Barevný směrový praporek na hnízdě
      if (u2 >= 2) {
        drawBox(ctx, 13, -16, 2.5, 10, 1, '#5d4037', OUTLINE, 1.3, false);
        drawShape(ctx, c => {
          c.moveTo(15, -16); c.lineTo(24, -13); c.lineTo(15, -10); c.closePath();
        }, '#29b6f6', OUTLINE, 1.4, true);
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);

      // Na hnízdě se otáčí směrový maják / muniční jeřáb / naváděcí arbalest
      if (mp.path === 2 && mp.level >= 3) {
        // C2 Lvl 3–5: Otočný muniční jeřáb nakládající pumy a obří sud se střelným prachem
        drawBox(ctx, -5, -2.8, 18, 5.6, 1.5, '#5d4037', OUTLINE, 1.8, true, '#8d6e63');
        drawDisk(ctx, -3, 0, 5.5, '#37474f', OUTLINE, 1.6, false, '#90a4ae');
        const bombCol = mp.level >= 4 ? '#ffb300' : '#212121';
        drawDisk(ctx, 12, 0, 5.2, bombCol, OUTLINE, 1.6, true, mp.level >= 4 ? '#ffff8d' : '#607d8b');
      } else if (mp.path === 1 && mp.level >= 3) {
        // C1 Lvl 3–5: Otočný raketový / nebeský krystalový maják uprostřed hnízda
        drawDisk(ctx, 0, 0, 6.5, '#ffb300', OUTLINE, 1.8, true, '#fff59d');
        drawGem(ctx, 2, 0, 4.2, '#00e5ff', '#ffffff', 6);
      } else if (mp.path === 3 && mp.level >= 3) {
        // C3 Lvl 3–5: Otočný naváděcí dalekohled a korouhev
        drawDisk(ctx, 0, 0, 6, '#455a64', OUTLINE, 1.7, true, '#90a4ae');
        drawBox(ctx, -2, -2, 13, 4, 1.2, '#ffd740', OUTLINE, 1.5, false, '#ffff8d');
      } else {
        // Základní směrová korouhev rytíře v hnízdě
        drawDisk(ctx, 0, 0, 4.5, '#ffb300', OUTLINE, 1.5, false, '#fff59d');
        drawShape(ctx, c => {
          c.moveTo(-4, -2); c.lineTo(10, 0); c.lineTo(-4, 2); c.closePath();
        }, '#cfd8dc', OUTLINE, 1.4, false);
      }

      ctx.restore();
    }
  };

  // ============================================================================
  // VĚŽ 5: OBLÉHACÍ MOŽDÍŘ (oblehaci_mozdir, poloměr 24 px)
  // ============================================================================
  TDS.drawers.oblehaci_mozdir = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // 1. Pevnostní základna moždíře podle hlavní cesty
      if (mp.path === 1 && mp.level >= 4) {
        // C1 Lvl 4–5: Černo-žlutě pruhovaná baterie (Drsňák) / Černo-zlatý kolos s praskající zemí (Kladivo nebes)
        const isLvl5 = mp.level >= 5;
        drawShape(ctx, c => polyPath(c, 0, 0, 23.5, 8, PI / 8), '#212121', OUTLINE, 2.4, true);
        drawDisk(ctx, 0, 0, 18.5, isLvl5 ? '#ffb300' : '#37474f', OUTLINE, 1.8, false);
        // Výstražné žluté / zlaté patky po obvodu
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i * PI) / 2 + PI / 4);
          drawBox(ctx, 15, -4.5, 6.5, 9, 1.5, '#ffd740', OUTLINE, 1.5, false, '#ffff8d');
          ctx.restore();
        }
      } else if (mp.path === 2 && mp.level >= 4) {
        // C2 Lvl 4–5: Dělostřelecká baterie / Pán hromové palby (platinovo-zlatá pevnost)
        const isLvl5 = mp.level >= 5;
        drawStoneCircleBase(
          ctx, 23,
          isLvl5 ? '#eceff1' : '#546e7a',
          isLvl5 ? '#ffb300' : '#37474f',
          '#ffffff',
          72
        );
      } else if (mp.path === 3 && mp.level >= 4) {
        // C3 Lvl 4–5: Fialovo-zlatý runový kruh / Sopečná dračí baterie s lávovými puklinami
        const isLvl5 = mp.level >= 5;
        drawStoneCircleBase(
          ctx, 23,
          isLvl5 ? '#212121' : '#4a148c',
          isLvl5 ? '#d50000' : '#ffb300',
          isLvl5 ? '#ff6d00' : '#ea80fc',
          73
        );
      } else {
        // Standardní kamenně-dřevěné okopové postavení s pytli s pískem
        drawStoneCircleBase(ctx, 22.5, '#78909c', '#546e7a', '#b0bec5', 70);
        drawWoodDeckBase(ctx, 17, '#6d4c41', '#8d6e63', '#3e2723');
      }

      // 2. Doplňky úrovní 1–2 na základně
      // Cesta 1 Lvl 2+: Železné skoby zaražené po obvodu do země
      if (u0 >= 2 && mp.level < 4) {
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i * PI) / 2 + PI / 4);
          drawBox(ctx, 16, -2.5, 6, 5, 1, '#37474f', OUTLINE, 1.5, true, '#90a4ae');
          ctx.restore();
        }
      }

      // Cesta 1 Lvl 1+: Pyramida dělových koulí vedle moždíře
      if (u0 >= 1 || u1 >= 2 || u2 >= 2) {
        const ballR = u0 >= 1 ? 3.8 : 3.0;
        const ballCol = u2 >= 2 ? '#d84315' : '#263238';
        for (const [bx, by] of [[-14, 13], [-9, 15], [-12, 10]]) {
          drawDisk(ctx, bx, by, ballR, ballCol, OUTLINE, 1.4, true, u1 >= 2 ? '#ffd740' : '#78909c');
        }
      }

      // Cesta 2 Lvl 1+: Dřevěný skluz na koule a nabiják na tyči
      if (u1 >= 1 && mp.level < 4) {
        drawBox(ctx, -16, -15, 10, 5, 1, '#8d6e63', OUTLINE, 1.4, true);
      }

      // Cesta 3 Lvl 3: Bedna s jasně svítícími magickými světlicemi
      if (mp.path === 3 && mp.level === 3) {
        drawBox(ctx, -16, -15, 9, 7, 1.5, '#6d4c41', OUTLINE, 1.5, true);
        drawDisk(ctx, -13, -11.5, 2, '#ffff00', null, 0, false);
        drawDisk(ctx, -10, -11.5, 2, '#00e5ff', null, 0, false);
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // CESTA 2 (Lvl 3–5): Vícehlavňové moždířové baterie
      if (mp.path === 2 && mp.level >= 3) {
        const isLvl5 = mp.level >= 5;
        const isLvl4 = mp.level === 4;
        const count = isLvl5 ? 4 : (isLvl4 ? 3 : 2);

        // Otočný ozubený věnec a pásový podavač
        drawDisk(ctx, -2, 0, 13, isLvl5 ? '#ffb300' : '#37474f', OUTLINE, 2, true, isLvl5 ? '#fff59d' : '#78909c');

        const offsets = count === 4 ? [-7.5, -2.5, 2.5, 7.5] : (count === 3 ? [-6, 0, 6] : [-4.5, 4.5]);
        for (const oy of offsets) {
          drawBox(ctx, -6, oy - 2.4, 19, 4.8, 1.5, isLvl5 ? '#eceff1' : '#455a64', OUTLINE, 1.6, true, '#ffffff');
          drawBox(ctx, 10, oy - 2.8, 3.5, 5.6, 1, isLvl5 ? '#00e5ff' : '#ffb300', OUTLINE, 1.3, false);
        }
        ctx.restore();
        return;
      }

      // CESTA 3 (Lvl 3–5): Světlice odhalení -> Rozbíječ pečetí -> Popelavý soud (Dračí sopečná tlama)
      if (mp.path === 3 && mp.level >= 3) {
        const isLvl5 = mp.level >= 5;
        const isLvl4 = mp.level === 4;
        const bodyCol = isLvl5 ? '#b71c1c' : (isLvl4 ? '#6a1b9a' : '#ffb300');
        const hiCol = isLvl5 ? '#ff8a80' : (isLvl4 ? '#ea80fc' : '#fff59d');
        const coreCol = isLvl5 ? '#ffea00' : (isLvl4 ? '#00e5ff' : '#ffffff');

        // Lafeta
        drawBox(ctx, -11, -10, 16, 20, 3, '#263238', OUTLINE, 2, true, '#546e7a');
        // Masivní runová/dračí hlaveň
        drawBox(ctx, -8, -8, 21, 16, 4, bodyCol, OUTLINE, 2.2, true, hiCol);

        if (isLvl5) {
          // Zlaté dračí rohy po stranách tlamy
          for (const side of [-1, 1]) {
            drawShape(ctx, c => {
              c.moveTo(2, side * 8); c.lineTo(-6, side * 14); c.lineTo(-2, side * 8); c.closePath();
            }, '#ffd740', OUTLINE, 1.5, false);
          }
        }

        // Široké žhnoucí ústí hlavně (+X)
        drawDisk(ctx, 9, 0, 6.8, '#212121', OUTLINE, 1.8, false);
        drawDisk(ctx, 9, 0, 4.5, coreCol, null, 0, false, '#ffffff');
        ctx.restore();
        return;
      }

      // ZÁKLADNÍ MOŽDÍŘ A CESTA 1 (Lvl 1–5: Větší ráže -> Otřesná vlna -> Drsňák -> Kladivo nebes)
      const isC1L5 = mp.path === 1 && mp.level >= 5;
      const isC1L4 = mp.path === 1 && mp.level === 4;
      const isC1L3 = mp.path === 1 && mp.level === 3;

      const barrelW = isC1L5 ? 19 : (isC1L4 ? 17 : (u0 >= 1 ? 14.5 : 12));
      const barrelCol = isC1L5 ? '#212121' : (isC1L3 || isC1L4 ? '#455a64' : '#37474f');
      const rimCol = isC1L5 ? '#ffd740' : (u2 >= 2 ? '#e53935' : (u0 >= 1 ? '#ffb300' : '#78909c'));

      // Boční lafeta a odpružené písty (C1 Lvl 3+)
      drawBox(ctx, -11, -barrelW * 0.65, 16, barrelW * 1.3, 2.5, '#5d4037', OUTLINE, 2, true, '#8d6e63');
      if (mp.path === 1 && mp.level >= 3) {
        drawBox(ctx, -6, -barrelW * 0.8, 12, 3.5, 1, '#ffd740', OUTLINE, 1.4, false);
        drawBox(ctx, -6, barrelW * 0.8 - 3.5, 12, 3.5, 1, '#ffd740', OUTLINE, 1.4, false);
      }

      // Cesta 3 Lvl 1+: Mosazný kvadrant na boku moždíře
      if (u2 >= 1) {
        drawBox(ctx, -3, -barrelW * 0.72, 6, 2.5, 0.8, '#ffd740', OUTLINE, 1.2, false);
      }

      // Hlavní válcový tubus moždíře mířící šikmo vzhůru doprava (+X)
      drawBox(ctx, -9, -barrelW * 0.5, 21, barrelW, 4, barrelCol, OUTLINE, 2.2, true, '#90a4ae');

      // Zesílená obruč ústí hlavně
      drawBox(ctx, 8, -barrelW * 0.56, 5.5, barrelW * 1.12, 2, rimCol, OUTLINE, 1.8, false, '#fff59d');

      // Tmavý vnitřek hlavně (nebo žhnoucí runové jádro u Kladiva nebes)
      drawDisk(ctx, 9.5, 0, barrelW * 0.34, '#111111', OUTLINE, 1.4, false);
      if (isC1L5) {
        drawDisk(ctx, 9.5, 0, barrelW * 0.2, '#ff6d00', null, 0, false, '#ffff00');
      }

      // C1 Lvl 3+: Symbol lebky / runy na hřbetu hlavně
      if (mp.path === 1 && mp.level >= 3) {
        drawDisk(ctx, -1, 0, 3.5, isC1L5 ? '#ffd740' : '#eceff1', OUTLINE, 1.2, false);
      }

      ctx.restore();
    }
  };

  // ============================================================================
  // VĚŽ 6: TRPASLIČÍ INŽENÝR (trpaslici_inzenyr, poloměr 19 px)
  // ============================================================================
  TDS.drawers.trpaslici_inzenyr = {
    base: function (ctx, up) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // 1. Podstavec podle hlavní cesty
      if (mp.path === 1 && mp.level >= 5) {
        // C1 Lvl 5: Pán parních automatů — Levitující zlatá plošina s fialovým energetickým prstencem
        drawDisk(ctx, 0, 0, 19, '#ffb300', OUTLINE, 2.2, true, '#fff59d');
        drawDisk(ctx, 0, 0, 14.5, '#311b92', OUTLINE, 1.6, false);
        ctx.strokeStyle = '#ea80fc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 11.5, 0, TAU);
        ctx.stroke();
      } else if (mp.path === 2 && mp.level >= 5) {
        // C2 Lvl 5: Ultrataktování — Technomág obklopený třemi zlatými elektrickými prstenci
        drawStoneCircleBase(ctx, 18.5, '#263238', '#37474f', '#78909c', 82);
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 15.5, 0, TAU);
        ctx.stroke();
      } else if (mp.path === 3 && mp.level >= 5) {
        // C3 Lvl 5: Požírač králů — Monumentální zlatá trpasličí slévárna
        drawShape(ctx, c => polyPath(c, 0, 0, 19.5, 8, PI / 8), '#ffb300', OUTLINE, 2.2, true);
        drawDisk(ctx, 0, 0, 15, '#263238', OUTLINE, 1.6, false, '#546e7a');
      } else {
        // Dílenská podlaha z kovových plátů a dřeva
        drawStoneCircleBase(ctx, 18, '#607d8b', '#455a64', '#b0bec5', 80);
      }

      // 2. Doplňky u nohou inženýra
      // Cesta 1 Lvl 1+: Červená brašna s nářadím u nohou
      if (u0 >= 1 && !(mp.path === 1 && mp.level >= 5)) {
        drawBox(ctx, -14, 10, 9, 6, 1.5, '#d32f2f', OUTLINE, 1.5, true, '#ff8a80');
        drawBox(ctx, -11, 10, 3, 6, 0.5, '#ffd740', OUTLINE, 1, false);
      }

      // Cesta 2 Lvl 3+: Sud s bublající bílou pěnou
      if (mp.path === 2 && mp.level >= 3) {
        drawDisk(ctx, -12, -11, 5.2, '#0288d1', OUTLINE, 1.6, true);
        drawDisk(ctx, -12, -11, 3.2, '#ffffff', null, 0, false);
      }

      // Cesta 3 Lvl 4+: Otevřená železno-zlatá mechanická truhla / jeřáb
      if (mp.path === 3 && mp.level >= 4) {
        drawBox(ctx, -15, -14, 9, 8, 1.5, '#ffb300', OUTLINE, 1.6, true, '#ffff8d');
        drawBox(ctx, -13.5, -12.5, 6, 5, 1, '#212121', OUTLINE, 1.2, false);
      }

      ctx.restore();
    },

    turret: function (ctx, up, s) {
      ctx.save();
      const mp = getMainPath(up);
      const { u0, u1, u2 } = mp;

      // 1. Batoh na zádech inženýra (-X): Parní kotlík (u0 >= 2) nebo Elektrická cívka (C2 Lvl 4+)
      if (mp.path === 2 && mp.level >= 4) {
        // Teslova cívka sršící modré blesky
        drawDisk(ctx, -9.5, 0, 5.5, '#37474f', OUTLINE, 1.8, true, '#90a4ae');
        drawDisk(ctx, -9.5, 0, 3, '#00e5ff', OUTLINE, 1.2, false, '#ffffff');
      } else if (u0 >= 2) {
        // Měděný parní kotlík s tlakoměrem
        drawBox(ctx, -12, -5.5, 6, 11, 2, '#d84315', OUTLINE, 1.6, true, '#ff8a65');
        drawDisk(ctx, -9, 0, 2.5, '#fff8e1', OUTLINE, 1.1, false);
      }

      // 2. Tělo a plášť trpasličího inženýra
      let coatCol = '#1565c0';
      let coatHi = '#42a5f5';
      if (mp.path === 1 && mp.level >= 4) { coatCol = '#283593'; coatHi = '#ffd740'; }
      if (mp.path === 2 && mp.level >= 5) { coatCol = '#00838f'; coatHi = '#84ffff'; }
      if (mp.path === 3 && mp.level >= 3) { coatCol = '#4e342e'; coatHi = '#8d6e63'; }

      drawShape(ctx, c => {
        c.moveTo(2, -8.5);
        c.quadraticCurveTo(-7, -10, -10, -6.5);
        c.lineTo(-8, 0);
        c.lineTo(-10, 6.5);
        c.quadraticCurveTo(-7, 10, 2, 8.5);
        c.closePath();
      }, coatCol, OUTLINE, 2, true);

      drawHighlight(ctx, c => {
        c.moveTo(1, -6.5); c.lineTo(-7, -5); c.lineTo(-6, 0); c.closePath();
      }, coatHi);

      // Křížový nábojový pás přes hruď (C3 Lvl 3+)
      if (mp.path === 3 && mp.level >= 3) {
        ctx.strokeStyle = '#ffd740';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-5, -6); ctx.lineTo(4, 6);
        ctx.moveTo(-5, 6); ctx.lineTo(4, -6);
        ctx.stroke();
      }

      // 3. Levá ruka (-Y): Francouzský klíč (u0 >= 1), Pěnová hadice (C2 Lvl 3), Ovladač (C2 Lvl 4+) nebo 2. hřebíkomet (C3 Lvl 3+)
      if (mp.path === 3 && mp.level >= 3) {
        // Druhý těžký hřebíkomet v levé ruce
        drawBox(ctx, 2, -10.5, 13, 4.5, 1.2, '#455a64', OUTLINE, 1.6, true, '#90a4ae');
        drawBox(ctx, 13, -11, 3, 5.5, 1, '#ffd740', OUTLINE, 1.3, false);
      } else if (mp.path === 2 && mp.level >= 4) {
        // Zlatý přetaktovávací ovladač s anténkou
        drawBox(ctx, 4, -10, 7, 5, 1.2, '#ffb300', OUTLINE, 1.5, true, '#ffff8d');
        drawDisk(ctx, 12, -7.5, 2.2, '#00e5ff', null, 0, false);
      } else if (mp.path === 2 && mp.level === 3) {
        // Mosazná hadice stříkající pěnu
        drawBox(ctx, 3, -10, 12, 3.8, 1.2, '#ffb300', OUTLINE, 1.5, true);
        drawDisk(ctx, 15, -8.1, 2.8, '#e1f5fe', OUTLINE, 1.2, false);
      } else if (u0 >= 1) {
        // Ocelový francouzský klíč
        drawBox(ctx, 3, -10, 9, 2.8, 1, '#b0bec5', OUTLINE, 1.4, true);
        drawShape(ctx, c => {
          c.arc(13, -8.6, 3.2, 0.5, TAU - 0.5);
        }, '#cfd8dc', OUTLINE, 1.4, false);
      }

      // 4. Pravá ruka (+Y): Hlavní parní hřebíkomet
      const gunCol = (mp.path === 1 && mp.level >= 3) ? '#ffb300' : (u2 >= 1 ? '#37474f' : '#607d8b');
      const gunLen = u2 >= 1 ? 15 : 13;
      drawBox(ctx, 2, 5.5, gunLen, 5, 1.5, gunCol, OUTLINE, 1.8, true, '#cfd8dc');
      // Hlavička připraveného hřebu v ústí
      drawBox(ctx, 2 + gunLen, 6.2, 2.8, 3.6, 0.8, u2 >= 2 ? '#ffd740' : '#eceff1', OUTLINE, 1.2, false);

      // 5. Hlava trpaslíka, plnovous a hornická přilba
      // Zrzavý / zlatý trpasličí plnovous vpředu (+X)
      drawShape(ctx, c => {
        c.moveTo(2, -5.5);
        c.quadraticCurveTo(9, -6, 10, 0);
        c.quadraticCurveTo(9, 6, 2, 5.5);
        c.closePath();
      }, (mp.path === 1 && mp.level >= 5) ? '#fff59d' : '#d84315', OUTLINE, 1.5, false);

      // Žlutá/zlatá inženýrská přilba s ochrannými brýlemi
      const helmCol = (mp.path === 1 && mp.level >= 4) ? '#ffd740' : '#fdd835';
      drawDisk(ctx, 0, 0, 6.2, helmCol, OUTLINE, 1.8, true, '#ffff8d');

      // Ochranné brýle na čele přilby
      drawBox(ctx, 3.2, -4.5, 2.8, 3.8, 1, '#29b6f6', OUTLINE, 1.2, false, '#e1f5fe');
      drawBox(ctx, 3.2, 0.7, 2.8, 3.8, 1, '#29b6f6', OUTLINE, 1.2, false, '#e1f5fe');

      // Cesta 2 Lvl 1+: Výsuvná mosazná anténa s čočkou na přilbě
      if (u1 >= 1) {
        drawBox(ctx, -2, -8.5, 5, 2.2, 0.8, '#ffb300', OUTLINE, 1.2, false);
        drawDisk(ctx, 3.5, -7.4, 2, '#00e676', OUTLINE, 1.1, false, '#ffffff');
      }

      ctx.restore();
    }
  };
})();

})();
/* ═══ td-sprites-f.js ═══ */
(function () {
/**
 * Obrana království - Kreslící knihovna (Část F: noví slizáci a bossové) — od Gemini
 * TDS.slimeDrawers[id](ctx, r, ts, s): tělo slizáka; stavy (mráz, hoření…) a značky schopností kreslí td-render.js.
 */
(function () {
  const TDS = window.TDS || (window.TDS = {});

  const OUTLINE = '#111111';
  const SHADOW_COL = 'rgba(10, 16, 10, 0.28)';
  const PI = Math.PI;
  const TAU = PI * 2;

  // Lokální offscreen cache pro předkreslená těla slizáků podle druhu a poloměru
  const localCache = new Map();

  // Seedovaný deterministický generátor náhodných čísel
  let m_w = 123456789;
  let m_z = 987654321;
  const mask = 0xffffffff;

  function seed(i) {
    m_w = (123456789 + i) & mask;
    m_z = (987654321 - i) & mask;
  }

  function rand() {
    m_z = (36969 * (m_z & 65535) + (m_z >> 16)) & mask;
    m_w = (18000 * (m_w & 65535) + (m_w >> 16)) & mask;
    const result = ((m_z << 16) + (m_w & 65535)) >>> 0;
    return result / 4294967296;
  }

  function getCachedBody(key, w, h, drawFn) {
    let c = localCache.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(w));
      c.height = Math.max(1, Math.ceil(h));
      const cctx = c.getContext('2d');
      cctx.translate(c.width * 0.5, c.height * 0.5);
      drawFn(cctx);
      localCache.set(key, c);
    }
    return c;
  }

  /**
   * Vlastní zaoblený obdélník (náhrada za nepovolený ctx.roundRect)
   */
  function roundRect(ctx, x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    const maxR = Math.min(w, h) * 0.5;
    const rad = Math.max(0, Math.min(r || 0, maxR));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function fillAndStroke(ctx, fillStyle, strokeStyle = OUTLINE, lineWidth = 2) {
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle && lineWidth > 0) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  function polyPath(ctx, x, y, r, sides, rotOffset = 0) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rotOffset + (i * TAU) / sides;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  /**
   * Vykreslí rosolovité bochníkové tělo slizáka se světlem shora zleva a vnitřním stínem vpravo dole
   */
  function drawJellyBlob(ctx, rx, ry, baseCol, darkCol, hiCol, innerFn, outlineW = 2) {
    // 1. Základní výplň
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.fillStyle = baseCol;
    ctx.fill();

    // 2. Ořez pro vnitřní vrstvy rosolu
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.clip();

    // Spodní pravý stín uvnitř rosolu
    ctx.fillStyle = darkCol;
    ctx.beginPath();
    ctx.ellipse(rx * 0.28, ry * 0.28, rx * 0.95, ry * 0.95, 0, 0, TAU);
    ctx.fill();

    // Střední nasvícená hmota posunutá mírně vlevo nahoru
    ctx.fillStyle = baseCol;
    ctx.beginPath();
    ctx.ellipse(-rx * 0.1, -ry * 0.1, rx * 0.88, ry * 0.88, 0, 0, TAU);
    ctx.fill();

    // Vnitřní detaily (jádra, plástve, krystaly, žilky)
    if (innerFn) innerFn(ctx, rx, ry);

    // Dvouvrstvý lesklý odlesk shora zleva
    ctx.fillStyle = hiCol;
    ctx.beginPath();
    ctx.ellipse(-rx * 0.34, -ry * 0.36, rx * 0.34, ry * 0.2, -0.45, 0, TAU);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.38, -ry * 0.4, rx * 0.16, ry * 0.09, -0.45, 0, TAU);
    ctx.fill();

    ctx.restore();

    // 3. Tmavý vnější obrys (#111)
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = outlineW;
    ctx.stroke();
  }

  /**
   * Vykreslí oči slizáka koukající doprava (+X)
   */
  function drawEyes(ctx, ex, spreadY, eyeR, pupilCol = '#111111', angry = false) {
    // Bělmo
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(1.4, eyeR * 0.42);
    ctx.beginPath();
    ctx.arc(ex, -spreadY, eyeR, 0, TAU);
    ctx.arc(ex, spreadY, eyeR, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // Zorničky koukající směrem +X
    const pr = eyeR * 0.56;
    ctx.fillStyle = pupilCol;
    ctx.beginPath();
    ctx.arc(ex + eyeR * 0.28, -spreadY, pr, 0, TAU);
    ctx.arc(ex + eyeR * 0.28, spreadY, pr, 0, TAU);
    ctx.fill();

    // Odlesk v očích
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + eyeR * 0.08, -spreadY - eyeR * 0.26, pr * 0.42, 0, TAU);
    ctx.arc(ex + eyeR * 0.08, spreadY - eyeR * 0.26, pr * 0.42, 0, TAU);
    ctx.fill();

    // Zamračené obočí (pro zuřivého slizáka a bosse)
    if (angry) {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = Math.max(2.0, eyeR * 0.55);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - eyeR * 0.85, -spreadY - eyeR * 1.15);
      ctx.lineTo(ex + eyeR * 0.85, -spreadY - eyeR * 0.35);
      ctx.moveTo(ex - eyeR * 0.85, spreadY + eyeR * 1.15);
      ctx.lineTo(ex + eyeR * 0.85, spreadY + eyeR * 0.35);
      ctx.stroke();
    }
  }

  /**
   * Vykreslí osobní Runovou bublinu (modifikátor `runovy_stit`, pokud s.shield === true)
   */
  function drawRunicBubble(ctx, r, ts) {
    const pulse = 1 + Math.sin((ts || 0) * 0.008) * 0.04;
    const br = (r + 5) * pulse;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 229, 255, 0.18)';
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, br, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // Odlesk na magické bublině
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-br * 0.38, -br * 0.38, br * 0.28, br * 0.12, -0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Vykreslí krátké bílé bliknutí při zásahu (s.hit)
   */
  function drawHitFlash(ctx, rx, ry) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.03, ry * 1.03, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Vykreslí rotující runovou pečeť bosse na zemi pod ním (sealsLeft z sealsTotal)
   */
  function drawBossRunicSeal(ctx, r, ts, s) {
    const total = s.sealsTotal || 0;
    if (total <= 0) return;
    const left = typeof s.sealsLeft === 'number' ? s.sealsLeft : total;
    const sealRad = r * 1.38;
    const rot = (ts || 0) * 0.0009;

    ctx.save();
    ctx.rotate(rot);

    // Vnější magický kruh
    ctx.strokeStyle = 'rgba(255, 215, 64, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, sealRad, 0, TAU);
    ctx.stroke();

    const gap = 0.16;
    const segAng = TAU / total;
    for (let i = 0; i < total; i++) {
      const a1 = i * segAng + gap * 0.5;
      const a2 = (i + 1) * segAng - gap * 0.5;
      const active = i < left;

      ctx.beginPath();
      ctx.arc(0, 0, sealRad, a1, a2);
      ctx.strokeStyle = active ? '#ffea00' : 'rgba(65, 75, 85, 0.55)';
      ctx.lineWidth = active ? 5.5 : 3;
      ctx.lineCap = 'round';
      ctx.stroke();

      if (active) {
        const midA = (a1 + a2) * 0.5;
        const rx = Math.cos(midA) * sealRad;
        const ry = Math.sin(midA) * sealRad;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rx, ry, 3.2, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /**
   * Vykreslí lištu životů bosse nad tělem (s.hpPct 0–1)
   */
  function drawBossHpBar(ctx, r, s) {
    if (typeof s.hpPct !== 'number') return;
    const hp = Math.max(0, Math.min(1, s.hpPct));
    const barW = Math.max(56, r * 1.65);
    const barH = 8.5;
    const bx = -barW * 0.5;
    const by = -r - 19;

    ctx.save();
    roundRect(ctx, bx, by, barW, barH, 4);
    fillAndStroke(ctx, '#212529', OUTLINE, 2);

    if (hp > 0) {
      const col = hp > 0.5 ? '#00e676' : (hp > 0.25 ? '#ffab00' : '#ff1744');
      roundRect(ctx, bx + 1.5, by + 1.5, Math.max(4, (barW - 3) * hp), barH - 3, 2.5);
      ctx.fillStyle = col;
      ctx.fill();

      // Vrchní lesklý proužek
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.fillRect(bx + 3, by + 2, Math.max(0, (barW - 6) * hp), 2);
    }
    ctx.restore();
  }

  /**
   * Pomocný výpočet houpání (squash & stretch) při pohybu
   */
  function getWobble(ts, s, speedMult = 1) {
    if (s && (s.frozen || s.stunned)) {
      return { stretch: 1, squash: 1, phase: 0 };
    }
    const phase = (ts || 0) * 0.011 * speedMult;
    return {
      stretch: 1 + Math.sin(phase) * 0.09,
      squash: 1 - Math.sin(phase) * 0.08,
      phase
    };
  }

  // ============================================================================
  // HLAVNÍ OBJEKT KRESLÍŘŮ: TDS.slimeDrawers
  // ============================================================================

  TDS.slimeDrawers = Object.assign(TDS.slimeDrawers || {}, {

    // ==========================================================================
    // 1. BUBLINKOVÝ SLIZ (bublinkovy_sliz) — Létající v mýdlové bublině s křidélky
    // ==========================================================================
    bublinkovy_sliz: function (ctx, r, ts, s) {
      ctx.save();
      const state = s || {};
      const rad = Math.max(6, Math.round(r || 10));
      const wb = getWobble(ts, state, 1.2);
      const hoverY = (state.frozen || state.stunned) ? 0 : Math.sin((ts || 0) * 0.007) * 2.2;

      // Výrazný stín hluboko pod vznášející se bublinou (elevation_shadow_offset_px: 10)
      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(5, 10, rad * 0.92, rad * 0.68, 0, 0, TAU);
      ctx.fill();

      ctx.translate(0, hoverY);
      ctx.scale(wb.stretch, wb.squash);

      // Křidélka po stranách (nahoře -Y a dole +Y)
      const flap = (state.frozen || state.stunned) ? 0 : Math.sin((ts || 0) * 0.022) * 0.28;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(-rad * 0.1, side * rad * 0.72);
        ctx.rotate(side * flap);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-rad * 0.55, side * rad * 0.85, rad * 0.15, side * rad * 0.75);
        ctx.quadraticCurveTo(rad * 0.45, side * rad * 0.35, 0, 0);
        fillAndStroke(ctx, '#ffffff', OUTLINE, 1.6);
        ctx.restore();
      }

      // Předkreslené tyrkysové tělo a duhová mýdlová bublina z offscreen cache
      const sprite = getCachedBody(`bublinkovy_${rad}`, rad * 2.8, rad * 2.8, c => {
        // Vnitřní světle tyrkysový slizák
        drawJellyBlob(c, rad * 0.78, rad * 0.74, '#26c6da', '#00838f', '#b2ebf2', null, 1.8);
        drawEyes(c, rad * 0.26, rad * 0.24, Math.max(2.0, rad * 0.19));

        // Vnější duhová mýdlová bublina
        const br = rad * 1.08;
        c.fillStyle = 'rgba(224, 247, 250, 0.24)';
        c.strokeStyle = OUTLINE;
        c.lineWidth = 1.8;
        c.beginPath();
        c.arc(0, 0, br, 0, TAU);
        c.fill();
        c.stroke();

        // Duhové odlesky (růžový a žlutozelený oblouk po obvodu bubliny)
        c.strokeStyle = 'rgba(255, 128, 171, 0.75)';
        c.lineWidth = 2.2;
        c.beginPath();
        c.arc(0, 0, br - 2, -PI * 0.85, -PI * 0.25);
        c.stroke();

        c.strokeStyle = 'rgba(255, 241, 118, 0.75)';
        c.beginPath();
        c.arc(0, 0, br - 2, PI * 0.15, PI * 0.65);
        c.stroke();

        c.fillStyle = 'rgba(255, 255, 255, 0.75)';
        c.beginPath();
        c.ellipse(-br * 0.38, -br * 0.38, br * 0.26, br * 0.13, -0.6, 0, TAU);
        c.fill();
      });

      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);

      if (state.hit) drawHitFlash(ctx, rad * 1.08, rad * 1.08);
      if (state.shield) drawRunicBubble(ctx, rad * 1.1, ts);
      ctx.restore();
    },

    // ==========================================================================
    // 2. ZUŘIVÝ SLIZ (zuivy_sliz) — Karmínový s tesáky, žilkami a párou při zásahu
    // ==========================================================================
    zuivy_sliz: function (ctx, r, ts, s) {
      ctx.save();
      const state = s || {};
      const rad = Math.max(6, Math.round(r || 11));
      const isEnraged = Boolean(state.enraged);
      const wb = getWobble(ts, state, isEnraged ? 1.8 : 1.0);

      // Měkký stín
      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(3, 3.5, rad * 1.02 * wb.stretch, rad * 0.9 * wb.squash, 0, 0, TAU);
      ctx.fill();

      // Rudá aura zuřivosti pod slizákem, pokud je rozzuřený (s.enraged)
      if (isEnraged) {
        const pulse = 1 + Math.sin((ts || 0) * 0.02) * 0.1;
        ctx.fillStyle = 'rgba(255, 23, 68, 0.32)';
        ctx.beginPath();
        ctx.arc(0, 0, rad * 1.32 * pulse, 0, TAU);
        ctx.fill();
      }

      ctx.scale(wb.stretch, wb.squash);

      const sprite = getCachedBody(`zuivy_${rad}_${isEnraged ? 1 : 0}`, rad * 2.6, rad * 2.6, c => {
        drawJellyBlob(
          c, rad * 1.04, rad * 0.96,
          isEnraged ? '#ff1744' : '#d50000',
          '#7f0000',
          '#ff8a80',
          (ic, rx, ry) => {
            // Pulzující žluté žilky vzteku na zádech
            ic.strokeStyle = isEnraged ? '#ffff00' : '#ffb300';
            ic.lineWidth = Math.max(1.5, rad * 0.14);
            ic.lineCap = 'round';
            ic.beginPath();
            ic.moveTo(-rx * 0.55, -ry * 0.35);
            ic.lineTo(-rx * 0.2, -ry * 0.15);
            ic.lineTo(-rx * 0.4, ry * 0.1);
            ic.moveTo(-rx * 0.2, -ry * 0.15);
            ic.lineTo(-rx * 0.05, -ry * 0.48);
            ic.stroke();
          },
          2.0
        );

        // Vyceněné bílé tesáky vpředu (+X)
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(rad * 0.62, side * rad * 0.14);
          c.lineTo(rad * 0.95, side * rad * 0.24);
          c.lineTo(rad * 0.58, side * rad * 0.36);
          c.closePath();
          fillAndStroke(c, '#ffffff', OUTLINE, 1.5);
        }

        drawEyes(c, rad * 0.36, rad * 0.32, Math.max(2.2, rad * 0.21), '#ffea00', true);
      });

      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);

      // Stoupající obláčky páry při rozzuření (s.enraged)
      if (isEnraged && !state.frozen && !state.stunned) {
        const steamT = ((ts || 0) * 0.005) % 1;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.3;
        for (const side of [-1, 1]) {
          const sx = -rad * 0.25 - steamT * rad * 0.6;
          const sy = side * (rad * 0.45 + steamT * rad * 0.35);
          const sr = Math.max(2, rad * 0.22 * (1 - steamT * 0.4));
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      }

      if (state.hit) drawHitFlash(ctx, rad * 1.04, rad * 0.96);
      if (state.shield) drawRunicBubble(ctx, rad, ts);
      ctx.restore();
    },

    // ==========================================================================
    // 3. DĚLIVÝ SLIZ (delivy_sliz) — Dvoulaločná buňka se 2 jádry a 4 očima
    // ==========================================================================
    delivy_sliz: function (ctx, r, ts, s) {
      ctx.save();
      const state = s || {};
      const rad = Math.max(6, Math.round(r || 11));
      const wb = getWobble(ts, state, 1.15);
      // Při s.splitting se laloky rozestupují od sebe
      const splitOffset = state.splitting ? Math.sin((ts || 0) * 0.018) * rad * 0.16 + rad * 0.12 : 0;

      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(3, 3.5, rad * 0.98 * wb.stretch, (rad * 1.12 + splitOffset) * wb.squash, 0, 0, TAU);
      ctx.fill();

      ctx.scale(wb.stretch, wb.squash);

      const sprite = getCachedBody(`delivy_${rad}`, rad * 2.8, rad * 2.8, c => {
        const lobeR = rad * 0.68;
        const lobeY = rad * 0.38;

        // Tmavý obrys obou laloků dohromady
        c.fillStyle = OUTLINE;
        c.beginPath();
        c.arc(0, -lobeY, lobeR + 2, 0, TAU);
        c.arc(0, lobeY, lobeR + 2, 0, TAU);
        c.fill();

        // Základní limetková vrstva
        c.fillStyle = '#76ff03';
        c.beginPath();
        c.arc(0, -lobeY, lobeR, 0, TAU);
        c.arc(0, lobeY, lobeR, 0, TAU);
        c.fill();

        // Stínová vrstva vpravo dole
        c.fillStyle = '#33691e';
        c.beginPath();
        c.arc(lobeR * 0.2, -lobeY + lobeR * 0.2, lobeR * 0.78, 0, TAU);
        c.arc(lobeR * 0.2, lobeY + lobeR * 0.2, lobeR * 0.78, 0, TAU);
        c.fill();

        // Vnitřní jasná limetková
        c.fillStyle = '#64dd17';
        c.beginPath();
        c.arc(-lobeR * 0.08, -lobeY - lobeR * 0.08, lobeR * 0.78, 0, TAU);
        c.arc(-lobeR * 0.08, lobeY - lobeR * 0.08, lobeR * 0.78, 0, TAU);
        c.fill();

        // Dvě pulzující oranžová buněčná jádra uvnitř laloků
        for (const ly of [-lobeY, lobeY]) {
          c.beginPath();
          c.arc(-rad * 0.12, ly, rad * 0.28, 0, TAU);
          fillAndStroke(c, '#ff6d00', OUTLINE, 1.4);
          c.fillStyle = '#ffd740';
          c.beginPath();
          c.arc(-rad * 0.18, ly - rad * 0.06, rad * 0.12, 0, TAU);
          c.fill();

          // Lesk laloku
          c.fillStyle = '#ccff90';
          c.beginPath();
          c.ellipse(-rad * 0.25, ly - rad * 0.26, rad * 0.22, rad * 0.11, -0.4, 0, TAU);
          c.fill();
        }

        // Buněčná membrána uprostřed
        c.strokeStyle = '#33691e';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(-rad * 0.45, 0);
        c.lineTo(rad * 0.45, 0);
        c.stroke();

        // Čtyři malá očka (dvě na každém laloku)
        const er = Math.max(1.7, rad * 0.14);
        drawEyes(c, rad * 0.34, lobeY - rad * 0.18, er);
        drawEyes(c, rad * 0.34, lobeY + rad * 0.18, er);
      });

      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);

      if (state.hit) drawHitFlash(ctx, rad, rad * 1.15);
      if (state.shield) drawRunicBubble(ctx, rad * 1.1, ts);
      ctx.restore();
    },

    // ==========================================================================
    // 4. ŠTÍTONOŠ (stitonos_sliz) — Obrněný slizák s dubovou pavézou a modrou aurou
    // ==========================================================================
    stitonos_sliz: function (ctx, r, ts, s) {
      ctx.save();
      const state = s || {};
      const rad = Math.max(8, Math.round(r || 14));
      const wb = getWobble(ts, state, 0.85);
      const auraOn = state.shieldAura !== false;

      // Modrý ochranný kruh (shield_aura) na zemi kolem Štítonoše
      if (auraOn) {
        const pulse = 1 + Math.sin((ts || 0) * 0.006) * 0.05;
        const ar = rad * 1.65 * pulse;
        ctx.fillStyle = 'rgba(41, 182, 246, 0.15)';
        ctx.strokeStyle = 'rgba(41, 182, 246, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, ar, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(3.5, 4, rad * 1.08 * wb.stretch, rad * 0.96 * wb.squash, 0, 0, TAU);
      ctx.fill();

      ctx.scale(wb.stretch, wb.squash);

      const sprite = getCachedBody(`stitonos_${rad}`, rad * 2.8, rad * 2.8, c => {
        // Mohutné modrošedé tělo
        drawJellyBlob(c, rad * 1.0, rad * 0.95, '#607d8b', '#37474f', '#b0bec5', null, 2.2);

        // Kovový nánosník / rytířský lem na hlavě
        c.beginPath();
        c.arc(-rad * 0.1, 0, rad * 0.78, PI * 0.4, PI * 1.6);
        fillAndStroke(c, '#90a4ae', OUTLINE, 1.8);

        drawEyes(c, rad * 0.3, rad * 0.32, Math.max(2.2, rad * 0.2));

        // Široký dubový pavézový štít vpředu (+X) pobitý zlatými nýty
        const sx = rad * 0.62;
        const sh = rad * 1.05;
        const sw = rad * 0.42;

        roundRect(c, sx - sw * 0.5, -sh, sw, sh * 2, 4);
        fillAndStroke(c, '#6d4c41', OUTLINE, 2.2);

        // Prkna na pavéze
        c.strokeStyle = '#3e2723';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(sx - sw * 0.4, -sh * 0.35); c.lineTo(sx + sw * 0.4, -sh * 0.35);
        c.moveTo(sx - sw * 0.4, sh * 0.35); c.lineTo(sx + sw * 0.4, sh * 0.35);
        c.stroke();

        // Ocelové obruče a zlaté nýty
        roundRect(c, sx - sw * 0.55, -sh, sw * 0.3, sh * 2, 2);
        fillAndStroke(c, '#90a4ae', OUTLINE, 1.5);

        // Zlatá středová puklice a nýty
        c.fillStyle = '#ffd740';
        c.strokeStyle = OUTLINE;
        c.lineWidth = 1.4;
        for (const ny of [-sh * 0.72, 0, sh * 0.72]) {
          c.beginPath();
          c.arc(sx + sw * 0.1, ny, ny === 0 ? rad * 0.24 : rad * 0.13, 0, TAU);
          c.fill();
          c.stroke();
        }
      });

      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);

      if (state.hit) drawHitFlash(ctx, rad * 1.05, rad);
      if (state.shield) drawRunicBubble(ctx, rad * 1.15, ts);
      ctx.restore();
    },

    // ==========================================================================
    // 5. ŠAMANSKÝ SLIZ (samansky_sliz) — Kmenová maska s pírky a léčivá hůl
    // ==========================================================================
    samansky_sliz: function (ctx, r, ts, s) {
      ctx.save();
      const state = s || {};
      const rad = Math.max(7, Math.round(r || 13));
      const wb = getWobble(ts, state, 1.0);

      // Léčivý pulz (healer_pulse): buď řízený přes s.healing, nebo periodický každé 3 s
      const pulseCycle = typeof state.healing === 'number'
        ? state.healing
        : (state.healing ? (((ts || 0) % 2400) / 2400) : 0);

      if (pulseCycle > 0 && pulseCycle < 0.65) {
        const p = pulseCycle / 0.65;
        const pr = rad * (1.0 + p * 1.35);
        ctx.strokeStyle = `rgba(0, 230, 118, ${(1 - p) * 0.85})`;
        ctx.fillStyle = `rgba(105, 240, 174, ${(1 - p) * 0.22})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, pr, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(3, 3.5, rad * 1.02 * wb.stretch, rad * 0.94 * wb.squash, 0, 0, TAU);
      ctx.fill();

      ctx.scale(wb.stretch, wb.squash);

      const sprite = getCachedBody(`samansky_${rad}`, rad * 2.8, rad * 2.8, c => {
        // Smaragdově zelené tělo s vyřezávanou holí uvnitř
        drawJellyBlob(
          c, rad * 1.0, rad * 0.95,
          '#00c853', '#1b5e20', '#b9f6ca',
          (ic, rx, ry) => {
            // Vyřezávaná dřevěná hůl se zeleným drahokamem uvnitř rosolu
            ic.save();
            ic.rotate(0.35);
            roundRect(ic, -rx * 0.55, ry * 0.15, rx * 1.1, ry * 0.22, 3);
            fillAndStroke(ic, '#6d4c41', OUTLINE, 1.5);
            polyPath(ic, rx * 0.55, ry * 0.26, rad * 0.24, 6, 0);
            fillAndStroke(ic, '#00e676', OUTLINE, 1.4);
            ic.restore();
          },
          2.0
        );

        // Barevná pírka čelenky vzadu (-X) za maskou
        const feathers = [
          { a: -0.45, col: '#ff1744' },
          { a: 0, col: '#ffd600' },
          { a: 0.45, col: '#00e5ff' }
        ];
        for (const f of feathers) {
          c.save();
          c.translate(-rad * 0.2, 0);
          c.rotate(f.a);
          c.beginPath();
          c.ellipse(-rad * 0.65, 0, rad * 0.42, rad * 0.16, 0, 0, TAU);
          fillAndStroke(c, f.col, OUTLINE, 1.5);
          c.restore();
        }

        // Dřevěná kmenová maska na přední části těla
        roundRect(c, -rad * 0.25, -rad * 0.72, rad * 0.92, rad * 1.44, 5);
        fillAndStroke(c, '#795548', OUTLINE, 2.0);

        // Kmenové malování na masce
        c.strokeStyle = '#ffea00';
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(-rad * 0.05, -rad * 0.55); c.lineTo(-rad * 0.05, rad * 0.55);
        c.stroke();

        // Svítící oči v otvorech masky
        drawEyes(c, rad * 0.34, rad * 0.32, Math.max(2.1, rad * 0.19), '#00e676');
      });

      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);

      if (state.hit) drawHitFlash(ctx, rad, rad);
      if (state.shield) drawRunicBubble(ctx, rad * 1.08, ts);
      ctx.restore();
    },

    // ==========================================================================
    // 6. KRTČÍ SLIZ (krtci_sliz) — Hornická přilba se svítilnou, vrtáky a zahrabání
    // ==========================================================================
    krtci_sliz: function (ctx, r, ts, s) {
      ctx.save();
      const state = s || {};
      const rad = Math.max(7, Math.round(r || 12));
      const isBurrowed = Boolean(state.burrowed);

      if (isBurrowed) {
        // ZAHRABANÝ STAV (s.burrowed === true): podzemní brázda, drny hlíny a špičky vrtáků
        const shake = (state.frozen || state.stunned) ? 0 : Math.sin((ts || 0) * 0.04) * 1.5;
        ctx.translate(0, shake);

        // Vyrytá hliněná brázda
        ctx.fillStyle = '#4e342e';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(-rad * 0.2, 0, rad * 1.15, rad * 0.72, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();

        // Hroudy hlíny po obvodu krtince
        const mounds = [
          [-rad * 0.7, -rad * 0.45, rad * 0.32],
          [-rad * 0.65, rad * 0.45, rad * 0.32],
          [rad * 0.1, -rad * 0.52, rad * 0.35],
          [rad * 0.1, rad * 0.52, rad * 0.35],
          [-rad * 0.2, 0, rad * 0.42]
        ];
        for (const [mx, my, mr] of mounds) {
          ctx.beginPath();
          ctx.arc(mx, my, mr, 0, TAU);
          fillAndStroke(ctx, '#6d4c41', OUTLINE, 1.5);
          ctx.fillStyle = '#8d6e63';
          ctx.beginPath();
          ctx.arc(mx - mr * 0.25, my - mr * 0.25, mr * 0.45, 0, TAU);
          ctx.fill();
        }

        // Špička vrtáku koukající z hlíny vpředu (+X)
        ctx.beginPath();
        ctx.moveTo(rad * 0.4, -rad * 0.3);
        ctx.lineTo(rad * 1.05, 0);
        ctx.lineTo(rad * 0.4, rad * 0.3);
        ctx.closePath();
        fillAndStroke(ctx, '#b0bec5', OUTLINE, 1.6);

        if (state.hit) drawHitFlash(ctx, rad * 1.1, rad * 0.72);
        ctx.restore();
        return;
      }

      // NADZEMNÍ STAV: zemitě hnědý slizák s hornickou přilbou a postranními vrtáky
      const wb = getWobble(ts, state, 1.1);

      // Brázda hlíny za krtčím slizákem (-X)
      ctx.fillStyle = 'rgba(78, 52, 46, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-rad * 0.85, 0, rad * 0.55, rad * 0.38, 0, 0, TAU);
      ctx.fill();

      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(3, 3.5, rad * 1.04 * wb.stretch, rad * 0.94 * wb.squash, 0, 0, TAU);
      ctx.fill();

      ctx.scale(wb.stretch, wb.squash);

      const sprite = getCachedBody(`krtci_${rad}`, rad * 2.8, rad * 2.8, c => {
        // Dva kovové kuželové vrtáky po stranách těla
        for (const side of [-1, 1]) {
          const dy = side * rad * 0.85;
          c.beginPath();
          c.moveTo(-rad * 0.25, dy - side * rad * 0.22);
          c.lineTo(rad * 0.75, dy);
          c.lineTo(-rad * 0.25, dy + side * rad * 0.22);
          c.closePath();
          fillAndStroke(c, '#90a4ae', OUTLINE, 1.8);

          // Závity vrtáku
          c.strokeStyle = OUTLINE;
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(rad * 0.05, dy - rad * 0.16); c.lineTo(rad * 0.2, dy + rad * 0.16);
          c.moveTo(rad * 0.35, dy - rad * 0.1); c.lineTo(rad * 0.45, dy + rad * 0.1);
          c.stroke();
        }

        // Zemitě hnědé tělo
        drawJellyBlob(c, rad * 1.0, rad * 0.9, '#795548', '#3e2723', '#bcaaa4', null, 2.0);
        drawEyes(c, rad * 0.42, rad * 0.28, Math.max(2.0, rad * 0.19));

        // Žlutá hornická přilba na hlavě se svítilnou na čele
        c.beginPath();
        c.arc(-rad * 0.08, 0, rad * 0.68, 0, TAU);
        fillAndStroke(c, '#ffd600', OUTLINE, 1.9);

        c.fillStyle = '#ffff8d';
        c.beginPath();
        c.arc(-rad * 0.24, -rad * 0.22, rad * 0.28, 0, TAU);
        c.fill();

        // Čelová svítilna mířící dopředu (+X)
        roundRect(c, rad * 0.35, -rad * 0.22, rad * 0.36, rad * 0.44, 2);
        fillAndStroke(c, '#37474f', OUTLINE, 1.5);
        c.fillStyle = '#00e5ff';
        c.beginPath();
        c.arc(rad * 0.65, 0, rad * 0.16, 0, TAU);
        c.fill();
      });

      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);

      if (state.hit) drawHitFlash(ctx, rad, rad);
      if (state.shield) drawRunicBubble(ctx, rad * 1.1, ts);
      ctx.restore();
    },

    // ==========================================================================
    // 7. MAGNETICKÝ SLIZ (magneticky_sliz) — Kovový s podkovovitým magnetem a siločárami
    // ==========================================================================
    magneticky_sliz: function (ctx, r, ts, s) {
      ctx.save();
      const state = s || {};
      const rad = Math.max(8, Math.round(r || 15));
      const wb = getWobble(ts, state, 0.9);
      const magOn = state.magnetActive !== false;

      // Rotující modré magnetické siločáry kolem slizáka
      if (magOn) {
        ctx.save();
        ctx.rotate((ts || 0) * 0.0025);
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, rad * 1.48, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(3.5, 4, rad * 1.05 * wb.stretch, rad * 0.96 * wb.squash, 0, 0, TAU);
      ctx.fill();

      ctx.scale(wb.stretch, wb.squash);

      const sprite = getCachedBody(`magneticky_${rad}`, rad * 2.8, rad * 2.8, c => {
        // Kovově stříbrné obrněné tělo
        drawJellyBlob(c, rad * 1.02, rad * 0.96, '#90a4ae', '#455a64', '#eceff1', null, 2.2);

        drawEyes(c, rad * 0.4, rad * 0.32, Math.max(2.2, rad * 0.2), '#00b0ff');

        // Velký podkovovitý magnet na zádech/hlavě (červený severní pól nahoře, modrý jižní dole, stříbrné špičky)
        const mx = -rad * 0.15;
        const mr = rad * 0.58;
        const armLen = rad * 0.52;
        const thick = rad * 0.28;

        // Zadní oblouk podkovy
        c.beginPath();
        c.arc(mx, 0, mr, PI * 0.5, PI * 1.5);
        c.strokeStyle = OUTLINE;
        c.lineWidth = thick + 3.5;
        c.stroke();

        c.beginPath();
        c.arc(mx, 0, mr, PI * 0.5, PI * 1.5);
        c.strokeStyle = '#546e7a';
        c.lineWidth = thick;
        c.stroke();

        // Horní červené rameno (-Y) a dolní modré rameno (+Y)
        roundRect(c, mx, -mr - thick * 0.5, armLen, thick, 2);
        fillAndStroke(c, '#ff1744', OUTLINE, 1.8);

        roundRect(c, mx, mr - thick * 0.5, armLen, thick, 2);
        fillAndStroke(c, '#2979ff', OUTLINE, 1.8);

        // Stříbrné póly na koncích magnetu
        roundRect(c, mx + armLen * 0.65, -mr - thick * 0.5, armLen * 0.38, thick, 1.5);
        fillAndStroke(c, '#cfd8dc', OUTLINE, 1.6);

        roundRect(c, mx + armLen * 0.65, mr - thick * 0.5, armLen * 0.38, thick, 1.5);
        fillAndStroke(c, '#cfd8dc', OUTLINE, 1.6);
      });

      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);

      if (state.hit) drawHitFlash(ctx, rad * 1.02, rad * 0.96);
      if (state.shield) drawRunicBubble(ctx, rad * 1.12, ts);
      ctx.restore();
    },

    // ==========================================================================
    // 8. MRAZIVÝ PLAZIVEC (mrazivy_plazivec) — Koruna z rampouchů a mrazivá aura
    // ==========================================================================
    mrazivy_plazivec: function (ctx, r, ts, s) {
      ctx.save();
      const state = s || {};
      const rad = Math.max(8, Math.round(r || 14));
      const wb = getWobble(ts, state, 0.95);
      const chillOn = state.chilling !== false;

      // Mrazivá aura zpomalující věže (chilling_presence) a namrzlá bílá stopa vzadu (-X)
      if (chillOn) {
        ctx.fillStyle = 'rgba(128, 216, 255, 0.22)';
        ctx.beginPath();
        ctx.ellipse(-rad * 0.55, 0, rad * 0.85, rad * 0.55, 0, 0, TAU);
        ctx.fill();

        const rot = (ts || 0) * 0.0015;
        ctx.save();
        ctx.rotate(rot);
        ctx.strokeStyle = 'rgba(128, 216, 255, 0.6)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 1.55, 0, TAU);
        ctx.stroke();
        // 4 drobné sněhové vločky na oběžné dráze
        for (let i = 0; i < 4; i++) {
          const a = (i * PI) / 2;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * rad * 1.55, Math.sin(a) * rad * 1.55, 2.5, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(3, 3.5, rad * 1.05 * wb.stretch, rad * 0.95 * wb.squash, 0, 0, TAU);
      ctx.fill();

      ctx.scale(wb.stretch, wb.squash);

      const sprite = getCachedBody(`mrazivy_${rad}`, rad * 3.0, rad * 3.0, c => {
        // Ostré špičaté rampouchy trčící po obvodu zadní části těla
        const spikes = [-2.5, -1.9, -1.3, 1.3, 1.9, 2.5, PI];
        for (const a of spikes) {
          c.save();
          c.rotate(a);
          c.beginPath();
          c.moveTo(rad * 0.65, -rad * 0.22);
          c.lineTo(rad * 1.32, 0);
          c.lineTo(rad * 0.65, rad * 0.22);
          c.closePath();
          fillAndStroke(c, '#e1f5fe', OUTLINE, 1.7);
          c.restore();
        }

        // Ledově azurové průsvitné tělo
        drawJellyBlob(
          c, rad * 1.0, rad * 0.94,
          '#29b6f6', '#0277bd', '#e1f5fe',
          (ic, rx, ry) => {
            // Ledový krystal uvnitř
            polyPath(ic, -rx * 0.15, 0, rad * 0.45, 6, 0);
            fillAndStroke(ic, '#b3e5fc', '#01579b', 1.4);
          },
          2.0
        );

        drawEyes(c, rad * 0.38, rad * 0.3, Math.max(2.2, rad * 0.2), '#01579b');
      });

      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);

      if (state.hit) drawHitFlash(ctx, rad * 1.05, rad);
      if (state.shield) drawRunicBubble(ctx, rad * 1.15, ts);
      ctx.restore();
    },

    // ==========================================================================
    // 9. BOSS: KRÁLOVNA ROJE (kralovna_roje) — Jantarovo-smaragdová s plástvemi a křídly
    // ==========================================================================
    kralovna_roje: function (ctx, r, ts, s) {
      ctx.save();
      const state = s || {};
      const rad = Math.max(20, Math.round(r || 34));
      const isSpawning = Boolean(state.spawning);
      const wb = getWobble(ts, state, isSpawning ? 1.5 : 0.85);

      // 1. Rotující runová pečeť pod bossem
      drawBossRunicSeal(ctx, rad, ts, state);

      // Aura zrychlení roje / kladení Dělivých slizů
      if (isSpawning) {
        const p = 1 + Math.sin((ts || 0) * 0.015) * 0.08;
        ctx.fillStyle = 'rgba(118, 255, 3, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, rad * 1.32 * p, 0, TAU);
        ctx.fill();
      }

      // 2. Měkký stín bosse
      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(5, 6, rad * 1.12 * wb.stretch, rad * 0.98 * wb.squash, 0, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.scale(wb.stretch, wb.squash);

      // 3. Průsvitná hmyzí křídla po stranách (kmitají podle ts)
      const wingBuzz = (state.frozen || state.stunned)
        ? 0
        : Math.sin((ts || 0) * (isSpawning ? 0.035 : 0.018)) * 0.22;

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(-rad * 0.1, side * rad * 0.55);
        ctx.rotate(side * (0.25 + wingBuzz));

        // Zadní menší křídlo
        ctx.beginPath();
        ctx.ellipse(-rad * 0.35, side * rad * 0.48, rad * 0.32, rad * 0.52, side * 0.35, 0, TAU);
        fillAndStroke(ctx, 'rgba(224, 247, 250, 0.62)', OUTLINE, 1.8);

        // Hlavní velké blanité křídlo s žilkováním
        ctx.beginPath();
        ctx.ellipse(0, side * rad * 0.62, rad * 0.42, rad * 0.72, -side * 0.2, 0, TAU);
        fillAndStroke(ctx, 'rgba(178, 235, 242, 0.72)', OUTLINE, 2.0);

        ctx.strokeStyle = 'rgba(0, 131, 143, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, side * rad * 1.15);
        ctx.moveTo(0, side * rad * 0.5);
        ctx.lineTo(rad * 0.25, side * rad * 0.85);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Předkreslené tělo Královny roje z offscreen cache
      const sprite = getCachedBody(`kralovna_roje_${rad}`, rad * 2.8, rad * 2.8, c => {
        drawJellyBlob(
          c, rad * 1.08, rad * 0.96,
          '#ffb300', '#e65100', '#fff59d',
          (ic, rx, ry) => {
            // Smaragdové jádro a šestiúhelníkové medové plástve uvnitř rosolu
            ic.fillStyle = 'rgba(0, 200, 83, 0.45)';
            ic.beginPath();
            ic.arc(-rx * 0.15, 0, rad * 0.68, 0, TAU);
            ic.fill();

            const hexR = rad * 0.22;
            const hexCenters = [
              [-rad * 0.32, -rad * 0.22],
              [-rad * 0.32, rad * 0.22],
              [0, -rad * 0.38],
              [0, 0],
              [0, rad * 0.38],
              [-rad * 0.62, 0]
            ];
            for (const [hx, hy] of hexCenters) {
              polyPath(ic, hx, hy, hexR, 6, 0);
              fillAndStroke(ic, '#ffd54f', '#bf360c', 1.5);
            }
          },
          2.5
        );

        // Královská čelenka s tykadly
        c.strokeStyle = OUTLINE;
        c.lineWidth = 2.2;
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(rad * 0.45, side * rad * 0.22);
          c.quadraticCurveTo(rad * 0.85, side * rad * 0.55, rad * 1.05, side * rad * 0.42);
          c.stroke();
          c.beginPath();
          c.arc(rad * 1.05, side * rad * 0.42, rad * 0.12, 0, TAU);
          fillAndStroke(c, '#00e676', OUTLINE, 1.6);
        }

        // Zlatá královská koruna se smaragdem
        c.beginPath();
        c.moveTo(-rad * 0.35, -rad * 0.45);
        c.lineTo(rad * 0.25, -rad * 0.62);
        c.lineTo(rad * 0.05, -rad * 0.2);
        c.lineTo(rad * 0.35, 0);
        c.lineTo(rad * 0.05, rad * 0.2);
        c.lineTo(rad * 0.25, rad * 0.62);
        c.lineTo(-rad * 0.35, rad * 0.45);
        c.closePath();
        fillAndStroke(c, '#ffd740', OUTLINE, 2.2);

        polyPath(c, -rad * 0.05, 0, rad * 0.18, 6, 0);
        fillAndStroke(c, '#00e676', OUTLINE, 1.5);

        drawEyes(c, rad * 0.46, rad * 0.34, Math.max(3.5, rad * 0.19), '#1b5e20', true);
      });

      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);

      if (state.hit) drawHitFlash(ctx, rad * 1.08, rad * 0.96);
      if (state.shield) drawRunicBubble(ctx, rad * 1.15, ts);
      ctx.restore();

      // 5. Lišta životů bosse (nerotuje s tělem)
      drawBossHpBar(ctx, rad, state);
      ctx.restore();
    },

    // ==========================================================================
    // 10. BOSS: KRYSTALOVÝ BEHEMOT (krystalovy_behemot) — Indigový kolos s krystaly a geodou
    // ==========================================================================
    krystalovy_behemot: function (ctx, r, ts, s) {
      ctx.save();
      const state = s || {};
      const rad = Math.max(24, Math.round(r || 42));
      const wb = getWobble(ts, state, 0.7);
      const shellOn = Boolean(state.shellActive);

      // 1. Rotující runová pečeť pod bossem
      drawBossRunicSeal(ctx, rad, ts, state);

      // 2. Měkký stín bosse
      ctx.fillStyle = SHADOW_COL;
      ctx.beginPath();
      ctx.ellipse(6, 7, rad * 1.1 * wb.stretch, rad * 1.02 * wb.squash, 0, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.scale(wb.stretch, wb.squash);

      // 3. Předkreslené tělo Krystalového behemota z offscreen cache
      const sprite = getCachedBody(`krystalovy_behemot_${rad}`, rad * 3.0, rad * 3.0, c => {
        // Obří fialové a tyrkysové krystaly trčící po obvodu kolosu
        const crystals = [
          { a: -2.4, len: 1.32, w: 0.28, col: '#e040fb', hi: '#ea80fc' },
          { a: -1.65, len: 1.26, w: 0.25, col: '#00e5ff', hi: '#84ffff' },
          { a: -0.95, len: 1.22, w: 0.24, col: '#aa00ff', hi: '#ea80fc' },
          { a: 0.95, len: 1.22, w: 0.24, col: '#aa00ff', hi: '#ea80fc' },
          { a: 1.65, len: 1.26, w: 0.25, col: '#00e5ff', hi: '#84ffff' },
          { a: 2.4, len: 1.32, w: 0.28, col: '#e040fb', hi: '#ea80fc' },
          { a: PI, len: 1.36, w: 0.32, col: '#00e5ff', hi: '#ffffff' }
        ];
        for (const cr of crystals) {
          c.save();
          c.rotate(cr.a);
          c.beginPath();
          c.moveTo(rad * 0.65, -rad * cr.w);
          c.lineTo(rad * cr.len, 0);
          c.lineTo(rad * 0.65, rad * cr.w);
          c.closePath();
          fillAndStroke(c, cr.col, OUTLINE, 2.2);

          // Světlá fazeta krystalu
          c.fillStyle = cr.hi;
          c.beginPath();
          c.moveTo(rad * 0.7, -rad * cr.w * 0.7);
          c.lineTo(rad * (cr.len - 0.06), 0);
          c.lineTo(rad * 0.7, 0);
          c.closePath();
          c.fill();
          c.restore();
        }

        // Indigově modré tělo s krystalovou geodou v hrudi
        drawJellyBlob(
          c, rad * 1.02, rad * 0.98,
          '#283593', '#1a237e', '#7986cb',
          (ic, rx, ry) => {
            // Zářící geoda uprostřed těla
            polyPath(ic, -rx * 0.12, 0, rad * 0.56, 8, PI / 8);
            fillAndStroke(ic, '#4a148c', OUTLINE, 2.0);
            polyPath(ic, -rx * 0.12, 0, rad * 0.38, 8, 0);
            fillAndStroke(ic, '#e040fb', '#ffffff', 1.5);
            ic.fillStyle = '#84ffff';
            ic.beginPath();
            ic.arc(-rx * 0.18, -ry * 0.08, rad * 0.16, 0, TAU);
            ic.fill();
          },
          2.6
        );

        // Platinová koruna na hlavě
        c.beginPath();
        c.moveTo(-rad * 0.25, -rad * 0.52);
        c.lineTo(rad * 0.32, -rad * 0.68);
        c.lineTo(rad * 0.12, -rad * 0.24);
        c.lineTo(rad * 0.42, 0);
        c.lineTo(rad * 0.12, rad * 0.24);
        c.lineTo(rad * 0.32, rad * 0.68);
        c.lineTo(-rad * 0.25, rad * 0.52);
        c.closePath();
        fillAndStroke(c, '#eceff1', OUTLINE, 2.2);

        polyPath(c, 0, 0, rad * 0.2, 6, 0);
        fillAndStroke(c, '#00e5ff', OUTLINE, 1.5);

        drawEyes(c, rad * 0.46, rad * 0.36, Math.max(4.0, rad * 0.19), '#00e5ff', true);
      });

      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);

      // 4. Aktivní krystalový štít (prismatic_shell, s.shellActive === true)
      if (shellOn) {
        const rot = (ts || 0) * 0.002;
        ctx.save();
        ctx.rotate(rot);
        polyPath(ctx, 0, 0, rad * 1.25, 8, 0);
        fillAndStroke(ctx, 'rgba(224, 64, 251, 0.24)', '#00e5ff', 2.8);

        polyPath(ctx, 0, 0, rad * 1.12, 8, PI / 8);
        ctx.strokeStyle = '#ea80fc';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      if (state.hit) drawHitFlash(ctx, rad * 1.05, rad * 1.02);
      if (state.shield) drawRunicBubble(ctx, rad * 1.22, ts);
      ctx.restore();

      // 5. Lišta životů bosse
      drawBossHpBar(ctx, rad, state);
      ctx.restore();
    }
  });
})();

})();
/* ═══ td-super-a.js ═══ */
(function () {
/* td-super-a.js — Super grafika (td_gfx '2'): Gryfí jezdec, Obléhací moždíř, Trpasličí inženýr
 * (+ gryf, terč, pěna, klec, střílny a střely). Registruje se do window.TDSS (ne TDS), aby se nepletla s Detailní grafikou. */
/* =========================================================================
   OBRANA KRÁLOVSTVÍ – textury nových věží
   Gryfí jezdec · Obléhací moždíř · Trpasličí inženýr
   Vše kreslené kódem (Canvas 2D), pohled shora, světlo shora zleva.
   ========================================================================= */
(function () {
  'use strict';
  const TDS = window.TDSS || (window.TDSS = {});   // vlastní registr Super grafiky
  TDS.drawers = TDS.drawers || {};

  /* =====================================================================
     SPOLEČNÉ POMŮCKY (lokální v obalu – nejsou součástí TDS)
     ===================================================================== */

  const OUT = '#111';            // barva obrysů
  const PI = Math.PI;
  const TAU = PI * 2;
  const DASH_TARGET = [7, 5];    // čárkování terče (pole se nevytváří každý snímek)
  const DASH_NONE = [];
  const NO_OPT = {};

  // Seedovaný generátor náhody (mulberry32) – stejný seed = vždy stejný tvar
  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Zesvětlení (amt > 0) / ztmavení (amt < 0) barvy #rrggbb – výsledky se pamatují
  const shadeMemo = new Map();
  function shade(hex, amt) {
    const key = hex + '|' + amt;
    let out = shadeMemo.get(key);
    if (out) return out;
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    out = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
    shadeMemo.set(key, out);
    return out;
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // Úroveň cesty i (0–5), bezpečně i pro chybějící pole
  function lv(up, i) { return up && up[i] ? (up[i] | 0) : 0; }

  // Nejvyšší cesta → { p: index cesty, t: úroveň }; při shodě vyhrává dřívější cesta
  function mainPath(up) {
    let p = 0, t = lv(up, 0);
    for (let i = 1; i < 3; i++) {
      const v = lv(up, i);
      if (v > t) { t = v; p = i; }
    }
    return { p: p, t: t };
  }

  /* ---------- Stavba cest (mění jen aktuální cestu, stav kontextu nemění,
                proto nepotřebují save/restore) ---------- */

  function drawPath(ctx, pts, close) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    if (close !== false) ctx.closePath();
  }

  // Vlastní zaoblený obdélník (ctx.roundRect se nepoužívá kvůli starším Androidům)
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function circlePath(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
  }

  function ellipsePath(ctx, x, y, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
  }

  // Pravidelný mnohoúhelník
  function polyPath(ctx, x, y, r, n, rot) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = rot + (i * TAU) / n;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  // Hvězda (záblesky, jiskry)
  function starPath(ctx, x, y, r1, r2, n, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = rot + (i * PI) / n;
      const r = i % 2 ? r2 : r1;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  // Kapka / plamen: kulatý konec v počátku, špička v (len, 0)
  function teardrop(ctx, len, w) {
    const r = w * 0.55;
    ctx.beginPath();
    ctx.moveTo(len, 0);
    ctx.quadraticCurveTo(len * 0.4, -w, 0, -r);
    ctx.arc(0, 0, r, -PI / 2, PI / 2, true);
    ctx.quadraticCurveTo(len * 0.4, w, len, 0);
    ctx.closePath();
  }

  // Ozubené kolo
  function gearPath(ctx, x, y, r, teeth, depth) {
    ctx.beginPath();
    const n = teeth * 2;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
      ctx.arc(x, y, i % 2 ? r - depth : r, a0, a1);
    }
    ctx.closePath();
  }

  /* ---------- Vyplnění a obrysy aktuální cesty ---------- */

  // Výplň + tmavý obrys
  function paint(ctx, fill, lw) {
    ctx.save();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.stroke(); }
    ctx.restore();
  }

  // Výplň s průhledností
  function fillA(ctx, col, a) {
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
  }

  // Tah s průhledností
  function strokeA(ctx, col, lw, a) {
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // Čára s tmavým obrysem (ocas, tyče, lana, ramena)
  function strokeOutlined(ctx, w, col) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = OUT; ctx.lineWidth = w + 3; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    ctx.restore();
  }

  /* ---------- Malé kreslicí prvky ---------- */

  // Měkký stín vpravo dole (vrstvené průhledné elipsy, bez shadowBlur)
  function softShadow(ctx, x, y, rx, ry) {
    ctx.save();
    const ga = ctx.globalAlpha;
    ctx.fillStyle = '#000';
    ctx.globalAlpha = ga * 0.09;
    ellipsePath(ctx, x + 4.5, y + 5, rx + 2.5, ry + 2.5); ctx.fill();
    ctx.globalAlpha = ga * 0.12;
    ellipsePath(ctx, x + 3, y + 3.5, rx + 0.5, ry + 0.5); ctx.fill();
    ctx.globalAlpha = ga * 0.1;
    ellipsePath(ctx, x + 2, y + 2, Math.max(1, rx - 1), Math.max(1, ry - 1)); ctx.fill();
    ctx.restore();
  }

  // Odlesk (bílá průhledná elipsa)
  function gloss(ctx, x, y, rx, ry, rot, a) {
    ctx.save();
    ellipsePath(ctx, x, y, rx, ry, rot);
    ctx.globalAlpha *= a;
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.restore();
  }

  // Záře – soustředné průhledné kruhy (žádný gradient)
  function glow(ctx, x, y, r, col, a) {
    ctx.save();
    ctx.fillStyle = col;
    const ga = ctx.globalAlpha;
    for (let i = 0; i < 4; i++) {
      ctx.globalAlpha = ga * a * 0.22;
      circlePath(ctx, x, y, r * (1 - i * 0.2));
      ctx.fill();
    }
    ctx.restore();
  }

  // Nýt
  function rivet(ctx, x, y, r, col) {
    ctx.save();
    circlePath(ctx, x, y, r);
    ctx.fillStyle = col || '#8d949c'; ctx.fill();
    ctx.lineWidth = 0.9; ctx.strokeStyle = OUT; ctx.stroke();
    circlePath(ctx, x - r * 0.35, y - r * 0.35, r * 0.42);
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
    ctx.restore();
  }

  // Broušený drahokam se září
  function gem(ctx, x, y, r, col) {
    ctx.save();
    glow(ctx, x, y, r * 2, col, 0.9);
    drawPath(ctx, [x, y - r, x + r * 0.85, y, x, y + r, x - r * 0.85, y]);
    paint(ctx, col, 1.3);
    drawPath(ctx, [x, y - r, x + r * 0.85, y, x, y]);
    fillA(ctx, '#fff', 0.35);
    drawPath(ctx, [x, y + r, x - r * 0.85, y, x, y]);
    fillA(ctx, '#000', 0.22);
    circlePath(ctx, x - r * 0.3, y - r * 0.35, r * 0.22);
    fillA(ctx, '#fff', 0.95);
    ctx.restore();
  }

  // Zářící runa (tvar daný seedem)
  function rune(ctx, x, y, sz, col, seed) {
    const R = makeRng(seed);
    const h = sz * 0.5, w = sz * 0.34;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, -h); ctx.lineTo(0, h);
    const s1 = R() < 0.5 ? -1 : 1;
    const y1 = -h + R() * h * 0.8;
    ctx.moveTo(0, y1); ctx.lineTo(w * s1, y1 - h * 0.45);
    const y2 = R() * h * 0.7;
    ctx.moveTo(0, y2); ctx.lineTo(-w * s1, y2 + (R() < 0.5 ? -1 : 1) * h * 0.45);
    if (R() < 0.6) { ctx.moveTo(-w * 0.8, -h * 0.05); ctx.lineTo(w * 0.8, h * 0.3); }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const ga = ctx.globalAlpha;
    ctx.strokeStyle = col;
    ctx.globalAlpha = ga * 0.35; ctx.lineWidth = sz * 0.42; ctx.stroke();
    ctx.globalAlpha = ga; ctx.lineWidth = sz * 0.15; ctx.strokeStyle = shade(col, 0.6); ctx.stroke();
    ctx.restore();
  }

  // Blesk (klikatá čára se září)
  function lightning(ctx, x0, y0, x1, y1, seed, col, w) {
    const R = makeRng(seed);
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    for (let i = 1; i < 5; i++) {
      const t = i / 5;
      const off = (R() - 0.5) * len * 0.35;
      ctx.lineTo(x0 + dx * t + nx * off, y0 + dy * t + ny * off);
    }
    ctx.lineTo(x1, y1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const ga = ctx.globalAlpha;
    ctx.strokeStyle = col;
    ctx.globalAlpha = ga * 0.35; ctx.lineWidth = w * 3.2; ctx.stroke();
    ctx.globalAlpha = ga; ctx.lineWidth = w; ctx.strokeStyle = shade(col, 0.7); ctx.stroke();
    ctx.restore();
  }

  // Trojvrstvý plamen směřující k +x z počátku
  function flame3(ctx, len, w, c1, c2, c3) {
    ctx.save();
    teardrop(ctx, len, w); paint(ctx, c1 || '#e8401c', 1.4);
    teardrop(ctx, len * 0.72, w * 0.68); ctx.fillStyle = c2 || '#ff9a1f'; ctx.fill();
    teardrop(ctx, len * 0.45, w * 0.4); ctx.fillStyle = c3 || '#ffe36a'; ctx.fill();
    ctx.restore();
  }

  // Obláček kouře / páry
  function puff(ctx, x, y, r, a) {
    ctx.save();
    circlePath(ctx, x, y, r); fillA(ctx, '#8d8f96', a);
    circlePath(ctx, x - r * 0.3, y - r * 0.3, r * 0.55); fillA(ctx, '#e1e3e8', a * 0.8);
    ctx.restore();
  }

  // Jiskra (zápalná šňůra)
  function spark(ctx, x, y, r) {
    ctx.save();
    starPath(ctx, x, y, r, r * 0.42, 6, 0); paint(ctx, '#ff9a1f', 1);
    starPath(ctx, x, y, r * 0.6, r * 0.25, 6, 0.5); ctx.fillStyle = '#fff3a0'; ctx.fill();
    ctx.restore();
  }

  // Praporek shora: kolečko tyče a vlající látka ve směru ang
  function pennant(ctx, x, y, ang, len, col, col2, wave) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.quadraticCurveTo(len * 0.5, -3 + wave, len, wave * 0.4);
    ctx.quadraticCurveTo(len * 0.5, 3 + wave, 0, 3);
    ctx.closePath();
    paint(ctx, col, 1.5);
    ctx.beginPath();
    ctx.moveTo(0, -0.9);
    ctx.quadraticCurveTo(len * 0.45, -0.9 + wave, len * 0.8, wave * 0.4);
    ctx.quadraticCurveTo(len * 0.45, 0.9 + wave, 0, 0.9);
    ctx.closePath();
    ctx.fillStyle = col2; ctx.fill();
    circlePath(ctx, 0, 0, 2.1); paint(ctx, '#7a4a22', 1.3);
    circlePath(ctx, -0.4, -0.4, 1.0); ctx.fillStyle = '#ffd34a'; ctx.fill();
    ctx.restore();
  }

  // Aura posílení (s.buffed)
  function buffAura(ctx, r) {
    ctx.save();
    circlePath(ctx, 0, 0, r); strokeA(ctx, '#ffd54a', 6, 0.16);
    circlePath(ctx, 0, 0, r); strokeA(ctx, '#fff3a8', 1.6, 0.75);
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + PI / 4;
      const cx = Math.cos(a) * r, cy = Math.sin(a) * r;
      drawPath(ctx, [cx, cy - 3, cx + 2.2, cy, cx, cy + 3, cx - 2.2, cy]);
      paint(ctx, '#ffd54a', 1);
    }
    ctx.restore();
  }

  // Záblesk výstřelu (f = 0–1)
  function muzzleBlast(ctx, x, y, r, f) {
    ctx.save();
    if (f > 0) {
      const ga = ctx.globalAlpha;
      ctx.fillStyle = '#9a9ca3';
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + 0.4;
        const d = r * (1.1 + (1 - f) * 0.8);
        circlePath(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.45 + (1 - f) * 0.3));
        ctx.globalAlpha = ga * 0.45 * f;
        ctx.fill();
      }
      ctx.globalAlpha = ga * f;
      starPath(ctx, x, y, r * (1.1 + f * 0.5), r * 0.55, 8, f * 2);
      ctx.fillStyle = '#ff8a1f'; ctx.fill();
      circlePath(ctx, x, y, r * (0.55 + f * 0.25)); ctx.fillStyle = '#ffd84a'; ctx.fill();
      circlePath(ctx, x, y, r * 0.3); ctx.fillStyle = '#fffbe0'; ctx.fill();
    }
    ctx.restore();
  }

  // Dřevěný obdélník s prkny
  function woodRect(ctx, x, y, w, h, r, col, n, vertical) {
    ctx.save();
    roundRect(ctx, x, y, w, h, r); paint(ctx, col, 1.7);
    if (n > 1) {
      ctx.beginPath();
      for (let i = 1; i < n; i++) {
        if (vertical) { const xx = x + (w * i) / n; ctx.moveTo(xx, y + 1); ctx.lineTo(xx, y + h - 1); }
        else { const yy = y + (h * i) / n; ctx.moveTo(x + 1, yy); ctx.lineTo(x + w - 1, yy); }
      }
      ctx.strokeStyle = shade(col, -0.38); ctx.lineWidth = 1; ctx.stroke();
    }
    roundRect(ctx, x + 1.4, y + 1.1, w - 2.8, Math.min(2.2, h * 0.3), 1);
    fillA(ctx, '#fff', 0.25);
    ctx.restore();
  }

  // Kamenný prstenec z bloků (kruhový)
  function stoneRing(ctx, r1, r2, n, col, seed) {
    const R = makeRng(seed);
    ctx.save();
    circlePath(ctx, 0, 0, r2); paint(ctx, shade(col, -0.35), 2.2);
    const gap = 0.045;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + gap, a1 = ((i + 1) / n) * TAU - gap;
      ctx.beginPath();
      ctx.arc(0, 0, r2 - 1.2, a0, a1);
      ctx.arc(0, 0, r1 + 0.8, a1, a0, true);
      ctx.closePath();
      paint(ctx, shade(col, Math.round((R() - 0.5) * 22) / 100), 1.1);
      const mid = (a0 + a1) / 2;
      const lit = Math.max(0, -(Math.cos(mid) + Math.sin(mid)) * 0.7071);
      ctx.beginPath(); ctx.arc(0, 0, r2 - 2.6, a0 + 0.07, a1 - 0.07);
      strokeA(ctx, '#ffffff', 1.2, 0.1 + lit * 0.45);
    }
    ctx.restore();
  }

  // Osmiúhelníková kamenná plošina (moždíř)
  function octaPlatform(ctx, rOut, rIn, col, seed) {
    const R = makeRng(seed);
    ctx.save();
    polyPath(ctx, 0, 0, rOut, 8, PI / 8); paint(ctx, shade(col, -0.35), 2.2);
    for (let i = 0; i < 8; i++) {
      const a0 = PI / 8 + i * TAU / 8, a1 = a0 + TAU / 8;
      const o = rOut - 1, n = rIn + 0.5;
      const p = [Math.cos(a0) * o, Math.sin(a0) * o, Math.cos(a1) * o, Math.sin(a1) * o,
                 Math.cos(a1) * n, Math.sin(a1) * n, Math.cos(a0) * n, Math.sin(a0) * n];
      const cx = (p[0] + p[2] + p[4] + p[6]) / 4, cy = (p[1] + p[3] + p[5] + p[7]) / 4;
      for (let j = 0; j < 8; j += 2) { p[j] = cx + (p[j] - cx) * 0.93; p[j + 1] = cy + (p[j + 1] - cy) * 0.9; }
      drawPath(ctx, p);
      paint(ctx, shade(col, Math.round((R() - 0.5) * 24) / 100), 1.1);
      const mid = (a0 + a1) / 2;
      const lit = Math.max(0, -(Math.cos(mid) + Math.sin(mid)) * 0.7071);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]);
      strokeA(ctx, '#fff', 1.3, 0.1 + lit * 0.45);
    }
    ctx.restore();
  }

  // Roztomilý sliz (do klece)
  function slime(ctx, x, y, r, col, ts, ph) {
    ctx.save();
    const w = 1 + 0.08 * Math.sin(ts * 0.008 + ph);
    ctx.translate(x, y);
    ctx.scale(w, 2 - w);
    ctx.beginPath();
    ctx.moveTo(-r, r * 0.5);
    ctx.quadraticCurveTo(-r, -r, 0, -r);
    ctx.quadraticCurveTo(r, -r, r, r * 0.5);
    ctx.quadraticCurveTo(0, r * 0.9, -r, r * 0.5);
    ctx.closePath();
    paint(ctx, col, 1.3);
    gloss(ctx, -r * 0.35, -r * 0.45, r * 0.35, r * 0.2, -0.5, 0.6);
    circlePath(ctx, -r * 0.33, -r * 0.05, r * 0.17); ctx.fillStyle = OUT; ctx.fill();
    circlePath(ctx, r * 0.33, -r * 0.05, r * 0.17); ctx.fill();
    ctx.restore();
  }

  /* =====================================================================
     GRYFÍ JEZDEC  (poloměr 24 px)
     ===================================================================== */

  // Vzhled gryfa podle úrovní – vypočte se jednou pro každou kombinaci
  const gLookMemo = new Map();
  function griffinLook(up) {
    const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2);
    const key = a * 100 + b * 10 + c;
    let L = gLookMemo.get(key);
    if (L) return L;
    const m = mainPath(up);
    L = {
      scale: 1,
      fur: '#d79b45', furDark: '#a8702c',
      wing: '#93602f', cov: '#c58a45', feather: '#6f4421',
      head: '#f6f1e4', beak: '#f4b52c',
      armor: null, trim: '#f2c230', caparison: null, capTrim: '#f2c230',
      rider: '#aeb7c2', cape: a >= 1 ? '#2f6fe0' : '#c43a2f', plume: '#e23b3b',
      longFeathers: a >= 1, quivers: a >= 2, helmet: a >= 3, rockets: a >= 3,
      trail: a >= 4, fourWings: a >= 5, halo: a >= 5,
      basket: b >= 1, eyesGlow: b >= 2, visor: b >= 2, rig: b >= 3, barrel: b >= 4, phoenix: b >= 5,
      claws: c >= 1, reins: c >= 2, arbalest: c === 3, cannon: c === 4, citadel: c >= 5
    };
    if (m.t >= 3) {
      if (m.p === 0) {
        if (m.t === 3) {           // Lovec monster – lovecká zelená čabraka
          L.caparison = '#2f6b45'; L.capTrim = '#c9d1d9';
        } else if (m.t === 4) {    // Nebeská eskadra – zlatomodrá královská zbroj
          L.armor = '#2f5fc4'; L.trim = '#f2c230'; L.rider = '#e8b83a'; L.cape = '#1f4fb8'; L.plume = '#ffffff';
        } else {                   // Pán nebeské pevnosti – zlatý arcigryf
          L.scale = 1.2; L.fur = '#f1d48c'; L.furDark = '#c9a55a'; L.wing = '#efe6cf'; L.cov = '#fffaf0';
          L.feather = '#ffffff'; L.head = '#ffffff'; L.armor = '#e9b934'; L.trim = '#fff1a8';
          L.rider = '#e9b934'; L.cape = '#2f6fe0'; L.plume = '#ffffff';
        }
      } else if (m.p === 1) {
        if (m.t === 3) {           // Kobercový nálet – kožená čabraka, ocelový jezdec
          L.caparison = '#6b4426'; L.capTrim = '#b0b6bd'; L.rider = '#8d949c';
        } else if (m.t === 4) {    // Soudný den – černo-červený válečný gryf
          L.fur = '#8f5d31'; L.furDark = '#5e3a1c'; L.wing = '#3e3330'; L.cov = '#5d4b44'; L.feather = '#2a2322';
          L.armor = '#2b2b33'; L.trim = '#d8322a'; L.rider = '#2b2b33'; L.cape = '#a3191b'; L.plume = '#d8322a';
          L.head = '#e9e2d6';
        } else {                   // Posel apokalypsy – ohnivý fénix-gryf v dračím pancíři
          L.scale = 1.15; L.fur = '#e8641f'; L.furDark = '#b8380f'; L.wing = '#d23a14'; L.cov = '#f2892a';
          L.feather = '#ffd23a'; L.head = '#ffdf7a'; L.beak = '#ffb020'; L.armor = '#6e1414'; L.trim = '#f2c230';
          L.rider = '#5a1010'; L.cape = '#ff7a1a'; L.plume = '#ffd23a';
        }
      } else {
        if (m.t === 3) {           // Naváděné šipky – fialová čabraka
          L.caparison = '#6d2f86'; L.capTrim = '#f2c230';
        } else if (m.t === 4) {    // Přízrak oblohy – velký šedozlatý gryf
          L.scale = 1.12; L.fur = '#9b968e'; L.furDark = '#6f6b65'; L.wing = '#7d7a76'; L.cov = '#a9a59e';
          L.feather = '#56534f'; L.armor = '#5b6068'; L.trim = '#e3b53a'; L.rider = '#8d949c';
        } else {                   // Létající citadela – gigantický královský gryf
          L.scale = 1.25; L.fur = '#d9a441'; L.furDark = '#a8762a'; L.wing = '#a8743a'; L.cov = '#d9a855';
          L.feather = '#f4f1ea'; L.caparison = '#b3202a'; L.capTrim = '#f2c230'; L.trim = '#f2c230';
        }
      }
    }
    // drobné doplňky z vedlejších cest
    if (L.longFeathers && !L.phoenix && !(m.p === 1 && m.t === 4)) L.feather = m.p === 0 && m.t >= 5 ? '#ffffff' : '#f4f1ea';
    if (a >= 1 && a < 3 && m.p !== 0) L.cape = '#2f6fe0';
    gLookMemo.set(key, L);
    return L;
  }

  // Jedno křídlo: počátek v rameni, rozpětí podél +x, odtoková hrana na +y
  function griffinWing(ctx, L, len, ts) {
    ctx.save();
    const nF = 6;
    const fLen = L.longFeathers ? 13 : 9;
    // letky
    for (let i = 0; i < nF; i++) {
      const t = i / (nF - 1);
      const fx = len * (0.3 + t * 0.66);
      const a = PI / 2 - t * 1.05;
      const fl = fLen * (0.8 + t * 0.35);
      const ca = Math.cos(a), sa = Math.sin(a);
      ellipsePath(ctx, fx + ca * fl * 0.5, 2 + sa * fl * 0.5, fl * 0.5, 2.7, a);
      paint(ctx, L.feather, 1.3);
      ctx.beginPath(); ctx.moveTo(fx, 2); ctx.lineTo(fx + ca * fl * 0.85, 2 + sa * fl * 0.85);
      strokeA(ctx, '#000', 0.8, 0.22);
      if (L.phoenix && i >= nF - 3) {
        ctx.save();
        ctx.translate(fx + ca * fl * 0.95, 2 + sa * fl * 0.95);
        ctx.rotate(a);
        flame3(ctx, 6 + (ts ? Math.sin(ts * 0.02 + i) * 1.5 : 0), 2.6);
        ctx.restore();
      }
    }
    // plocha křídla
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.quadraticCurveTo(len * 0.55, -8.5, len, -1.5);
    ctx.quadraticCurveTo(len * 0.8, 5.5, len * 0.45, 6.5);
    ctx.quadraticCurveTo(len * 0.2, 8, 0, 6);
    ctx.closePath();
    paint(ctx, L.wing, 2);
    // krovky (světlejší peří u náběžné hrany)
    ctx.beginPath();
    ctx.moveTo(1, -3.5);
    ctx.quadraticCurveTo(len * 0.5, -7, len * 0.88, -1.6);
    ctx.quadraticCurveTo(len * 0.5, -0.5, 1, 2);
    ctx.closePath();
    ctx.fillStyle = L.cov; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    for (let x = 4; x < len * 0.8; x += 4) {
      ctx.beginPath(); ctx.arc(x, -1.2, 2.2, 0.15, PI - 0.15); ctx.stroke();
    }
    // odlesk náběžné hrany
    ctx.beginPath(); ctx.moveTo(2, -4.2); ctx.quadraticCurveTo(len * 0.5, -7.6, len * 0.85, -2.6);
    strokeA(ctx, '#fff', 1.4, 0.55);
    // plát zbroje na křídle
    if (L.armor) {
      roundRect(ctx, 1, -4.5, len * 0.38, 7.5, 3); paint(ctx, L.phoenix ? L.armor : L.armor, 1.6);
      roundRect(ctx, 2.2, -3.3, len * 0.38 - 2.4, 5.1, 2); strokeA(ctx, L.trim, 1.2, 1);
      rivet(ctx, len * 0.3, -0.8, 1.1, L.trim);
    }
    ctx.restore();
  }

  // Ocas: lví se střapcem, u fénixe ohnivá pera
  function griffinTail(ctx, L, ts) {
    ctx.save();
    if (L.phoenix) {
      for (let i = -1; i <= 1; i++) {
        ctx.save();
        ctx.translate(-13, i * 3);
        ctx.rotate(PI + i * 0.35);
        flame3(ctx, 14 + (ts ? Math.sin(ts * 0.02 + i) * 1.6 : 0) - Math.abs(i) * 2, 4.2);
        ctx.restore();
      }
    } else {
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.bezierCurveTo(-19, -1, -20, 6, -25, 5);
      strokeOutlined(ctx, 3, L.fur);
      ellipsePath(ctx, -26, 5, 3.6, 2.6, 0.3); paint(ctx, L.furDark, 1.6);
      gloss(ctx, -27, 4, 1.4, 0.8, 0.3, 0.4);
    }
    ctx.restore();
  }

  // Tlapy a pařáty
  function griffinLegs(ctx, L) {
    ctx.save();
    const clawCol = L.claws ? '#e3e8ed' : '#2b2b2b';
    for (let k = -1; k <= 1; k += 2) {
      ellipsePath(ctx, -12, 8 * k, 3.6, 2.6, 0.3 * k); paint(ctx, L.furDark, 1.6);
      ctx.beginPath(); ctx.moveTo(6, 6 * k); ctx.lineTo(10, 7 * k);
      strokeOutlined(ctx, 2.2, '#e9b23a');
      for (let j = -1; j <= 1; j++) {
        ctx.beginPath(); ctx.moveTo(10, 7 * k); ctx.lineTo(12.8, 7 * k + j * 1.6);
        ctx.lineCap = 'round';
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.strokeStyle = clawCol; ctx.lineWidth = 1.1; ctx.stroke();
      }
      if (L.claws) rivet(ctx, 9.6, 7 * k, 1.1, '#c0c7cf');
    }
    ctx.restore();
  }

  // Hlava, krk, zobák, oči, přilbice, svatozář
  function griffinHead(ctx, L, ts) {
    ctx.save();
    ellipsePath(ctx, 5.5, 0, 6.5, 7); paint(ctx, L.head, 1.8);
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath(); ctx.arc(3.5, k * 3.2, 2.2, -1.2, 1.2);
      strokeA(ctx, '#000', 1, 0.18);
    }
    for (let k = -1; k <= 1; k += 2) {
      ellipsePath(ctx, 6.5, 2.8 * k, 3.4, 1.5, -0.5 * k); paint(ctx, shade(L.head, -0.12), 1.2);
    }
    circlePath(ctx, 11, 0, 5.8); paint(ctx, L.head, 2);
    gloss(ctx, 9.8, -2, 3, 1.8, -0.4, 0.5);
    if (L.helmet) {
      const hc = L.armor ? L.trim : '#a2abb5';
      ctx.beginPath();
      ctx.arc(11, 0, 6.4, PI * 0.6, PI * 1.4);
      ctx.quadraticCurveTo(14.5, -4, 16, 0);
      ctx.quadraticCurveTo(14.5, 4, 11 + 6.4 * Math.cos(PI * 0.6), 6.4 * Math.sin(PI * 0.6));
      ctx.closePath();
      paint(ctx, hc, 1.8);
      ctx.beginPath(); ctx.moveTo(5.5, 0); ctx.lineTo(15, 0);
      strokeOutlined(ctx, 1.4, shade(hc, 0.25));
      gloss(ctx, 8.5, -3, 2.4, 1.2, -0.5, 0.55);
      rivet(ctx, 8, 3.6, 0.9, shade(hc, 0.2));
      rivet(ctx, 8, -3.6, 0.9, shade(hc, 0.2));
    }
    // zobák
    ctx.beginPath();
    ctx.moveTo(15.2, -3);
    ctx.quadraticCurveTo(20.5, -2.6, 22.2, 0.8);
    ctx.quadraticCurveTo(19.5, 2.4, 15.2, 3);
    ctx.closePath();
    paint(ctx, L.beak, 1.6);
    ctx.beginPath(); ctx.moveTo(16, -1.6); ctx.quadraticCurveTo(19.5, -1.4, 21, 0.2);
    strokeA(ctx, '#fff', 1, 0.6);
    // oči
    for (let k = -1; k <= 1; k += 2) {
      const ey = 3.9 * k;
      if (L.eyesGlow) {
        glow(ctx, 12.3, ey, 3.6, '#ffd23a', 0.9);
        circlePath(ctx, 12.3, ey, 1.55); paint(ctx, '#ffe85a', 1);
        circlePath(ctx, 12.6, ey, 0.6); ctx.fillStyle = OUT; ctx.fill();
      } else {
        circlePath(ctx, 12.3, ey, 1.3); ctx.fillStyle = OUT; ctx.fill();
        circlePath(ctx, 12, ey - 0.4, 0.45); ctx.fillStyle = '#fff'; ctx.fill();
      }
    }
    // svatozář
    if (L.halo) {
      const p = ts ? 0.75 + 0.25 * Math.sin(ts * 0.004) : 1;
      circlePath(ctx, 10, 0, 9); strokeA(ctx, '#ffe066', 6, 0.22 * p);
      circlePath(ctx, 10, 0, 9); strokeA(ctx, OUT, 3, 0.6);
      circlePath(ctx, 10, 0, 9); strokeA(ctx, '#ffe78a', 1.7, 1);
    }
    ctx.restore();
  }

  // Plátová zbroj na hřbetě
  function griffinArmor(ctx, L) {
    ctx.save();
    ellipsePath(ctx, -4, 0, 10.5, 7); paint(ctx, L.armor, 1.8);
    ellipsePath(ctx, -4, 0, 8.6, 5.3); strokeA(ctx, L.trim, 1.3, 1);
    gloss(ctx, -7, -3, 5, 1.8, 0, 0.3);
    rivet(ctx, -12, 3, 1, L.trim); rivet(ctx, -12, -3, 1, L.trim);
    rivet(ctx, 4, 3, 1, L.trim); rivet(ctx, 4, -3, 1, L.trim);
    ctx.restore();
  }

  // Dračí šupinový pancíř (fénix)
  function griffinDragonScales(ctx, L) {
    ctx.save();
    ellipsePath(ctx, -4, 0, 10.5, 7); paint(ctx, L.armor, 1.8);
    ctx.strokeStyle = L.trim; ctx.lineWidth = 0.8;
    for (let x = -12; x <= 2; x += 3.6) {
      for (let y = -4; y <= 4; y += 4) {
        ctx.beginPath(); ctx.arc(x, y, 2.3, -PI / 2, PI / 2);
        ctx.fillStyle = shade(L.armor, 0.18); ctx.fill(); ctx.stroke();
      }
    }
    for (let x = -12; x <= 2; x += 3.5) {
      drawPath(ctx, [x - 1.6, -1.2, x + 1.8, 0, x - 1.6, 1.2]);
      paint(ctx, L.trim, 0.9);
    }
    gloss(ctx, -7, -3.6, 4.5, 1.5, 0, 0.25);
    ctx.restore();
  }

  // Čabraka (látková pokrývka)
  function griffinCaparison(ctx, L) {
    ctx.save();
    roundRect(ctx, -12, -8.2, 15, 16.4, 4); paint(ctx, L.caparison, 1.8);
    roundRect(ctx, -10.8, -7, 12.6, 14, 3); strokeA(ctx, L.capTrim, 1.2, 1);
    gloss(ctx, -6, -5, 4.5, 1.3, 0, 0.25);
    for (let k = -1; k <= 1; k += 2) {
      circlePath(ctx, -12, 7.5 * k, 1.3); paint(ctx, L.capTrim, 0.8);
      circlePath(ctx, 3, 7.5 * k, 1.3); paint(ctx, L.capTrim, 0.8);
    }
    ctx.restore();
  }

  // Koš s pumami pod břichem
  function griffinBasket(ctx) {
    ctx.save();
    ellipsePath(ctx, -9, 0, 7.5, 10.5); paint(ctx, '#8a5a2e', 1.8);
    ctx.beginPath();
    for (let y = -8; y <= 8; y += 3) { ctx.moveTo(-15, y); ctx.lineTo(-3, y); }
    strokeA(ctx, '#4e3018', 0.9, 0.55);
    const pos = [-6, 9.6, -11.5, 9.2, -6, -9.6, -11.5, -9.2];
    for (let i = 0; i < pos.length; i += 2) {
      circlePath(ctx, pos[i], pos[i + 1], 2.5); paint(ctx, '#26262c', 1.2);
      gloss(ctx, pos[i] - 0.8, pos[i + 1] - 0.8, 0.9, 0.6, 0, 0.6);
    }
    ctx.restore();
  }

  // Pumy bombardovacího závěsu (pod gryfem)
  function griffinRigBombs(ctx) {
    ctx.save();
    for (let k = -1; k <= 1; k += 2) {
      circlePath(ctx, -11.5, 15 * k, 3.8); paint(ctx, '#26262c', 1.6);
      gloss(ctx, -12.6, 15 * k - 1.2, 1.4, 0.9, 0, 0.6);
      ctx.beginPath(); ctx.moveTo(-11.5, 15 * k - 3.8 * k); ctx.lineTo(-11.5, 12 * k);
      strokeA(ctx, '#5a3418', 1, 1);
    }
    ctx.restore();
  }

  // Dřevo-ocelový bombardovací trám (na hřbetě)
  function griffinRigBeam(ctx) {
    ctx.save();
    woodRect(ctx, -15, -14, 5, 28, 1.5, '#8b5a2b', 1, false);
    for (let y = -10; y <= 10; y += 10) {
      roundRect(ctx, -15.6, y - 1.2, 6.2, 2.4, 0.8); paint(ctx, '#8d949c', 1);
      rivet(ctx, -12.5, y, 0.8, '#c9d0d6');
    }
    ctx.restore();
  }

  // Obří zlatě okovaný sud v pařátech
  function griffinBarrel(ctx) {
    ctx.save();
    roundRect(ctx, 4.5, -12.5, 9, 25, 4); paint(ctx, '#8b5a2b', 2);
    ctx.beginPath();
    ctx.moveTo(7.5, -12); ctx.lineTo(7.5, 12); ctx.moveTo(10.5, -12); ctx.lineTo(10.5, 12);
    strokeA(ctx, '#5a3418', 0.9, 0.7);
    for (let y = -8; y <= 8; y += 8) {
      roundRect(ctx, 4, y - 1.3, 10, 2.6, 1); paint(ctx, '#e3b53a', 1.1);
    }
    gloss(ctx, 6.5, -6, 1.2, 4, 0, 0.35);
    ctx.restore();
  }

  // Mosazné odpalovače raket pod křídly
  function griffinRockets(ctx) {
    ctx.save();
    for (let k = -1; k <= 1; k += 2) {
      const y = 12.5 * k;
      roundRect(ctx, -4, y - 2.4, 14, 4.8, 2); paint(ctx, '#c9953a', 1.6);
      roundRect(ctx, 0, y - 2.6, 1.6, 5.2, 0.6); paint(ctx, '#8a5f1e', 0.9);
      drawPath(ctx, [10, y - 2.1, 13.5, y, 10, y + 2.1]); paint(ctx, '#d8322a', 1.2);
      ctx.beginPath(); ctx.moveTo(-3, y - 1.3); ctx.lineTo(9, y - 1.3);
      strokeA(ctx, '#fff', 0.9, 0.5);
    }
    ctx.restore();
  }

  // Bubnové toulce po stranách sedla
  function griffinQuivers(ctx) {
    ctx.save();
    for (let k = -1; k <= 1; k += 2) {
      const qy = 10.5 * k;
      circlePath(ctx, -4, qy, 3.9); paint(ctx, '#7b4426', 1.6);
      circlePath(ctx, -4, qy, 2.9); strokeA(ctx, '#e7b93b', 1, 1);
      for (let j = 0; j < 5; j++) {
        const a = j * TAU / 5;
        circlePath(ctx, -4 + Math.cos(a) * 1.6, qy + Math.sin(a) * 1.6, 0.75);
        ctx.fillStyle = '#f2c230'; ctx.fill();
      }
      circlePath(ctx, -4, qy, 0.75); ctx.fillStyle = '#dfe6ec'; ctx.fill();
      gloss(ctx, -5.4, qy - 1.6, 1.4, 0.7, -0.5, 0.45);
    }
    ctx.restore();
  }

  // Dvojhlavňové mechanické dělo na hřbetě
  function griffinCannon(ctx, L) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-8, 7); ctx.moveTo(-11, 0); ctx.lineTo(-8, -7);
    strokeOutlined(ctx, 1.6, '#9aa2ab');
    for (let k = -1; k <= 1; k += 2) {
      const y = 7 * k;
      roundRect(ctx, -13, y - 1.9, 20, 3.8, 1.6); paint(ctx, '#4c5159', 1.6);
      ctx.beginPath(); ctx.moveTo(-11, y - 1); ctx.lineTo(5, y - 1); strokeA(ctx, '#fff', 0.9, 0.35);
      roundRect(ctx, -6, y - 2.2, 2, 4.4, 0.8); paint(ctx, L.trim, 1);
      roundRect(ctx, 4.5, y - 2.4, 3, 4.8, 1); paint(ctx, L.trim, 1.2);
      circlePath(ctx, 7.2, y, 1); ctx.fillStyle = OUT; ctx.fill();
    }
    gearPath(ctx, -11, 0, 4.6, 8, 1.2); paint(ctx, '#7c8088', 1.5);
    circlePath(ctx, -11, 0, 2); paint(ctx, L.trim, 1.2);
    ctx.restore();
  }

  // Pancéřovaná věž se třemi zlatými kanóny a prapory
  function griffinCitadel(ctx, L, ts) {
    ctx.save();
    ctx.translate(-8, 0);
    const w = ts ? Math.sin(ts * 0.01) * 2 : 1.2;
    pennant(ctx, -7, -6, PI + 0.3, 14, '#c8202b', '#f2c230', w);
    pennant(ctx, -7, 6, PI - 0.3, 14, '#2f6fe0', '#f2c230', -w);
    const angs = [0.9, -0.9, PI];
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(angs[i]);
      roundRect(ctx, 5, -2.2, 10, 4.4, 1.5); paint(ctx, '#e3b53a', 1.6);
      ctx.beginPath(); ctx.moveTo(6, -1.2); ctx.lineTo(13, -1.2); strokeA(ctx, '#fff', 0.9, 0.55);
      roundRect(ctx, 13.5, -2.7, 2.5, 5.4, 1); paint(ctx, '#b8862a', 1.2);
      circlePath(ctx, 16, 0, 1.2); ctx.fillStyle = OUT; ctx.fill();
      ctx.restore();
    }
    circlePath(ctx, 0, 0, 9.5); paint(ctx, '#c9c0b0', 2);
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate(i * TAU / 8 + PI / 8);
      roundRect(ctx, 6.3, -2.3, 4, 4.6, 1); paint(ctx, '#ddd5c6', 1.1);
      ctx.restore();
    }
    circlePath(ctx, 0, 0, 6.2); paint(ctx, '#8e8677', 1.4);
    circlePath(ctx, 0, 0, 6.2); strokeA(ctx, L.trim, 1, 0.9);
    circlePath(ctx, 0, 0, 3.4); paint(ctx, '#e9b934', 1.4);
    gloss(ctx, -1, -1.2, 1.5, 0.9, -0.5, 0.7);
    gloss(ctx, -4, -5.5, 3, 1.2, -0.6, 0.3);
    ctx.restore();
  }

  // Jezdec (rytíř) – plášť, ramena, přilba s chocholem, případně krystalové hledí
  function griffinRider(ctx, L, x, sc) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(sc, sc);
    ctx.beginPath();
    ctx.moveTo(-1, -5);
    ctx.quadraticCurveTo(-8, -8.5, -13, -6);
    ctx.quadraticCurveTo(-15, 0, -13, 6);
    ctx.quadraticCurveTo(-8, 8.5, -1, 5);
    ctx.closePath();
    paint(ctx, L.cape, 1.8);
    ctx.beginPath(); ctx.moveTo(-4, -3); ctx.lineTo(-12, -4); ctx.moveTo(-4, 3); ctx.lineTo(-12, 4);
    strokeA(ctx, '#000', 1, 0.2);
    gloss(ctx, -7, -4.5, 4, 1.1, 0, 0.22);
    ctx.beginPath(); ctx.moveTo(-1, -4.5); ctx.lineTo(4, -2.8); ctx.moveTo(-1, 4.5); ctx.lineTo(4, 2.8);
    strokeOutlined(ctx, 2.2, L.rider);
    ellipsePath(ctx, -1.5, 0, 3.6, 5.6); paint(ctx, L.rider, 1.8);
    for (let k = -1; k <= 1; k += 2) {
      circlePath(ctx, -1.5, 4.6 * k, 2.4); paint(ctx, shade(L.rider, 0.15), 1.4);
    }
    ellipsePath(ctx, -4.6, 0, 3.2, 1.3); paint(ctx, L.plume, 1.2);
    circlePath(ctx, -1, 0, 3.4); paint(ctx, shade(L.rider, 0.1), 1.8);
    gloss(ctx, -2, -1.3, 1.5, 0.9, -0.5, 0.6);
    if (L.visor) {
      glow(ctx, 2, 0, 3, '#7ff0ff', 0.8);
      ctx.beginPath(); ctx.arc(-1, 0, 3.4, -0.9, 0.9);
      strokeA(ctx, '#bff8ff', 1.7, 1);
    } else {
      ctx.beginPath(); ctx.moveTo(1.6, -1.4); ctx.lineTo(1.6, 1.4);
      strokeA(ctx, OUT, 1, 0.7);
    }
    ctx.restore();
  }

  // Otěže (zdobené zlaté od 2. úrovně 3. cesty)
  function griffinReins(ctx, L, hx, sc) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(hx, -2.8 * sc); ctx.quadraticCurveTo(10, -4.5, 14.5, -2.6);
    ctx.moveTo(hx, 2.8 * sc); ctx.quadraticCurveTo(10, 4.5, 14.5, 2.6);
    if (L.reins) {
      strokeOutlined(ctx, 1.2, '#f2c230');
      circlePath(ctx, 10, -3.9, 0.9); ctx.fillStyle = '#fff6c0'; ctx.fill();
      circlePath(ctx, 10, 3.9, 0.9); ctx.fill();
    } else {
      strokeA(ctx, '#5a3418', 1, 1);
    }
    ctx.restore();
  }

  // Opakovací trpasličí arbalest na otočném kloubu u sedla
  function griffinArbalest(ctx) {
    ctx.save();
    ctx.translate(0, 6.2);
    circlePath(ctx, -1, 0, 2.2); paint(ctx, '#6c727a', 1.4);
    roundRect(ctx, -1, -1.3, 13, 2.6, 1); paint(ctx, '#8b5a2b', 1.4);
    ctx.beginPath(); ctx.moveTo(8.5, -6); ctx.quadraticCurveTo(12.5, 0, 8.5, 6);
    strokeOutlined(ctx, 1.5, '#aab3bd');
    ctx.beginPath(); ctx.moveTo(8.5, -6); ctx.lineTo(5, 0); ctx.lineTo(8.5, 6);
    strokeA(ctx, '#f0e6d0', 0.8, 1);
    roundRect(ctx, 2, -2.6, 5, 5.2, 1); paint(ctx, '#d9a441', 1.3);
    roundRect(ctx, 3, -1.8, 3, 3.6, 0.6); ctx.fillStyle = '#3a2a1a'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(3.6, -1.2); ctx.lineTo(3.6, 1.2); ctx.moveTo(5.4, -1.2); ctx.lineTo(5.4, 1.2);
    strokeA(ctx, '#dfe6ec', 0.8, 1);
    ctx.restore();
  }

  // Oba páry křídel (zadní pár jen u arcigryfa)
  function griffinWings(ctx, L, wingAng, wingLen, flapK, ts) {
    ctx.save();
    if (L.fourWings) {
      for (let k = -1; k <= 1; k += 2) {
        ctx.save();
        ctx.translate(-5, 5 * k);
        ctx.scale(1, k);
        ctx.rotate(wingAng + 0.55);
        ctx.scale(flapK, 1);
        griffinWing(ctx, L, wingLen * 0.8, ts);
        ctx.restore();
      }
    }
    for (let k = -1; k <= 1; k += 2) {
      ctx.save();
      ctx.translate(2, 6 * k);
      ctx.scale(1, k);
      ctx.rotate(wingAng);
      ctx.scale(flapK, 1);
      griffinWing(ctx, L, wingLen, ts);
      ctx.restore();
    }
    ctx.restore();
  }

  // Celý gryf s jezdcem shora, hlava míří k +x.
  // spread: 0 složená křídla … 1 roztažená, flap: 0–1 fáze mávnutí, ts: čas (0 = statické)
  function drawGriffin(ctx, up, spread, flap, ts) {
    const L = griffinLook(up);
    ctx.save();
    ctx.scale(L.scale, L.scale);
    // složená křídla leží podél boků přes hřbet, roztažená míří do stran
    const wingAng = PI - 0.15 - spread * (PI / 2 - 0.37) + flap * 0.12;
    const wingLen = 15 + spread * 10;
    const flapK = 1 - flap * 0.38;
    const folded = spread < 0.5;

    // věci pod gryfem
    if (L.barrel) griffinBarrel(ctx);
    if (L.basket) griffinBasket(ctx);
    if (L.rig) griffinRigBombs(ctx);
    if (L.rockets) griffinRockets(ctx);
    griffinTail(ctx, L, ts);

    if (!folded) griffinWings(ctx, L, wingAng, wingLen, flapK, ts);
    griffinLegs(ctx, L);

    // tělo
    ellipsePath(ctx, -3, 0, 13, 8.5); paint(ctx, L.fur, 2);
    ellipsePath(ctx, -3, 3.6, 11, 4.2); fillA(ctx, '#000', 0.1);
    ellipsePath(ctx, -6, -3.4, 7, 2.6); fillA(ctx, '#fff', 0.28);
    if (L.phoenix) griffinDragonScales(ctx, L);
    else if (L.armor) griffinArmor(ctx, L);
    if (folded) griffinWings(ctx, L, wingAng, wingLen, flapK, ts);
    if (L.caparison) griffinCaparison(ctx, L);
    if (L.rig) griffinRigBeam(ctx);
    griffinHead(ctx, L, ts);
    if (L.quivers) griffinQuivers(ctx);

    if (L.citadel) {
      griffinRider(ctx, L, 4.5, 0.8);
      griffinReins(ctx, L, 4.5 + 3.2, 0.8);
      griffinCitadel(ctx, L, ts);
    } else {
      if (L.cannon) griffinCannon(ctx, L);
      griffinRider(ctx, L, -2, 1);
      griffinReins(ctx, L, 2, 1);
    }
    if (L.arbalest) griffinArbalest(ctx);
    ctx.restore();
  }

  // Hnízdo z větví
  const NEST_TWIGS = (function () {
    const R = makeRng(4242);
    const arr = [];
    for (let i = 0; i < 46; i++) arr.push(R() * TAU, 10 + R() * 6, 6 + R() * 6, (R() - 0.5) * 0.9, R());
    return arr;
  })();

  function drawNest(ctx, col, straw) {
    ctx.save();
    circlePath(ctx, 0, 0, 16.5); paint(ctx, shade(col, -0.25), 2);
    circlePath(ctx, 0, 0, 10.5); paint(ctx, straw, 1.5);
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      ctx.moveTo(Math.cos(a) * 2, Math.sin(a) * 2);
      ctx.lineTo(Math.cos(a + 0.5) * 8, Math.sin(a + 0.5) * 8);
    }
    strokeA(ctx, shade(straw, -0.35), 1, 0.7);
    ctx.lineCap = 'round';
    const c1 = shade(col, 0.25), c2 = col, c3 = shade(col, -0.12);
    for (let i = 0; i < NEST_TWIGS.length; i += 5) {
      const ang = NEST_TWIGS[i], rr = NEST_TWIGS[i + 1], len = NEST_TWIGS[i + 2], tilt = NEST_TWIGS[i + 3], v = NEST_TWIGS[i + 4];
      const cx = Math.cos(ang) * rr, cy = Math.sin(ang) * rr;
      const ta = ang + PI / 2 + tilt;
      const dx = Math.cos(ta) * len * 0.5, dy = Math.sin(ta) * len * 0.5;
      ctx.beginPath(); ctx.moveTo(cx - dx, cy - dy); ctx.lineTo(cx + dx, cy + dy);
      ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = v < 0.33 ? c1 : v < 0.66 ? c2 : c3; ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 14.5, PI * 1.05, PI * 1.45);
    strokeA(ctx, '#fff', 1.5, 0.3);
    ctx.restore();
  }

  // Muniční jeřáb u hnízda
  function nestCrane(ctx) {
    ctx.save();
    ctx.translate(15, 13);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-13, 10);
    strokeOutlined(ctx, 3, '#8b5a2b');
    ctx.beginPath();
    for (let i = 1; i < 4; i++) { const x = -13 * i / 4, y = 10 * i / 4; ctx.moveTo(x - 1.2, y - 1.6); ctx.lineTo(x + 1.2, y + 1.6); }
    strokeA(ctx, '#4e3018', 1, 0.8);
    circlePath(ctx, -13, 12.5, 3.4); paint(ctx, '#26262c', 1.5);
    gloss(ctx, -14, 11.4, 1.2, 0.8, 0, 0.6);
    ctx.beginPath(); ctx.moveTo(-13, 10); ctx.lineTo(-13, 9.2); strokeA(ctx, '#d9c9a8', 1, 1);
    roundRect(ctx, -4, -4, 8, 8, 2); paint(ctx, '#9c6636', 1.6);
    gearPath(ctx, 0, 0, 3.2, 8, 1); paint(ctx, '#8d949c', 1.1);
    circlePath(ctx, 0, 0, 1); ctx.fillStyle = OUT; ctx.fill();
    ctx.restore();
  }

  // Obří runová puma
  function runeBomb(ctx, x, y, seed) {
    ctx.save();
    ctx.translate(x, y);
    softShadow(ctx, 0, 0, 6.5, 6.5);
    circlePath(ctx, 0, 0, 6.8); paint(ctx, '#2a2530', 2);
    ellipsePath(ctx, 0, 0, 6.8, 2.6, 0.7); strokeA(ctx, '#e3b53a', 1.4, 1);
    gloss(ctx, -2.4, -2.6, 2.4, 1.4, -0.6, 0.4);
    rune(ctx, 0.8, 0.8, 6, '#ff8a2a', seed);
    roundRect(ctx, -6, -7, 3.4, 3.4, 0.8); paint(ctx, '#e3b53a', 1);
    spark(ctx, -6.5, -7.6, 1.8);
    ctx.restore();
  }

  // Malá královská věžička s praporem (citadela)
  function miniTower(ctx, x, y, out) {
    ctx.save();
    ctx.translate(x, y);
    softShadow(ctx, 0, 0, 5.5, 5.5);
    circlePath(ctx, 0, 0, 5.6); paint(ctx, '#ddd4c4', 1.6);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      roundRect(ctx, Math.cos(a) * 4.4 - 1.3, Math.sin(a) * 4.4 - 1.3, 2.6, 2.6, 0.6);
      paint(ctx, '#efe8da', 0.9);
    }
    circlePath(ctx, 0, 0, 3.3); paint(ctx, '#8e8677', 1.1);
    pennant(ctx, 0, 0, out, 10, '#c8202b', '#f2c230', 1);
    ctx.restore();
  }

  TDS.drawers.gryfi_jezdec = {
    // Podstavec: kamenný kruh s hnízdem (neotáčí se)
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up);
      ctx.save();
      // spálená zem kolem hnízda (Posel apokalypsy)
      if (b >= 5) {
        circlePath(ctx, 0, 0, 31); fillA(ctx, '#2a1308', 0.35);
        for (let i = 0; i < 8; i++) {
          const an = i * TAU / 8 + 0.2;
          lightning(ctx, Math.cos(an) * 21, Math.sin(an) * 21, Math.cos(an + 0.15) * 31, Math.sin(an + 0.15) * 31, 300 + i, '#ff6a1a', 1.2);
        }
      }
      // nebeská záře na zemi (Pán nebeské pevnosti)
      if (m.p === 0 && m.t >= 5) {
        circlePath(ctx, 0, 0, 27); fillA(ctx, '#fff4b8', 0.12);
        circlePath(ctx, 0, 0, 27); strokeA(ctx, '#ffe780', 4, 0.3);
        circlePath(ctx, 0, 0, 27); strokeA(ctx, '#fff6c8', 1.4, 0.85);
      }
      softShadow(ctx, 0, 0, 22, 21);
      let stone = '#9c9a93';
      if (m.p === 0 && m.t >= 3) stone = m.t >= 5 ? '#efe9da' : '#b8c4d2';
      else if (m.p === 1 && m.t >= 4) stone = '#5a4e50';
      else if (m.p === 2 && m.t >= 4) stone = '#c7b48e';
      // železné hroty (válečný gryf)
      if (m.p === 1 && m.t >= 4) {
        for (let i = 0; i < 10; i++) {
          ctx.save();
          ctx.rotate(i * TAU / 10 + 0.31);
          drawPath(ctx, [20, -2.4, 27.5, 0, 20, 2.4]); paint(ctx, '#3b3b42', 1.3);
          ctx.beginPath(); ctx.moveTo(21, -1); ctx.lineTo(26, 0); strokeA(ctx, '#d8322a', 0.9, 0.9);
          ctx.restore();
        }
      }
      stoneRing(ctx, 15, 22, 10, stone, 101);
      if ((m.p === 0 && m.t >= 4) || (m.p === 2 && m.t >= 4)) {
        for (let i = 0; i < 10; i++) {
          const an = i * TAU / 10;
          rivet(ctx, Math.cos(an) * 18.6, Math.sin(an) * 18.6, 1.2, '#f2c230');
        }
      }
      let nestCol = '#7a4b24', straw = '#d9b25a';
      if (m.p === 0 && m.t >= 5) { nestCol = '#b98b4a'; straw = '#f6e3a0'; }
      if (m.p === 1 && m.t >= 4) { nestCol = '#4a3426'; straw = '#9a7a4a'; }
      if (m.p === 1 && m.t >= 5) { nestCol = '#5a2a14'; straw = '#e0883a'; }
      drawNest(ctx, nestCol, straw);

      // modrozlaté prapory (Lovec monster, Nebeská eskadra)
      if (m.p === 0 && m.t >= 3 && m.t < 5) {
        pennant(ctx, -17, -12, -2.4, 12, '#2f6fe0', '#f2c230', 1.2);
        pennant(ctx, 17, -12, -0.75, 12, '#2f6fe0', '#f2c230', -1.2);
      }
      // zlaté sloupy (Pán nebeské pevnosti)
      if (m.p === 0 && m.t >= 5) {
        for (let i = 0; i < 4; i++) {
          const an = i * PI / 2 + PI / 4;
          const px = Math.cos(an) * 20, py = Math.sin(an) * 20;
          circlePath(ctx, px, py, 3.9); paint(ctx, '#f4efe2', 1.6);
          circlePath(ctx, px, py, 2.4); paint(ctx, '#e9b934', 1.1);
          gloss(ctx, px - 1.3, py - 1.3, 1.2, 0.7, -0.6, 0.7);
        }
      }
      // barevný praporek (Cvičený let)
      if (c >= 2 && c < 5) pennant(ctx, 14, -16, -0.85, 11, '#e2453a', '#ffd34a', 1);
      // muniční jeřáb
      if (b >= 3) nestCrane(ctx);
      // čtyři runové pumy
      if (b >= 5) {
        for (let i = 0; i < 4; i++) {
          const an = i * PI / 2 + PI / 4;
          runeBomb(ctx, Math.cos(an) * 22, Math.sin(an) * 22, 500 + i);
        }
      }
      // stojan na šipky (Naváděné šipky)
      if (c >= 3 && c < 5) {
        ctx.save();
        ctx.translate(-15, 13);
        ctx.rotate(0.7);
        woodRect(ctx, -6, -2.5, 12, 5, 1.5, '#8b5a2b', 1, false);
        for (let x = -4.5; x <= 4.5; x += 3) {
          circlePath(ctx, x, -0.6, 1); paint(ctx, '#dfe6ec', 0.8);
          ctx.beginPath(); ctx.moveTo(x, 0.6); ctx.lineTo(x, 2); strokeA(ctx, '#f2c230', 1.1, 1);
        }
        ctx.restore();
      }
      // bedna koulí a ozubené kolo (Přízrak oblohy)
      if (c === 4) {
        ctx.save();
        ctx.translate(15, 13);
        woodRect(ctx, -5, -5, 10, 10, 1.5, '#9c6636', 2, true);
        for (let i = 0; i < 4; i++) {
          const px = i % 2 ? 2 : -2, py = i < 2 ? -2 : 2;
          circlePath(ctx, px, py, 1.8); paint(ctx, '#3b3b42', 0.9);
        }
        gearPath(ctx, 6.5, -6.5, 3.6, 8, 1.1); paint(ctx, '#e3b53a', 1.2);
        circlePath(ctx, 6.5, -6.5, 1); ctx.fillStyle = OUT; ctx.fill();
        ctx.restore();
      }
      // čtyři královské věžičky (Létající citadela)
      if (c >= 5) {
        circlePath(ctx, 0, 0, 22); strokeA(ctx, '#f2c230', 1.4, 0.9);
        for (let i = 0; i < 4; i++) {
          const an = i * PI / 2 + PI / 4;
          miniTower(ctx, Math.cos(an) * 21, Math.sin(an) * 21, an);
        }
      }
      ctx.restore();
    },

    // Věž: gryf s jezdcem odpočívající v hnízdě (složená křídla), hlava míří k +x
    turret: function (ctx, up, s) {
      s = s || NO_OPT;
      const f = s.firing || 0;
      ctx.save();
      if (s.buffed) buffAura(ctx, 22);
      ellipsePath(ctx, 1.5, 2, 17, 11); fillA(ctx, '#000', 0.16);
      drawGriffin(ctx, up, 0.12, 0, 0);
      // radiální salva – zlatý prstenec šipek
      if (f > 0) {
        const r = 14 + (1 - f) * 14;
        circlePath(ctx, 0, 0, r); strokeA(ctx, '#ffe27a', 2.2, f);
        for (let i = 0; i < 8; i++) {
          const an = i * TAU / 8;
          ctx.save();
          ctx.rotate(an);
          ctx.globalAlpha *= f;
          drawPath(ctx, [r + 1, -1.6, r + 6, 0, r + 1, 1.6]);
          paint(ctx, '#dfe6ec', 1);
          ctx.restore();
        }
      }
      ctx.restore();
    }
  };

  // Stín letícího gryfa na zemi (daleko pod ním)
  function griffinGroundShadow(ctx, L, ang, flapK) {
    ctx.save();
    ctx.translate(15, 22);
    ctx.rotate(ang);
    ctx.scale(L.scale, L.scale);
    ctx.fillStyle = '#000';
    ctx.globalAlpha *= 0.15;
    ellipsePath(ctx, -2, 0, 16, 7); ctx.fill();
    ellipsePath(ctx, -3, 0, 7, 30 * flapK); ctx.fill();
    ctx.restore();
  }

  // Světle modrá vzdušná stopa za křídly (Nebeská eskadra a výš)
  function skyTrail(ctx, L, ts, flapK) {
    ctx.save();
    ctx.scale(L.scale, L.scale);
    ctx.lineCap = 'round';
    for (let k = -1; k <= 1; k += 2) {
      const ty = (6 + 24 * flapK) * k;
      const wob = Math.sin(ts * 0.006 + k) * 2;
      for (let j = 0; j < 5; j++) {
        ctx.beginPath();
        ctx.moveTo(-3 - j * 9, ty + wob * j / 5);
        ctx.lineTo(-3 - (j + 1) * 9, ty + wob * (j + 1) / 5);
        strokeA(ctx, '#a8dcff', (5 - j) * 1.15, 0.5 * (1 - j / 5));
        if (j < 2) strokeA(ctx, '#ffffff', 1, 0.6 * (1 - j / 2));
      }
    }
    ctx.restore();
  }

  // Žhavé jiskry za fénixem
  function phoenixEmbers(ctx, L, ts) {
    ctx.save();
    ctx.scale(L.scale, L.scale);
    for (let i = 0; i < 7; i++) {
      const ph = (ts * 0.002 + i / 7) % 1;
      const x = -18 - ph * 26;
      const y = Math.sin(i * 2.3 + ts * 0.004) * (4 + ph * 8);
      circlePath(ctx, x, y, 1.8 * (1 - ph) + 0.4);
      fillA(ctx, i % 2 ? '#ffd23a' : '#ff7a1a', 1 - ph);
    }
    ctx.restore();
  }

  /*
   * TDS.gryfi_jezdecExtra(ctx, kind, x, y, ang, ts, s)
   *  kind = 'gryf'     – letící gryf s jezdcem shora; ang = směr letu, ts = čas v ms,
   *                       s.up = úrovně cest [a, b, c] (vzhled podle úrovní),
   *                       s.firing = 0–1 (volitelně záblesk salvy), s.buffed (volitelně)
   *  kind = 'gryfDart' | 'rocket' | 'shell' – střely (stejné jako v TDS.projectileDrawers), ang = směr
   */
  TDS.gryfi_jezdecExtra = function (ctx, kind, x, y, ang, ts, s) {
    s = s || NO_OPT;
    ts = ts || 0;
    ctx.save();
    ctx.translate(x, y);
    if (kind === 'gryf') {
      const up = s.up || [0, 0, 0];
      const L = griffinLook(up);
      const flap = 0.5 + 0.5 * Math.sin(ts * 0.011 + x * 0.01);
      const flapK = 1 - flap * 0.38;
      griffinGroundShadow(ctx, L, ang || 0, flapK);
      ctx.rotate(ang || 0);
      if (L.trail) skyTrail(ctx, L, ts, flapK);
      if (L.phoenix) phoenixEmbers(ctx, L, ts);
      if (s.buffed) buffAura(ctx, 30);
      drawGriffin(ctx, up, 1, flap, ts);
      const f = s.firing || 0;
      if (f > 0) {
        circlePath(ctx, 0, 0, 20 + (1 - f) * 16); strokeA(ctx, '#ffe27a', 2.4, f);
      }
    } else if (TDS.projectileDrawers && TDS.projectileDrawers[kind]) {
      ctx.rotate(ang || 0);
      TDS.projectileDrawers[kind](ctx);
    }
    ctx.restore();
  };

  /* ---------- Střely gryfa ---------- */

  // Opeřená ocelová šipka se zlatými letkami
  function drawGryfDart(ctx) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-13, 0);
    strokeA(ctx, '#ffffff', 2.2, 0.35);
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(10, 0);
    strokeOutlined(ctx, 2, '#b9c2cc');
    drawPath(ctx, [9, -3, 18, 0, 9, 3, 11, 0]); paint(ctx, '#dfe6ec', 1.5);
    drawPath(ctx, [9.6, -2.3, 17, 0, 11, 0]); fillA(ctx, '#fff', 0.7);
    drawPath(ctx, [-14, -0.8, -8, -1, -5.5, -5.6, -11.5, -5.4]); paint(ctx, '#f2c230', 1.3);
    drawPath(ctx, [-14, 0.8, -8, 1, -5.5, 5.6, -11.5, 5.4]); paint(ctx, '#e0a92a', 1.3);
    ctx.beginPath(); ctx.moveTo(-12, -3.6); ctx.lineTo(-7.5, -2.6); strokeA(ctx, '#fff6c0', 0.8, 0.8);
    roundRect(ctx, 6.5, -1.6, 2, 3.2, 0.6); paint(ctx, '#f2c230', 0.9);
    ctx.restore();
  }

  // Mosazná raketa s plamenem
  function drawRocket(ctx) {
    ctx.save();
    puff(ctx, -21, 1.5, 3, 0.35);
    puff(ctx, -17, -1.5, 2.4, 0.4);
    ctx.save(); ctx.translate(-9, 0); ctx.rotate(PI); flame3(ctx, 12, 4); ctx.restore();
    drawPath(ctx, [-9, -3.4, -13, -7.2, -5.5, -3.4]); paint(ctx, '#8d949c', 1.3);
    drawPath(ctx, [-9, 3.4, -13, 7.2, -5.5, 3.4]); paint(ctx, '#8d949c', 1.3);
    roundRect(ctx, -10, -3.4, 17, 6.8, 2.5); paint(ctx, '#d9a441', 1.8);
    roundRect(ctx, -4, -3.6, 2, 7.2, 0.6); paint(ctx, '#a2731a', 1);
    ctx.beginPath(); ctx.moveTo(-8, -1.8); ctx.lineTo(5, -1.8); strokeA(ctx, '#fff', 1, 0.55);
    drawPath(ctx, [7, -3.4, 15.5, 0, 7, 3.4]); paint(ctx, '#d8322a', 1.6);
    gloss(ctx, 9, -1.3, 2, 0.8, 0.2, 0.55);
    ctx.restore();
  }

  // Výbušný granát s doutnákem
  function drawShell(ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-18, -3); ctx.lineTo(-9, -3);
    ctx.moveTo(-20, 1); ctx.lineTo(-10, 1);
    ctx.moveTo(-16, 4.5); ctx.lineTo(-9, 4.5);
    strokeA(ctx, '#ffffff', 1.4, 0.35);
    circlePath(ctx, 2, 0, 6.8); paint(ctx, '#2b2b33', 2);
    ellipsePath(ctx, 2, 0, 2.2, 6.6); strokeA(ctx, '#d8322a', 2.2, 1);
    gloss(ctx, -0.4, -2.8, 2.6, 1.5, -0.5, 0.45);
    roundRect(ctx, -6.2, -1.6, 2.4, 3.2, 0.6); paint(ctx, '#d9a441', 1);
    ctx.beginPath(); ctx.moveTo(-6.2, 0); ctx.quadraticCurveTo(-9, -1, -9.5, -3.5);
    strokeA(ctx, '#5a3418', 1.2, 1);
    spark(ctx, -9.8, -4, 2.6);
    ctx.restore();
  }

  TDS.projectileDrawers = Object.assign(TDS.projectileDrawers || {}, {
    gryfDart: function (ctx) { drawGryfDart(ctx); },
    rocket: function (ctx) { drawRocket(ctx); },
    shell: function (ctx) { drawShell(ctx); }
  });

  /* =====================================================================
     OBLÉHACÍ MOŽDÍŘ  (poloměr 24 px)
     ===================================================================== */

  // Palety kovů: m = základ, d = stín, l = odlesk
  const MET = {
    bronze: { m: '#b9803a', d: '#7a4c1c', l: '#f0c27a' },
    steel: { m: '#8e98a3', d: '#58616b', l: '#e1e7ec' },
    black: { m: '#3b3b42', d: '#1f1f24', l: '#8a8a98' },
    gold: { m: '#e2b23a', d: '#a2731a', l: '#fff0a8' },
    plat: { m: '#cfd6de', d: '#8f99a5', l: '#ffffff' },
    rune: { m: '#6e40aa', d: '#3f1f6c', l: '#c59cff' }
  };

  // Lebka (ozdoba Otřesné vlny)
  function skull(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    roundRect(ctx, r * 0.2, -r * 0.55, r * 0.9, r * 1.1, r * 0.3); paint(ctx, '#e6dfcf', 1.1);
    circlePath(ctx, 0, 0, r); paint(ctx, '#efe8d8', 1.3);
    circlePath(ctx, r * 0.2, -r * 0.4, r * 0.26); ctx.fillStyle = '#222'; ctx.fill();
    circlePath(ctx, r * 0.2, r * 0.4, r * 0.26); ctx.fill();
    gloss(ctx, -r * 0.35, -r * 0.35, r * 0.35, r * 0.2, -0.5, 0.6);
    ctx.restore();
  }

  // Zlaté slunce (ozdoba Světlice odhalení)
  function sunEmblem(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    starPath(ctx, 0, 0, r * 1.5, r * 0.85, 8, 0); paint(ctx, '#f2c230', 1.1);
    circlePath(ctx, 0, 0, r * 0.85); paint(ctx, '#ffd84a', 1.1);
    gloss(ctx, -r * 0.25, -r * 0.3, r * 0.35, r * 0.2, -0.5, 0.7);
    ctx.restore();
  }

  // Jedna hlaveň shora: ústí míří šikmo vzhůru, proto je kruhové hrdlo posunuté dopředu (+x).
  // o: { band, mouth, glow, stripes, sun, skull, runes, short }
  function mortarBarrel(ctx, x, y, R, M, o) {
    o = o || NO_OPT;
    ctx.save();
    ctx.translate(x, y);
    if (!o.short) {
      ellipsePath(ctx, -R * 0.75, 0, R * 0.85, R * 0.8); paint(ctx, M.d, 2);
      gloss(ctx, -R, -R * 0.4, R * 0.35, R * 0.18, -0.4, 0.3);
    }
    ctx.beginPath();
    ctx.moveTo(o.short ? -R * 0.5 : -R * 0.8, -R * 0.78);
    ctx.lineTo(R * 0.15, -R * 0.96);
    ctx.lineTo(R * 0.15, R * 0.96);
    ctx.lineTo(o.short ? -R * 0.5 : -R * 0.8, R * 0.78);
    ctx.closePath();
    paint(ctx, M.m, 2);
    ctx.beginPath(); ctx.moveTo(o.short ? -R * 0.45 : -R * 0.75, -R * 0.55); ctx.lineTo(R * 0.1, -R * 0.7);
    strokeA(ctx, M.l, R * 0.16, 0.6);
    if (o.stripes) {
      const h = R * 0.32;
      for (let i = 0; i < 6; i++) {
        const yy = -R * 0.95 + i * h;
        ctx.beginPath(); ctx.rect(-R * 0.45, yy, R * 0.32, h);
        ctx.fillStyle = i % 2 ? '#1f1f24' : '#f2c230'; ctx.fill();
      }
      ctx.beginPath(); ctx.rect(-R * 0.45, -R * 0.95, R * 0.32, R * 1.9);
      ctx.lineWidth = 1.2; ctx.strokeStyle = OUT; ctx.stroke();
    }
    if (o.skull) skull(ctx, -R * 0.85, 0, R * 0.42);
    if (o.sun) sunEmblem(ctx, -R * 0.8, 0, R * 0.32);
    // ústí
    circlePath(ctx, R * 0.25, 0, R); paint(ctx, o.mouth || M.m, 2.2);
    circlePath(ctx, R * 0.25, 0, R * 0.84); strokeA(ctx, o.band || M.d, R * 0.16, 1);
    ctx.beginPath(); ctx.arc(R * 0.25, 0, R * 0.92, PI * 1.02, PI * 1.62);
    strokeA(ctx, M.l, R * 0.12, 0.85);
    // runy kolem ústí
    if (o.runes) {
      for (let i = 0; i < 4; i++) {
        const a = i * PI / 2 + PI / 4;
        rune(ctx, R * 0.25 + Math.cos(a) * R * 0.84, Math.sin(a) * R * 0.84, R * 0.32, o.runes, 70 + i);
      }
    }
    // vývrt
    circlePath(ctx, R * 0.33, 0, R * 0.6); paint(ctx, '#1a1a1e', 1.6);
    circlePath(ctx, R * 0.42, 0, R * 0.38); ctx.fillStyle = '#060608'; ctx.fill();
    if (o.glow) {
      glow(ctx, R * 0.42, 0, R * 0.55, o.glow, 1);
      circlePath(ctx, R * 0.45, 0, R * 0.16); ctx.fillStyle = shade(o.glow, 0.6); ctx.fill();
    }
    ctx.restore();
  }

  // Dřevěná lafeta se dvěma lícnicemi a čepy
  function mortarCarriage(ctx, R, wood, metal) {
    ctx.save();
    woodRect(ctx, -R * 1.5, -R - 1.5, 4, 2 * (R + 1.5), 1.5, wood, 1, false);
    for (let k = -1; k <= 1; k += 2) {
      const y = k * (R + 1.5);
      woodRect(ctx, -R * 1.5, y - 3, R * 2.4, 6, 2, wood, 2, false);
      roundRect(ctx, -R * 0.55, y - 3.6, 3, 7.2, 1); paint(ctx, metal, 1.2);
      roundRect(ctx, R * 0.5, y - 3.6, 2.4, 7.2, 1); paint(ctx, metal, 1.2);
      rivet(ctx, -R * 1.2, y, 1, '#aab3bd');
      circlePath(ctx, -R * 0.15, y, 2.4); paint(ctx, metal, 1.3);
      gloss(ctx, -R * 0.15 - 0.7, y - 0.7, 0.9, 0.6, 0, 0.6);
    }
    ctx.restore();
  }

  // Odpružené písty po stranách (Otřesná vlna)
  function mortarPistons(ctx, R) {
    ctx.save();
    for (let k = -1; k <= 1; k += 2) {
      const y = k * (R + 6.5);
      ctx.beginPath(); ctx.moveTo(R * 0.4, y); ctx.lineTo(R * 0.2, k * (R - 1));
      strokeOutlined(ctx, 1.8, '#8e98a3');
      roundRect(ctx, -R * 1.3, y - 2.6, R * 1.1, 5.2, 2); paint(ctx, '#5d656e', 1.6);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const xx = -R * 1.2 + i * R * 0.27;
        ctx.moveTo(xx, y - 2.4); ctx.lineTo(xx + R * 0.13, y + 2.4);
      }
      strokeA(ctx, '#aab3bd', 0.9, 0.8);
      roundRect(ctx, -R * 0.25, y - 1.4, R * 0.75, 2.8, 1); paint(ctx, '#d3dae1', 1.3);
      rivet(ctx, R * 0.5, y, 1.3, '#8e98a3');
    }
    ctx.restore();
  }

  // Mosazný kvadrant s olovnicí (Přesná muška)
  function mortarQuadrant(ctx, R) {
    ctx.save();
    ctx.translate(-R * 0.6, -(R + 1.5));
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 5.5, PI, PI * 1.5); ctx.closePath();
    paint(ctx, '#d9a441', 1.3);
    ctx.beginPath();
    for (let i = 1; i < 4; i++) {
      const a = PI + i * PI / 8;
      ctx.moveTo(Math.cos(a) * 3.8, Math.sin(a) * 3.8); ctx.lineTo(Math.cos(a) * 5.2, Math.sin(a) * 5.2);
    }
    strokeA(ctx, '#5a3a10', 0.8, 1);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-2.6, -2.2); strokeA(ctx, '#f0e6d0', 0.8, 1);
    circlePath(ctx, -2.8, -2.4, 1.1); paint(ctx, '#5d656e', 0.8);
    ctx.restore();
  }

  // Modrofialové očistné plameny z ústí (Rozbíječ pečetí)
  function runeFlames(ctx, x, R, f) {
    ctx.save();
    ctx.translate(x, 0);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = -0.9 + (i / (n - 1)) * 1.8;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(R * 0.35, 0);
      flame3(ctx, R * (0.55 + f * 0.6) + (i % 2) * 2, R * 0.28, '#5b3cff', '#9b7bff', '#d6f0ff');
      ctx.restore();
    }
    glow(ctx, 0, 0, R * 0.8, '#8a7bff', 0.5 + f * 0.5);
    ctx.restore();
  }

  // Víceúrovňové hlavně (cesta 2: Dvojhlavňový, Baterie, Pán hromové palby)
  function mortarMulti(ctx, t, f, rc, c) {
    ctx.save();
    const oo = c >= 2 ? { short: true, mouth: '#b8322a' } : { short: true };
    if (t === 3) {
      gearPath(ctx, 0, 0, 16, 20, 2); paint(ctx, '#6f767f', 1.8);
      circlePath(ctx, 0, 0, 13); paint(ctx, '#4b5058', 1.4);
      gloss(ctx, -5, -7, 5, 2, -0.6, 0.2);
      ctx.translate(rc, 0);
      roundRect(ctx, -12, -3, 12, 6, 2); paint(ctx, '#3b3f46', 1.5);
      rivet(ctx, -9, 0, 1.2, '#aab3bd');
      mortarBarrel(ctx, 0, -7.2, 7, MET.steel, oo);
      mortarBarrel(ctx, 0, 7.2, 7, MET.steel, oo);
      muzzleBlast(ctx, 7 * 0.42, -7.2, 4.5, f);
      muzzleBlast(ctx, 7 * 0.42, 7.2, 4.5, f);
    } else if (t === 4) {
      // automatický pásový podavač: bedna vzadu + pás nábojů
      roundRect(ctx, -23, -6.5, 9, 13, 1.5); paint(ctx, '#4b5058', 1.7);
      ctx.beginPath(); ctx.rect(-22, -2, 7, 4); ctx.fillStyle = '#f2c230'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-21, -2); ctx.lineTo(-19, 2); ctx.moveTo(-18, -2); ctx.lineTo(-16, 2);
      strokeA(ctx, '#1f1f24', 1.2, 1);
      gearPath(ctx, 0, 0, 16, 20, 2); paint(ctx, '#6f767f', 1.8);
      circlePath(ctx, 0, 0, 13); paint(ctx, '#4b5058', 1.4);
      ctx.translate(rc, 0);
      for (let i = 0; i < 6; i++) {
        const tt = i / 5;
        const px = -14 + tt * 9, py = 4 + Math.sin(tt * PI) * 4 + tt * 3;
        circlePath(ctx, px, py, 1.7); paint(ctx, '#d9a441', 0.9);
      }
      mortarBarrel(ctx, -5, -7.5, 6.2, MET.steel, oo);
      mortarBarrel(ctx, -5, 7.5, 6.2, MET.steel, oo);
      mortarBarrel(ctx, 7, 0, 6.2, MET.steel, oo);
      muzzleBlast(ctx, -5 + 2.6, -7.5, 4, f);
      muzzleBlast(ctx, -5 + 2.6, 7.5, 4, f);
      muzzleBlast(ctx, 7 + 2.6, 0, 4, f);
    } else {
      // zlato-platinová čtyřhlavňová pevnost
      roundRect(ctx, -16, -16, 32, 32, 6); paint(ctx, '#cfd6de', 2);
      roundRect(ctx, -13.5, -13.5, 27, 27, 4.5); strokeA(ctx, '#e2b23a', 1.6, 1);
      gloss(ctx, -8, -12, 7, 1.6, 0, 0.35);
      for (let i = 0; i < 4; i++) {
        const px = i % 2 ? 15 : -15, py = i < 2 ? -15 : 15;
        circlePath(ctx, px, py, 3.6); paint(ctx, '#e2b23a', 1.4);
        circlePath(ctx, px, py, 1.6); paint(ctx, '#8f99a5', 1);
        puff(ctx, px + (px > 0 ? 3 : -3), py + (py > 0 ? 3 : -3), 2 + f * 2, 0.35 + f * 0.3);
      }
      ctx.translate(rc, 0);
      const P = [-4.5, -6.5, -4.5, 6.5, 5, -6.5, 5, 6.5];
      for (let i = 0; i < 8; i += 2) {
        mortarBarrel(ctx, P[i], P[i + 1], 5.8, i < 4 ? MET.plat : MET.gold, { short: true, band: '#e2b23a', glow: '#6fd8ff' });
      }
      // modré blesky kolem ústí
      ctx.save();
      ctx.globalAlpha *= 0.55 + f * 0.45;
      const mx = [-4.5 + 2.4, -4.5 + 2.4, 5 + 2.4, 5 + 2.4], my = [-6.5, 6.5, -6.5, 6.5];
      lightning(ctx, mx[0], my[0] - 5, mx[2], my[2] - 5, 801, '#5fc8ff', 1.1);
      lightning(ctx, mx[1], my[1] + 5, mx[3], my[3] + 5, 802, '#5fc8ff', 1.1);
      lightning(ctx, mx[2] + 5, my[2], mx[3] + 5, my[3], 803, '#5fc8ff', 1.1);
      lightning(ctx, mx[2] + 4, my[2] - 4, mx[2] + 11, my[2] - 9, 804, '#5fc8ff', 1);
      lightning(ctx, mx[3] + 4, my[3] + 4, mx[3] + 11, my[3] + 9, 805, '#5fc8ff', 1);
      ctx.restore();
      for (let i = 0; i < 8; i += 2) muzzleBlast(ctx, P[i] + 2.4, P[i + 1], 3.6, f);
    }
    ctx.restore();
  }

  // Démonická sopečná baterie ve tvaru dračí tlamy (Popelavý soud)
  function dragonMortar(ctx, f, rc) {
    ctx.save();
    ctx.translate(rc, 0);
    // skalnaté tělo baterie
    const rocks = [-12, -9, 6, -14, 8, 6.5, -17, 0, 7];
    for (let i = 0; i < rocks.length; i += 3) {
      circlePath(ctx, rocks[i], rocks[i + 1], rocks[i + 2]); paint(ctx, '#3b2b27', 1.8);
      gloss(ctx, rocks[i] - 2, rocks[i + 1] - 2, 2.4, 1.2, -0.6, 0.18);
    }
    lightning(ctx, -20, -2, -11, -10, 901, '#ff6a1a', 1);
    lightning(ctx, -19, 3, -12, 11, 902, '#ff6a1a', 1);
    // rohy
    for (let k = -1; k <= 1; k += 2) {
      ctx.beginPath();
      ctx.moveTo(-6, 6 * k);
      ctx.quadraticCurveTo(-14, 13 * k, -23, 15 * k);
      ctx.quadraticCurveTo(-13, 9 * k, -3, 3.5 * k);
      ctx.closePath();
      paint(ctx, '#e6dcc4', 1.6);
    }
    // hlava
    ctx.beginPath();
    ctx.moveTo(-9, -8);
    ctx.quadraticCurveTo(0, -13, 9, -9.5);
    ctx.quadraticCurveTo(18.5, -8, 18.5, 0);
    ctx.quadraticCurveTo(18.5, 8, 9, 9.5);
    ctx.quadraticCurveTo(0, 13, -9, 8);
    ctx.quadraticCurveTo(-13, 0, -9, -8);
    ctx.closePath();
    paint(ctx, '#4a2a24', 2.2);
    gloss(ctx, -1, -7, 6, 2, -0.2, 0.18);
    // hřbetní trny
    for (let x = -9; x <= 1; x += 3.4) {
      drawPath(ctx, [x - 1.8, -1.6, x + 2.2, 0, x - 1.8, 1.6]); paint(ctx, '#2a1612', 1);
    }
    lightning(ctx, -6, -5, 3, -8, 903, '#ff7a1a', 0.9);
    lightning(ctx, -6, 5, 3, 8, 904, '#ff7a1a', 0.9);
    // oči
    for (let k = -1; k <= 1; k += 2) {
      glow(ctx, 3, 6.8 * k, 3.4, '#ffb02a', 0.7);
      ellipsePath(ctx, 3, 6.8 * k, 2.4, 1.2, 0.4 * k); paint(ctx, '#ffcf3a', 1);
      ctx.beginPath(); ctx.moveTo(3, 6.8 * k - 1); ctx.lineTo(3, 6.8 * k + 1); strokeA(ctx, OUT, 0.8, 1);
    }
    // otevřená žhnoucí tlama (ústí)
    ellipsePath(ctx, 11, 0, 6.5, 7.5); paint(ctx, '#5a1010', 2);
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10;
      const cx = 11 + Math.cos(a) * 6.2, cy = Math.sin(a) * 7.2;
      const ix = 11 + Math.cos(a) * 4.4, iy = Math.sin(a) * 5.2;
      const px = -Math.sin(a) * 1.1, py = Math.cos(a) * 1.1;
      drawPath(ctx, [cx + px, cy + py, ix, iy, cx - px, cy - py]);
      paint(ctx, '#f4eedc', 0.7);
    }
    ellipsePath(ctx, 11.5, 0, 4.2, 5); ctx.fillStyle = '#ff6a1a'; ctx.fill();
    ellipsePath(ctx, 12, 0, 2.8, 3.4); ctx.fillStyle = '#ffd23a'; ctx.fill();
    circlePath(ctx, 12.3, 0, 1.4); ctx.fillStyle = '#fff4c0'; ctx.fill();
    glow(ctx, 12, 0, 9 + 4 * f, '#ff7a1a', 0.35 + 0.5 * f);
    // lávové meteory při výstřelu
    if (f > 0) {
      for (let i = 0; i < 4; i++) {
        const a = -0.7 + i * 0.47;
        const d = 8 + (1 - f) * 12;
        const mx = 12 + Math.cos(a) * d, my = Math.sin(a) * d;
        circlePath(ctx, mx, my, 2.4 * f + 0.8); paint(ctx, '#ff8a1a', 1);
        circlePath(ctx, mx - 0.5, my - 0.5, 1 * f + 0.3); ctx.fillStyle = '#ffe36a'; ctx.fill();
      }
    }
    ctx.restore();
  }

  // Hromádka dělových koulí (větší ráže / špičaté granáty / smola)
  function ballPile(ctx, x, y, a, b, c) {
    ctx.save();
    ctx.translate(x, y);
    const r = a >= 1 ? 3.7 : 3.1;
    const pos = [-2.8, 2, 3, 2.6, 0, -2.2];
    for (let i = 0; i < pos.length; i += 2) {
      const px = pos[i], py = pos[i + 1];
      if (b >= 2) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.6 + i * 0.3);
        drawPath(ctx, [r * 0.3, -r * 0.8, r * 1.5, 0, r * 0.3, r * 0.8]); paint(ctx, '#2b2b31', 1.3);
        roundRect(ctx, -r, -r * 0.8, r * 1.5, r * 1.6, r * 0.7); paint(ctx, '#2b2b31', 1.4);
        roundRect(ctx, -r * 0.2, -r * 0.85, 1.3, r * 1.7, 0.4); paint(ctx, '#d9a441', 0.8);
        gloss(ctx, -r * 0.3, -r * 0.4, r * 0.5, r * 0.22, 0, 0.45);
        ctx.restore();
      } else {
        circlePath(ctx, px, py, r); paint(ctx, c >= 2 ? '#1c1410' : '#2b2b31', 1.5);
        gloss(ctx, px - r * 0.35, py - r * 0.35, r * 0.4, r * 0.25, -0.6, 0.5);
      }
      if (c >= 2) {
        // napuštěné smolou – oranžové žhavé skvrny a kapky
        circlePath(ctx, px + r * 0.35, py + r * 0.3, r * 0.28); fillA(ctx, '#ff8a1a', 0.9);
        ellipsePath(ctx, px + r * 0.1, py + r * 1.05, r * 0.25, r * 0.4); paint(ctx, '#1c1410', 0.7);
      }
    }
    ctx.restore();
  }

  TDS.drawers.oblehaci_mozdir = {
    // Podstavec: osmiúhelníková kamenná plošina s dřevěnou palubou a municí
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up);
      ctx.save();
      // sopečná půda (Popelavý soud)
      if (m.p === 2 && m.t >= 5) {
        circlePath(ctx, 0, 0, 31); fillA(ctx, '#2a1410', 0.45);
        for (let i = 0; i < 7; i++) {
          const an = i * TAU / 7 + 0.4;
          lightning(ctx, Math.cos(an) * 18, Math.sin(an) * 18, Math.cos(an + 0.2) * 33, Math.sin(an + 0.2) * 33, 600 + i, '#ff5a1a', 1.4);
        }
      }
      // praskající země (Kladivo nebes)
      if (m.p === 0 && m.t >= 5) {
        for (let i = 0; i < 8; i++) {
          const an = i * TAU / 8 + 0.15;
          lightning(ctx, Math.cos(an) * 20, Math.sin(an) * 20, Math.cos(an - 0.15) * 34, Math.sin(an - 0.15) * 34, 650 + i, '#ffb02a', 1.4);
        }
      }
      softShadow(ctx, 0, 0, 22, 21);
      let stone = '#8f8a82', deck = '#9c6636', woodDeck = true;
      if (m.p === 0 && m.t === 3) { stone = '#7d858e'; deck = '#6b737c'; woodDeck = false; }
      if (m.p === 0 && m.t === 4) { stone = '#36363c'; deck = '#55555e'; woodDeck = false; }
      if (m.p === 0 && m.t >= 5) { stone = '#26262b'; deck = '#3a3a42'; woodDeck = false; }
      if (m.p === 1 && m.t >= 5) { stone = '#c3cad3'; deck = '#a9b2bd'; woodDeck = false; }
      if (m.p === 2 && m.t === 4) { stone = '#4c3a6e'; deck = '#5e4785'; woodDeck = false; }
      if (m.p === 2 && m.t >= 5) { stone = '#3b2b27'; deck = '#2b1d19'; woodDeck = false; }
      // železné skoby zaražené do země (Drtivý dopad)
      if (a >= 2) {
        for (let i = 0; i < 6; i++) {
          const an = i * TAU / 6 + 0.25;
          ctx.save();
          ctx.rotate(an);
          drawPath(ctx, [19, -2.4, 27, 0, 19, 2.4]); paint(ctx, '#4b5058', 1.4);
          circlePath(ctx, 19.5, 0, 2.2); paint(ctx, '#7c838c', 1.2);
          ctx.restore();
        }
      }
      octaPlatform(ctx, 21.5, 15.5, stone, 202);
      polyPath(ctx, 0, 0, 15.5, 8, PI / 8); paint(ctx, deck, 1.6);
      if (woodDeck) {
        ctx.beginPath();
        for (let x = -10.5; x <= 10.5; x += 3.5) {
          const h = Math.sqrt(14.3 * 14.3 - x * x) * 0.92;
          ctx.moveTo(x, -h); ctx.lineTo(x, h);
        }
        strokeA(ctx, shade(deck, -0.4), 1, 0.9);
      } else {
        polyPath(ctx, 0, 0, 12.5, 8, PI / 8); strokeA(ctx, shade(deck, -0.35), 1.2, 1);
      }
      gloss(ctx, -6, -9, 6, 2, -0.6, 0.18);
      for (let i = 0; i < 8; i++) {
        const an = PI / 8 + i * TAU / 8;
        rivet(ctx, Math.cos(an) * 18.5, Math.sin(an) * 18.5, 1.3, m.p === 0 && m.t >= 5 ? '#e2b23a' : '#9aa2ab');
      }
      // černo-žluté výstražné pruhy (Drsňák)
      if (m.p === 0 && m.t === 4) {
        for (let i = 0; i < 16; i++) {
          const a0 = i * TAU / 16;
          ctx.beginPath(); ctx.arc(0, 0, 17.4, a0 + 0.04, a0 + TAU / 16 - 0.04);
          strokeA(ctx, i % 2 ? '#1f1f24' : '#f2c230', 2.6, 1);
        }
      }
      // zlaté lemování (Kladivo nebes, Pán hromové palby)
      if ((m.p === 0 && m.t >= 5) || (m.p === 1 && m.t >= 5)) {
        polyPath(ctx, 0, 0, 20.4, 8, PI / 8); strokeA(ctx, '#e2b23a', 1.6, 1);
      }
      // runové kameny (Rozbíječ pečetí)
      if (m.p === 2 && m.t === 4) {
        for (let i = 0; i < 4; i++) {
          const an = i * PI / 2 + PI / 4 + PI / 8;
          rune(ctx, Math.cos(an) * 18.4, Math.sin(an) * 18.4, 4.6, '#b58cff', 40 + i);
        }
      }
      // lávové praskliny v palubě (Popelavý soud)
      if (m.p === 2 && m.t >= 5) {
        lightning(ctx, -12, -6, 12, -9, 911, '#ff6a1a', 1.1);
        lightning(ctx, -10, 9, 11, 6, 912, '#ff6a1a', 1.1);
      }
      // otočný ozubený věnec (cesta 2)
      if (m.p === 1 && m.t >= 3) {
        circlePath(ctx, 0, 0, 17.2); paint(ctx, '#3b3f46', 1.6);
      }
      // munice
      ballPile(ctx, -14, 12, a, b, c);
      // dřevěný skluz a nabiják (Rychlé nabíjení)
      if (b >= 1) {
        ctx.save();
        ctx.translate(13.5, -13.5);
        ctx.rotate(-PI / 4);
        woodRect(ctx, -9, -3, 18, 6, 2, '#a0693a', 1, false);
        roundRect(ctx, -8, -1.5, 16, 3, 1); ctx.fillStyle = '#5a3a1e'; ctx.fill();
        circlePath(ctx, -3.5, 0, 1.9); paint(ctx, '#2b2b31', 0.9);
        circlePath(ctx, 2.5, 0, 1.9); paint(ctx, '#2b2b31', 0.9);
        ctx.restore();
        ctx.beginPath(); ctx.moveTo(-19, -7); ctx.lineTo(-7, -19.5);
        strokeOutlined(ctx, 1.6, '#b9824a');
        circlePath(ctx, -6.5, -20, 2.6); paint(ctx, '#5a3418', 1.3);
      }
      // naviják na granáty (Drsňák a výš)
      if (m.p === 0 && m.t >= 4) {
        ctx.save();
        ctx.translate(14, 13);
        ctx.rotate(-0.6);
        roundRect(ctx, -6, -3.5, 12, 7, 2); paint(ctx, m.t >= 5 ? '#e2b23a' : '#f2c230', 1.6);
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.rect(i * 3.6 - 0.8, -3.4, 1.6, 6.8); ctx.fillStyle = '#1f1f24'; ctx.fill(); }
        roundRect(ctx, -7.5, -4.5, 2, 9, 0.8); paint(ctx, '#3b3b42', 1.2);
        roundRect(ctx, 5.5, -4.5, 2, 9, 0.8); paint(ctx, '#3b3b42', 1.2);
        ctx.beginPath(); ctx.moveTo(7.5, 0); ctx.lineTo(10, 3); strokeOutlined(ctx, 1.2, '#9aa2ab');
        circlePath(ctx, 0, 8, 3); paint(ctx, '#26262c', 1.4);
        ctx.beginPath(); ctx.moveTo(0, 3.5); ctx.lineTo(0, 5); strokeA(ctx, '#d9c9a8', 1, 1);
        ctx.restore();
      }
      // bedna s magickými světlicemi (Světlice odhalení, Rozbíječ pečetí)
      if (c >= 3 && c < 5) {
        ctx.save();
        ctx.translate(14, 13);
        ctx.rotate(0.2);
        woodRect(ctx, -6, -5, 12, 10, 1.5, '#9c6636', 3, true);
        const fx = [-3, 0, 3], fy = [-1, 1.2, -1];
        for (let i = 0; i < 3; i++) {
          glow(ctx, fx[i], fy[i], 4.2, '#fff3a0', 0.9);
          circlePath(ctx, fx[i], fy[i], 1.6); paint(ctx, '#d8322a', 0.9);
          circlePath(ctx, fx[i], fy[i], 0.8); ctx.fillStyle = '#fffbe0'; ctx.fill();
        }
        ctx.restore();
      }
      // parní ventily (Pán hromové palby)
      if (m.p === 1 && m.t >= 5) {
        for (let i = 0; i < 4; i++) {
          const an = i * PI / 2;
          const px = Math.cos(an) * 18.5, py = Math.sin(an) * 18.5;
          circlePath(ctx, px, py, 2.2); paint(ctx, '#e2b23a', 1.2);
          puff(ctx, px + 2, py - 2, 2.6, 0.4);
        }
      }
      ctx.restore();
    },

    // Věž: moždíř na lafetě, ústí míří k +x; s.firing = zákluz a záblesk
    turret: function (ctx, up, s) {
      s = s || NO_OPT;
      const f = s.firing || 0;
      const a = lv(up, 0), c = lv(up, 2), m = mainPath(up);
      const rc = -f * 2.5;   // zákluz
      ctx.save();
      if (s.buffed) buffAura(ctx, 21);
      ellipsePath(ctx, 1.5, 2, 15, 14); fillA(ctx, '#000', 0.14);
      if (m.p === 1 && m.t >= 3) {
        mortarMulti(ctx, m.t, f, rc, c);
      } else if (m.p === 2 && m.t >= 5) {
        dragonMortar(ctx, f, rc);
      } else {
        let R = 8.5, M = MET.bronze, wood = '#9c6636', metal = '#5d6066', pistons = false;
        const o = {};
        if (a >= 1) { R = 9.5; o.band = '#e2a64a'; }
        if (c >= 2) o.mouth = '#b8322a';
        if (m.p === 0 && m.t === 3) { R = 10; M = MET.steel; o.skull = true; pistons = true; wood = '#6f767f'; metal = '#3b3f46'; }
        if (m.p === 0 && m.t === 4) { R = 11; M = MET.black; o.stripes = true; o.band = '#f2c230'; wood = '#2e2e33'; metal = '#f2c230'; }
        if (m.p === 0 && m.t >= 5) { R = 12; M = MET.black; o.band = '#e2b23a'; o.glow = '#ff7a1a'; o.runes = '#ffb02a'; wood = '#26262b'; metal = '#e2b23a'; }
        if (m.p === 2 && m.t === 3) { R = 10; o.sun = true; o.band = '#e2b23a'; }
        if (m.p === 2 && m.t === 4) { R = 10.5; M = MET.rune; o.band = '#e2b23a'; o.glow = '#8a7bff'; o.runes = '#c59cff'; wood = '#3f2a5e'; metal = '#e2b23a'; o.mouth = null; }
        ctx.save();
        ctx.translate(rc, 0);
        if (pistons) mortarPistons(ctx, R);
        mortarCarriage(ctx, R, wood, metal);
        mortarBarrel(ctx, 0, 0, R, M, o);
        if (c >= 1 && !(m.p === 2 && m.t >= 4)) mortarQuadrant(ctx, R);
        if (m.p === 0 && m.t >= 5) {
          // žhnoucí runy na lícnicích
          rune(ctx, -R * 0.9, -(R + 1.5), 4, '#ffb02a', 31);
          rune(ctx, -R * 0.9, R + 1.5, 4, '#ffb02a', 32);
        }
        ctx.restore();
        if (m.p === 2 && m.t === 4) runeFlames(ctx, R * 0.42 + rc, R, f);
        muzzleBlast(ctx, R * 0.42 + rc, 0, R * 0.7, f);
      }
      ctx.restore();
    }
  };

  // Terč dopadu na zemi
  function drawTarget(ctx, r, sel, ts) {
    ctx.save();
    const p = 0.5 + 0.5 * Math.sin(ts * 0.006);
    const col = '#e8392b';
    const ga = ctx.globalAlpha;
    circlePath(ctx, 0, 0, r); fillA(ctx, col, sel ? 0.16 : 0.08);
    if (sel) { circlePath(ctx, 0, 0, r + 3); strokeA(ctx, '#ff8a6a', 6, 0.15 + p * 0.2); }
    // vnější čárkovaný kruh
    ctx.setLineDash(DASH_TARGET);
    ctx.lineDashOffset = -ts * 0.02;
    circlePath(ctx, 0, 0, r);
    ctx.lineWidth = 4.2; ctx.strokeStyle = OUT; ctx.globalAlpha = ga * 0.45; ctx.stroke();
    ctx.lineWidth = 2.2; ctx.strokeStyle = col; ctx.globalAlpha = ga; ctx.stroke();
    ctx.setLineDash(DASH_NONE);
    // vnitřní kruh
    circlePath(ctx, 0, 0, r * 0.5);
    strokeA(ctx, OUT, 3.4, 0.4);
    strokeA(ctx, col, 1.6, 0.85);
    // klínky mířící do středu
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(i * PI / 2 + PI / 4);
      const d = r * (0.62 + 0.12 * p);
      drawPath(ctx, [d + 7, -4, d, 0, d + 7, 4]);
      paint(ctx, col, 1.5);
      ctx.restore();
    }
    // kříž
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, 0); ctx.lineTo(r * 0.3, 0);
    ctx.moveTo(0, -r * 0.3); ctx.lineTo(0, r * 0.3);
    strokeA(ctx, OUT, 3.2, 0.6);
    strokeA(ctx, '#fff', 1.3, 0.9);
    circlePath(ctx, 0, 0, 3); paint(ctx, col, 1.5);
    ctx.restore();
  }

  // Velká litinová puma s kouřovou stopou
  function drawMortarShell(ctx) {
    ctx.save();
    for (let i = 4; i >= 0; i--) puff(ctx, -3 - i * 3.6, i % 2 ? 1.3 : -1.3, 3 + i * 0.7, 0.55 - i * 0.09);
    circlePath(ctx, 8, 0, 8.5); paint(ctx, '#2a2a30', 2.2);
    ellipsePath(ctx, 8, 0, 2.6, 8.3); strokeA(ctx, '#55555f', 1.6, 1);
    gloss(ctx, 5, -3.4, 3.4, 2, -0.5, 0.45);
    circlePath(ctx, 4, -4.6, 0.9); fillA(ctx, '#fff', 0.9);
    roundRect(ctx, -1.6, -1.6, 2.6, 3.2, 0.6); paint(ctx, '#d9a441', 1);
    spark(ctx, -2.5, -2.4, 2.6);
    ctx.restore();
  }

  /*
   * TDS.oblehaci_mozdirExtra(ctx, kind, x, y, ang, ts, s)
   *  kind = 'target'      – terč dopadu na zemi; s.r = poloměr výbuchu (px), s.sel = věž je vybraná (výraznější)
   *  kind = 'shadow'      – stín letícího granátu na zemi; s.h = výška oblouku 0–1 (výš = menší a slabší)
   *  kind = 'mortarShell' – granát natočený podle ang; s.h = 0–1 zvětší granát ve vrcholu oblouku
   */
  TDS.oblehaci_mozdirExtra = function (ctx, kind, x, y, ang, ts, s) {
    s = s || NO_OPT;
    ts = ts || 0;
    ctx.save();
    ctx.translate(x, y);
    if (kind === 'target') {
      drawTarget(ctx, s.r || 36, !!s.sel, ts);
    } else if (kind === 'shadow') {
      const h = s.h || 0;
      ellipsePath(ctx, 0, 0, 8 * (1 - h * 0.45), 5 * (1 - h * 0.45));
      fillA(ctx, '#000', 0.3 - h * 0.15);
    } else if (kind === 'mortarShell') {
      ctx.rotate(ang || 0);
      const k = 1 + (s.h || 0) * 0.6;
      ctx.scale(k, k);
      drawMortarShell(ctx);
    }
    ctx.restore();
  };

  TDS.projectileDrawers = Object.assign(TDS.projectileDrawers || {}, {
    mortarShell: function (ctx) { drawMortarShell(ctx); }
  });

  /* =====================================================================
     TRPASLIČÍ INŽENÝR  (poloměr 19 px)
     ===================================================================== */

  // Hřebíkomet v ruce (y = výška ruky). Styl: basic | heavy | brass | gold
  function nailGun(ctx, y, st, goldNails, f) {
    ctx.save();
    ctx.translate(3.5, y);
    const sg = y < 0 ? -1 : 1;
    const big = st === 'brass' || st === 'gold';
    const heavy = st === 'heavy';
    const body = st === 'brass' ? '#d29a3c' : st === 'gold' ? '#ecc048' : heavy ? '#6c757f' : '#87919b';
    const len = big ? 11 : heavy ? 10 : 8.5;
    const h = big ? 5.4 : heavy ? 4.4 : 3.6;
    const bl = heavy ? 7 : big ? 6 : 5;
    // hlaveň
    roundRect(ctx, len - 1.5, -h * 0.28, bl, h * 0.56, 0.8); paint(ctx, '#5c636b', 1.3);
    if (heavy) {
      for (let i = 0; i < 2; i++) { roundRect(ctx, len + 0.8 + i * 2.6, -h * 0.38, 1.3, h * 0.76, 0.4); paint(ctx, '#aab3bd', 0.9); }
    }
    if (big) { roundRect(ctx, len + bl - 3.2, -h * 0.4, 2.2, h * 0.8, 0.6); paint(ctx, body, 1); }
    // tělo
    roundRect(ctx, -1, -h / 2, len, h, h * 0.4); paint(ctx, body, 1.6);
    ctx.beginPath(); ctx.moveTo(0.5, -h / 2 + 0.9); ctx.lineTo(len - 2.5, -h / 2 + 0.9);
    strokeA(ctx, '#fff', 0.9, 0.5);
    // tlaková nádobka
    circlePath(ctx, len * 0.35, 0, h * 0.42); paint(ctx, '#c8763a', 1.1);
    gloss(ctx, len * 0.35 - h * 0.12, -h * 0.14, h * 0.15, h * 0.1, 0, 0.7);
    if (big) {
      circlePath(ctx, len * 0.75, 0, 1.4); paint(ctx, '#f4f1ea', 0.8);
      ctx.beginPath(); ctx.moveTo(len * 0.75, 0); ctx.lineTo(len * 0.75 + 0.9, -0.8); strokeA(ctx, '#d8322a', 0.7, 1);
    }
    // pásový zásobník s hřeby
    if (heavy || st === 'gold') {
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const px = len * 0.45 - t * 9, py = (h / 2 + 1.2 + t * t * 5) * sg;
        circlePath(ctx, px, py, 1.05);
        paint(ctx, goldNails ? '#f2c230' : '#c9d0d6', 0.8);
      }
    }
    // záblesk a pára
    if (f > 0) {
      const mx = len - 1.5 + bl + 1.5;
      muzzleBlast(ctx, mx, 0, 2.6, f);
      puff(ctx, mx - 3, -3 * f * sg, 1 + 2 * f, 0.4 * f);
    }
    ctx.restore();
  }

  // Francouzský klíč
  function wrench(ctx, x, y, ang, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    roundRect(ctx, 0, -0.9, 8, 1.8, 0.8); paint(ctx, col || '#aab3bd', 1.1);
    circlePath(ctx, 8.5, 0, 2.3); paint(ctx, col || '#aab3bd', 1.2);
    roundRect(ctx, 8.5, -0.8, 2.6, 1.6, 0.3); ctx.fillStyle = OUT; ctx.fill();
    ctx.restore();
  }

  // Parní kotlík s tlakoměrem a měděnými trubkami na zádech
  function engBoiler(ctx) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-7, 3.5); ctx.quadraticCurveTo(-3, 10, 3, 7.5);
    strokeOutlined(ctx, 1.4, '#c8763a');
    ctx.beginPath(); ctx.moveTo(-7, -3.5); ctx.quadraticCurveTo(-4, -8, 0, -8);
    strokeOutlined(ctx, 1.4, '#c8763a');
    roundRect(ctx, -14, -5, 8, 10, 3.2); paint(ctx, '#c8763a', 1.8);
    roundRect(ctx, -14, -1, 8, 2, 0.6); paint(ctx, '#8a4a20', 0.9);
    rivet(ctx, -12.5, -3.5, 0.8, '#e0a070'); rivet(ctx, -12.5, 3.5, 0.8, '#e0a070');
    gloss(ctx, -11, -3.2, 2.4, 1, -0.3, 0.45);
    circlePath(ctx, -10, 0, 2.4); paint(ctx, '#f4f1ea', 1);
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-8.6, -1.4); strokeA(ctx, '#d8322a', 0.8, 1);
    puff(ctx, -15, -5, 2, 0.35);
    ctx.restore();
  }

  // Elektrická cívka sršící modré blesky (Přetaktování)
  function engCoil(ctx) {
    ctx.save();
    circlePath(ctx, -10, 0, 5); paint(ctx, '#3b3f46', 1.8);
    for (let r = 4.2; r > 1.5; r -= 1.1) { circlePath(ctx, -10, 0, r); strokeA(ctx, '#d0843f', 0.9, 1); }
    lightning(ctx, -10, 0, -18, -6, 951, '#5fc8ff', 1);
    lightning(ctx, -10, 0, -19, 4, 952, '#5fc8ff', 1);
    lightning(ctx, -10, 0, -11, 9.5, 953, '#5fc8ff', 0.9);
    glow(ctx, -10, 0, 3.6, '#5fc8ff', 1);
    circlePath(ctx, -10, 0, 1.8); paint(ctx, '#d6f4ff', 1);
    ctx.restore();
  }

  // Levitující jádro čisté energie (Ultrataktování)
  function engCore(ctx, x, y) {
    ctx.save();
    glow(ctx, x, y, 8, '#5fe8ff', 1);
    drawPath(ctx, [x, y - 4.5, x + 3.4, y, x, y + 4.5, x - 3.4, y]);
    paint(ctx, '#bdf6ff', 1.3);
    drawPath(ctx, [x, y - 4.5, x + 3.4, y, x, y]); fillA(ctx, '#fff', 0.5);
    ellipsePath(ctx, x, y, 6, 2.2, 0.5); strokeA(ctx, '#ecc048', 1.1, 1);
    ctx.restore();
  }

  // Plášť (mistr konstruktér / technomág)
  function engCloak(ctx, col, trim) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-1, -7);
    ctx.quadraticCurveTo(-10, -10.5, -14, -6.5);
    ctx.quadraticCurveTo(-16, 0, -14, 6.5);
    ctx.quadraticCurveTo(-10, 10.5, -1, 7);
    ctx.closePath();
    paint(ctx, col, 1.8);
    ctx.beginPath();
    ctx.moveTo(-13, -6); ctx.quadraticCurveTo(-15, 0, -13, 6);
    strokeA(ctx, trim, 1.4, 1);
    ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(-12, -4.5); ctx.moveTo(-4, 4); ctx.lineTo(-12, 4.5);
    strokeA(ctx, '#000', 1, 0.2);
    gloss(ctx, -8, -5.5, 4, 1.1, 0, 0.22);
    ctx.restore();
  }

  // Mosazná výsuvná anténa s čočkou
  function engAntenna(ctx) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-1.5, -3); ctx.lineTo(-9, -10.5);
    strokeOutlined(ctx, 1.1, '#d9a441');
    rivet(ctx, -4, -5.5, 0.8, '#e8c070');
    rivet(ctx, -6.6, -8, 0.7, '#e8c070');
    circlePath(ctx, -9.6, -11, 2.3); paint(ctx, '#d9a441', 1.2);
    circlePath(ctx, -9.6, -11, 1.5); ctx.fillStyle = '#9fe8ff'; ctx.fill();
    gloss(ctx, -10.1, -11.5, 0.6, 0.4, 0, 0.9);
    ctx.restore();
  }

  // Těžké štípací kleště u pasu
  function engPliers(ctx) {
    ctx.save();
    ctx.translate(-5.5, -7.5);
    ctx.rotate(-0.5);
    ctx.beginPath(); ctx.moveTo(-4, -1.2); ctx.lineTo(3, 0.6); ctx.moveTo(-4, 1.2); ctx.lineTo(3, -0.6);
    strokeOutlined(ctx, 1.3, '#d8322a');
    drawPath(ctx, [3, -1.6, 6.5, -0.4, 6.5, 0.4, 3, 1.6]); paint(ctx, '#8d949c', 1.1);
    rivet(ctx, 2.6, 0, 0.8, '#c9d0d6');
    ctx.restore();
  }

  // Křížový nábojový pás přes hruď
  function engBandolier(ctx, gold) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-5, -6.5); ctx.lineTo(2.5, 6.5); ctx.moveTo(-5, 6.5); ctx.lineTo(2.5, -6.5);
    strokeOutlined(ctx, 1.7, '#6b3e1e');
    for (let i = 0; i < 4; i++) {
      const t = 0.15 + i * 0.23;
      circlePath(ctx, -5 + 7.5 * t, -6.5 + 13 * t, 0.85); paint(ctx, gold ? '#f2c230' : '#c9d0d6', 0.6);
      circlePath(ctx, -5 + 7.5 * t, 6.5 - 13 * t, 0.85); paint(ctx, gold ? '#f2c230' : '#c9d0d6', 0.6);
    }
    ctx.restore();
  }

  // Trpaslík shora, hledí k +x
  function drawDwarf(ctx, up, f) {
    const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up);
    const master = m.p === 0 && m.t >= 4;
    const arch = m.p === 0 && m.t >= 5;
    const mage = m.p === 1 && m.t >= 5;
    const forge = m.p === 2 && m.t >= 5;
    let tunic = '#b5452f';
    if (master) tunic = arch ? '#5b2d8e' : '#2c56b8';
    if (mage) tunic = '#2a2f6e';
    if (forge) tunic = '#7a4a1e';
    const skin = '#f1c08f';
    ctx.save();
    ellipsePath(ctx, 1.5, 2, 10, 10.5); fillA(ctx, '#000', 0.16);
    // výbava na zádech
    if (mage) engCore(ctx, -12, 0);
    else if (b >= 4) engCoil(ctx);
    else if (a >= 2) engBoiler(ctx);
    // plášť
    if (master || mage) engCloak(ctx, tunic, '#ecc048');

    // levá ruka (−y)
    if (c >= 3) {
      ctx.beginPath(); ctx.moveTo(-0.5, -6); ctx.lineTo(5.8, -5.2); strokeOutlined(ctx, 2.8, tunic);
      nailGun(ctx, -5.2, 'heavy', c >= 2, f);
      circlePath(ctx, 5.8, -5.2, 1.9); paint(ctx, skin, 1.1);
    } else if (master) {
      // mechanická ruka s klíčem
      ctx.beginPath(); ctx.moveTo(-0.5, -6.5); ctx.lineTo(3, -10); ctx.lineTo(7.5, -7);
      strokeOutlined(ctx, 2.2, '#d29a3c');
      rivet(ctx, 3, -10, 1.4, '#e8c070');
      wrench(ctx, 7.5, -7, 0.2, '#ecc048');
      drawPath(ctx, [7, -8.5, 9.5, -8.2, 9.8, -7.2], false); strokeOutlined(ctx, 0.8, '#aab3bd');
      drawPath(ctx, [7, -5.5, 9.5, -5.8, 9.8, -6.8], false); strokeOutlined(ctx, 0.8, '#aab3bd');
    } else if (b >= 4) {
      ctx.beginPath(); ctx.moveTo(-0.5, -6); ctx.lineTo(5.8, -5.2); strokeOutlined(ctx, 2.8, tunic);
      roundRect(ctx, 5, -7.2, 5.5, 4, 1); paint(ctx, '#ecc048', 1.3);
      circlePath(ctx, 6.8, -5.2, 0.8); ctx.fillStyle = '#d8322a'; ctx.fill();
      circlePath(ctx, 8.8, -5.2, 0.8); ctx.fillStyle = '#2f6fe0'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, -6.5); ctx.lineTo(12, -8.5); strokeA(ctx, '#aab3bd', 0.8, 1);
      circlePath(ctx, 5.4, -5.2, 1.7); paint(ctx, skin, 1);
    } else if (b >= 3) {
      // mosazná hadice k sudu s pěnou
      ctx.beginPath(); ctx.moveTo(6.5, -5.2); ctx.quadraticCurveTo(-3, -13, -13, -10);
      strokeOutlined(ctx, 1.8, '#c99a3a');
      ctx.beginPath();
      for (let i = 1; i < 5; i++) { const t = i / 5; ctx.moveTo(6.5 - 19.5 * t - 0.8, -5.2 - 6 * t); ctx.lineTo(6.5 - 19.5 * t + 0.8, -5.2 - 6 * t - 1.4); }
      strokeA(ctx, '#7a5a1a', 0.8, 0.8);
      ctx.beginPath(); ctx.moveTo(-0.5, -6); ctx.lineTo(5.8, -5.2); strokeOutlined(ctx, 2.8, tunic);
      roundRect(ctx, 6, -6.3, 6.5, 2.2, 0.8); paint(ctx, '#d9a441', 1.1);
      circlePath(ctx, 13.5, -5.2, 1.3); paint(ctx, '#f7fbff', 0.9);
      circlePath(ctx, 14.8, -6.4, 0.9); paint(ctx, '#f7fbff', 0.8);
      circlePath(ctx, 5.8, -5.2, 1.9); paint(ctx, skin, 1.1);
    } else if (a >= 1) {
      ctx.beginPath(); ctx.moveTo(-0.5, -6); ctx.lineTo(5.8, -5.2); strokeOutlined(ctx, 2.8, tunic);
      wrench(ctx, 5.5, -5.4, 0.15);
      circlePath(ctx, 5.8, -5.2, 1.9); paint(ctx, skin, 1.1);
    } else {
      ctx.beginPath(); ctx.moveTo(-0.5, -6); ctx.lineTo(4.8, -5.8); strokeOutlined(ctx, 2.8, tunic);
      circlePath(ctx, 5, -5.8, 1.9); paint(ctx, skin, 1.1);
    }

    // pravá ruka (+y) s hřebíkometem
    let gs = 'basic';
    if (c >= 1) gs = 'heavy';
    if (a >= 3) gs = 'brass';
    if (arch || forge) gs = 'gold';
    ctx.beginPath(); ctx.moveTo(-0.5, 6); ctx.lineTo(5.8, 5.2); strokeOutlined(ctx, 2.8, tunic);
    nailGun(ctx, 5.2, gs, c >= 2, f);
    circlePath(ctx, 5.8, 5.2, 1.9); paint(ctx, skin, 1.1);

    // trup
    ellipsePath(ctx, -1, 0, 6, 8.2); paint(ctx, tunic, 1.9);
    gloss(ctx, -2.5, -3.5, 3.6, 2.2, -0.3, 0.25);
    for (let k = -1; k <= 1; k += 2) {
      circlePath(ctx, -1, 6.4 * k, 2.7);
      paint(ctx, master || forge ? '#ecc048' : mage ? '#5fc8ff' : '#7a4a26', 1.4);
    }
    if (c >= 3) engBandolier(ctx, c >= 2);
    if (b >= 2) engPliers(ctx);

    // vousy
    const beard = arch ? '#eee6d6' : mage ? '#c9c9d6' : forge ? '#a8451a' : '#d9772b';
    ctx.beginPath();
    ctx.moveTo(1.5, -4.2);
    ctx.quadraticCurveTo(7, -5, 9.5, -1.8);
    ctx.lineTo(10.5, 0);
    ctx.lineTo(9.5, 1.8);
    ctx.quadraticCurveTo(7, 5, 1.5, 4.2);
    ctx.closePath();
    paint(ctx, beard, 1.6);
    ctx.beginPath(); ctx.moveTo(4, -2.4); ctx.lineTo(8.5, -1); ctx.moveTo(4, 2.4); ctx.lineTo(8.5, 1);
    strokeA(ctx, shade(beard, -0.3), 0.8, 0.8);
    circlePath(ctx, 9.8, -1.3, 0.9); paint(ctx, '#ecc048', 0.7);
    circlePath(ctx, 9.8, 1.3, 0.9); paint(ctx, '#ecc048', 0.7);

    // přilba
    let helm = '#8d97a1', helmTrim = '#5d656e';
    if (a >= 1) { helm = '#f2c230'; helmTrim = '#b98a12'; }
    if (master) { helm = '#2c56b8'; helmTrim = '#ecc048'; }
    if (arch) { helm = '#ecc048'; helmTrim = '#fff1a8'; }
    if (mage) { helm = '#2a2f6e'; helmTrim = '#5fe8ff'; }
    if (forge) { helm = '#ecc048'; helmTrim = '#a2731a'; }
    circlePath(ctx, 0, 0, 4.9); paint(ctx, helm, 1.8);
    circlePath(ctx, 0, 0, 4.1); strokeA(ctx, helmTrim, 1.1, 1);
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(3.6, 0); strokeA(ctx, shade(helm, 0.3), 1.2, 0.9);
    gloss(ctx, -1.6, -1.8, 1.8, 1, -0.5, 0.55);
    if (arch) {
      for (let i = 0; i < 6; i++) {
        const an = i * TAU / 6;
        drawPath(ctx, [Math.cos(an - 0.25) * 4.2, Math.sin(an - 0.25) * 4.2, Math.cos(an) * 6.2, Math.sin(an) * 6.2, Math.cos(an + 0.25) * 4.2, Math.sin(an + 0.25) * 4.2]);
        paint(ctx, '#ecc048', 0.9);
      }
      gem(ctx, 0, 0, 1.8, '#a35cff');
    } else if (a >= 1 && !master && !mage && !forge) {
      // hornická lampa
      glow(ctx, 5.5, 0, 4, '#fff3a0', 0.8);
      circlePath(ctx, 4, 0, 1.7); paint(ctx, '#fffbe0', 1);
    } else {
      // brýle
      const gc = mage ? '#5fe8ff' : '#9fe8ff';
      if (mage) glow(ctx, 3.6, 0, 3.6, '#5fe8ff', 0.8);
      circlePath(ctx, 3.3, -1.9, 1.2); paint(ctx, gc, 0.9);
      circlePath(ctx, 3.3, 1.9, 1.2); paint(ctx, gc, 0.9);
    }
    // nos
    circlePath(ctx, 5.4, 0, 1.5); paint(ctx, skin, 1);
    gloss(ctx, 5, -0.5, 0.6, 0.4, 0, 0.6);
    if (b >= 1) engAntenna(ctx);

    // tři rotující zlaté elektrické prstence (Ultrataktování)
    if (mage) {
      for (let i = 0; i < 3; i++) {
        ellipsePath(ctx, 0, 0, 15, 5.5, i * PI / 3);
        strokeA(ctx, OUT, 3.2, 0.9);
        strokeA(ctx, '#ecc048', 1.7, 1);
        const an = i * PI / 3;
        const px = Math.cos(an) * 15, py = Math.sin(an) * 15;
        glow(ctx, px, py, 3, '#5fe8ff', 1);
        circlePath(ctx, px, py, 1.1); ctx.fillStyle = '#e8fbff'; ctx.fill();
      }
    }
    ctx.restore();
  }

  // Brašna s nářadím
  function toolBag(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.4);
    roundRect(ctx, -1, -9, 2, 7, 0.8); paint(ctx, '#a0693a', 1);
    roundRect(ctx, -3.2, -10.5, 6.4, 2.6, 0.8); paint(ctx, '#8d949c', 1.1);
    wrench(ctx, 2, -3, -1.2);
    roundRect(ctx, -5.5, -3.5, 11, 7, 2.5); paint(ctx, '#8a4f28', 1.7);
    roundRect(ctx, -5.5, -3.5, 11, 3, 1.5); paint(ctx, '#6e3c1c', 1.1);
    roundRect(ctx, -1, -1.6, 2, 2, 0.5); paint(ctx, '#ecc048', 0.8);
    gloss(ctx, -3, -2.6, 2, 0.6, 0, 0.3);
    ctx.restore();
  }

  // Sud s bublající pěnou
  function foamBarrel(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    softShadow(ctx, 0, 0, 6, 6);
    circlePath(ctx, 0, 0, 6.2); paint(ctx, '#8b5a2b', 1.8);
    circlePath(ctx, 0, 0, 5.2); strokeA(ctx, '#6f767f', 1.4, 1);
    const B = [-1.5, -1, 2.6, 1.8, 0.5, 2.2, -0.5, 2.2, 1.8, 2, -2, 1.6];
    ctx.beginPath();
    for (let i = 0; i < B.length; i += 3) { ctx.moveTo(B[i] + B[i + 2], B[i + 1]); ctx.arc(B[i], B[i + 1], B[i + 2], 0, TAU); }
    ctx.lineWidth = 2.6; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = '#eef5fb'; ctx.fill();
    for (let i = 0; i < B.length; i += 3) gloss(ctx, B[i] - B[i + 2] * 0.35, B[i + 1] - B[i + 2] * 0.35, B[i + 2] * 0.25, B[i + 2] * 0.18, 0, 0.9);
    roundRect(ctx, 4.6, 1.2, 3, 2.4, 0.6); paint(ctx, '#d9a441', 1);
    ctx.restore();
  }

  // Otevřená železno-zlatá mechanická truhla s ozubenými čelistmi
  function mechChest(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.3);
    softShadow(ctx, 0, 0, 7, 6);
    roundRect(ctx, -6.5, -10, 13, 5, 1.5); paint(ctx, '#4b5058', 1.5);
    roundRect(ctx, -5.5, -9.2, 11, 3.4, 1); strokeA(ctx, '#ecc048', 1, 1);
    roundRect(ctx, -6.5, -5, 13, 9.5, 1.5); paint(ctx, '#3b3f46', 1.8);
    roundRect(ctx, -5, -4, 10, 6.5, 1); ctx.fillStyle = '#16161a'; ctx.fill();
    gearPath(ctx, 0, -0.8, 2.4, 6, 0.8); paint(ctx, '#ecc048', 0.9);
    const teeth = [];
    for (let i = 0; i <= 8; i++) teeth.push(-5 + i * 1.25, i % 2 ? -2.4 : -4);
    teeth.push(5, -4);
    drawPath(ctx, teeth); paint(ctx, '#e8edf2', 0.7);
    const teeth2 = [];
    for (let i = 0; i <= 8; i++) teeth2.push(-5 + i * 1.25, i % 2 ? 0.8 : 2.5);
    teeth2.push(5, 2.5);
    drawPath(ctx, teeth2); paint(ctx, '#e8edf2', 0.7);
    rivet(ctx, -5.6, 3.6, 1, '#ecc048'); rivet(ctx, 5.6, 3.6, 1, '#ecc048');
    rivet(ctx, -5.6, -4.2, 1, '#ecc048'); rivet(ctx, 5.6, -4.2, 1, '#ecc048');
    ctx.restore();
  }

  // Bedna s velkými hřeby (Dvojitý hřebíkomet)
  function nailCrate(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.25);
    woodRect(ctx, -5.5, -4.5, 11, 9, 1.5, '#9c6636', 2, true);
    for (let i = 0; i < 6; i++) {
      const px = -3 + (i % 3) * 3, py = i < 3 ? -1.6 : 1.6;
      circlePath(ctx, px, py, 1.1); paint(ctx, '#f2c230', 0.7);
    }
    ctx.restore();
  }

  // Malá krystalová střílna (Mistr konstruktér)
  function crystalTurret(ctx, x, y, col, ang) {
    ctx.save();
    ctx.translate(x, y);
    softShadow(ctx, 0, 0, 4, 4);
    circlePath(ctx, 0, 0, 4.2); paint(ctx, '#6f767f', 1.4);
    ctx.rotate(ang);
    roundRect(ctx, 1.5, -0.9, 4.5, 1.8, 0.6); paint(ctx, '#d9a441', 1);
    gem(ctx, 0, 0, 2.6, col);
    ctx.restore();
  }

  // Fialově zářící runová věžička (Pán parních automatů)
  function runeTurret(ctx, x, y, seed) {
    ctx.save();
    ctx.translate(x, y);
    glow(ctx, 0, 0, 7.5, '#a35cff', 0.7);
    roundRect(ctx, -4, -4, 8, 8, 1.5); paint(ctx, '#3a2f55', 1.5);
    drawPath(ctx, [0, -6, 4, 0, 0, 6, -4, 0]); paint(ctx, '#6e40aa', 1.5);
    drawPath(ctx, [0, -6, 4, 0, 0, 0]); fillA(ctx, '#fff', 0.2);
    rune(ctx, 0, 0, 5, '#d9b8ff', seed);
    ctx.restore();
  }

  // Diamantová klec na laně
  function diamondCage(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    softShadow(ctx, 0, 0, r, r);
    glow(ctx, 0, 0, r * 1.5, '#9ff0ff', 0.6);
    polyPath(ctx, 0, 0, r, 8, PI / 8); paint(ctx, '#7fe7ff', 1.8);
    polyPath(ctx, 0, 0, r * 0.55, 8, PI / 8); fillA(ctx, '#e6fcff', 0.8);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const an = PI / 8 + i * TAU / 8;
      ctx.moveTo(Math.cos(an) * r * 0.55, Math.sin(an) * r * 0.55);
      ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r);
    }
    strokeA(ctx, '#2a8fb0', 0.9, 0.9);
    polyPath(ctx, 0, 0, r, 8, PI / 8); strokeA(ctx, '#ecc048', 1.4, 1);
    circlePath(ctx, 0, 0, 1.6); paint(ctx, '#ecc048', 1);
    gloss(ctx, -r * 0.35, -r * 0.4, r * 0.3, r * 0.15, -0.6, 0.8);
    ctx.restore();
  }

  // Monumentální zlatá trpasličí slévárna s jeřábem (Požírač králů)
  function engFoundry(ctx) {
    ctx.save();
    softShadow(ctx, 0, 0, 23, 22);
    roundRect(ctx, -21, -21, 42, 42, 6); paint(ctx, '#7d6a52', 2.4);
    ctx.beginPath();
    for (let y = -14; y <= 14; y += 7) { ctx.moveTo(-20, y); ctx.lineTo(20, y); }
    strokeA(ctx, '#4e4232', 1, 0.6);
    roundRect(ctx, -19, -19, 38, 38, 5); strokeA(ctx, '#ecc048', 2, 1);
    gloss(ctx, -10, -17, 9, 1.6, 0, 0.25);
    circlePath(ctx, 0, 0, 13.5); paint(ctx, '#d9aa3a', 1.8);
    circlePath(ctx, 0, 0, 11); strokeA(ctx, '#a2731a', 1.2, 1);
    for (let i = 0; i < 4; i++) {
      const an = i * PI / 2 + PI / 4;
      rivet(ctx, Math.cos(an) * 19, Math.sin(an) * 19, 1.6, '#ecc048');
    }
    // pec
    circlePath(ctx, -14, -14, 6.5); paint(ctx, '#4a3a32', 2);
    glow(ctx, -14, -14, 6, '#ff7a1a', 1);
    circlePath(ctx, -14, -14, 3.8); ctx.fillStyle = '#ff8a1a'; ctx.fill();
    circlePath(ctx, -14, -14, 2); ctx.fillStyle = '#ffe36a'; ctx.fill();
    puff(ctx, -18, -18, 3, 0.35);
    // žlab s roztaveným zlatem
    roundRect(ctx, -20, 9, 10, 4, 1.5); paint(ctx, '#3a2a22', 1.4);
    roundRect(ctx, -19, 10, 8, 2, 1); ctx.fillStyle = '#ffb52a'; ctx.fill();
    // jeřáb
    ctx.beginPath(); ctx.moveTo(14, -14); ctx.lineTo(26, 8);
    strokeOutlined(ctx, 3.2, '#ecc048');
    ctx.beginPath();
    for (let i = 1; i < 5; i++) { const t = i / 5; const px = 14 + 12 * t, py = -14 + 22 * t; ctx.moveTo(px - 1.5, py + 0.8); ctx.lineTo(px + 1.5, py - 0.8); }
    strokeA(ctx, '#8a6a1a', 1, 1);
    circlePath(ctx, 14, -14, 4.5); paint(ctx, '#ecc048', 1.6);
    gearPath(ctx, 14, -14, 3, 8, 0.9); paint(ctx, '#a2731a', 1);
    diamondCage(ctx, 26, 8, 7);
    ctx.restore();
  }

  TDS.drawers.trpaslici_inzenyr = {
    // Podstavec: dílenská plošina s nářadím a doplňky podle úrovní
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up);
      ctx.save();
      if (m.p === 2 && m.t >= 5) {
        engFoundry(ctx);
      } else if (m.p === 0 && m.t >= 5) {
        // levitující zlatá plošina (stín je dál = vznáší se)
        softShadow(ctx, 5, 7, 15, 14);
        polyPath(ctx, 0, 0, 18, 6, 0); paint(ctx, '#e2b23a', 2.2);
        polyPath(ctx, 0, 0, 14.5, 6, 0); paint(ctx, '#f4e8c8', 1.4);
        circlePath(ctx, 0, 0, 11.5); strokeA(ctx, '#a35cff', 4, 0.3);
        circlePath(ctx, 0, 0, 11.5); strokeA(ctx, '#d9b8ff', 1.2, 0.9);
        for (let i = 0; i < 6; i++) {
          const an = i * TAU / 6;
          rune(ctx, Math.cos(an + 0.5) * 11.5, Math.sin(an + 0.5) * 11.5, 3.2, '#b58cff', 60 + i);
          gem(ctx, Math.cos(an) * 16.2, Math.sin(an) * 16.2, 1.4, '#a35cff');
        }
        gloss(ctx, -6, -9, 6, 1.6, -0.5, 0.35);
      } else {
        softShadow(ctx, 0, 0, 17, 16);
        let deck = '#9b6434', rim = '#6f767f', wood = true;
        if (m.p === 0 && m.t === 4) { deck = '#4a68b0'; rim = '#e3b53a'; wood = false; }
        if (m.p === 1 && m.t >= 4) { deck = m.t >= 5 ? '#2f3566' : '#56606e'; rim = '#c8763a'; wood = false; }
        if (m.p === 2 && m.t >= 3) { deck = '#6b6f78'; rim = '#3e4249'; wood = false; }
        circlePath(ctx, 0, 0, 17); paint(ctx, rim, 2.2);
        circlePath(ctx, 0, 0, 14); paint(ctx, deck, 1.6);
        if (wood) {
          ctx.beginPath();
          for (let x = -10.5; x <= 10.5; x += 3.5) {
            const h = Math.sqrt(196 - x * x) - 0.8;
            ctx.moveTo(x, -h); ctx.lineTo(x, h);
          }
          strokeA(ctx, shade(deck, -0.35), 1, 0.9);
        } else {
          gearPath(ctx, 0, 0, 10, 12, 1.4); strokeA(ctx, shade(deck, 0.25), 1, 0.6);
        }
        gloss(ctx, -5, -8, 6, 1.8, -0.5, 0.22);
        for (let i = 0; i < 8; i++) {
          const an = i * TAU / 8 + PI / 8;
          rivet(ctx, Math.cos(an) * 15.5, Math.sin(an) * 15.5, 1, shade(rim, 0.3));
        }
        // měděné vodiče (Přetaktování)
        if (m.p === 1 && m.t === 4) {
          ctx.beginPath(); ctx.moveTo(-12, -6); ctx.lineTo(-4, -6); ctx.lineTo(0, -10);
          ctx.moveTo(12, 6); ctx.lineTo(4, 6); ctx.lineTo(0, 10);
          strokeOutlined(ctx, 1.2, '#d0843f');
          gem(ctx, 0, -10, 1.3, '#5fc8ff'); gem(ctx, 0, 10, 1.3, '#5fc8ff');
        }
        // runový kruh technomága
        if (m.p === 1 && m.t >= 5) {
          circlePath(ctx, 0, 0, 12.5); strokeA(ctx, '#5fe8ff', 4, 0.25);
          circlePath(ctx, 0, 0, 12.5); strokeA(ctx, '#bff8ff', 1.2, 0.9);
          for (let i = 0; i < 6; i++) {
            const an = i * TAU / 6;
            rune(ctx, Math.cos(an) * 12.5, Math.sin(an) * 12.5, 3, '#5fe8ff', 80 + i);
          }
        }
      }
      // doplňky
      if (a >= 1 && !(m.p === 2 && m.t >= 5)) toolBag(ctx, -11, 11);
      if (b >= 3) foamBarrel(ctx, -12, -11);
      if (c === 3) nailCrate(ctx, 12, -11);
      if (c === 4) mechChest(ctx, 11, 11);
      if (a === 4) {
        crystalTurret(ctx, 18, -5, '#ff4d6d', -0.3);
        crystalTurret(ctx, -4, -18, '#4dd2ff', -1.8);
        crystalTurret(ctx, 6, 18, '#6dff8a', 1.3);
      }
      if (a >= 5) {
        for (let i = 0; i < 4; i++) {
          const an = i * PI / 2 + PI / 4;
          runeTurret(ctx, Math.cos(an) * 21, Math.sin(an) * 21, 90 + i);
        }
      }
      ctx.restore();
    },

    // Věž: trpaslík s hřebíkometem, míří k +x
    turret: function (ctx, up, s) {
      s = s || NO_OPT;
      ctx.save();
      if (s.buffed) buffAura(ctx, 17);
      ctx.scale(1.18, 1.18);
      drawDwarf(ctx, up, s.firing || 0);
      ctx.restore();
    }
  };

  /* ---------- Střílny inženýra ---------- */

  // Trojnožka s kulatým nábojem
  function sentryLegs(ctx, col) {
    ctx.save();
    softShadow(ctx, 0, 0, 8, 7.5);
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3 - PI / 2;
      const ex = Math.cos(a) * 9.5, ey = Math.sin(a) * 9.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex, ey);
      strokeOutlined(ctx, 1.8, '#7a5230');
      circlePath(ctx, ex, ey, 1.7); paint(ctx, '#5d656e', 1.1);
    }
    circlePath(ctx, 0, 0, 5.8); paint(ctx, col, 1.8);
    gloss(ctx, -1.8, -1.8, 2.4, 1.4, -0.6, 0.45);
    ctx.restore();
  }

  // Ocelový štít před střílnou (Těžké hřeby)
  function sentryShield(ctx) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, 8.5, -1.05, -0.3);
    strokeOutlined(ctx, 2.6, '#9aa3ad');
    ctx.beginPath(); ctx.arc(0, 0, 8.5, 0.3, 1.05);
    strokeOutlined(ctx, 2.6, '#9aa3ad');
    rivet(ctx, Math.cos(-0.7) * 8.5, Math.sin(-0.7) * 8.5, 0.9, '#d3dae1');
    rivet(ctx, Math.cos(0.7) * 8.5, Math.sin(0.7) * 8.5, 0.9, '#d3dae1');
    ctx.restore();
  }

  const SENTRY_GEM = {
    sentry_basic: '#ff4d6d', sentry_crushing_mace: '#ffb02a', sentry_explosion_bomb: '#ff7a1a',
    sentry_laser_beam: '#ff3b3b', sentry_frost_pulse: '#7fe7ff', sentry_plasma: '#b45cff'
  };

  function drawSentry(ctx, kind, ang, ts, s) {
    const f = s.firing || 0;
    const a = lv(s.up, 0);
    ctx.save();
    if (a >= 5) { circlePath(ctx, 0, 0, 10); strokeA(ctx, '#a35cff', 4, 0.3); circlePath(ctx, 0, 0, 10); strokeA(ctx, '#d9b8ff', 1, 0.8); }
    if (s.buffed) buffAura(ctx, 12);
    sentryLegs(ctx, a >= 5 ? '#ecc048' : '#9aa2ab');
    ctx.rotate(ang);
    if (a >= 3) sentryShield(ctx);
    if (kind === 'sentry_crushing_mace') {
      const ext = f * 8;
      roundRect(ctx, -5, -4.5, 8, 9, 2); paint(ctx, '#8d5a2b', 1.7);
      rivet(ctx, -3, -2.5, 0.9); rivet(ctx, -3, 2.5, 0.9);
      roundRect(ctx, 2, -1.6, 6 + ext, 3.2, 1); paint(ctx, '#aab3bd', 1.3);
      const mx = 10 + ext;
      for (let i = 0; i < 8; i++) {
        const aa = i * TAU / 8;
        drawPath(ctx, [mx + Math.cos(aa - 0.3) * 3.4, Math.sin(aa - 0.3) * 3.4, mx + Math.cos(aa) * 6, Math.sin(aa) * 6, mx + Math.cos(aa + 0.3) * 3.4, Math.sin(aa + 0.3) * 3.4]);
        paint(ctx, '#d6dce2', 1);
      }
      circlePath(ctx, mx, 0, 4); paint(ctx, '#5d656e', 1.6);
      gloss(ctx, mx - 1.3, -1.3, 1.4, 0.8, -0.6, 0.55);
    } else if (kind === 'sentry_explosion_bomb') {
      roundRect(ctx, -6.5, -4.5, 7, 9, 2); paint(ctx, '#3b3f46', 1.6);
      circlePath(ctx, 2.5, 0, 5.5); paint(ctx, '#4b5058', 1.8);
      circlePath(ctx, 2.5, 0, 5.5); strokeA(ctx, '#d9a441', 1, 1);
      circlePath(ctx, 3.2, 0, 3.6); ctx.fillStyle = '#151518'; ctx.fill();
      if (f < 0.5) {
        circlePath(ctx, 3.2, 0, 2.8); paint(ctx, '#26262c', 1);
        gloss(ctx, 2.4, -0.9, 0.9, 0.6, 0, 0.6);
        spark(ctx, 3.6, -2.8, 1.6);
      }
      muzzleBlast(ctx, 3.2, 0, 4, f);
    } else if (kind === 'sentry_laser_beam') {
      if (f > 0) {
        ctx.beginPath(); ctx.rect(7, -2.5 * f, 20, 5 * f); fillA(ctx, '#ff3b3b', 0.35 * f);
        ctx.beginPath(); ctx.rect(7, -0.6 - f * 0.6, 20, 1.2 + f * 1.2); fillA(ctx, '#ffe0e0', f);
      }
      polyPath(ctx, 0, 0, 5.2, 6, 0); paint(ctx, '#d0d6dc', 1.7);
      gloss(ctx, -1.5, -2, 2, 1, -0.5, 0.5);
      roundRect(ctx, 3.5, -2.4, 4, 4.8, 1.2); paint(ctx, '#d9a441', 1.2);
      gem(ctx, 7, 0, 2.4, '#ff3b3b');
    } else if (kind === 'sentry_frost_pulse') {
      if (f > 0) {
        circlePath(ctx, 0, 0, 7 + (1 - f) * 12); strokeA(ctx, '#bff4ff', 3 * f + 0.5, f);
      }
      for (let i = 0; i < 6; i++) {
        const aa = i * TAU / 6 + 0.5;
        drawPath(ctx, [Math.cos(aa - 0.25) * 4.6, Math.sin(aa - 0.25) * 4.6, Math.cos(aa) * 7.6, Math.sin(aa) * 7.6, Math.cos(aa + 0.25) * 4.6, Math.sin(aa + 0.25) * 4.6]);
        paint(ctx, '#dff8ff', 1);
      }
      circlePath(ctx, 0, 0, 5.2); paint(ctx, '#8fdcff', 1.8);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) { const aa = i * PI / 3; ctx.moveTo(Math.cos(aa) * 4, Math.sin(aa) * 4); ctx.lineTo(-Math.cos(aa) * 4, -Math.sin(aa) * 4); }
      strokeA(ctx, '#ffffff', 0.9, 0.8);
      drawPath(ctx, [4, -2, 10, 0, 4, 2]); paint(ctx, '#bdf0ff', 1.3);
      gloss(ctx, -1.6, -1.8, 1.6, 0.9, -0.5, 0.7);
    } else if (kind === 'sentry_plasma') {
      const pul = 0.5 + 0.5 * Math.sin(ts * 0.01);
      roundRect(ctx, -5, -3.5, 6, 7, 2); paint(ctx, '#4b5058', 1.6);
      ctx.beginPath(); ctx.moveTo(-2, -4); ctx.quadraticCurveTo(8, -7, 9, -2.5);
      ctx.moveTo(-2, 4); ctx.quadraticCurveTo(8, 7, 9, 2.5);
      strokeOutlined(ctx, 1.6, '#c8763a');
      glow(ctx, 5, 0, 5 + 2 * pul + 3 * f, '#b45cff', 0.6 + 0.4 * f);
      circlePath(ctx, 5, 0, 2.6); paint(ctx, '#f0dcff', 1);
      if (f > 0) {
        ctx.save();
        ctx.globalAlpha *= f;
        lightning(ctx, 5, 0, 13, -3, 961, '#c99bff', 0.9);
        lightning(ctx, 5, 0, 13, 3, 962, '#c99bff', 0.9);
        ctx.restore();
      }
    } else {
      // sentry_basic – malý hřebíkomet
      roundRect(ctx, 3, -1.3, 9, 2.6, 0.8); paint(ctx, '#5f666e', 1.4);
      roundRect(ctx, -4.5, -4, 9, 8, 2.5); paint(ctx, a >= 5 ? '#6e40aa' : '#c8923a', 1.7);
      gloss(ctx, -2, -2.2, 2, 0.9, 0, 0.5);
      rivet(ctx, -2.4, 2.2, 0.9);
      muzzleBlast(ctx, 13, 0, 2.6, f);
      if (f > 0) puff(ctx, 10, -3 * f, 1 + f * 2, 0.4 * f);
    }
    // krystal na vršku (Mistr konstruktér)
    if (a === 4) gem(ctx, -1.5, 0, 2.1, SENTRY_GEM[kind] || '#ff4d6d');
    if (a >= 5) rune(ctx, -1.5, 0, 3.4, '#d9b8ff', 99);
    ctx.restore();
  }

  // Bubliny pěny (rozložení dané seedem, spočítané jednou)
  const FOAM = (function () {
    const R = makeRng(777);
    const arr = [];
    for (let i = 0; i < 20; i++) {
      const an = R() * TAU, d = Math.sqrt(R()) * 12;
      arr.push(Math.cos(an) * d * 1.25, Math.sin(an) * d * 0.85, 3.2 + R() * 3.8, R() * TAU);
    }
    return arr;
  })();

  // Pěna na cestě (s.r = poloměr, s.alpha = průhlednost při mizení)
  function drawFoam(ctx, ts, s) {
    const k = (s.r || 18) / 18;
    ctx.save();
    ctx.scale(k, k);
    if (s.alpha != null) ctx.globalAlpha *= s.alpha;
    ellipsePath(ctx, 2.5, 3.5, 20, 14); fillA(ctx, '#000', 0.13);
    ctx.beginPath();
    for (let i = 0; i < FOAM.length; i += 4) {
      const r = FOAM[i + 2] * (1 + 0.07 * Math.sin(ts * 0.004 + FOAM[i + 3]));
      ctx.moveTo(FOAM[i] + r, FOAM[i + 1]);
      ctx.arc(FOAM[i], FOAM[i + 1], r, 0, TAU);
    }
    ctx.lineWidth = 3.4; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = '#cfe0ee'; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < FOAM.length; i += 4) {
      const r = FOAM[i + 2] * (1 + 0.07 * Math.sin(ts * 0.004 + FOAM[i + 3]));
      const cx = FOAM[i] - r * 0.15, cy = FOAM[i + 1] - r * 0.18;
      ctx.moveTo(cx + r * 0.8, cy);
      ctx.arc(cx, cy, r * 0.8, 0, TAU);
    }
    ctx.fillStyle = '#f7fbff'; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < FOAM.length; i += 4) {
      const r = FOAM[i + 2];
      const cx = FOAM[i] - r * 0.38, cy = FOAM[i + 1] - r * 0.38;
      ctx.moveTo(cx + r * 0.2, cy);
      ctx.arc(cx, cy, r * 0.2, 0, TAU);
    }
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.restore();
  }

  // Klec na cestě (fill = 0–1 naplnění chycenými slizy)
  function drawCage(ctx, ts, fill) {
    fill = clamp(fill, 0, 1);
    ctx.save();
    softShadow(ctx, 0, 0, 14, 14);
    roundRect(ctx, -13, -13, 26, 26, 4); paint(ctx, '#3b3d44', 2.2);
    const n = Math.ceil(fill * 4);
    const SP = [-6, -6, 6, -5, -5, 6, 6, 6];
    const SC = ['#6fd36a', '#5fb8ff', '#ff8ad0', '#ffd23a'];
    for (let i = 0; i < n; i++) slime(ctx, SP[i * 2], SP[i * 2 + 1], 4.4, SC[i], ts, i * 1.7);
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(i * 5.2, -12); ctx.lineTo(i * 5.2, 12);
      ctx.moveTo(-12, i * 5.2); ctx.lineTo(12, i * 5.2);
    }
    strokeA(ctx, OUT, 3, 1);
    strokeA(ctx, '#a3abb4', 1.4, 1);
    roundRect(ctx, -13, -13, 26, 26, 4);
    strokeA(ctx, OUT, 4.4, 1);
    strokeA(ctx, '#e3b53a', 2.4, 1);
    ctx.beginPath(); ctx.moveTo(-11, -12.5); ctx.lineTo(4, -12.5); strokeA(ctx, '#fff6c0', 1, 0.7);
    rivet(ctx, -13, -13, 2.4, '#ecc048'); rivet(ctx, 13, -13, 2.4, '#ecc048');
    rivet(ctx, -13, 13, 2.4, '#ecc048'); rivet(ctx, 13, 13, 2.4, '#ecc048');
    roundRect(ctx, -3, -16, 6, 5, 1.5); paint(ctx, '#ecc048', 1.4);
    circlePath(ctx, 0, -13.8, 0.9); ctx.fillStyle = OUT; ctx.fill();
    if (fill > 0) {
      ctx.beginPath(); ctx.arc(0, 0, 19, -PI / 2, -PI / 2 + TAU * fill);
      strokeA(ctx, OUT, 4, 0.8);
      strokeA(ctx, fill >= 1 ? '#ffd23a' : '#6fd36a', 2.2, 1);
    }
    if (fill >= 1) {
      const p = 0.5 + 0.5 * Math.sin(ts * 0.01);
      circlePath(ctx, 0, 0, 19); strokeA(ctx, '#ffd23a', 6, 0.15 + p * 0.25);
    }
    ctx.restore();
  }

  /*
   * TDS.trpaslici_inzenyrExtra(ctx, kind, x, y, ang, ts, s)
   *  kind = 'foam'   – pěna na cestě; s.r = poloměr (výchozí 18), s.alpha = 0–1 (mizení)
   *  kind = 'cage'   – klec na cestě; s.fill = 0–1 naplnění (slizy uvnitř + ukazatel)
   *  kind = 'sentry_basic' | 'sentry_crushing_mace' | 'sentry_explosion_bomb' |
   *         'sentry_laser_beam' | 'sentry_frost_pulse' | 'sentry_plasma'
   *                  – střílny; ang = míření, s.firing = 0–1, volitelně s.up (štít od úrovně 3 cesty 1,
   *                    krystal na úrovni 4, runy na úrovni 5) a s.buffed
   *  kind = 'nail' | 'plasma' – střely (stejné jako v TDS.projectileDrawers), ang = směr
   */
  TDS.trpaslici_inzenyrExtra = function (ctx, kind, x, y, ang, ts, s) {
    s = s || NO_OPT;
    ts = ts || 0;
    ctx.save();
    ctx.translate(x, y);
    if (kind === 'foam') {
      drawFoam(ctx, ts, s);
    } else if (kind === 'cage') {
      ctx.rotate(ang || 0);
      drawCage(ctx, ts, s.fill || 0);
    } else if (kind.indexOf('sentry_') === 0) {
      drawSentry(ctx, kind, ang || 0, ts, s);
    } else if (TDS.projectileDrawers && TDS.projectileDrawers[kind]) {
      ctx.rotate(ang || 0);
      TDS.projectileDrawers[kind](ctx);
    }
    ctx.restore();
  };

  /* ---------- Střely inženýra ---------- */

  // Dlouhý kovový hřebík s plochou hlavičkou, za ním pára
  function drawNail(ctx) {
    ctx.save();
    puff(ctx, -21, -1.5, 2.6, 0.25);
    puff(ctx, -17.5, 0.5, 3.4, 0.35);
    roundRect(ctx, -12, -1.4, 22.5, 2.8, 1); paint(ctx, '#aab3bd', 1.4);
    drawPath(ctx, [10, -1.4, 16.5, 0, 10, 1.4]); paint(ctx, '#cfd6dd', 1.2);
    ctx.beginPath(); ctx.moveTo(-11, -0.5); ctx.lineTo(14, -0.3); strokeA(ctx, '#fff', 0.8, 0.7);
    roundRect(ctx, -14.2, -4.2, 2.8, 8.4, 0.8); paint(ctx, '#8d949c', 1.4);
    gloss(ctx, -13.4, -2.4, 0.6, 1.2, 0, 0.6);
    ctx.restore();
  }

  // Plazmová koule se září a jiskrami
  const PLASMA_SPARKS = (function () {
    const R = makeRng(1313);
    const arr = [];
    for (let i = 0; i < 6; i++) arr.push(-6 - R() * 14, (R() - 0.5) * 9, 0.6 + R() * 1.1);
    return arr;
  })();

  function drawPlasma(ctx) {
    ctx.save();
    ctx.save();
    ctx.translate(4, 0);
    ctx.rotate(PI);
    teardrop(ctx, 20, 6.5); fillA(ctx, '#8a4dff', 0.35);
    teardrop(ctx, 14, 4); fillA(ctx, '#c49bff', 0.55);
    ctx.restore();
    for (let i = 0; i < PLASMA_SPARKS.length; i += 3) {
      circlePath(ctx, PLASMA_SPARKS[i], PLASMA_SPARKS[i + 1], PLASMA_SPARKS[i + 2]);
      fillA(ctx, '#e6d4ff', 0.9);
    }
    glow(ctx, 4, 0, 10, '#9b5cff', 0.9);
    circlePath(ctx, 4, 0, 5.5); paint(ctx, '#c9a3ff', 1.6);
    circlePath(ctx, 4, 0, 3.2); ctx.fillStyle = '#f4eaff'; ctx.fill();
    gloss(ctx, 2.6, -1.8, 1.4, 0.8, -0.5, 0.9);
    ctx.beginPath(); ctx.arc(4, 0, 7.5, -1.2, -0.2); ctx.moveTo(4 + Math.cos(1.6) * 7.5, Math.sin(1.6) * 7.5); ctx.arc(4, 0, 7.5, 1.6, 2.5);
    strokeA(ctx, '#e0ccff', 1.1, 0.9);
    ctx.restore();
  }

  TDS.projectileDrawers = Object.assign(TDS.projectileDrawers || {}, {
    nail: function (ctx) { drawNail(ctx); },
    plasma: function (ctx) { drawPlasma(ctx); }
  });
})();

})();
/* ═══ td-super-b.js ═══ */
(function () {
/* td-super-b.js — Super grafika (td_gfx '2'): věže Královský lučištník, Čepová věž, Mrazivý mág,
 * Orlí ostrostřelec, Obléhací katapult a Říční galéra. Registruje do window.TDSS.drawers[id] = { base, turret }
 * (stejné API jako td-super-a.js: base(ctx, up) se nenatáčí, turret(ctx, up, s) míří k +x;
 * s.firing 0–1, s.buffed, s.cock 0–1 = natažení katapultu). Pomocné kreslicí funkce sdílí přes TDSS._h
 * (používají je i td-super-c.js a td-super-d.js). Styl: obrys #111, světlo shora zleva, bez rozmazání. */
(function () {
  'use strict';
  const TDS = window.TDSS || (window.TDSS = {});
  TDS.drawers = TDS.drawers || {};
  const OUT = '#111', PI = Math.PI, TAU = PI * 2;

  /* =========================== SDÍLENÉ POMŮCKY =========================== */
  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const shadeMemo = new Map();
  function shade(hex, amt) {
    const key = hex + '|' + amt;
    let out = shadeMemo.get(key);
    if (out) return out;
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    out = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
    shadeMemo.set(key, out);
    return out;
  }
  function lv(up, i) { return up && up[i] ? (up[i] | 0) : 0; }
  function mainPath(up) { let p = 0, t = lv(up, 0); for (let i = 1; i < 3; i++) { const v = lv(up, i); if (v > t) { t = v; p = i; } } return { p: p, t: t }; }
  function circlePath(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); }
  function ellipsePath(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); }
  function polyPath(ctx, pts) { ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
  function regPoly(ctx, x, y, r, n, rot) { ctx.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i * TAU / n; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); }
  function starPath(ctx, x, y, r1, r2, n, rot) { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * PI / n, r = i % 2 ? r2 : r1; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); }
  function roundRect(ctx, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function line(ctx, x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); }
  function paint(ctx, fill, lw) { if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.stroke(); } }
  function fillA(ctx, col, a) { ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col; ctx.fill(); ctx.restore(); }
  function strokeA(ctx, col, lw, a) { ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); }
  function strokeOutlined(ctx, w, col) { ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = w + 3; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); ctx.restore(); }
  function softShadow(ctx, x, y, rx, ry) { ctx.save(); ctx.fillStyle = '#000'; ctx.globalAlpha = 0.09; ellipsePath(ctx, x + 4.5, y + 5, rx + 2.5, ry + 2.5); ctx.fill(); ctx.globalAlpha = 0.12; ellipsePath(ctx, x + 3, y + 3.5, rx + 0.5, ry + 0.5); ctx.fill(); ctx.globalAlpha = 0.1; ellipsePath(ctx, x + 2, y + 2, Math.max(1, rx - 1), Math.max(1, ry - 1)); ctx.fill(); ctx.restore(); }
  function gloss(ctx, x, y, rx, ry, rot, a) { ellipsePath(ctx, x, y, rx, ry, rot); fillA(ctx, '#fff', a); }
  function glow(ctx, x, y, r, col, a) { ctx.save(); ctx.fillStyle = col; for (let i = 0; i < 4; i++) { ctx.globalAlpha = a * 0.22; circlePath(ctx, x, y, r * (1 - i * 0.2)); ctx.fill(); } ctx.restore(); }
  function rivet(ctx, x, y, r, col) { circlePath(ctx, x, y, r); paint(ctx, col || '#8d949c', 0.9); circlePath(ctx, x - r * 0.35, y - r * 0.35, r * 0.42); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill(); }
  function gem(ctx, x, y, r, col) { glow(ctx, x, y, r * 2, col, 0.8); polyPath(ctx, [[x, y - r], [x + r * 0.85, y], [x, y + r], [x - r * 0.85, y]]); paint(ctx, col, 1.2); polyPath(ctx, [[x, y - r], [x + r * 0.85, y], [x, y]]); fillA(ctx, '#fff', 0.35); circlePath(ctx, x - r * 0.3, y - r * 0.35, r * 0.22); fillA(ctx, '#fff', 0.95); }
  function teardrop(ctx, len, w) { const r = w * 0.55; ctx.beginPath(); ctx.moveTo(len, 0); ctx.quadraticCurveTo(len * 0.4, -w, 0, -r); ctx.arc(0, 0, r, -PI / 2, PI / 2, true); ctx.quadraticCurveTo(len * 0.4, w, len, 0); ctx.closePath(); }
  function flame3(ctx, len, w) { teardrop(ctx, len, w); paint(ctx, '#e8401c', 1.3); teardrop(ctx, len * 0.72, w * 0.68); ctx.fillStyle = '#ff9a1f'; ctx.fill(); teardrop(ctx, len * 0.45, w * 0.4); ctx.fillStyle = '#ffe36a'; ctx.fill(); }
  function puff(ctx, x, y, r, a) { circlePath(ctx, x, y, r); fillA(ctx, '#8d8f96', a); circlePath(ctx, x - r * 0.3, y - r * 0.3, r * 0.55); fillA(ctx, '#e1e3e8', a * 0.8); }
  function lightning(ctx, x0, y0, x1, y1, seed, col, w) {
    const R = makeRng(seed), dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    ctx.beginPath(); ctx.moveTo(x0, y0); for (let i = 1; i < 5; i++) { const t = i / 5, o = (R() - 0.5) * len * 0.35; ctx.lineTo(x0 + dx * t + nx * o, y0 + dy * t + ny * o); } ctx.lineTo(x1, y1);
    strokeA(ctx, col, w * 3.2, 0.35); strokeA(ctx, shade(col, 0.7), w, 1);
  }
  function rune(ctx, x, y, sz, col, seed) {
    const R = makeRng(seed), h = sz * 0.5, w = sz * 0.34;
    ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(0, h);
    const s1 = R() < 0.5 ? -1 : 1, y1 = -h + R() * h * 0.8; ctx.moveTo(0, y1); ctx.lineTo(w * s1, y1 - h * 0.45);
    const y2 = R() * h * 0.7; ctx.moveTo(0, y2); ctx.lineTo(-w * s1, y2 + (R() < 0.5 ? -1 : 1) * h * 0.45);
    strokeA(ctx, col, sz * 0.42, 0.35); strokeA(ctx, shade(col, 0.6), sz * 0.15, 1); ctx.restore();
  }
  function pennant(ctx, x, y, ang, len, col, col2, wave) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(0, -3); ctx.quadraticCurveTo(len * 0.5, -3 + wave, len, wave * 0.4); ctx.quadraticCurveTo(len * 0.5, 3 + wave, 0, 3); ctx.closePath(); paint(ctx, col, 1.5);
    ctx.beginPath(); ctx.moveTo(0, -0.9); ctx.quadraticCurveTo(len * 0.45, -0.9 + wave, len * 0.8, wave * 0.4); ctx.quadraticCurveTo(len * 0.45, 0.9 + wave, 0, 0.9); ctx.closePath(); ctx.fillStyle = col2; ctx.fill();
    circlePath(ctx, 0, 0, 2.1); paint(ctx, '#7a4a22', 1.3); circlePath(ctx, -0.4, -0.4, 1); ctx.fillStyle = '#ffd34a'; ctx.fill();
    ctx.restore();
  }
  function buffAura(ctx, r) {
    circlePath(ctx, 0, 0, r); strokeA(ctx, '#ffd54a', 6, 0.16); circlePath(ctx, 0, 0, r); strokeA(ctx, '#fff3a8', 1.6, 0.75);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, cx = Math.cos(a) * r, cy = Math.sin(a) * r; polyPath(ctx, [[cx, cy - 3], [cx + 2.2, cy], [cx, cy + 3], [cx - 2.2, cy]]); paint(ctx, '#ffd54a', 1); }
  }
  // Kamenná kruhová plošina z kvádrů (r = vnější poloměr)
  function stoneRing(ctx, r, col, inner, seed) {
    const R = makeRng(seed || 7), n = Math.max(8, Math.round(r * 0.55));
    circlePath(ctx, 0, 0, r); paint(ctx, col, 2.2);
    ctx.save(); circlePath(ctx, 0, 0, r); ctx.clip();
    for (let i = 0; i < n; i++) { const a = i / n * TAU; line(ctx, Math.cos(a) * (inner || r * 0.7), Math.sin(a) * (inner || r * 0.7), Math.cos(a) * r, Math.sin(a) * r); strokeA(ctx, shade(col, -0.45), 1, 0.7); }
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, d = (inner || r * 0.7) + (r - (inner || r * 0.7)) * 0.5; circlePath(ctx, Math.cos(a) * d - 0.6, Math.sin(a) * d - 0.6, 1.1 + R() * 0.8); fillA(ctx, '#fff', 0.18); }
    ellipsePath(ctx, r * 0.35, r * 0.4, r * 0.95, r * 0.8); fillA(ctx, '#000', 0.12);
    ctx.restore();
    circlePath(ctx, 0, 0, inner || r * 0.7); strokeA(ctx, OUT, 1.6, 1);
  }
  // Dřevěná kruhová podlaha z prken
  function woodDisc(ctx, r, col) {
    circlePath(ctx, 0, 0, r); paint(ctx, col, 1.6);
    ctx.save(); circlePath(ctx, 0, 0, r); ctx.clip();
    for (let x = -r; x <= r; x += 3.6) { line(ctx, x, -r, x, r); strokeA(ctx, shade(col, -0.4), 0.9, 0.85); }
    for (let x = -r + 1.8, k = 0; x <= r; x += 3.6, k++) { const y = (k % 3 - 1) * r * 0.45; line(ctx, x, y - 2, x + 3.6, y - 2); strokeA(ctx, shade(col, -0.4), 0.7, 0.6); }
    gloss(ctx, -r * 0.35, -r * 0.45, r * 0.45, r * 0.18, -0.6, 0.18);
    ctx.restore();
  }
  // Postavička shora: plášť/trup, ramena a hlava (bez rukou — ty kreslí věž)
  function figure(ctx, body, head, opt) {
    opt = opt || {};
    ellipsePath(ctx, -1, 0, opt.rx || 5.8, opt.ry || 7.6); paint(ctx, body, 1.7);
    ctx.save(); ellipsePath(ctx, -1, 0, opt.rx || 5.8, opt.ry || 7.6); ctx.clip(); ellipsePath(ctx, 1.5, 3, 6, 6); fillA(ctx, '#000', 0.16); ctx.restore();
    if (opt.trim) { ctx.beginPath(); ctx.ellipse(-1, 0, (opt.rx || 5.8) - 0.8, (opt.ry || 7.6) - 0.8, 0, -PI * 0.35, PI * 0.35); strokeA(ctx, opt.trim, 1.2, 1); }
    circlePath(ctx, 0.6, 0, opt.hr || 4.2); paint(ctx, head, 1.5);
    gloss(ctx, -0.8, -1.6, (opt.hr || 4.2) * 0.45, (opt.hr || 4.2) * 0.25, -0.5, 0.4);
  }
  function arm(ctx, x0, y0, x1, y1, sleeve, w) { line(ctx, x0, y0, x1, y1); strokeOutlined(ctx, w || 2.6, sleeve); circlePath(ctx, x1, y1, 1.8); paint(ctx, '#f1c08f', 1); }
  function crate(ctx, x, y, s, col) {
    roundRect(ctx, x - s, y - s, s * 2, s * 2, 1); paint(ctx, col || '#9c6636', 1.3);
    line(ctx, x - s + 0.8, y - s + 0.8, x + s - 0.8, y + s - 0.8); strokeA(ctx, shade(col || '#9c6636', -0.4), 1, 1);
    line(ctx, x + s - 0.8, y - s + 0.8, x - s + 0.8, y + s - 0.8); strokeA(ctx, shade(col || '#9c6636', -0.4), 1, 1);
  }
  const H = TDS._h = { OUT, PI, TAU, makeRng, shade, lv, mainPath, circlePath, ellipsePath, polyPath, regPoly, starPath, roundRect, line, paint, fillA, strokeA, strokeOutlined, softShadow, gloss, glow, rivet, gem, teardrop, flame3, puff, lightning, rune, pennant, buffAura, stoneRing, woodDisc, figure, arm, crate };
  void H;

  /* =========================== KRÁLOVSKÝ LUČIŠTNÍK =========================== */
  // P1 hroty (silnější šípy), P2 rychlost (sokol, blesk), P3 dostřel (sova, kuše, arbalest)
  TDS.drawers.kralovsky_lucistnik = {
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up);
      softShadow(ctx, 0, 0, 19, 19);
      if (m.p === 0 && m.t >= 5) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, 23, i * 2.1, i * 2.1 + 1.3); strokeA(ctx, '#a7f3d0', 2.4, 0.7); }   // vítr kolem
      stoneRing(ctx, 19, m.p === 1 && m.t >= 5 ? '#c9b26a' : '#9a9a92', 13.5, 11);
      woodDisc(ctx, 13.5, m.p === 2 && m.t >= 4 ? '#6b4a2b' : '#a06a3a');
      if (a >= 1) for (const [x, y] of [[-11, 9], [-13, 4]]) { circlePath(ctx, x, y, 3); paint(ctx, '#7a4a26', 1.1); for (let k = 0; k < 3; k++) { circlePath(ctx, x - 1 + k, y - 1 + (k % 2), 0.7); ctx.fillStyle = a >= 2 ? '#e5e7eb' : '#d6b98c'; ctx.fill(); } }   // sudy se šípy
      if (m.p === 0 && m.t >= 4) pennant(ctx, 12, -12, -0.6, 12, '#16a34a', '#fde047', 1.5);   // velitelský prapor
      if (m.p === 1 && m.t >= 3) {   // sokol na bidýlku
        line(ctx, 9, 12, 15, 9); strokeOutlined(ctx, 1.4, '#7a4a26');
        ellipsePath(ctx, 12, 9.5, 3.2, 2.2, -0.4); paint(ctx, '#8b5a2b', 1.1); circlePath(ctx, 14.2, 8.4, 1.6); paint(ctx, '#f5f5f4', 0.9); polyPath(ctx, [[15.6, 8.2], [17, 8.6], [15.6, 9]]); paint(ctx, '#f59e0b', 0.6);
      }
      if (c >= 2) {   // sova
        ellipsePath(ctx, -12, -10, 3.4, 3.8); paint(ctx, '#a16207', 1.2);
        for (const sd of [-1, 1]) { circlePath(ctx, -12 + sd * 1.3, -10.8, 1.2); paint(ctx, '#fde047', 0.6); circlePath(ctx, -12 + sd * 1.3, -10.8, 0.5); ctx.fillStyle = OUT; ctx.fill(); }
      }
      if (m.p === 2 && m.t >= 5) { for (let i = 0; i < 4; i++) { const an = i * PI / 2 + PI / 4; rivet(ctx, Math.cos(an) * 16.3, Math.sin(an) * 16.3, 1.5, '#f5c518'); } }
      if (m.p === 1 && m.t >= 5) for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; rivet(ctx, Math.cos(an) * 16.3, Math.sin(an) * 16.3, 1.1, '#fde047'); }
    },
    turret: function (ctx, up, s) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), f = s.firing || 0;
      if (s.buffed) buffAura(ctx, 15);
      ctx.scale(1.3, 1.3);   // postava vyplní podstavec
      const cloak = m.p === 0 && m.t >= 5 ? '#0f766e' : m.p === 1 && m.t >= 5 ? '#b45309' : m.p === 2 && m.t >= 5 ? '#7f1d1d' : '#15803d';
      // toulec na zádech
      ctx.save(); ctx.translate(-5, -3.5); ctx.rotate(-0.5); roundRect(ctx, -6, -2.3, 8, 4.6, 1.8); paint(ctx, '#7a4a26', 1.2);
      for (let i = -1; i <= (b >= 5 ? 2 : 1); i++) { line(ctx, -6, i * 1.4, -9, i * 1.7); strokeA(ctx, '#e5e7eb', 1, 1); polyPath(ctx, [[-9, i * 1.7 - 1.1], [-10.8, i * 1.7], [-9, i * 1.7 + 1.1]]); paint(ctx, '#ef4444', 0.6); }
      ctx.restore();
      const xbow = c >= 3;
      if (xbow) {   // kuše / arbalest / obří kuše lovce králů
        const big = m.p === 2 && m.t >= 4, gold = m.p === 2 && m.t >= 5, L = big ? 17 : 13;
        arm(ctx, -0.5, -5, 6, -2.2, cloak); arm(ctx, -0.5, 5, 6, 2.2, cloak);
        roundRect(ctx, 1, -1.8, L, 3.6, 1); paint(ctx, gold ? '#b8860b' : '#6b4320', 1.3);
        ctx.beginPath(); ctx.moveTo(L - 2, -(big ? 11 : 9)); ctx.quadraticCurveTo(L + 2.5, 0, L - 2, big ? 11 : 9); strokeOutlined(ctx, big ? 2.4 : 1.8, gold ? '#f5c518' : '#9ca3af');
        line(ctx, L - 2, -(big ? 11 : 9), 4 - f * 2, 0); line(ctx, 4 - f * 2, 0, L - 2, big ? 11 : 9); strokeA(ctx, '#f8fafc', 0.8, 0.9);
        if (f < 0.5) { line(ctx, 4, 0, L + 4, 0); strokeOutlined(ctx, 1.1, '#d6b98c'); polyPath(ctx, [[L + 7, 0], [L + 3, -2], [L + 3, 2]]); paint(ctx, '#cbd5e1', 0.9); }
        if (big) for (const sd of [-1, 1]) { circlePath(ctx, L - 2, sd * 11, 1.6); paint(ctx, gold ? '#fde047' : '#e5e7eb', 0.8); }
      } else {   // luk (dlouhý luk od P3.1)
        const span = c >= 1 ? 12 : 10, bx = 8, wood = m.p === 1 && m.t >= 4 ? '#60a5fa' : a >= 3 ? '#4b2e14' : '#8b5a2b';
        arm(ctx, -0.5, -5, bx - 0.5, -1, cloak); arm(ctx, -0.5, 5, 2 - f * 2, 1.5, cloak);
        ctx.beginPath(); ctx.moveTo(bx - 3, -span); ctx.quadraticCurveTo(bx + 4.5, 0, bx - 3, span); strokeOutlined(ctx, 2.1, wood);
        line(ctx, bx - 3, -span, 2 - f * 2, 0); line(ctx, 2 - f * 2, 0, bx - 3, span); strokeA(ctx, m.p === 1 && m.t >= 4 ? '#bfdbfe' : '#f8fafc', 0.8, 0.9);
        const n = a >= 3 ? 3 : 1;
        if (f < 0.5) for (let i = 0; i < n; i++) { const yy = (i - (n - 1) / 2) * 2.4; line(ctx, 2, yy, bx + 6, yy * 0.4); strokeOutlined(ctx, 0.9, '#d6b98c'); polyPath(ctx, [[bx + 9, yy * 0.4], [bx + 5.5, yy * 0.4 - 1.8], [bx + 5.5, yy * 0.4 + 1.8]]); paint(ctx, a >= 1 ? '#e5e7eb' : '#cbd5e1', 0.8); }
        if (m.p === 1 && m.t >= 4) glow(ctx, bx, 0, 7, '#93c5fd', 0.8);
      }
      // lučištník s kápí
      figure(ctx, cloak, shade(cloak, 0.12), { rx: 5.4, ry: 7.2, hr: 4, trim: m.t >= 5 ? '#fde047' : null });
      ctx.beginPath(); ctx.moveTo(-3.6, -2.2); ctx.quadraticCurveTo(-1, -4.6, 3.6, -1.6); ctx.lineTo(3.6, 1.6); ctx.quadraticCurveTo(-1, 4.6, -3.6, 2.2); ctx.closePath(); paint(ctx, shade(cloak, -0.15), 1.1);   // kápě
      circlePath(ctx, 3.2, 0, 1.6); paint(ctx, '#f1c08f', 0.8);   // obličej vykukuje
      if (m.p === 0 && m.t >= 5) { ctx.beginPath(); ctx.arc(0, 0, 6.5, -PI * 0.7, PI * 0.7); strokeA(ctx, '#a7f3d0', 1.4, 0.9); }
      if (m.p === 2 && m.t >= 5) { regPoly(ctx, -2.5, 0, 2.6, 5, 0); paint(ctx, '#f5c518', 0.9); }   // trofej: zlatá koruna
    }
  };

  /* =========================== ČEPOVÁ VĚŽ =========================== */
  // P1 oheň (žhavé hřeby, plamenomet, ohnivý prstenec, sopka), P2 čepele, P3 víc střílen (ježek, drtič, hodinový stroj)
  TDS.drawers.cepova_vez = {
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up);
      softShadow(ctx, 0, 0, 21, 21);
      if (m.p === 0 && m.t >= 5) { circlePath(ctx, 0, 0, 25); fillA(ctx, '#7c2d12', 0.5); for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + 0.3; lightning(ctx, Math.cos(an) * 17, Math.sin(an) * 17, Math.cos(an + 0.2) * 26, Math.sin(an + 0.2) * 26, 300 + i, '#ff6a1a', 1.2); } }
      if (m.p === 2 && m.t >= 2) for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; ctx.save(); ctx.rotate(an); polyPath(ctx, [[18, -2.2], [m.t >= 5 ? 27 : 24, 0], [18, 2.2]]); paint(ctx, m.t >= 5 ? '#e5e7eb' : '#9ca3af', 1.2); ctx.restore(); }   // ježčí hradba
      const stone = m.p === 0 && m.t >= 4 ? '#5b4636' : m.p === 1 && m.t >= 5 ? '#c9b26a' : '#8f8a82';
      regPoly(ctx, 0, 0, 20, 8, PI / 8); paint(ctx, stone, 2.2);
      regPoly(ctx, 0, 0, 15.5, 8, PI / 8); paint(ctx, shade(stone, -0.15), 1.4);
      for (let i = 0; i < 8; i++) { const an = PI / 8 + i * TAU / 8; rivet(ctx, Math.cos(an) * 17.8, Math.sin(an) * 17.8, 1.2, m.p === 1 && m.t >= 5 ? '#fde047' : '#9aa2ab'); }
      if (a >= 1) { circlePath(ctx, -13, 11, 3.2); paint(ctx, '#6b7280', 1.1); circlePath(ctx, -14, 10, 1); fillA(ctx, '#fff', 0.6); }   // olejnička
      if (m.p === 2 && m.t >= 4) for (const [x, y, r] of [[13, 12, 4.5], [-13, -12, 3.6]]) { H.circlePath(ctx, x, y, r); paint(ctx, '#b8860b', 1.2); for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; line(ctx, x + Math.cos(an) * r, y + Math.sin(an) * r, x + Math.cos(an) * (r + 1.6), y + Math.sin(an) * (r + 1.6)); strokeA(ctx, OUT, 2, 1); } }   // ozubená kola hodinového stroje
      gloss(ctx, -7, -10, 6, 2.2, -0.6, 0.18);
    },
    turret: function (ctx, up, s) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up);
      if (s.buffed) buffAura(ctx, 18);
      const n = 8 + (c >= 1 ? 2 : 0) + (c >= 3 ? 2 : 0) + (c >= 5 ? 4 : 0), fire = a >= 2, blade = b >= 3;
      for (let i = 0; i < n; i++) {   // trysky po obvodu
        const an = i / n * TAU;
        ctx.save(); ctx.rotate(an);
        if (blade) { ctx.beginPath(); ctx.moveTo(8, -2.5); ctx.quadraticCurveTo(15, -3.5, 18, 0); ctx.quadraticCurveTo(14, 1, 8, 2.5); ctx.closePath(); paint(ctx, m.p === 1 && m.t >= 5 ? '#f5c518' : '#e5e7eb', 1.2); }
        else { roundRect(ctx, 7, -2.2, 9, 4.4, 1.2); paint(ctx, fire ? '#7c2d12' : '#57534e', 1.2); circlePath(ctx, 16, 0, 1.7); paint(ctx, fire ? '#fb923c' : '#d6d3d1', 0.9); if (fire) glow(ctx, 17, 0, 3.5, '#fb923c', 0.8); }
        ctx.restore();
      }
      if (m.p === 0 && m.t >= 3) for (let i = 0; i < 4; i++) { ctx.save(); ctx.rotate(i * PI / 2 + PI / 4); ctx.translate(15, 0); flame3(ctx, 7, 3.2); ctx.restore(); }   // chrliče plamenů
      // ozubený náboj uprostřed
      ctx.beginPath(); const T = 10; for (let i = 0; i < T * 2; i++) ctx.arc(0, 0, i % 2 ? 7.2 : 9, i / (T * 2) * TAU, (i + 1) / (T * 2) * TAU); ctx.closePath();
      paint(ctx, m.p === 1 && m.t >= 5 ? '#e2b23a' : '#78716c', 1.6);
      circlePath(ctx, 0, 0, 5.6); paint(ctx, m.p === 0 && m.t >= 5 ? '#b91c1c' : m.p === 0 && m.t >= 4 ? '#ea580c' : '#a8a29e', 1.4);
      if (m.p === 0 && m.t >= 4) { glow(ctx, 0, 0, 9, '#fb923c', 0.9); circlePath(ctx, 0, 0, 3); ctx.fillStyle = '#fde047'; ctx.fill(); }
      else { circlePath(ctx, 0, 0, 2.2); paint(ctx, '#57534e', 1); }
      gloss(ctx, -2.5, -2.8, 2.2, 1.2, -0.5, 0.45);
    }
  };

  /* =========================== MRAZIVÝ MÁG =========================== */
  // P1 křehký led (runa, koruna jinovatky, král zimy), P2 aura (vánice), P3 střely (rampouchy, kopí, titán)
  TDS.drawers.mrazivy_mag = {
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up);
      softShadow(ctx, 0, 0, 20, 20);
      if (b >= 3) { circlePath(ctx, 0, 0, 26); fillA(ctx, '#e0f2fe', 0.35); circlePath(ctx, 0, 0, 26); strokeA(ctx, '#bae6fd', 1.4, 0.8); }   // polární aura
      stoneRing(ctx, 19.5, '#a5b4c4', 14, 21);
      circlePath(ctx, 0, 0, 14); paint(ctx, '#e0f2fe', 1.4);   // sněhová plocha
      for (let i = 0; i < 5; i++) { const an = i / 5 * TAU + 0.3; ellipsePath(ctx, Math.cos(an) * 9, Math.sin(an) * 9, 3, 1.6, an); fillA(ctx, '#fff', 0.8); }
      const R = makeRng(5);
      const nc = m.p === 1 && m.t >= 5 ? 6 : 3;
      for (let i = 0; i < nc; i++) {   // shluky ledových krystalů na okraji plošiny
        const an = i / nc * TAU + 0.6;
        for (let k = -1; k <= 1; k++) {
          const h = (k ? 3 : 4.5) + R() * 1.5 + (m.p === 1 && m.t >= 5 ? 1.5 : 0), a2 = an + k * 0.16;
          ctx.save(); ctx.translate(Math.cos(a2) * 16.5, Math.sin(a2) * 16.5); ctx.rotate(a2 + PI / 2 + k * 0.35);
          polyPath(ctx, [[-1.4, 1.2], [-1.1, -h], [0, -h - 1.6], [1.1, -h], [1.4, 1.2]]); paint(ctx, '#bae6fd', 1); polyPath(ctx, [[-1.1, 1.2], [-0.8, -h], [0, -h - 1.6], [0, 1.2]]); fillA(ctx, '#fff', 0.6);
          ctx.restore();
        }
      }
      if (a >= 3) rune(ctx, -9, 8, 6, '#93c5fd', 77);
      if (m.p === 1 && m.t >= 4) for (let i = 0; i < 3; i++) { const an = i * 2.1; ellipsePath(ctx, Math.cos(an) * 20, Math.sin(an) * 20, 6, 3.4, an); paint(ctx, '#cbd5e1', 1.1); }   // mraky vánice
    },
    turret: function (ctx, up, s) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), f = s.firing || 0;
      if (s.buffed) buffAura(ctx, 15);
      ctx.scale(1.3, 1.3);   // postava vyplní podstavec
      const titan = m.p === 2 && m.t >= 5, king = m.p === 0 && m.t >= 5;
      const robe = king ? '#e0f2fe' : m.p === 0 && m.t >= 4 ? '#1e3a8a' : titan ? '#7dd3fc' : '#0ea5e9';
      if (titan) {   // ledový titán: mohutná postava z ledových bloků
        for (const sd of [-1, 1]) { ellipsePath(ctx, 3, sd * 9, 5, 3.6, 0); paint(ctx, '#bae6fd', 1.5); polyPath(ctx, [[6, sd * 10.5], [11, sd * 9], [7, sd * 7]]); paint(ctx, '#e0f2fe', 1); }
        regPoly(ctx, -1, 0, 9.5, 6, PI / 6); paint(ctx, '#7dd3fc', 2); regPoly(ctx, -1, 0, 6, 6, PI / 6); fillA(ctx, '#e0f2fe', 0.7);
        circlePath(ctx, 3, 0, 4.6); paint(ctx, '#bae6fd', 1.4); for (const sd of [-1, 1]) { circlePath(ctx, 5.5, sd * 1.6, 0.9); ctx.fillStyle = '#1d4ed8'; ctx.fill(); }
        glow(ctx, -1, 0, 8, '#e0f2fe', 0.5);
        return;
      }
      // plášť a postava s holí
      ctx.beginPath(); ctx.moveTo(-1, -6.5); ctx.quadraticCurveTo(-11, -8, -12.5, 0); ctx.quadraticCurveTo(-11, 8, -1, 6.5); ctx.closePath(); paint(ctx, shade(robe, -0.2), 1.5);
      arm(ctx, -0.5, -5.5, 6, -4.5, robe);
      const spear = m.p === 2 && m.t >= 4;
      line(ctx, -6, 6.5, spear ? 17 : 12, 5); strokeOutlined(ctx, 1.6, spear ? '#bae6fd' : '#7c4a1e');   // hůl / kopí severu
      if (spear) { polyPath(ctx, [[22, 4.6], [16.5, 2.6], [17, 5], [16.5, 7.2]]); paint(ctx, '#e0f2fe', 1.2); glow(ctx, 19, 4.8, 6, '#bae6fd', 0.8); }
      else { glow(ctx, 13, 5, 5 + f * 4, '#bae6fd', 0.8); regPoly(ctx, 13, 5, 3.2, 6, 0); paint(ctx, a >= 1 ? '#e0f2fe' : '#bae6fd', 1.1); circlePath(ctx, 12.3, 4.3, 0.9); ctx.fillStyle = '#fff'; ctx.fill(); }
      arm(ctx, -0.5, 5.5, 6, 6, robe);
      figure(ctx, robe, '#f1c08f', { rx: 5.6, ry: 7.2, hr: 3.6, trim: '#e0f2fe' });
      // špičatý klobouk / koruna
      if (m.p === 0 && m.t >= 4) { regPoly(ctx, 0.5, 0, 5.2, 8, 0); paint(ctx, king ? '#e0f2fe' : '#bae6fd', 1.3); starPath(ctx, 0.5, 0, 6.5, 3.6, 8, 0); paint(ctx, king ? '#bae6fd' : '#93c5fd', 1); circlePath(ctx, 0.5, 0, 2); paint(ctx, '#60a5fa', 0.9); if (king) { ellipsePath(ctx, 4.5, 0, 2.6, 3.2); paint(ctx, '#f8fafc', 1); } }   // ledová koruna (a vous krále)
      else { ellipsePath(ctx, -0.2, 0, 6.6, 6.2); paint(ctx, robe, 1.5); circlePath(ctx, -1, 0, 3.6); paint(ctx, shade(robe, 0.15), 1.1); circlePath(ctx, -2.2, 0, 1.6); paint(ctx, shade(robe, 0.3), 0.9); starPath(ctx, 3, -3.6, 1.4, 0.6, 6, 0); ctx.fillStyle = '#fff'; ctx.fill(); }
      if (c >= 3 && !spear) for (let i = 0; i < 3; i++) { const an = -0.6 + i * 0.6; ctx.save(); ctx.translate(Math.cos(an) * 12 + 2, Math.sin(an) * 12); ctx.rotate(an); polyPath(ctx, [[5, 0], [-2, -1.6], [-3, 0], [-2, 1.6]]); paint(ctx, '#e0f2fe', 0.9); ctx.restore(); }   // rampouchy připravené k hodu
    }
  };

  /* =========================== ORLÍ OSTROSTŘELEC =========================== */
  // P1 síla (arkebuza, popravčí), P2 podpora (kukátko, zásilky, garda), P3 rychlost (dvojhlavň, buben, varhany)
  TDS.drawers.orli_ostrostrelec = {
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up);
      softShadow(ctx, 0, 0, 18, 18);
      const wood = m.p === 1 && m.t >= 5 ? '#7f1d1d' : '#8b5a2b';
      roundRect(ctx, -17, -17, 34, 34, 4); paint(ctx, '#9a9a92', 2.2);   // kamenná věžička
      ctx.save(); roundRect(ctx, -17, -17, 34, 34, 4); ctx.clip(); for (let i = -17; i < 17; i += 6) { line(ctx, i, -17, i, -13); line(ctx, i + 3, 13, i + 3, 17); line(ctx, -17, i, -13, i); line(ctx, 13, i + 3, 17, i + 3); } strokeA(ctx, '#4b4b48', 1, 0.7); ctx.restore();
      roundRect(ctx, -13, -13, 26, 26, 2); paint(ctx, wood, 1.6);
      ctx.save(); roundRect(ctx, -13, -13, 26, 26, 2); ctx.clip(); for (let x = -13; x < 13; x += 3.7) { line(ctx, x, -13, x, 13); strokeA(ctx, shade(wood, -0.4), 0.9, 0.8); } ctx.restore();
      for (const [x, y] of [[-15, -15], [15, -15], [-15, 15], [15, 15]]) { roundRect(ctx, x - 3, y - 3, 6, 6, 1); paint(ctx, '#b4b4ac', 1.4); }   // cimbuří v rozích
      if (a >= 2) { for (let i = 0; i < 3; i++) { circlePath(ctx, -9 + i * 2.2, 9.5, 1.1); paint(ctx, a >= 2 ? '#e5e7eb' : '#71717a', 0.7); } }   // stříbrné kule
      if (m.p === 1 && m.t >= 4) { H.crate(ctx, 9, 9, 3.6, '#b45309'); regPoly(ctx, 9, 9, 1.6, 5, 0); paint(ctx, '#fde047', 0.7); }   // královská zásilka
      if (b >= 1) { ellipsePath(ctx, -9, -9, 2.6, 1.6, 0.7); paint(ctx, '#3f3f46', 1); circlePath(ctx, -8, -8, 0.9); fillA(ctx, '#93c5fd', 0.9); }   // kukátko
      if (m.p === 2 && m.t >= 4) for (let i = 0; i < 4; i++) { roundRect(ctx, 6, -12 + i * 2.4, 6, 1.6, 0.6); paint(ctx, '#57534e', 0.7); }   // náboje pro varhany
      gloss(ctx, -8, -11, 7, 2, -0.5, 0.15);
    },
    turret: function (ctx, up, s) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), f = s.firing || 0;
      if (s.buffed) buffAura(ctx, 15);
      ctx.scale(1.3, 1.3);   // postava vyplní podstavec
      const coat = m.p === 1 && m.t >= 5 ? '#b91c1c' : m.p === 0 && m.t >= 5 ? '#1f2937' : '#a16207';
      const gold = m.t >= 5, L = 16 + (a >= 3 ? 4 : 0) + (m.p === 0 && m.t >= 5 ? 3 : 0), rec = f * 2.5;
      arm(ctx, -0.5, -5.5, 7 - rec, -1.5, coat); arm(ctx, -0.5, 5.5, 2 - rec, 2.2, coat);
      ctx.save(); ctx.translate(-rec, 0);
      if (m.p === 2 && m.t >= 4) {   // hradní varhany: řada hlavní
        roundRect(ctx, 0, -6, 7, 12, 1.5); paint(ctx, '#6b4320', 1.3);
        for (let i = 0; i < (m.t >= 5 ? 5 : 4); i++) { const y = -4.5 + i * (m.t >= 5 ? 2.25 : 3); roundRect(ctx, 6, y - 1, L - 3, 2, 0.8); paint(ctx, gold ? '#e2b23a' : '#4b5563', 1); }
      } else {
        roundRect(ctx, -2, -2.2, 10, 4.4, 1.5); paint(ctx, '#6b4320', 1.3);   // pažba
        const barrels = c >= 2 ? 2 : 1;
        for (let i = 0; i < barrels; i++) { const y = barrels === 2 ? (i ? 1.3 : -1.3) : 0; roundRect(ctx, 6, y - 1.1, L - 4, 2.2, 0.9); paint(ctx, gold ? '#e2b23a' : a >= 3 ? '#374151' : '#4b5563', 1.1); }
        if (c >= 3) { circlePath(ctx, 7, 0, 3.4); paint(ctx, '#57534e', 1.2); for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; circlePath(ctx, 7 + Math.cos(an) * 2, Math.sin(an) * 2, 0.6); ctx.fillStyle = OUT; ctx.fill(); } }   // opakovací buben
        if (b >= 1) { roundRect(ctx, 8, -4.2, 6, 2, 0.8); paint(ctx, '#1f2937', 1); circlePath(ctx, 14, -3.2, 1.1); fillA(ctx, '#93c5fd', 0.9); }   // noční kukátko
      }
      if (f > 0) { glow(ctx, L + 4, 0, 6 + f * 4, '#fde047', f); starPath(ctx, L + 4, 0, 4 + f * 3, 1.6, 6, 0); fillA(ctx, '#fff7c2', f); }
      ctx.restore();
      figure(ctx, coat, '#f1c08f', { rx: 5.6, ry: 7.4, hr: 3.8, trim: gold ? '#fde047' : null });
      // třírohý klobouk s orlím perem
      polyPath(ctx, [[4.2, 0], [-3, -5.4], [-1.2, 0], [-3, 5.4]]); paint(ctx, m.p === 1 && m.t >= 5 ? '#111827' : '#3f2a14', 1.4);
      circlePath(ctx, -0.6, 0, 3); paint(ctx, m.p === 1 && m.t >= 5 ? '#1f2937' : '#57381c', 1.1);
      if (gold) { line(ctx, -3, -5.4, 4.2, 0); line(ctx, 4.2, 0, -3, 5.4); strokeA(ctx, '#fde047', 1, 1); }
      ctx.save(); ctx.translate(-1.5, -2.5); ctx.rotate(-2.5); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, -1.8, 8, 0); ctx.quadraticCurveTo(4, 1.8, 0, 0); ctx.closePath(); paint(ctx, '#f5f5f4', 0.9); ctx.restore();
    }
  };

  /* =========================== OBLÉHACÍ KATAPULT =========================== */
  // s.cock 0–1: rameno natažené (1) / právě vystřelilo (0). P1 větší soudky (titán), P2 rumpál + harpuny, P3 delší rameno + koberec
  TDS.drawers.oblehaci_katapult = {
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up);
      softShadow(ctx, 0, 0, 23, 21);
      const wood = m.p === 0 && m.t >= 5 ? '#4a2c17' : m.p === 1 && m.t >= 5 ? '#3f1d1d' : '#8b5a2b';
      circlePath(ctx, 0, 0, 22); paint(ctx, '#7c6a52', 2);   // udusaná hlína
      ctx.save(); circlePath(ctx, 0, 0, 22); ctx.clip(); for (let i = 0; i < 9; i++) { const an = i * 0.7; circlePath(ctx, Math.cos(an) * 15, Math.sin(an * 1.3) * 15, 1.4); fillA(ctx, '#5b4a36', 0.8); } ctx.restore();
      // kola
      for (const [x, y] of [[-12, -15], [12, -15], [-12, 15], [12, 15]]) {
        roundRect(ctx, x - 5, y - 2.4, 10, 4.8, 1.8); paint(ctx, '#3f2a14', 1.4);
        for (let k = -1; k <= 1; k++) { line(ctx, x + k * 3, y - 2.2, x + k * 3, y + 2.2); strokeA(ctx, '#9ca3af', 1, 0.9); }
      }
      roundRect(ctx, -16, -12, 32, 24, 2.5); paint(ctx, wood, 1.8);   // rám
      ctx.save(); roundRect(ctx, -16, -12, 32, 24, 2.5); ctx.clip(); for (let y = -12; y < 12; y += 4) { line(ctx, -16, y, 16, y); strokeA(ctx, shade(wood, -0.4), 0.9, 0.8); } ctx.restore();
      for (const [x, y] of [[-14, -10], [14, -10], [-14, 10], [14, 10]]) rivet(ctx, x, y, 1.2, m.t >= 5 ? '#f5c518' : '#9aa2ab');
      if (b >= 1) { circlePath(ctx, -12, 0, 4); paint(ctx, '#6b4320', 1.3); for (let i = 0; i < 4; i++) { const an = i * PI / 4; line(ctx, -12 + Math.cos(an) * 5.5, Math.sin(an) * 5.5, -12 - Math.cos(an) * 5.5, -Math.sin(an) * 5.5); strokeOutlined(ctx, 0.9, '#a06a3a'); } }   // rumpál
      // munice na rámu
      if (m.p === 2 && m.t >= 2) for (let i = 0; i < 4; i++) H.circlePath(ctx, 11 - (i % 2) * 3, -6 + i * 3.4, 1.8), paint(ctx, '#78716c', 0.9);
      if (a >= 1) for (let i = 0; i < (a >= 3 ? 3 : 2); i++) { ellipsePath(ctx, 10, 3 + i * 4, 3.2, 2.4); paint(ctx, '#92400e', 1); line(ctx, 8.2, 3 + i * 4, 11.8, 3 + i * 4); strokeA(ctx, '#9ca3af', 0.8, 1); }
      if (m.p === 1 && m.t >= 3) for (let i = 0; i < 2; i++) { line(ctx, -6, 8 + i * 2, 6, 8 + i * 2); strokeOutlined(ctx, 1.1, '#4b5563'); polyPath(ctx, [[8.5, 8 + i * 2], [6, 6.6 + i * 2], [6, 9.4 + i * 2]]); paint(ctx, '#e5e7eb', 0.7); }   // harpuny
    },
    turret: function (ctx, up, s) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), cock = s.cock == null ? 1 : s.cock;
      if (s.buffed) buffAura(ctx, 19);
      const L = 17 + (c >= 1 ? 3 : 0) + (m.p === 2 && m.t >= 5 ? 2 : 0), gold = m.t >= 5;
      // vzpěry
      for (const sd of [-1, 1]) { line(ctx, -4, sd * 7, 3, sd * 4); strokeOutlined(ctx, 2.2, '#6b4320'); }
      roundRect(ctx, -2, -7.5, 4, 15, 1.2); paint(ctx, '#4b2e14', 1.3); rivet(ctx, 0, -6, 1, '#9aa2ab'); rivet(ctx, 0, 6, 1, '#9aa2ab');
      // rameno: natažené leží dozadu, po výstřelu se zvedne dopředu (zkrácení = pohled shora)
      let tip = L * (1 - 2 * cock);   // natažené (cock 1) leží dozadu, po výstřelu (0) je vymrštěné dopředu, mezi tím se zvedá
      if (Math.abs(tip) < 5) tip = tip < 0 ? -5 : 5;
      line(ctx, 0, 0, tip, 0); strokeOutlined(ctx, 2.8, m.p === 0 && m.t >= 3 ? '#57534e' : '#8b5a2b');
      if (m.p === 0 && m.t >= 3) for (let i = 1; i < 4; i++) { const x = tip * i / 4; circlePath(ctx, x, 0, 1); ctx.fillStyle = '#d1d5db'; ctx.fill(); }   // železné kování
      const nb = m.p === 2 && m.t >= 5 ? 3 : 1;
      for (let i = 0; i < nb; i++) {   // lžíce s nábojem
        const y = (i - (nb - 1) / 2) * 6.5;
        ctx.save(); ctx.translate(tip, y);
        circlePath(ctx, 0, 0, 4.6 + (a >= 1 ? 0.8 : 0)); paint(ctx, '#6b4320', 1.3);
        if (cock > 0.5) {
          if (m.p === 1 && m.t >= 3) { line(ctx, -3, 0, 4, 0); strokeOutlined(ctx, 1.3, '#4b5563'); polyPath(ctx, [[6.5, 0], [3.5, -2], [3.5, 2]]); paint(ctx, '#e5e7eb', 0.8); }
          else if (m.p === 0 && m.t >= 5) { circlePath(ctx, 0, 0, 4.4); paint(ctx, '#57534e', 1.3); circlePath(ctx, -1.3, -1.3, 1.3); fillA(ctx, '#fff', 0.35); }   // balvan titánů
          else { ellipsePath(ctx, 0, 0, 3.6 + a * 0.3, 3); paint(ctx, '#92400e', 1.1); line(ctx, -2.6, 0, 2.6, 0); strokeA(ctx, '#9ca3af', 0.8, 1); if (m.p === 1 && m.t >= 2) glow(ctx, 0, 0, 5, '#fb923c', 0.8); }
        }
        ctx.restore();
      }
      if (gold) { circlePath(ctx, 0, 0, 2.4); paint(ctx, '#f5c518', 1); }
    }
  };

  /* =========================== ŘÍČNÍ GALÉRA =========================== */
  // P1 hlídka (koš, holub, maják, svatyně, archa), P2 zbraně (harpuny, oheň, děla), P3 vesla a paluby (admirál)
  TDS.drawers.ricni_galera = {
    base: function (ctx, up) {   // vlnky a brázda kolem lodi
      softShadow(ctx, 0, 0, 16, 10);
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(0, 0, 22 + i * 3, 13 + i * 2.5, 0, PI * 0.15, PI * 0.85); strokeA(ctx, '#e0f2fe', 1.5, 0.55 - i * 0.15); ctx.beginPath(); ctx.ellipse(0, 0, 22 + i * 3, 13 + i * 2.5, 0, PI * 1.15, PI * 1.85); strokeA(ctx, '#e0f2fe', 1.5, 0.55 - i * 0.15); }
      void up;
    },
    turret: function (ctx, up, s) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), f = s.firing || 0;
      if (s.buffed) buffAura(ctx, 20);
      const hull = m.p === 1 && m.t >= 5 ? '#7f1d1d' : m.p === 2 && m.t >= 5 ? '#1e3a8a' : '#8b5a2b', gold = m.t >= 5;
      // vesla
      const no = c >= 1 ? 4 : 3;
      for (const sd of [-1, 1]) for (let i = 0; i < no; i++) { const x = -9 + i * (16 / (no - 1)); line(ctx, x, sd * 6, x - 3, sd * 13); strokeOutlined(ctx, 1.2, '#a06a3a'); ellipsePath(ctx, x - 3.2, sd * 13.5, 1.6, 2.6, 0.3); paint(ctx, '#a06a3a', 0.8); }
      // trup: špičatá příď k +x
      ctx.beginPath(); ctx.moveTo(19, 0); ctx.quadraticCurveTo(12, -8, -2, -8); ctx.lineTo(-14, -6.5); ctx.quadraticCurveTo(-17, 0, -14, 6.5); ctx.lineTo(-2, 8); ctx.quadraticCurveTo(12, 8, 19, 0); ctx.closePath(); paint(ctx, hull, 2);
      ctx.beginPath(); ctx.moveTo(15.5, 0); ctx.quadraticCurveTo(10, -5.6, -2, -5.6); ctx.lineTo(-12, -4.6); ctx.quadraticCurveTo(-14, 0, -12, 4.6); ctx.lineTo(-2, 5.6); ctx.quadraticCurveTo(10, 5.6, 15.5, 0); ctx.closePath(); paint(ctx, '#c08a52', 1.2);   // paluba
      ctx.save(); ctx.clip(); for (let x = -14; x < 16; x += 3) { line(ctx, x, -6, x, 6); strokeA(ctx, '#7a4a22', 0.7, 0.7); } ctx.restore();
      if (gold) { ctx.beginPath(); ctx.moveTo(19, 0); ctx.quadraticCurveTo(12, -8, -2, -8); ctx.lineTo(-14, -6.5); strokeA(ctx, '#f5c518', 1.2, 1); ctx.beginPath(); ctx.moveTo(19, 0); ctx.quadraticCurveTo(12, 8, -2, 8); ctx.lineTo(-14, 6.5); strokeA(ctx, '#f5c518', 1.2, 1); }
      if (c >= 3) { roundRect(ctx, -11, -3.6, 9, 7.2, 1.5); paint(ctx, shade(hull, 0.15), 1.3); roundRect(ctx, -9.5, -2.2, 6, 4.4, 1); paint(ctx, shade(hull, 0.3), 1); }   // vyšší paluby
      // zbraně na přídi
      if (b >= 1) { ctx.save(); ctx.translate(12 - f * 1.5, 0); roundRect(ctx, -3, -1.6, 8, 3.2, 1); paint(ctx, '#4b5563', 1.1); if (f < 0.5) { line(ctx, 3, 0, 9, 0); strokeOutlined(ctx, 0.9, '#9ca3af'); polyPath(ctx, [[11, 0], [8, -1.8], [8, 1.8]]); paint(ctx, '#e5e7eb', 0.7); } ctx.restore(); }
      if (b >= 2) for (const sd of [-1, 1]) { circlePath(ctx, 6, sd * 4, 1.8); paint(ctx, '#b45309', 0.9); glow(ctx, 6, sd * 4, 3, '#fb923c', 0.7); }   // hrnce řeckého ohně
      if (b >= 3) for (const sd of [-1, 1]) for (let i = 0; i < (b >= 4 ? 3 : 2); i++) { const x = -6 + i * 5; ctx.save(); ctx.translate(x, sd * 6.5); ctx.rotate(sd * PI / 2); roundRect(ctx, -1.4, -1.6, 5, 3.2, 1); paint(ctx, '#27272a', 1); ctx.restore(); }   // děla na bocích
      // stěžeň s plachtou (shora: vypouklá plachta napříč)
      const sail = m.p === 1 && m.t >= 5 ? '#b91c1c' : m.p === 2 && m.t >= 5 ? '#1d4ed8' : '#f5f5f4';
      ctx.beginPath(); ctx.moveTo(-1, -10); ctx.quadraticCurveTo(4.5, 0, -1, 10); ctx.lineTo(-3, 10); ctx.quadraticCurveTo(1.5, 0, -3, -10); ctx.closePath(); paint(ctx, sail, 1.4);
      if (m.p === 1 && m.t >= 5 || m.p === 2 && m.t >= 5) { circlePath(ctx, 0.2, 0, 2.2); paint(ctx, '#f5c518', 0.9); }
      line(ctx, -2, -10.5, -2, 10.5); strokeOutlined(ctx, 1, '#6b4320');
      circlePath(ctx, -2, 0, a >= 1 ? 2.6 : 1.6); paint(ctx, '#6b4320', 1.1);   // stěžeň / strážní koš
      if (a >= 2) { ellipsePath(ctx, -6, -3, 1.6, 1.1, 0.5); paint(ctx, '#f8fafc', 0.8); }   // holub
      if (a >= 3) { glow(ctx, 9, 0, 6, '#fde68a', 0.9); circlePath(ctx, 9, 0, 2.4); paint(ctx, '#fde047', 1); }   // maják pravdy
      if (a >= 4) { circlePath(ctx, -8, 0, 3.4); paint(ctx, '#f5c518', 1.2); starPath(ctx, -8, 0, 5, 3.4, 8, 0); strokeA(ctx, '#fde68a', 1, 1); }   // sluneční svatyně
      if (a >= 5) { roundRect(ctx, -12, -4.5, 8, 9, 2); paint(ctx, '#e2b23a', 1.3); for (let i = 0; i < 2; i++) { line(ctx, -11, -2 + i * 4, -5, -2 + i * 4); strokeA(ctx, '#92400e', 0.8, 1); } }   // archa vědění
      if (m.p === 2 && m.t >= 5) pennant(ctx, -2, -10, -2.6, 9, '#1d4ed8', '#fde047', 1);   // admirálská vlajka
    }
  };
})();

})();
/* ═══ td-super-c.js ═══ */
(function () {
/* td-super-c.js — Super grafika (td_gfx '2'): věže Arkánní čaroděj, Královský alchymista, Strážní hláska a Zlatý důl.
 * Registruje do window.TDSS.drawers[id] = { base, turret }; pomůcky z TDSS._h (td-super-b.js).
 * Hláska a důl se nenatáčí (budovy). Styl: obrys #111, světlo shora zleva, bez rozmazání. */
(function () {
  'use strict';
  const TDS = window.TDSS || (window.TDSS = {});
  const H = TDS._h; if (!H) return;
  const { OUT, PI, TAU, makeRng, shade, lv, mainPath, circlePath, ellipsePath, polyPath, regPoly, starPath, roundRect, line, paint, fillA, strokeA, strokeOutlined, softShadow, gloss, glow, rivet, gem, flame3, puff, lightning, rune, pennant, buffAura, stoneRing, woodDisc, figure, arm, crate } = H;

  function bottle(ctx, x, y, s, col) {
    circlePath(ctx, x, y + s * 0.3, s); paint(ctx, col, 1.1);
    ctx.beginPath(); ctx.rect(x - s * 0.35, y - s * 1.2, s * 0.7, s * 0.9); paint(ctx, '#e5e7eb', 0.9);
    circlePath(ctx, x - s * 0.35, y, s * 0.3); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
  }
  function skull(ctx, x, y, s) {
    circlePath(ctx, x, y, s); paint(ctx, '#f5f5f4', 1);
    for (const sd of [-1, 1]) { circlePath(ctx, x + s * 0.2, y + sd * s * 0.38, s * 0.26); ctx.fillStyle = OUT; ctx.fill(); }
  }
  function book(ctx, x, y, a, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    roundRect(ctx, -4, -3, 8, 6, 1); paint(ctx, col, 1.1); roundRect(ctx, -3.3, -2.4, 6.6, 4.8, 0.6); ctx.fillStyle = '#fffbeb'; ctx.fill(); line(ctx, 0, -2.4, 0, 2.4); strokeA(ctx, OUT, 0.8, 1);
    ctx.restore();
  }
  function coinPile(ctx, x, y, n, R) {
    for (let i = 0; i < n; i++) { const a = R() * TAU, d = R() * 4; ellipsePath(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, 2.2, 1.6); paint(ctx, '#f5c518', 0.8); }
    starPath(ctx, x - 1, y - 2, 2, 0.8, 4, 0); ctx.fillStyle = '#fffbe0'; ctx.fill();
  }

  /* =========================== ARKÁNNÍ ČARODĚJ =========================== */
  // P1 arkána (hrot, knihy, arcimág), P2 oheň (fénix), P3 jasnozřivost → nekromant, král nemrtvých
  TDS.drawers.arkanni_carodej = {
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), necro = m.p === 2 && m.t >= 4;
      softShadow(ctx, 0, 0, 20, 20);
      if (m.p === 0 && m.t >= 5) { circlePath(ctx, 0, 0, 25); fillA(ctx, '#a78bfa', 0.25); circlePath(ctx, 0, 0, 25); strokeA(ctx, '#ddd6fe', 1.4, 0.8); }
      if (m.p === 1 && m.t >= 2) for (let i = 0; i < 6; i++) { ctx.save(); ctx.rotate(i / 6 * TAU + 0.3); ctx.translate(21, 0); ctx.rotate(PI); flame3(ctx, 7, 3); ctx.restore(); }   // ohnivá stěna
      stoneRing(ctx, 19.5, necro ? '#4b5563' : '#8b8fa3', 14, 31);
      circlePath(ctx, 0, 0, 14); paint(ctx, necro ? '#1f2a24' : '#3b2a6b', 1.4);
      ctx.save(); ctx.rotate(0.3); circlePath(ctx, 0, 0, 11); strokeA(ctx, necro ? '#4ade80' : '#c4b5fd', 1, 0.7);
      for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; rune(ctx, Math.cos(an) * 11, Math.sin(an) * 11, 3.6, necro ? '#86efac' : '#c4b5fd', 50 + i); }
      ctx.restore();
      if (b >= 1) { circlePath(ctx, 12, 12, 3.6); paint(ctx, '#57534e', 1.1); ctx.save(); ctx.translate(12, 11); ctx.rotate(-PI / 2); flame3(ctx, 6, 2.6); ctx.restore(); }   // ohnivá mísa
      if (c >= 1 && !necro) { circlePath(ctx, -12, 12, 3.4); paint(ctx, '#bfdbfe', 1.1); circlePath(ctx, -13, 11, 1.2); fillA(ctx, '#fff', 0.8); glow(ctx, -12, 12, 5, '#93c5fd', 0.6); }   // křišťálová koule
      if (necro) { for (const [x, y] of [[-13, 11], [13, -11], [-13, -11]]) skull(ctx, x, y, 2.6); if (m.t >= 5) for (let i = 0; i < 4; i++) { const an = i * PI / 2 + PI / 4; glow(ctx, Math.cos(an) * 17, Math.sin(an) * 17, 4, '#4ade80', 0.9); } }
      if (m.p === 0 && m.t >= 4) { book(ctx, -12, -12, 0.4, '#5b21b6'); book(ctx, 12, -12, -0.4, '#1e3a8a'); }
    },
    turret: function (ctx, up, s) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), f = s.firing || 0;
      if (s.buffed) buffAura(ctx, 15);
      ctx.scale(1.3, 1.3);
      const necro = m.p === 2 && m.t >= 4, phoenix = m.p === 1 && m.t >= 4, arch = m.p === 0 && m.t >= 5;
      const robe = necro ? '#14532d' : phoenix ? '#c2410c' : arch ? '#4c1d95' : '#6d28d9', trim = arch || m.t >= 5 ? '#f5c518' : '#c4b5fd';
      if (phoenix) for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-2, sd * 4); ctx.quadraticCurveTo(-9, sd * 15, -14, sd * 9); ctx.quadraticCurveTo(-9, sd * 7, -6, sd * 3); ctx.closePath(); paint(ctx, '#f97316', 1.2); ctx.beginPath(); ctx.moveTo(-3, sd * 4.5); ctx.quadraticCurveTo(-8, sd * 11, -11, sd * 8.5); strokeA(ctx, '#fde047', 1.2, 1); }   // ohnivá křídla
      ctx.beginPath(); ctx.moveTo(-1, -6.5); ctx.quadraticCurveTo(-11, -8, -12.5, 0); ctx.quadraticCurveTo(-11, 8, -1, 6.5); ctx.closePath(); paint(ctx, shade(robe, -0.2), 1.5);
      arm(ctx, -0.5, -5.5, 6.5, -4.6, robe);
      // hůl s koulí: barva podle cesty
      const orb = necro ? '#4ade80' : m.p === 1 && m.t >= 1 ? '#fb923c' : m.p === 2 && m.t >= 1 ? '#93c5fd' : '#c084fc';
      line(ctx, -6, 6.5, 12, 5); strokeOutlined(ctx, 1.6, necro ? '#3f3f46' : '#7c4a1e');
      if (m.p === 1 && m.t >= 3) { polyPath(ctx, [[12, 3], [16, 4], [17.5, 5], [16, 6], [12, 7]]); paint(ctx, '#b91c1c', 1); }   // dračí hlava na holi
      glow(ctx, 13, 5, 5 + f * 4, orb, 0.9); circlePath(ctx, 13, 5, 2.8); paint(ctx, orb, 1.1); circlePath(ctx, 12.3, 4.3, 0.9); ctx.fillStyle = '#fff'; ctx.fill();
      if (necro && m.t >= 5) skull(ctx, 13, 5, 2.2);
      arm(ctx, -0.5, 5.5, 6, 6, robe);
      if (a >= 3 && m.p === 0) { glow(ctx, 9, -5, 4, '#c4b5fd', 0.8); polyPath(ctx, [[12, -5], [8, -6.6], [7, -5], [8, -3.4]]); paint(ctx, '#ddd6fe', 0.9); }   // arkánní hrot v dlani
      figure(ctx, robe, '#f1c08f', { rx: 5.6, ry: 7.2, hr: 3.6, trim });
      ellipsePath(ctx, 4.2, 0, 2.4, 2.8); paint(ctx, necro ? '#a3a3a3' : '#e5e7eb', 0.9);   // vous
      // klobouk: arcimág s hvězdnou korunou, nekromant s kápí a kostěnou korunou
      if (necro) {
        ellipsePath(ctx, -0.3, 0, 5.8, 5.4); paint(ctx, '#052e16', 1.4);
        if (m.t >= 5) for (let i = 0; i < 5; i++) { const an = PI * 0.6 + i * PI * 0.2; polyPath(ctx, [[-0.3 + Math.cos(an) * 4.5, Math.sin(an) * 4.5], [-0.3 + Math.cos(an) * 7.5, Math.sin(an) * 7.5], [-0.3 + Math.cos(an + 0.2) * 4.5, Math.sin(an + 0.2) * 4.5]]); paint(ctx, '#f5f5f4', 0.8); }
      } else {
        ellipsePath(ctx, -0.2, 0, 6.6, 6.2); paint(ctx, robe, 1.5);
        circlePath(ctx, -1, 0, 3.6); paint(ctx, shade(robe, 0.15), 1.1); circlePath(ctx, -2.2, 0, 1.6); paint(ctx, shade(robe, 0.3), 0.9);
        for (const [x, y] of [[3, -3.6], [2, 4], [-4.5, 3.5]]) { starPath(ctx, x, y, 1.3, 0.5, 5, 0.3); ctx.fillStyle = trim; ctx.fill(); }
        if (arch) for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; starPath(ctx, -0.2 + Math.cos(an) * 8.5, Math.sin(an) * 8.5, 1.6, 0.6, 4, an); paint(ctx, '#fde047', 0.6); }
      }
    }
  };

  /* =========================== KRÁLOVSKÝ ALCHYMISTA =========================== */
  // P1 elixíry (kámen mudrců), P2 kyseliny a výbušniny (smečka), P3 transmutace zlata (zmenšování)
  TDS.drawers.kralovsky_alchymista = {
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), R = makeRng(41);
      softShadow(ctx, 0, 0, 19, 19);
      stoneRing(ctx, 19, '#9a9a92', 14, 41);
      woodDisc(ctx, 14, '#8b5a2b');
      // kotel
      const kot = m.p === 2 && m.t >= 4 ? '#f5c518' : '#3f3f46', brew = m.p === 1 ? '#84cc16' : m.p === 2 && m.t >= 3 ? '#fde047' : m.p === 0 && m.t >= 3 ? '#ef4444' : '#a3e635';
      circlePath(ctx, -9, 9, 6); paint(ctx, kot, 1.6); circlePath(ctx, -9, 9, 4.4); paint(ctx, brew, 1);
      for (let i = 0; i < 3; i++) { circlePath(ctx, -10 + i * 1.6, 8.4 + (i % 2), 0.9 + R() * 0.5); fillA(ctx, '#fff', 0.6); }
      // police s lahvičkami
      roundRect(ctx, 4, -15, 11, 4, 1); paint(ctx, '#6b4320', 1.1);
      const cols = m.p === 0 && m.t >= 3 ? ['#ef4444', '#f97316', '#ef4444'] : ['#a3e635', '#38bdf8', '#f472b6'];
      for (let i = 0; i < (a >= 1 ? 3 : 2); i++) bottle(ctx, 6 + i * 3.5, -13, 1.4 + (a >= 1 ? 0.3 : 0), cols[i]);
      if (b >= 2) for (const [x, y] of [[12, 10], [9, 13]]) { ellipsePath(ctx, x, y, 3, 2.4); paint(ctx, '#4d7c0f', 1.1); line(ctx, x - 2.4, y, x + 2.4, y); strokeA(ctx, '#d9f99d', 0.8, 1); }   // sudy s kyselinou
      if (b >= 3) { circlePath(ctx, 13, 3, 2.6); paint(ctx, '#1f2937', 1); starPath(ctx, 13, 0, 1.4, 0.6, 4, 0); ctx.fillStyle = '#fb923c'; ctx.fill(); }   // výbušná směs
      if (c >= 3) coinPile(ctx, -12, -8, 6, R);
      if (m.p === 0 && m.t >= 5) { regPoly(ctx, 0, -2, 4, 6, 0); paint(ctx, '#78716c', 1.2); gem(ctx, 0, -2, 2.6, '#dc2626'); }   // kámen mudrců
      if (m.p === 1 && m.t >= 5) for (const [x, y, a2] of [[16, -4, 0.3], [-16, -2, 2.8]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a2); ellipsePath(ctx, 0, 0, 4.5, 2.6); paint(ctx, '#57534e', 1.1); circlePath(ctx, 4, 0, 2); paint(ctx, '#57534e', 1); polyPath(ctx, [[3.5, -1.8], [4.5, -3.4], [5.2, -1.4]]); paint(ctx, '#57534e', 0.7); ctx.restore(); }   // probuzená smečka
    },
    turret: function (ctx, up, s) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), f = s.firing || 0;
      if (s.buffed) buffAura(ctx, 15);
      ctx.scale(1.3, 1.3);
      const coat = m.p === 2 && m.t >= 5 ? '#be185d' : m.p === 0 && m.t >= 5 ? '#7f1d1d' : '#65a30d', gold = m.t >= 5;
      arm(ctx, -0.5, -5.5, 5.5, -4.5, coat);
      // vrhaná baňka v pravé ruce
      const fl = m.p === 1 ? '#84cc16' : m.p === 2 && m.t >= 3 ? '#fde047' : m.p === 0 && m.t >= 3 ? '#ef4444' : '#a3e635';
      if (f < 0.5) bottle(ctx, 9.5, 6, 2.2 + (a >= 1 ? 0.5 : 0), fl);
      arm(ctx, -0.5, 5.5, 7, 6.5, coat);
      if (m.p === 2 && m.t >= 5) { line(ctx, 6, -4.5, 12, -6); strokeOutlined(ctx, 1.2, '#a16207'); circlePath(ctx, 13, -6.5, 2.4); paint(ctx, '#fbcfe8', 1); glow(ctx, 13, -6.5, 4, '#f472b6', 0.8); }   // zmenšovací lupa
      figure(ctx, coat, '#f1c08f', { rx: 5.6, ry: 7.4, hr: 3.8, trim: gold ? '#fde047' : '#ecfccb' });
      roundRect(ctx, -2, -4.4, 6.2, 8.8, 1.5); paint(ctx, '#f5f5f4', 1.1);   // zástěra
      circlePath(ctx, 0.6, 0, 3.6); paint(ctx, '#78350f', 1.2);   // vlasy
      for (const sd of [-1, 1]) { circlePath(ctx, 3.2, sd * 1.4, 1.4); paint(ctx, gold ? '#f5c518' : '#a3e635', 0.8); circlePath(ctx, 3, sd * 1.4 - 0.4, 0.5); ctx.fillStyle = '#fff'; ctx.fill(); }   // brýle
      line(ctx, 3.2, -2.8, 3.2, 2.8); strokeA(ctx, OUT, 0.8, 1);
    }
  };

  /* =========================== STRÁŽNÍ HLÁSKA (nenatáčí se) =========================== */
  // P1 vojsko (bubny, cvičiště, pevnost, citadela), P2 hlídka (světlomet, zbrojnice, domobrana), P3 správa (pokladnice, knihovna, akademie)
  TDS.drawers.strazni_hlaska = {
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), cit = m.p === 0 && m.t >= 4;
      softShadow(ctx, 0, 0, 25, 25);
      const stone = cit ? (m.t >= 5 ? '#d6d3d1' : '#a8b3c4') : '#9a9a92', S = 24;
      roundRect(ctx, -S, -S, S * 2, S * 2, 4); paint(ctx, stone, 2.4);
      ctx.save(); roundRect(ctx, -S, -S, S * 2, S * 2, 4); ctx.clip();
      for (let y = -S; y < S; y += 6) { line(ctx, -S, y, S, y); for (let x = -S + ((y / 6) & 1) * 4; x < S; x += 8) line(ctx, x, y, x, y + 6); }
      ctx.strokeStyle = shade(stone, -0.45); ctx.lineWidth = 0.8; ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.restore();
      for (let i = -2; i <= 2; i++) for (const [x, y] of [[i * 9, -S], [i * 9, S], [-S, i * 9], [S, i * 9]]) { roundRect(ctx, x - 3, y - 3, 6, 6, 1); paint(ctx, shade(stone, 0.12), 1.3); }   // cimbuří
      roundRect(ctx, -17, -17, 34, 34, 2); paint(ctx, '#a06a3a', 1.6);   // dřevěná podlaha
      ctx.save(); roundRect(ctx, -17, -17, 34, 34, 2); ctx.clip(); for (let x = -17; x < 17; x += 3.8) { line(ctx, x, -17, x, 17); strokeA(ctx, '#6b4320', 0.8, 0.8); } ctx.restore();
      if (cit) for (const [x, y] of [[-S, -S], [S, -S], [-S, S], [S, S]]) { circlePath(ctx, x, y, 6.5); paint(ctx, stone, 1.8); circlePath(ctx, x, y, 4.6); paint(ctx, m.t >= 5 ? '#f5c518' : '#1d4ed8', 1.4); if (m.t >= 5) gem(ctx, x, y, 1.6, '#3b82f6'); }   // věžičky citadely
      if (a >= 2) for (const [x, y] of [[-11, 11], [-6, 13]]) { circlePath(ctx, x, y, 2.8); paint(ctx, '#b91c1c', 1.1); circlePath(ctx, x, y, 2); paint(ctx, '#fef3c7', 0.7); }   // válečné bubny
      if (a >= 3 && !cit) for (const [x, y] of [[12, 12], [12, 5]]) { circlePath(ctx, x, y, 2); paint(ctx, '#d6b98c', 1); line(ctx, x - 3, y, x + 3, y); strokeOutlined(ctx, 0.9, '#8b5a2b'); }   // cvičné figuríny
      if (b >= 2) { circlePath(ctx, 12, -12, 3.6); paint(ctx, '#57534e', 1.2); circlePath(ctx, 12, -12, 2.2); paint(ctx, '#fef9c3', 0.8); glow(ctx, 12, -12, 6, '#fde68a', 0.7); }   // světlomet
      if (b >= 3) { roundRect(ctx, -15, -14, 9, 3, 1); paint(ctx, '#6b4320', 1); for (let i = 0; i < 3; i++) { line(ctx, -14 + i * 3, -16, -14 + i * 3, -10); strokeOutlined(ctx, 0.8, '#d1d5db'); } }   // stojan se zbraněmi
      if (c >= 3) { roundRect(ctx, 6, 6, 9, 6, 1.5); paint(ctx, '#92400e', 1.2); line(ctx, 6, 8.5, 15, 8.5); strokeA(ctx, '#f5c518', 1.2, 1); rivet(ctx, 10.5, 9, 1, '#f5c518'); }   // truhla pokladnice
      if (c >= 4) for (let i = 0; i < 3; i++) book(ctx, -13 + i * 4.5, -4, 0, ['#1d4ed8', '#b91c1c', '#15803d'][i]);
      if (m.p === 2 && m.t >= 5) { circlePath(ctx, 0, 0, 9); paint(ctx, '#e2e8f0', 1.6); ctx.beginPath(); ctx.arc(0, 0, 9, PI, TAU); strokeA(ctx, '#f5c518', 1.4, 1); for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; line(ctx, 0, 0, Math.cos(an) * 9, Math.sin(an) * 9); strokeA(ctx, '#94a3b8', 0.7, 0.8); } }   // kupole akademie
    },
    turret: function (ctx, up, s) {   // stožár s praporem a strážný
      const a = lv(up, 0), b = lv(up, 1), m = mainPath(up), gold = m.t >= 5;
      if (s.buffed) buffAura(ctx, 22);
      const flag = gold ? '#f5c518' : '#1d4ed8', len = 14 + a * 1.6;
      if (!(m.p === 2 && m.t >= 5)) {
        figure(ctx, b >= 4 ? '#7f1d1d' : '#1e3a8a', '#9ca3af', { rx: 4.6, ry: 6, hr: 3.4 });   // strážný v helmě
        line(ctx, 4, 4.5, 11, 2); strokeOutlined(ctx, 1, '#8b5a2b'); polyPath(ctx, [[13, 1.6], [10.5, 0.6], [10.8, 3]]); paint(ctx, '#e5e7eb', 0.7);   // kopí
      }
      circlePath(ctx, -8, -8, 2.4); paint(ctx, '#6b4320', 1.2);   // stožár
      pennant(ctx, -8, -8, -0.4, len, flag, gold ? '#1d4ed8' : '#f5c518', 2);
      if (b >= 4) { ctx.save(); ctx.translate(8, -8); ctx.rotate(-0.6); ctx.beginPath(); ctx.moveTo(-3, -1); ctx.quadraticCurveTo(3, -2.6, 5, -3.5); ctx.lineTo(5, 3.5); ctx.quadraticCurveTo(3, 2.6, -3, 1); ctx.closePath(); paint(ctx, '#f5c518', 1.1); ctx.restore(); }   // roh: volání do zbraně
    }
  };

  /* =========================== ZLATÝ DŮL (nenatáčí se) =========================== */
  // P1 těžba (žíla, trpaslík, mincovna, dračí poklad), P2 banka (trezor, sloupy, klenotnice), P3 obchod (vozík, drahokamy, tržiště, karavana)
  TDS.drawers.zlaty_dul = {
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), R = makeRng(61);
      softShadow(ctx, 0, 2, 31, 28);
      // skalní pahorek
      const pts = []; for (let i = 0; i < 12; i++) { const an = i / 12 * TAU, q = 29 * (0.86 + R() * 0.16); pts.push([Math.cos(an) * q, Math.sin(an) * q * 0.92]); }
      polyPath(ctx, pts); paint(ctx, '#8a8178', 2.4);
      ctx.save(); polyPath(ctx, pts); ctx.clip();
      for (let i = 0; i < 9; i++) { const an = R() * TAU, d = 12 + R() * 14; regPoly(ctx, Math.cos(an) * d, Math.sin(an) * d, 4 + R() * 3, 5, R()); paint(ctx, R() < 0.5 ? '#9d958b' : '#7a7168', 1); }
      ellipsePath(ctx, 10, 12, 28, 22); fillA(ctx, '#000', 0.14);
      ctx.restore();
      if (a >= 2 || m.p === 0) for (let i = 0; i < 3 + a * 2; i++) { const an = R() * TAU, d = 14 + R() * 12; starPath(ctx, Math.cos(an) * d, Math.sin(an) * d, 2, 0.8, 4, 0); paint(ctx, '#f5c518', 0.6); }   // zlatá žíla
      // vchod do štoly s dřevěným rámem (k +x)
      roundRect(ctx, 6, -9, 16, 18, 3); paint(ctx, '#1c1410', 2);
      for (const y of [-9, 7]) { roundRect(ctx, 5, y, 18, 2.6, 0.8); paint(ctx, '#8b5a2b', 1.2); }
      for (const x of [6, 19]) { roundRect(ctx, x, -9, 2.8, 18, 0.8); paint(ctx, '#7a4a22', 1.2); }
      if (m.p === 0 && m.t >= 5) { glow(ctx, 14, 0, 9, '#fde047', 0.8); coinPile(ctx, 14, 2, 8, R); }   // dračí poklad v štole
      // koleje ven ze štoly
      for (const y of [-3.4, 3.4]) { line(ctx, 22, y, 31, y); strokeA(ctx, '#4b5563', 1.6, 1); }
      for (let x = 23; x < 31; x += 3) { line(ctx, x, -4.5, x, 4.5); strokeA(ctx, '#6b4320', 1.4, 1); }
      if (a >= 3) { circlePath(ctx, -6, 8, 3.2); paint(ctx, '#b91c1c', 1.1); ellipsePath(ctx, -4.2, 8, 2.2, 2.6); paint(ctx, '#d9772b', 0.9); line(ctx, -8, 5, -3, 3); strokeOutlined(ctx, 0.9, '#8b5a2b'); polyPath(ctx, [[-4.5, 1.5], [-1.5, 3.5], [-3, 4.5]]); paint(ctx, '#9ca3af', 0.7); }   // trpaslík s krumpáčem
      if (m.p === 0 && m.t >= 4) { roundRect(ctx, -18, -14, 9, 9, 1.5); paint(ctx, '#57534e', 1.3); circlePath(ctx, -13.5, -9.5, 2.6); paint(ctx, '#f5c518', 0.9); }   // mincovna
      if (b >= 2) { circlePath(ctx, -14, 10, 5); paint(ctx, '#6b7280', 1.6); circlePath(ctx, -14, 10, 3.4); strokeA(ctx, '#d1d5db', 1, 1); for (let i = 0; i < 4; i++) { const an = i * PI / 2; line(ctx, -14, 10, -14 + Math.cos(an) * 3, 10 + Math.sin(an) * 3); strokeA(ctx, '#d1d5db', 1, 1); } }   // dveře trezoru
      if (b >= 3) { roundRect(ctx, -22, -6, 9, 12, 1); paint(ctx, m.p === 1 && m.t >= 5 ? '#f5c518' : '#e5e7eb', 1.3); for (let i = 0; i < 3; i++) { line(ctx, -20.5 + i * 3, -5, -20.5 + i * 3, 5); strokeA(ctx, '#94a3b8', 1, 1); } }   // banka se sloupy
      if (c >= 2) for (const [x, y, col] of [[-10, -18, '#ef4444'], [-5, -20, '#3b82f6'], [0, -18, '#22c55e']]) gem(ctx, x, y, 2.4, col);   // drahokamy
      if (c >= 3) { ctx.beginPath(); ctx.moveTo(-20, -18); ctx.lineTo(-12, -24); ctx.lineTo(-4, -18); ctx.closePath(); paint(ctx, '#dc2626', 1.4); line(ctx, -16, -21, -16, -18); line(ctx, -8, -21, -8, -18); strokeA(ctx, '#fef3c7', 1.2, 1); }   // stánek tržiště
      if (c >= 4) { ctx.beginPath(); ctx.moveTo(4, -24); ctx.lineTo(10, -28); ctx.lineTo(16, -24); ctx.closePath(); paint(ctx, '#2563eb', 1.3); }
    },
    turret: function (ctx, up, s) {   // důlní vozík se zlatem na kolejích a jeřábek
      const a = lv(up, 0), c = lv(up, 2), m = mainPath(up), R = makeRng(62);
      if (s.buffed) buffAura(ctx, 26);
      ctx.save(); ctx.translate(26, 0);
      roundRect(ctx, -5, -5, 10, 10, 1.5); paint(ctx, c >= 1 ? '#b45309' : '#57534e', 1.4);
      for (let i = 0; i < 5; i++) { ellipsePath(ctx, -2.5 + (i % 3) * 2.5, -2 + Math.floor(i / 3) * 3, 2, 1.5); paint(ctx, '#f5c518', 0.7); }
      starPath(ctx, -1, -2, 1.8, 0.7, 4, 0); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.restore();
      if (m.p === 2 && m.t >= 5) for (let i = 0; i < 2; i++) { ctx.save(); ctx.translate(-4 - i * 9, 20); roundRect(ctx, -4, -3, 8, 6, 1.5); paint(ctx, '#92400e', 1.1); ellipsePath(ctx, 0, -3, 4, 2.4); paint(ctx, '#f5f5f4', 1); ctx.restore(); }   // karavana
      // jeřábek nad štolou
      line(ctx, 2, -12, 18, -6); strokeOutlined(ctx, 1.6, '#7a4a22'); circlePath(ctx, 2, -12, 2.4); paint(ctx, '#57534e', 1.1);
      line(ctx, 18, -6, 18, -1); strokeA(ctx, '#d6b98c', 0.8, 1);
      if (a >= 1) { ellipsePath(ctx, 18, 0.5, 2.4, 1.8); paint(ctx, '#f5c518', 0.8); }
      void R;
    }
  };
})();

})();
/* ═══ td-super-d.js ═══ */
(function () {
/* td-super-d.js — Super grafika (td_gfx '2'): věže Kladeč pastí, Lesní druid a Stínový zvěd a jejich doplňky.
 * Registruje do window.TDSS: drawers[id] = { base, turret } a <id>Extra(ctx, kind, x, y, ang, ts, s):
 *   kladec_pastiExtra: spike, jaw, mine, crystal (s.hp, s.fill) · lesni_druidExtra: tornado, ball (s.r), vine
 *   stinovy_zvedExtra: caltrop, sticky (s.left = zbývá do výbuchu). Pomůcky z TDSS._h (td-super-b.js). */
(function () {
  'use strict';
  const TDS = window.TDSS || (window.TDSS = {});
  const H = TDS._h; if (!H) return;
  const { OUT, PI, TAU, makeRng, shade, lv, mainPath, circlePath, ellipsePath, polyPath, regPoly, starPath, roundRect, line, paint, fillA, strokeA, strokeOutlined, softShadow, gloss, glow, rivet, gem, flame3, puff, lightning, rune, pennant, buffAura, stoneRing, woodDisc, figure, arm, crate } = H;

  function spike(ctx, x, y, s, col) {
    polyPath(ctx, [[x, y - s], [x + s * 0.7, y + s * 0.5], [x - s * 0.7, y + s * 0.5]]); paint(ctx, col, 0.9);
    polyPath(ctx, [[x, y - s * 0.8], [x - s * 0.35, y + s * 0.3], [x - s * 0.05, y + s * 0.3]]); fillA(ctx, '#fff', 0.5);
  }
  function leaf(ctx, x, y, len, w, a, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -w, len, 0); ctx.quadraticCurveTo(len * 0.5, w, 0, 0); ctx.closePath(); paint(ctx, col, 0.9);
    line(ctx, len * 0.1, 0, len * 0.85, 0); strokeA(ctx, '#000', 0.6, 0.3);
    ctx.restore();
  }

  /* =========================== KLADEČ PASTÍ =========================== */
  // P1 síla pastí (žhavé, čelisti, minové pole), P2 vrhač (dvojitý, koberec, ocelová bouře), P3 odolnost (diamant, runy, brána)
  TDS.drawers.kladec_pasti = {
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), R = makeRng(71);
      softShadow(ctx, 0, 0, 20, 20);
      if (m.p === 0 && m.t >= 4) for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + 0.2; circlePath(ctx, Math.cos(an) * 22, Math.sin(an) * 22, 3); paint(ctx, '#3f3f46', 1.1); circlePath(ctx, Math.cos(an) * 22, Math.sin(an) * 22, 1.1); ctx.fillStyle = '#ef4444'; ctx.fill(); }   // minové pole
      if (m.p === 2 && m.t >= 4) for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; ctx.save(); ctx.rotate(an); roundRect(ctx, 17, -3, 7, 6, 1.2); paint(ctx, m.t >= 5 ? '#c9b26a' : '#78716c', 1.2); ctx.restore(); }   // barikáda
      regPoly(ctx, 0, 0, 19.5, 8, PI / 8); paint(ctx, '#8f8a82', 2.2);
      regPoly(ctx, 0, 0, 15, 8, PI / 8); paint(ctx, '#9c6636', 1.4);
      ctx.save(); regPoly(ctx, 0, 0, 15, 8, PI / 8); ctx.clip(); for (let x = -15; x < 15; x += 3.6) { line(ctx, x, -15, x, 15); strokeA(ctx, '#5a3a1e', 0.9, 0.85); } ctx.restore();
      for (let i = 0; i < 8; i++) { const an = PI / 8 + i * TAU / 8; rivet(ctx, Math.cos(an) * 17.3, Math.sin(an) * 17.3, 1.2, c >= 3 ? '#bae6fd' : '#9aa2ab'); }
      // bedny s pastmi
      crate(ctx, -10, 10, 3.6, '#9c6636'); crate(ctx, -13, 3, 3, '#8b5a2b');
      for (let i = 0; i < (a >= 1 ? 3 : 2); i++) spike(ctx, -11 + i * 2.6, 9.2, 1.6, a >= 2 ? '#fb923c' : '#d1d5db');
      if (a >= 3) { circlePath(ctx, 11, 11, 4); strokeA(ctx, OUT, 2.6, 1); circlePath(ctx, 11, 11, 4); strokeA(ctx, '#78716c', 1.6, 1); }   // medvědí čelisti
      if (c >= 3) { gem(ctx, 12, -11, 2.2, '#bae6fd'); }   // diamantové hroty
      if (m.p === 2 && m.t >= 4) rune(ctx, -12, -11, 5, '#a78bfa', 81);
      if (m.p === 1 && m.t >= 5) for (let i = 0; i < 5; i++) spike(ctx, 4 + i * 2.5, 14, 1.4, '#e5e7eb');
      void R;
    },
    turret: function (ctx, up, s) {   // vrhací rameno se sítí na pasti a obsluha
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), f = s.firing || 0;
      if (s.buffed) buffAura(ctx, 17);
      ctx.scale(1.25, 1.25);
      const twin = b >= 1, gold = m.t >= 5;
      for (const sd of (twin ? [-1, 1] : [0])) {
        ctx.save(); ctx.translate(0, sd * 6);
        roundRect(ctx, -4, -2.4, 8, 4.8, 1.2); paint(ctx, '#4b2e14', 1.2);
        const L = 13 + (b >= 2 ? 2 : 0), k = f > 0 ? 1 : 0.35;
        line(ctx, 0, 0, L * k + 3, 0); strokeOutlined(ctx, 2.2, gold ? '#b8860b' : '#8b5a2b');
        circlePath(ctx, L * k + 4, 0, 3.4); paint(ctx, '#6b4320', 1.1);
        if (f < 0.5) for (let i = 0; i < 3; i++) spike(ctx, L * k + 3 + (i - 1) * 1.8, 0.4, 1.3, a >= 2 ? '#fb923c' : c >= 3 ? '#bae6fd' : '#d1d5db');
        ctx.restore();
      }
      // obsluha v kožené zástěře s helmou
      figure(ctx, '#57534e', '#9ca3af', { rx: 4.6, ry: 6, hr: 3.4, trim: gold ? '#fde047' : null });
      ctx.beginPath(); ctx.arc(0.6, 0, 3.4, -PI / 2, PI / 2); strokeA(ctx, '#6b7280', 1.2, 1);
      if (m.p === 1 && m.t >= 3) { circlePath(ctx, -6, 0, 2.6); paint(ctx, '#dc2626', 1); starPath(ctx, -6, 0, 1.6, 0.6, 4, 0); ctx.fillStyle = '#fff'; ctx.fill(); }   // trhač králů: znak
    }
  };
  // Pasti na cestě (z kladeče)
  TDS.kladec_pastiExtra = function (ctx, kind, x, y, ang, ts, s) {
    s = s || {};
    ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
    if (kind === 'spike') {
      softShadow(ctx, 0, 0, 11, 7);
      roundRect(ctx, -11, -7, 22, 14, 2); paint(ctx, '#8b5a2b', 1.6);
      line(ctx, -11, 0, 11, 0); strokeA(ctx, '#5a3a1e', 0.9, 0.8);
      ctx.strokeStyle = OUT; ctx.lineWidth = 0.9;
      for (const [px, py] of [[-6, -2], [0, -2], [6, -2], [-3, 4], [3, 4]]) { spike(ctx, px, py, 3.6, '#d1d5db'); ctx.stroke(); }
    } else if (kind === 'jaw') {
      line(ctx, 8, 6, 15, 3); ctx.save(); ctx.setLineDash([2, 2]); strokeA(ctx, '#44403c', 1.6, 1); ctx.restore();
      circlePath(ctx, 0, 0, 5); paint(ctx, '#57534e', 1.4); circlePath(ctx, 0, 0, 2); paint(ctx, '#a8a29e', 0.8);
      for (const sd of [-1, 1]) {
        ctx.beginPath(); ctx.arc(0, sd * 2, 10.5, sd > 0 ? 0.15 : PI + 0.15, sd > 0 ? PI - 0.15 : TAU - 0.15); strokeOutlined(ctx, 2.2, '#78716c');
        for (let i = 1; i < 6; i++) { const an = (sd > 0 ? 0 : PI) + i * PI / 6, cx = Math.cos(an), cy = Math.sin(an); polyPath(ctx, [[cx * 9.5, sd * 2 + cy * 9.5], [cx * 6.4 - cy * 1.5, sd * 2 + cy * 6.4 + cx * 1.5], [cx * 6.4 + cy * 1.5, sd * 2 + cy * 6.4 - cx * 1.5]]); paint(ctx, '#f5f5f4', 0.7); }
      }
    } else if (kind === 'mine') {
      ellipsePath(ctx, 0, 1, 11, 8); paint(ctx, '#7c4a21', 0);
      for (const [px, py] of [[-8, -3], [7, -5], [9, 4], [-6, 6]]) { circlePath(ctx, px, py, 1.6); ctx.fillStyle = '#a16207'; ctx.fill(); }
      circlePath(ctx, 0, 0, 7); paint(ctx, '#3f3f46', 1.5); circlePath(ctx, 0, 0, 4.6); strokeA(ctx, '#71717a', 1, 1);
      for (let i = 0; i < 4; i++) { const an = i * PI / 2 + PI / 4; rivet(ctx, Math.cos(an) * 5.6, Math.sin(an) * 5.6, 0.8, '#a1a1aa'); }
      const blink = Math.floor(ts / 300) % 2; if (blink) glow(ctx, 0, 0, 5, '#ef4444', 0.8);
      circlePath(ctx, 0, 0, 2.2); paint(ctx, blink ? '#ef4444' : '#7f1d1d', 0.8);
    } else if (kind === 'crystal') {
      glow(ctx, 0, 0, 14, '#38bdf8', 0.5 + Math.sin(ts / 200) * 0.15);
      for (const [px, py, h, a2] of [[-5, 2, 9, -0.35], [0, 0, 12, 0], [5, 2, 8, 0.4]]) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(a2);
        polyPath(ctx, [[-2.8, 3], [-2.8, -h + 3], [0, -h], [2.8, -h + 3], [2.8, 3]]); paint(ctx, '#7dd3fc', 1.1);
        polyPath(ctx, [[-2.8, 3], [-2.8, -h + 3], [0, -h], [0, 3]]); fillA(ctx, '#fff', 0.45);
        ctx.restore();
      }
    }
    // opotřebení pasti: tenký ukazatel zbývající výdrže
    if (s.hp != null && kind !== 'crystal' && s.fill > 0) { roundRect(ctx, -8, 10, 16, 3, 1); paint(ctx, '#3f3f46', 0.8); roundRect(ctx, -8, 10, 16 * Math.max(0, 1 - s.fill), 3, 1); ctx.fillStyle = '#facc15'; ctx.fill(); }
    ctx.restore();
  };

  /* =========================== LESNÍ DRUID =========================== */
  // P1 bouře (hrom, vichřice, posel bouře), P2 houští (dubové srdce, šlahouny, duch hvozdu), P3 šelma (medvědí zuřivost → vtělení)
  TDS.drawers.lesni_druid = {
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), R = makeRng(91);
      softShadow(ctx, 0, 0, 20, 20);
      if (m.p === 0 && m.t >= 4) for (let i = 0; i < 3; i++) {   // bouřkové obláčky s bleskem
        const an = i * 2.1 + 0.5, cx = Math.cos(an) * 21, cy = Math.sin(an) * 21;
        lightning(ctx, cx, cy + 2, cx + 3, cy + 9, 911 + i, '#fde047', 0.9);
        for (const [dx, dy, r] of [[-3.5, 0.5, 3.2], [0, -1.2, 4], [3.6, 0.6, 3]]) { circlePath(ctx, cx + dx, cy + dy, r); paint(ctx, '#94a3b8', 1.1); }
        for (const [dx, dy, r] of [[-3.5, 0.5, 3.2], [0, -1.2, 4], [3.6, 0.6, 3]]) { circlePath(ctx, cx + dx, cy + dy, r - 0.7); ctx.fillStyle = '#cbd5e1'; ctx.fill(); }
        circlePath(ctx, cx - 1, cy - 2.4, 1.6); fillA(ctx, '#fff', 0.6);
      }
      if (b >= 1) for (let i = 0; i < 10; i++) { const an = i / 10 * TAU; ctx.beginPath(); ctx.arc(Math.cos(an) * 19, Math.sin(an) * 19, 3.6, an + PI * 0.5, an + PI * 1.5); strokeOutlined(ctx, 1.2, '#166534'); spike(ctx, Math.cos(an) * 22, Math.sin(an) * 22, 1.4, '#86efac'); }   // trnité houští
      // kamenný kruh s mechem a pařezem uprostřed
      stoneRing(ctx, 18, '#8a9a7a', 13, 93);
      circlePath(ctx, 0, 0, 13); paint(ctx, m.p === 1 && m.t >= 5 ? '#3f6212' : '#4d7c2f', 1.4);
      for (let i = 0; i < 6; i++) { const an = R() * TAU, d = 5 + R() * 6; ellipsePath(ctx, Math.cos(an) * d, Math.sin(an) * d, 2.4, 1.4, an); fillA(ctx, '#86efac', 0.5); }
      for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; ellipsePath(ctx, Math.cos(an) * 15.5, Math.sin(an) * 15.5, 3, 2, an); paint(ctx, '#5f9e3a', 0.9); }   // mech na kamenech
      if (b >= 2) { circlePath(ctx, 10, 10, 3.4); paint(ctx, '#8b5a2b', 1.1); circlePath(ctx, 10, 10, 1.8); strokeA(ctx, '#d6b98c', 0.8, 1); }   // dubové srdce (pařez)
      if (m.p === 1 && m.t >= 4) for (let i = 0; i < 5; i++) { const an = i / 5 * TAU + 0.5; circlePath(ctx, Math.cos(an) * 10, Math.sin(an) * 10, 1.8); paint(ctx, ['#ef4444', '#f97316', '#facc15', '#a855f7', '#ef4444'][i], 0.8); }   // dar úrody
      if (c >= 4) for (const [x, y] of [[-13, 12], [13, -12]]) { ellipsePath(ctx, x, y, 3.4, 2.6); paint(ctx, '#57534e', 1); polyPath(ctx, [[x + 2.4, y - 2.2], [x + 3.4, y - 3.6], [x + 3.8, y - 1.8]]); paint(ctx, '#57534e', 0.7); }   // vlci smečky
    },
    turret: function (ctx, up, s) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), f = s.firing || 0;
      if (s.buffed) buffAura(ctx, 15);
      ctx.scale(1.3, 1.3);
      const bear = m.p === 2 && m.t >= 3, ancient = m.p === 2 && m.t >= 5, spirit = m.p === 1 && m.t >= 5, storm = m.p === 0 && m.t >= 3;
      if (bear) {   // medvědí podoba (vtělení prastaré šelmy je větší a zářící)
        const k = ancient ? 1.25 : 1, fur = ancient ? '#3f2a14' : '#6b4320';
        if (ancient) glow(ctx, 0, 0, 13, '#86efac', 0.6);
        for (const sd of [-1, 1]) { ellipsePath(ctx, 5 * k, sd * 6 * k, 3.2 * k, 2.6 * k); paint(ctx, fur, 1.3); for (let i = -1; i <= 1; i++) { line(ctx, 7.5 * k, sd * 6 * k + i * 1.2, 9.5 * k, sd * 6.3 * k + i * 1.4); strokeA(ctx, '#f5f5f4', 0.9, 1); } }
        ellipsePath(ctx, -2 * k, 0, 8 * k, 7 * k); paint(ctx, fur, 1.8);
        ctx.save(); ellipsePath(ctx, -2 * k, 0, 8 * k, 7 * k); ctx.clip(); ellipsePath(ctx, 1, 3, 8 * k, 6 * k); fillA(ctx, '#000', 0.2); ctx.restore();
        circlePath(ctx, 4 * k, 0, 4.4 * k); paint(ctx, shade(fur, 0.12), 1.5);
        for (const sd of [-1, 1]) { circlePath(ctx, 2.6 * k, sd * 3.6 * k, 1.4 * k); paint(ctx, fur, 1); }   // uši
        ellipsePath(ctx, 7.2 * k, 0, 1.8 * k, 1.6 * k); paint(ctx, '#d6b98c', 0.8); circlePath(ctx, 8.2 * k, 0, 0.7 * k); ctx.fillStyle = OUT; ctx.fill();
        for (const sd of [-1, 1]) { circlePath(ctx, 5.4 * k, sd * 1.6 * k, 0.7 * k); ctx.fillStyle = ancient ? '#86efac' : OUT; ctx.fill(); }
        if (ancient) for (let i = 0; i < 3; i++) leaf(ctx, -4 - i * 2.5, (i - 1) * 3, 4, 1.6, PI, '#4ade80');
        return;
      }
      const robe = spirit ? '#14532d' : storm ? '#334155' : '#15803d';
      ctx.beginPath(); ctx.moveTo(-1, -6.5); ctx.quadraticCurveTo(-11, -8, -12.5, 0); ctx.quadraticCurveTo(-11, 8, -1, 6.5); ctx.closePath(); paint(ctx, shade(robe, -0.15), 1.5);
      for (let i = 0; i < 4; i++) leaf(ctx, -5 - i * 2, (i % 2 ? -1 : 1) * 4, 4, 1.6, PI + (i % 2 ? 0.4 : -0.4), '#4ade80');   // listy na plášti
      arm(ctx, -0.5, -5.5, 6.5, -4.6, robe);
      // hůl s parožím
      line(ctx, -6, 6.5, 12, 5); strokeOutlined(ctx, 1.6, '#6b4320');
      for (const sd of [-1, 1]) { line(ctx, 12, 5, 15, 5 + sd * 3); strokeOutlined(ctx, 0.9, '#d6b98c'); line(ctx, 13.5, 5 + sd * 1.5, 14, 5 + sd * 4.2); strokeOutlined(ctx, 0.7, '#d6b98c'); }
      if (a >= 2 || storm) { glow(ctx, 13, 5, 5 + f * 3, '#fde047', 0.8); lightning(ctx, 11, 3, 15, 7, 31, '#fde047', 0.8); }
      else { circlePath(ctx, 13, 5, 2); paint(ctx, '#86efac', 0.9); }
      arm(ctx, -0.5, 5.5, 6, 6, robe);
      if (m.p === 0 && m.t >= 3) { ctx.beginPath(); ctx.arc(7, -5, 3.6, 0, PI * 1.5); strokeA(ctx, '#e2e8f0', 1.4, 0.9); }   // vír v dlani
      figure(ctx, robe, '#f1c08f', { rx: 5.6, ry: 7.2, hr: 3.8, trim: spirit ? '#bef264' : '#86efac' });
      // kápě s parožím
      ellipsePath(ctx, -0.3, 0, 5, 4.8); paint(ctx, shade(robe, 0.1), 1.3);
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-1, sd * 3); ctx.quadraticCurveTo(-3, sd * 7, -6.5, sd * 8); strokeOutlined(ctx, 1, '#e7d7b5'); line(ctx, -3.2, sd * 6.2, -1.5, sd * 8.5); strokeOutlined(ctx, 0.8, '#e7d7b5'); }
      if (spirit) glow(ctx, 0, 0, 10, '#bef264', 0.5);
    }
  };
  // Tornádo, kulový blesk a úponky druida
  TDS.lesni_druidExtra = function (ctx, kind, x, y, ang, ts, s) {
    s = s || {};
    const t = ts / 1000;
    ctx.save(); ctx.translate(x, y);
    if (kind === 'tornado') {
      ellipsePath(ctx, 2, 7, 15, 5); fillA(ctx, '#000', 0.18);
      for (let i = 0; i < 5; i++) {
        const yy = 5 - i * 6, w = 6 + i * 3.4, sw = Math.sin(t * 11 + i) * 2.6;
        ellipsePath(ctx, sw, yy, w, w * 0.34); paint(ctx, i % 2 ? '#e2e8f0' : '#cbd5e1', 1.3);
        ctx.beginPath(); ctx.ellipse(sw, yy, w * 0.7, w * 0.22, 0, t * 6 + i, t * 6 + i + 2.4); strokeA(ctx, '#fff', 1.2, 0.9);
      }
      for (let i = 0; i < 4; i++) { const a2 = t * 9 + i * 1.6; leaf(ctx, Math.cos(a2) * 14, -10 + Math.sin(a2) * 4, 4, 1.6, a2, i % 2 ? '#4ade80' : '#a3e635'); }
    } else if (kind === 'ball') {
      const r = s.r || 60;
      ctx.save(); ctx.setLineDash([6, 7]); ctx.beginPath(); ctx.arc(0, 0, r, t * 0.6, t * 0.6 + TAU); strokeA(ctx, '#93c5fd', 1.6, 0.6); ctx.restore();
      circlePath(ctx, 0, 0, r); fillA(ctx, '#bfdbfe', 0.1);
      const R = 9 + Math.sin(t * 16) * 1.5;
      glow(ctx, 0, 0, R * 2.2, '#60a5fa', 0.9);
      circlePath(ctx, 0, 0, R); paint(ctx, '#3b82f6', 1.6);
      circlePath(ctx, -2.5, -2.5, R * 0.45); ctx.fillStyle = '#eff6ff'; ctx.fill();
      const Rn = makeRng(((t * 20) | 0) + 3);
      for (let i = 0; i < 4; i++) { const a2 = Rn() * TAU, l = R + 6 + Rn() * 10; lightning(ctx, Math.cos(a2) * R, Math.sin(a2) * R, Math.cos(a2) * l, Math.sin(a2) * l, ((t * 20) | 0) + i, '#fde047', 0.9); }
    } else if (kind === 'vine') {
      for (let i = 0; i < 3; i++) { const a2 = i * 2.1 + Math.sin(t * 2) * 0.2; ctx.beginPath(); ctx.moveTo(Math.cos(a2) * 16, Math.sin(a2) * 16 + 6); ctx.bezierCurveTo(Math.cos(a2 + 1) * 17, Math.sin(a2 + 1) * 13, Math.cos(a2 + 2) * 10, Math.sin(a2 + 2) * 10, Math.cos(a2 + 2.6) * 12, Math.sin(a2 + 2.6) * 12); strokeOutlined(ctx, 2.4, '#15803d'); }
      for (let i = 0; i < 5; i++) { const a2 = i * 1.26 + 0.5; leaf(ctx, Math.cos(a2) * 12, Math.sin(a2) * 12, 5, 2, a2 + 0.8, '#4ade80'); }
      for (let i = 0; i < 4; i++) { const a2 = i * 1.57 + 0.2; spike(ctx, Math.cos(a2) * 15, Math.sin(a2) * 15, 1.4, '#86efac'); }
      circlePath(ctx, -10, -9, 2.2); paint(ctx, '#f472b6', 0.8); circlePath(ctx, -10, -9, 0.8); ctx.fillStyle = '#fde047'; ctx.fill();
    }
    ctx.restore();
  };

  /* =========================== STÍNOVÝ ZVĚD =========================== */
  // P1 čepele (dvojitý hod, pět čepelí, velmistr), P2 sabotáž (prach, kouř, škola stínů), P3 demolice (ježky, bomby, nálože)
  TDS.drawers.stinovy_zved = {
    base: function (ctx, up) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up);
      softShadow(ctx, 0, 0, 18, 18);
      if (b >= 2) for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + 0.4; circlePath(ctx, Math.cos(an) * 18, Math.sin(an) * 18, 5); fillA(ctx, '#64748b', 0.45); }   // kouřová clona
      regPoly(ctx, 0, 0, 18.5, 6, 0); paint(ctx, m.p === 1 && m.t >= 5 ? '#1e1b4b' : '#3f3f46', 2.2);   // tmavá šestiúhelníková plošina
      regPoly(ctx, 0, 0, 14, 6, 0); paint(ctx, '#27272a', 1.4);
      ctx.save(); regPoly(ctx, 0, 0, 14, 6, 0); ctx.clip(); for (let i = -14; i < 14; i += 4) { line(ctx, i, -14, i + 8, 14); strokeA(ctx, '#3f3f46', 1, 1); } ctx.restore();
      for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; rivet(ctx, Math.cos(an) * 16.3, Math.sin(an) * 16.3, 1.1, m.t >= 5 ? '#a78bfa' : '#71717a'); }
      if (c >= 2) for (let i = 0; i < 3; i++) { const x = 10 + (i % 2) * 2.5, y = 9 + i * 2.2; regPoly(ctx, x, y, 1.6, 4, i); paint(ctx, '#52525b', 0.7); }   // železné ježky
      if (c >= 3) { circlePath(ctx, -10, 10, 3); paint(ctx, '#f8fafc', 1.1); starPath(ctx, -10, 10, 1.8, 0.7, 4, 0); ctx.fillStyle = '#facc15'; ctx.fill(); }   // oslepující bomba
      if (c >= 4) { roundRect(ctx, -13, -13, 7, 5, 1); paint(ctx, '#b91c1c', 1); line(ctx, -9.5, -13, -9.5, -15.5); strokeA(ctx, '#d6b98c', 0.8, 1); }   // nálož
      if (m.p === 1 && m.t >= 3) { rune(ctx, 10, -10, 5, '#a78bfa', 99); }   // znak školy stínů
    },
    turret: function (ctx, up, s) {
      const a = lv(up, 0), b = lv(up, 1), c = lv(up, 2), m = mainPath(up), f = s.firing || 0;
      if (s.buffed) buffAura(ctx, 14);
      ctx.scale(1.3, 1.3);
      const grand = m.p === 0 && m.t >= 5, lord = m.p === 1 && m.t >= 5, demo = m.p === 2 && m.t >= 5;
      const suit = lord ? '#1e1b4b' : grand ? '#18181b' : '#27272a', scarf = grand ? '#7c3aed' : lord ? '#4c1d95' : demo ? '#b91c1c' : '#dc2626';
      if (grand) glow(ctx, 0, 0, 11, '#7c3aed', 0.45);
      // šála vlaje dozadu
      ctx.beginPath(); ctx.moveTo(-1, -1.5); ctx.quadraticCurveTo(-8, -3, -12, 1); ctx.lineTo(-11, 3); ctx.quadraticCurveTo(-7, 0, -1, 1.5); ctx.closePath(); paint(ctx, scarf, 1.1);
      arm(ctx, -0.5, -5, 6.5, -4.5, suit);
      arm(ctx, -0.5, 5, 6.5, 4.5, suit);
      const n = m.p === 0 ? (a >= 4 ? 5 : a >= 3 ? 2 : 1) : 1;
      if (f < 0.5) for (let i = 0; i < Math.min(n, 3); i++) for (const sd of (n >= 2 ? [-1, 1] : [1])) { ctx.save(); ctx.translate(8.5 + i * 1.2, sd * 4.5); ctx.rotate(i * 0.4); starPath(ctx, 0, 0, 3, 1, 4, 0); paint(ctx, grand ? '#a78bfa' : '#94a3b8', 0.8); ctx.restore(); }   // shurikeny v rukou
      if (demo) { circlePath(ctx, 7.5, 0, 2.6); paint(ctx, '#1f2937', 1); starPath(ctx, 7.5, -3, 1.4, 0.6, 4, 0); ctx.fillStyle = '#fb923c'; ctx.fill(); }
      figure(ctx, suit, '#1f1f23', { rx: 5.4, ry: 7, hr: 3.8 });
      ctx.beginPath(); ctx.ellipse(0.6, 0, 3.8, 3.8, 0, -PI * 0.35, PI * 0.35); strokeA(ctx, scarf, 1.6, 1);   // čelenka
      roundRect(ctx, 2.2, -2.2, 1.6, 4.4, 0.7); ctx.fillStyle = '#f1c08f'; ctx.fill();   // průzor pro oči
      for (const sd of [-1, 1]) { circlePath(ctx, 3, sd * 1.1, 0.55); ctx.fillStyle = grand || lord ? '#c4b5fd' : OUT; ctx.fill(); }
      if (b >= 1 && !lord) { circlePath(ctx, -4, 5, 1.8); paint(ctx, '#a78bfa', 0.8); }   // váček s omamným prachem
      if (lord) for (let i = 0; i < 3; i++) { circlePath(ctx, -6 - i * 2.5, (i - 1) * 3, 2.6); fillA(ctx, '#6d28d9', 0.4); }
    }
  };
  // Železné ježky a přísavná nálož zvěda
  TDS.stinovy_zvedExtra = function (ctx, kind, x, y, ang, ts, s) {
    s = s || {};
    ctx.save(); ctx.translate(x, y);
    if (kind === 'caltrop') {
      for (const [px, py, a2] of [[-7, -3, 0.3], [5, -5, 1.1], [1, 5, 2.2], [9, 4, 0.7], [-4, 6, 1.8]]) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(a2);
        for (let i = 0; i < 4; i++) { ctx.rotate(PI / 2); polyPath(ctx, [[0, -4.6], [1.5, 0], [-1.5, 0]]); paint(ctx, '#52525b', 0.8); }
        circlePath(ctx, 0, 0, 1.3); paint(ctx, '#a1a1aa', 0.6);
        ctx.restore();
      }
    } else if (kind === 'sticky') {
      const left = s.left == null ? 1 : Math.max(0, s.left), fast = left < 0.7;
      ctx.translate(8, -8);
      ctx.beginPath(); ctx.arc(0, 0, 9, -PI / 2, -PI / 2 + TAU * Math.min(1, left / 2)); strokeOutlined(ctx, 1.6, '#ef4444');
      circlePath(ctx, 0, 0, 5.8); paint(ctx, '#1f2937', 1.4);
      roundRect(ctx, -6, -1.3, 12, 2.6, 0.8); paint(ctx, '#a3e635', 0.8);   // lepicí páska
      const on = Math.floor(ts / (fast ? 60 : 150)) % 2;
      if (on) glow(ctx, 0, -3, 4, '#ef4444', 0.9);
      circlePath(ctx, 0, -3, 1.6); paint(ctx, on ? '#ef4444' : '#7f1d1d', 0.7);
      gloss(ctx, -2, -2, 1.6, 0.9, -0.5, 0.4);
    }
    ctx.restore();
  };
  /* =========================== ZÓNY, SPOJENCI, FÉNIX =========================== */
  // Plošné zóny na cestě: fire (ohnivá stěna / louže ohně), acid (louže kyseliny / šlahouny), storm (bouře Radky); a = 0–1 doznívání
  TDS.zone = function (ctx, kind, x, y, r, ts, a) {
    const t = ts / 1000;
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y);
    if (kind === 'fire') {
      ellipsePath(ctx, 0, 0, r, r * 0.7); fillA(ctx, '#7c2d12', 0.35);
      for (let i = 0; i < 7; i++) {
        const an = i / 7 * TAU + 0.3, d = r * 0.55, px = Math.cos(an) * d, py = Math.sin(an) * d * 0.65, h = 9 + Math.sin(t * 9 + i * 1.7) * 3;
        ctx.save(); ctx.translate(px, py); ctx.rotate(-PI / 2); flame3(ctx, h, 4.2); ctx.restore();
      }
      ctx.save(); ctx.rotate(-PI / 2); flame3(ctx, 13 + Math.sin(t * 8) * 3, 6); ctx.restore();
    } else if (kind === 'acid') {
      const R = makeRng(((x * 7) ^ (y * 13)) >>> 0);
      ctx.beginPath(); for (let i = 0; i < 14; i++) { const an = i / 14 * TAU, q = r * (0.85 + R() * 0.2); if (i) ctx.lineTo(Math.cos(an) * q, Math.sin(an) * q * 0.7); else ctx.moveTo(Math.cos(an) * q, Math.sin(an) * q * 0.7); } ctx.closePath();
      paint(ctx, '#65a30d', 1.6); ctx.save(); ctx.clip(); ellipsePath(ctx, -r * 0.25, -r * 0.2, r * 0.5, r * 0.22, -0.3); fillA(ctx, '#d9f99d', 0.55); ctx.restore();
      for (let i = 0; i < 4; i++) { const ph = (t * 0.8 + i * 0.27) % 1, bx = (R() - 0.5) * r * 1.2, by = (R() - 0.5) * r * 0.7; circlePath(ctx, bx, by, 1.5 + ph * 2.6); ctx.save(); ctx.globalAlpha *= 1 - ph; paint(ctx, '#bef264', 0.8); ctx.restore(); }
    } else if (kind === 'storm') {
      circlePath(ctx, 0, 0, r); fillA(ctx, '#7c3aed', 0.12);
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, r * (0.4 + i * 0.25), t * (1 + i), t * (1 + i) + 2); strokeA(ctx, '#a78bfa', 3, 0.6); }
      for (let i = 0; i < 3; i++) { const an = t * 2.5 + i * 2.1, d = r * 0.6; lightning(ctx, Math.cos(an) * d * 0.3, Math.sin(an) * d * 0.3, Math.cos(an) * d, Math.sin(an) * d, ((t * 12) | 0) + i, '#c4b5fd', 1); }
      for (const [dx, dy, cr] of [[-6, -2, 6], [0, -5, 7.5], [6, -2, 6]]) { circlePath(ctx, dx, dy, cr); paint(ctx, '#64748b', 1.2); }
      for (const [dx, dy, cr] of [[-6, -2, 6], [0, -5, 7.5], [6, -2, 6]]) { circlePath(ctx, dx, dy, cr - 0.8); ctx.fillStyle = '#94a3b8'; ctx.fill(); }
    }
    ctx.restore();
  };
  // Zombie nekromanta (big = obr na bosse), jdou proti slizákům
  TDS.ally = function (ctx, big, x, y, ang, ts) {
    const t = ts / 1000, k = big ? 1.6 : 1, step = Math.sin(t * 9 + x * 0.1) * 0.35;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(k, k);
    softShadow(ctx, 0, 0, 5, 4.5);
    for (const sd of [-1, 1]) { line(ctx, -1, sd * 3.6, 5 + step * sd * 2, sd * 4.2); strokeOutlined(ctx, 1.8, '#5f7f4a'); circlePath(ctx, 5.5 + step * sd * 2, sd * 4.2, 1.4); paint(ctx, '#86a86b', 0.8); }   // natažené ruce
    ellipsePath(ctx, -1, 0, 4, 5); paint(ctx, big ? '#3f3f46' : '#57534e', 1.4);   // roztrhaný kabát
    polyPath(ctx, [[-4.5, -2], [-6, -1], [-4.6, 0], [-6.2, 1.4], [-4.4, 2.4]]); paint(ctx, big ? '#3f3f46' : '#57534e', 0.8);
    circlePath(ctx, 1.2, 0, 3.2); paint(ctx, '#86a86b', 1.2);   // hlava
    for (const sd of [-1, 1]) { circlePath(ctx, 2.8, sd * 1.2, 0.7); ctx.fillStyle = '#d9f99d'; ctx.fill(); }
    if (big) { circlePath(ctx, 0.6, 0, 2.2); strokeA(ctx, '#f5f5f4', 0.8, 0.7); }
    ctx.restore();
  };
  // Fénix krouží nad čarodějem (dir = směr letu)
  TDS.phoenix = function (ctx, x, y, ts, dir) {
    const t = ts / 1000, flap = Math.sin(t * 12) * 0.35;
    ctx.save(); ctx.translate(x, y);
    glow(ctx, 0, 0, 30, '#fb923c', 0.7);
    ctx.rotate(dir || 0);
    for (const sd of [-1, 1]) {   // ohnivá křídla
      ctx.save(); ctx.rotate(sd * (0.2 + flap));
      ctx.beginPath(); ctx.moveTo(2, sd * 3); ctx.quadraticCurveTo(4, sd * 18, -10, sd * 28); ctx.quadraticCurveTo(-8, sd * 16, -12, sd * 8); ctx.quadraticCurveTo(-6, sd * 5, -4, sd * 3); ctx.closePath(); paint(ctx, '#ea580c', 1.5);
      ctx.beginPath(); ctx.moveTo(1, sd * 4); ctx.quadraticCurveTo(1, sd * 14, -7, sd * 21); ctx.quadraticCurveTo(-5, sd * 12, -8, sd * 7); ctx.closePath(); ctx.fillStyle = '#fb923c'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, sd * 5); ctx.quadraticCurveTo(-1, sd * 11, -4, sd * 14); strokeA(ctx, '#fde047', 1.6, 1);
      ctx.restore();
    }
    for (let i = -1; i <= 1; i++) { ctx.save(); ctx.translate(-8, i * 2.5); ctx.rotate(PI + i * 0.3); flame3(ctx, 12 + Math.sin(t * 10 + i) * 2, 3.4); ctx.restore(); }   // ohnivý ocas
    ellipsePath(ctx, -1, 0, 7, 4.6); paint(ctx, '#f97316', 1.5);
    circlePath(ctx, 6, 0, 3.6); paint(ctx, '#fb923c', 1.3);
    polyPath(ctx, [[9, -1.3], [12.5, 0], [9, 1.3]]); paint(ctx, '#fde047', 0.9);
    for (const sd of [-1, 1]) { circlePath(ctx, 7, sd * 1.5, 0.8); ctx.fillStyle = '#111'; ctx.fill(); }
    ctx.save(); ctx.translate(4, 0); ctx.rotate(PI); for (let i = -1; i <= 1; i++) { ctx.save(); ctx.rotate(i * 0.35); ctx.translate(3, 0); ctx.rotate(PI); flame3(ctx, -6, 2); ctx.restore(); } ctx.restore();   // chocholka
    ctx.restore();
  };
})();

})();
/* ═══ td-super-map.js ═══ */
(function () {
/* td-super-map.js — Super grafika (td_gfx '2'): mapa. Tráva, cesta, voda, překážky, jeskyně, hrad,
 * stromy na okrajích a živé prostředí (stíny mraků, motýli, vlnky). Registruje do window.TDSS:
 *   background(map) → plátno 1040×720 (předkreslí se jednou), water(ctx, zone, ts), frozenWater(ctx, zone),
 *   clearedObstacle(ctx, o), ambient(ctx, ts), clearCacheMap().
 * Styl jako td-super-a.js: tmavé obrysy #111, světlo shora zleva, vrstvené stíny bez rozmazání. */
(function () {
  'use strict';
  const TDS = window.TDSS || (window.TDSS = {});
  const OUT = '#111', PI = Math.PI, TAU = PI * 2, W = 1040, H = 720;
  const GRASS = '#62b53d';

  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const shadeMemo = new Map();
  function shade(hex, amt) {
    const key = hex + '|' + amt;
    let out = shadeMemo.get(key);
    if (out) return out;
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    out = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
    shadeMemo.set(key, out);
    return out;
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function circlePath(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
  function ellipsePath(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function polyPath(ctx, pts) { ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
  function paint(ctx, fill, lw) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function fillA(ctx, col, a) { ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col; ctx.fill(); ctx.restore(); }
  function softShadow(ctx, x, y, rx, ry) {
    ctx.save();
    ctx.fillStyle = '#000';
    ctx.globalAlpha = 0.09; ellipsePath(ctx, x + 5, y + 6, rx + 3, ry + 3); ctx.fill();
    ctx.globalAlpha = 0.12; ellipsePath(ctx, x + 3.5, y + 4, rx + 1, ry + 1); ctx.fill();
    ctx.globalAlpha = 0.1; ellipsePath(ctx, x + 2, y + 2, Math.max(1, rx - 1), Math.max(1, ry - 1)); ctx.fill();
    ctx.restore();
  }
  // Kámen: nepravidelný mnohoúhelník s obrysem, světlou ploškou vlevo nahoře a tmavou vpravo dole
  function stone(ctx, x, y, r, col, R, lw) {
    const n = 6 + ((R() * 3) | 0), pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU + R() * 0.4, q = r * (0.78 + R() * 0.3); pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q * 0.86]); }
    polyPath(ctx, pts); paint(ctx, col, lw || 1.4);
    ctx.save(); polyPath(ctx, pts); ctx.clip();
    ellipsePath(ctx, x + r * 0.35, y + r * 0.4, r * 0.9, r * 0.6); fillA(ctx, '#000', 0.2);
    ellipsePath(ctx, x - r * 0.35, y - r * 0.35, r * 0.45, r * 0.3, -0.5); fillA(ctx, '#fff', 0.35);
    ctx.restore();
  }
  function dist2Seg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t - px, qy = ay + dy * t - py; return qx * qx + qy * qy;
  }
  function distToPaths(paths, x, y) {
    let best = 1e12;
    for (const p of paths) for (let i = 1; i < p.length; i++) best = Math.min(best, dist2Seg(x, y, p[i - 1].x, p[i - 1].y, p[i].x, p[i].y));
    return Math.sqrt(best);
  }
  function inZones(zones, x, y, m) { return zones.some(function (z) { return x > z.x - m && x < z.x + z.width + m && y > z.y - m && y < z.y + z.height + m; }); }
  // Posunutá lomená čára (koleje na cestě): průměr normál sousedních úseků
  function offsetLine(pts, d) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(pts.length - 1, i + 1)];
      let n1x = -(b.y - a.y), n1y = b.x - a.x, n2x = -(c.y - b.y), n2y = c.x - b.x;
      const l1 = Math.hypot(n1x, n1y) || 1, l2 = Math.hypot(n2x, n2y) || 1;
      n1x /= l1; n1y /= l1; n2x /= l2; n2y /= l2;
      if (i === 0) { n1x = n2x; n1y = n2y; } if (i === pts.length - 1) { n2x = n1x; n2y = n1y; }
      let mx = n1x + n2x, my = n1y + n2y; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
      const k = d / Math.max(0.5, mx * n1x + my * n1y);
      out.push({ x: b.x + mx * k, y: b.y + my * k });
    }
    return out;
  }
  function linePath(ctx, pts) { ctx.beginPath(); pts.forEach(function (q, i) { if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }); }
  function along(pts, step, fn) {   // body po cestě každých `step` px: fn(x, y, úhel)
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
      for (let d = 0; d < l; d += step) fn(a.x + (b.x - a.x) * d / l, a.y + (b.y - a.y) * d / l, ang);
    }
  }

  /* ---------- Tráva ---------- */
  function grass(ctx, R) {
    ctx.fillStyle = GRASS; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {   // velké plochy světlejší a tmavší trávy
      const c = R();
      ctx.fillStyle = c < 0.4 ? '#59a937' : c < 0.8 ? '#6cc046' : '#77c94e';
      ellipsePath(ctx, R() * W, R() * H, 40 + R() * 80, 26 + R() * 50, R() * PI); ctx.fill();
    }
    const sun = ctx.createLinearGradient(0, 0, W, H);   // světlo shora zleva (jen jednou do mezipaměti)
    sun.addColorStop(0, 'rgba(255,250,200,0.14)'); sun.addColorStop(0.55, 'rgba(0,0,0,0)'); sun.addColorStop(1, 'rgba(10,40,10,0.16)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
    ctx.lineCap = 'round';
    for (let i = 0; i < 1500; i++) {   // stébla
      const x = R() * W, y = R() * H, h = 3 + R() * 4, lean = (R() - 0.5) * 3;
      ctx.strokeStyle = R() < 0.55 ? 'rgba(52,110,30,0.55)' : 'rgba(150,220,100,0.5)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + lean, y - h); ctx.stroke();
    }
  }
  function tuft(ctx, x, y, s, R) {   // trs trávy s obrysem
    ctx.beginPath();
    const n = 4 + ((R() * 3) | 0);
    ctx.moveTo(x - s, y);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, bx = x - s + t * 2 * s; ctx.lineTo(bx + (R() - 0.5) * s * 0.5, y - s * (1.1 + R() * 0.9)); ctx.lineTo(x - s + (i + 1) / n * 2 * s, y); }
    ctx.closePath(); ctx.fillStyle = R() < 0.5 ? '#4f9e2e' : '#5aae35'; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = '#2c6219'; ctx.lineJoin = 'round'; ctx.stroke();   // tráva má tmavě zelený obrys, černý by působil jako špína
  }
  function flowers(ctx, x, y, R) {
    const cols = ['#fff7e0', '#ffd84a', '#ff8fb8', '#b9a4ff', '#ff6b5e'], col = cols[(R() * cols.length) | 0], n = 2 + ((R() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const fx = x + (R() - 0.5) * 18, fy = y + (R() - 0.5) * 12;
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; circlePath(ctx, fx + Math.cos(a) * 2.3, fy + Math.sin(a) * 2.3, 1.9); paint(ctx, col, 0.7); }
      circlePath(ctx, fx, fy, 1.3); paint(ctx, '#f0a020', 0.6);
    }
  }
  function mushroom(ctx, x, y, R) {
    softShadow(ctx, x, y, 5, 3);
    circlePath(ctx, x, y, 5 + R() * 2); paint(ctx, '#e0362c', 1.3);
    for (let i = 0; i < 4; i++) { circlePath(ctx, x + (R() - 0.5) * 6, y + (R() - 0.5) * 6, 1 + R()); ctx.fillStyle = '#fff'; ctx.fill(); }
  }

  /* ---------- Stromy a keře ---------- */
  function canopy(ctx, x, y, s, base, R, fruit) {
    const blobs = [];
    const n = 5 + ((R() * 3) | 0);
    blobs.push([x, y, s * 0.62]);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + R() * 0.5, d = s * (0.38 + R() * 0.15); blobs.push([x + Math.cos(a) * d, y + Math.sin(a) * d, s * (0.38 + R() * 0.16)]); }
    softShadow(ctx, x + s * 0.15, y + s * 0.2, s * 1.05, s * 0.95);
    ctx.save(); ctx.lineWidth = 3.2; ctx.strokeStyle = OUT;
    for (const b of blobs) { circlePath(ctx, b[0], b[1], b[2]); ctx.stroke(); }
    ctx.fillStyle = base; for (const b of blobs) { circlePath(ctx, b[0], b[1], b[2]); ctx.fill(); }
    ctx.restore();
    for (const b of blobs) { circlePath(ctx, b[0] + b[2] * 0.25, b[1] + b[2] * 0.3, b[2] * 0.75); fillA(ctx, shade(base, -0.35), 0.45); }   // stín vpravo dole
    for (const b of blobs) { circlePath(ctx, b[0] - b[2] * 0.25, b[1] - b[2] * 0.3, b[2] * 0.5); fillA(ctx, shade(base, 0.25), 0.7); }   // světlo vlevo nahoře
    for (let i = 0; i < 6; i++) { const b = blobs[(R() * blobs.length) | 0]; circlePath(ctx, b[0] - b[2] * 0.3 + (R() - 0.5) * 4, b[1] - b[2] * 0.35 + (R() - 0.5) * 4, 1.6); fillA(ctx, '#fff', 0.45); }
    if (fruit) for (let i = 0; i < 5; i++) { const b = blobs[(R() * blobs.length) | 0]; circlePath(ctx, b[0] + (R() - 0.5) * b[2], b[1] + (R() - 0.5) * b[2], 2.4); paint(ctx, fruit, 0.9); }
  }
  function pine(ctx, x, y, s, R) {
    softShadow(ctx, x + s * 0.2, y + s * 0.25, s * 0.95, s * 0.9);
    for (let l = 0; l < 3; l++) {
      const r = s * (1 - l * 0.3), n = 8, pts = [];
      for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU + l * 0.4, q = i % 2 ? r * 0.74 : r; pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
      polyPath(ctx, pts); paint(ctx, l === 0 ? '#3d8f45' : l === 1 ? '#4fa656' : '#66bd69', l === 0 ? 2.2 : 1.4);
    }
    circlePath(ctx, x - s * 0.12, y - s * 0.12, s * 0.14); fillA(ctx, '#fff', 0.35);
  }
  function bush(ctx, x, y, s, R) { canopy(ctx, x, y, s, R() < 0.5 ? '#4f9e33' : '#5fae3b', R, R() < 0.4 ? '#e8463a' : null); }

  /* ---------- Cesta ---------- */
  function road(ctx, paths, half, R) {
    const pass = function (w, col, a, dx, dy) {
      ctx.save(); ctx.translate(dx || 0, dy || 0); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const p of paths) { linePath(ctx, p); ctx.stroke(); }
      ctx.restore();
    };
    pass(half * 2 + 14, '#000', 0.16, 4, 5);   // stín cesty
    pass(half * 2 + 7, OUT, 1);                 // obrys
    pass(half * 2 + 2, '#8a5a2b', 1);           // tmavý okraj
    pass(half * 2 - 3, '#c99a5b', 1);           // hlína
    pass(half * 1.15, '#d8ae6e', 0.85);         // vyšlapaný střed
    ctx.save(); ctx.strokeStyle = 'rgba(110,70,30,0.35)'; ctx.lineWidth = 3.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const p of paths) for (const d of [-half * 0.42, half * 0.42]) { linePath(ctx, offsetLine(p, d)); ctx.stroke(); }   // koleje od vozíků
    ctx.restore();
    for (const p of paths) along(p, 7, function (x, y, ang) {   // drobné kamínky a hrudky
      if (R() < 0.45) return;
      const o = (R() - 0.5) * half * 1.6, px = x + Math.cos(ang + PI / 2) * o, py = y + Math.sin(ang + PI / 2) * o;
      if (R() < 0.18) stone(ctx, px, py, 2.2 + R() * 2, R() < 0.5 ? '#a58d6c' : '#9a9a92', R, 0.9);
      else { circlePath(ctx, px, py, 0.8 + R() * 1.4); fillA(ctx, R() < 0.5 ? '#6e4520' : '#f2d7a0', 0.45); }
    });
    for (const p of paths) along(p, 26, function (x, y, ang) {   // trsy trávy přerůstající přes okraj cesty
      if (R() < 0.35) return;
      const sd = R() < 0.5 ? -1 : 1, o = sd * (half + 3), px = x + Math.cos(ang + PI / 2) * o, py = y + Math.sin(ang + PI / 2) * o;
      tuft(ctx, px, py + 2, 3.5 + R() * 2.5, R);
    });
  }

  /* ---------- Voda ---------- */
  function perimeter(z, step, fn) {   // body po obvodu obdélníku se zaoblením (pro kameny břehu)
    const P = [[z.x, z.y], [z.x + z.width, z.y], [z.x + z.width, z.y + z.height], [z.x, z.y + z.height]];
    for (let i = 0; i < 4; i++) {
      const a = P[i], b = P[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 0; d < l; d += step) fn(a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l);
    }
  }
  function pond(ctx, z, R) {
    const r = 26;
    roundRect(ctx, z.x - 9, z.y - 8, z.width + 22, z.height + 20, r + 8); fillA(ctx, '#000', 0.16);
    roundRect(ctx, z.x - 12, z.y - 12, z.width + 24, z.height + 24, r + 10); paint(ctx, '#d9c48c', 3);   // písčitý břeh
    roundRect(ctx, z.x - 4, z.y - 4, z.width + 8, z.height + 8, r + 3); paint(ctx, '#2f8fcf', 2.5);
    roundRect(ctx, z.x + 14, z.y + 14, z.width - 28, z.height - 28, r - 6); ctx.fillStyle = '#2479b8'; ctx.fill();   // hloubka
    roundRect(ctx, z.x + 32, z.y + 32, z.width - 64, z.height - 64, r - 12); fillA(ctx, '#1b6aa6', 0.7);
    roundRect(ctx, z.x, z.y, z.width, z.height, r); ctx.strokeStyle = 'rgba(160,225,255,0.65)'; ctx.lineWidth = 3; ctx.stroke();   // světlý okraj u břehu
    // kameny po obvodu
    perimeter({ x: z.x - 8, y: z.y - 8, width: z.width + 16, height: z.height + 16 }, 17, function (x, y) {
      const cx = z.x + z.width / 2, cy = z.y + z.height / 2;
      if (Math.abs(x - cx) > z.width / 2 + 2 && Math.abs(y - cy) > z.height / 2 + 2) return;   // rohy (jsou zaoblené)
      if (R() < 0.3) return;
      stone(ctx, x + (R() - 0.5) * 4, y + (R() - 0.5) * 4, 5 + R() * 3.5, ['#9aa1a8', '#b3b9be', '#878e95'][(R() * 3) | 0], R, 1.3);
    });
    // lekníny a květ
    const nPads = 2 + ((R() * 3) | 0);
    for (let i = 0; i < nPads; i++) {
      const px = z.x + 26 + R() * (z.width - 52), py = z.y + 26 + R() * (z.height - 52), pr = 7 + R() * 5, rot = R() * TAU;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, pr, rot + 0.5, rot + TAU - 0.1); ctx.closePath(); paint(ctx, '#4cae3c', 1.4);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, pr * 0.55, rot + 0.9, rot + 2.6); ctx.closePath(); fillA(ctx, '#8edb68', 0.6);
      if (i === 0) { for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; ellipsePath(ctx, px + Math.cos(a) * 3, py + Math.sin(a) * 3, 3.2, 1.8, a); paint(ctx, '#ffb3d1', 0.8); } circlePath(ctx, px, py, 1.8); paint(ctx, '#ffd84a', 0.6); }
    }
    // rákosí v rozích
    for (const [cx, cy] of [[z.x + 6, z.y + 8], [z.x + z.width - 8, z.y + z.height - 6]]) {
      for (let i = 0; i < 5; i++) {
        const rx = cx + (R() - 0.5) * 16, ry = cy + (R() - 0.5) * 14, len = 9 + R() * 6, a = -PI / 2 + (R() - 0.5) * 0.7;
        ctx.save(); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.cos(a) * len, ry + Math.sin(a) * len);
        ctx.strokeStyle = OUT; ctx.lineWidth = 3.6; ctx.stroke(); ctx.strokeStyle = '#5a9a35'; ctx.lineWidth = 1.8; ctx.stroke();
        ellipsePath(ctx, rx + Math.cos(a) * len, ry + Math.sin(a) * len, 1.9, 3.6, a + PI / 2); paint(ctx, '#7a4a22', 1);
        ctx.restore();
      }
    }
  }
  // Živá vrstva vody: posouvající se vlnky a třpyt (každý snímek, levné)
  TDS.water = function (ctx, z, ts) {
    ctx.save();
    roundRect(ctx, z.x + 4, z.y + 4, z.width - 8, z.height - 8, 22); ctx.clip();
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(210,240,255,0.55)'; ctx.lineWidth = 2;
    const t = ts / 1000;
    for (let i = 0; i < 6; i++) {
      const yy = z.y + 22 + i * (z.height - 44) / 5, xx = z.x + 10 + ((t * 16 + i * 53) % (z.width + 20)) - 10, w = 10 + (i % 3) * 4;
      ctx.beginPath(); ctx.moveTo(xx - w, yy); ctx.quadraticCurveTo(xx, yy - 4, xx + w, yy); ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const ph = (t * 0.9 + i * 0.37) % 1, a = Math.sin(ph * PI);
      const sx = z.x + 20 + ((i * 97 + Math.floor(t * 0.9 + i * 0.37) * 61) % Math.max(1, z.width - 40)), sy = z.y + 20 + ((i * 53 + Math.floor(t * 0.9 + i * 0.37) * 37) % Math.max(1, z.height - 40));
      ctx.globalAlpha = a; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(sx, sy - 4); ctx.lineTo(sx + 1, sy - 1); ctx.lineTo(sx + 4, sy); ctx.lineTo(sx + 1, sy + 1); ctx.lineTo(sx, sy + 4); ctx.lineTo(sx - 1, sy + 1); ctx.lineTo(sx - 4, sy); ctx.lineTo(sx - 1, sy - 1); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  };
  TDS.frozenWater = function (ctx, z) {
    ctx.save();
    roundRect(ctx, z.x - 2, z.y - 2, z.width + 4, z.height + 4, 26); ctx.fillStyle = 'rgba(214,240,255,0.88)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#7cc3ea'; ctx.stroke();
    ctx.clip();
    const R = makeRng(hash('ice' + z.x + ',' + z.y));
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {   // praskliny
      let x = z.x + R() * z.width, y = z.y + R() * z.height;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 50; y += (R() - 0.5) * 40; ctx.lineTo(x, y); }
      ctx.strokeStyle = 'rgba(120,180,215,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.8; ctx.stroke();
    }
    for (let i = 0; i < 4; i++) { ellipsePath(ctx, z.x + 20 + R() * (z.width - 40), z.y + 15 + R() * (z.height - 30), 14 + R() * 10, 4 + R() * 3, -0.5); fillA(ctx, '#fff', 0.55); }
    ctx.restore();
  };

  /* ---------- Překážky ---------- */
  function boulder(ctx, o, R) {
    const cx = o.x + o.width / 2, cy = o.y + o.height / 2, s = Math.min(o.width, o.height) / 2;
    softShadow(ctx, cx + 4, cy + 6, o.width * 0.5, o.height * 0.45);
    const rocks = [[cx - s * 0.3, cy + s * 0.15, s * 0.62], [cx + s * 0.35, cy + s * 0.2, s * 0.5], [cx, cy - s * 0.25, s * 0.7]];
    for (const r of rocks) stone(ctx, r[0], r[1], r[2], ['#8e959c', '#9ea5ab', '#858b92'][(R() * 3) | 0], R, 2.6);
    for (let i = 0; i < 4; i++) { ellipsePath(ctx, cx - s * 0.2 + (R() - 0.5) * s, cy - s * 0.45 + (R() - 0.5) * s * 0.4, 6 + R() * 6, 3 + R() * 3, R() * PI); paint(ctx, '#5f9e3a', 1.2); }   // mech
    for (let i = 0; i < 4; i++) tuft(ctx, cx + (R() - 0.5) * o.width * 0.9, cy + o.height * 0.38, 4 + R() * 2, R);
  }
  function cliff(ctx, o, R) {
    const cx = o.x + o.width / 2, cy = o.y + o.height / 2;
    softShadow(ctx, cx + 6, cy + 8, o.width * 0.55, o.height * 0.5);
    const slabs = [];
    for (let i = 0; i < 7; i++) slabs.push([o.x + o.width * (0.18 + R() * 0.64), o.y + o.height * (0.2 + R() * 0.6), Math.min(o.width, o.height) * (0.22 + R() * 0.14)]);
    slabs.sort(function (a, b) { return a[1] - b[1]; });
    for (const s of slabs) { stone(ctx, s[0] + 3, s[1] + 5, s[2], '#6b7178', R, 2.4); stone(ctx, s[0], s[1], s[2] * 0.92, ['#9aa0a6', '#a9aeb3', '#8f959b'][(R() * 3) | 0], R, 2.4); }   // spodní stěna a horní ploška
    for (let i = 0; i < 5; i++) { const s = slabs[(R() * slabs.length) | 0]; ellipsePath(ctx, s[0] - s[2] * 0.2, s[1] - s[2] * 0.3, s[2] * 0.45, s[2] * 0.25, R() * PI); paint(ctx, '#5aa137', 1.2); }
    ctx.save(); ctx.strokeStyle = 'rgba(40,40,40,0.55)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const s = slabs[(R() * slabs.length) | 0]; ctx.beginPath(); ctx.moveTo(s[0] - s[2] * 0.3, s[1]); ctx.lineTo(s[0], s[1] + s[2] * 0.2); ctx.lineTo(s[0] + s[2] * 0.15, s[1] + s[2] * 0.45); ctx.stroke(); }
    ctx.restore();
  }
  function ruinedTower(ctx, o, R) {
    const cx = o.x + o.width / 2, cy = o.y + o.height / 2, r = Math.min(o.width, o.height) * 0.42;
    softShadow(ctx, cx + 3, cy + 5, r * 1.1, r * 1.05);
    circlePath(ctx, cx, cy, r); paint(ctx, '#8a8f96', 2.6);   // podlaha
    circlePath(ctx, cx, cy, r * 0.72); ctx.fillStyle = '#767b82'; ctx.fill();
    ctx.save(); circlePath(ctx, cx, cy, r * 0.72); ctx.clip(); ctx.strokeStyle = 'rgba(40,40,40,0.35)'; ctx.lineWidth = 1;
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(cx + i * r * 0.24, cy - r); ctx.lineTo(cx + i * r * 0.24, cy + r); ctx.moveTo(cx - r, cy + i * r * 0.24); ctx.lineTo(cx + r, cy + i * r * 0.24); ctx.stroke(); }
    ctx.restore();
    // zbytky hradeb: části prstence
    for (const [a0, a1] of [[-2.9, -1.2], [-0.6, 0.9], [1.6, 2.6]]) {
      ctx.save(); ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.86, a0, a1); ctx.strokeStyle = OUT; ctx.lineWidth = r * 0.3 + 4; ctx.stroke();
      ctx.strokeStyle = '#a7acb2'; ctx.lineWidth = r * 0.3; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = r * 0.08; ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, a0 + 0.05, a1 - 0.05); ctx.stroke();
      ctx.strokeStyle = 'rgba(30,30,30,0.45)'; ctx.lineWidth = 1.2;
      for (let a = a0 + 0.25; a < a1; a += 0.3) { ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke(); }
      ctx.restore();
    }
    for (let i = 0; i < 9; i++) { const a = R() * TAU, d = r * (0.3 + R() * 0.9); stone(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 3 + R() * 4, ['#a7acb2', '#8e949a'][(R() * 2) | 0], R, 1.2); }   // sutiny
    ctx.save(); ctx.translate(cx + r * 0.1, cy + r * 0.05); ctx.rotate(0.6);   // spadlý trám
    roundRect(ctx, -r * 0.55, -3.5, r * 1.1, 7, 2); paint(ctx, '#8a5a2b', 1.8);
    ctx.strokeStyle = 'rgba(60,30,10,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-r * 0.45, 0); ctx.lineTo(r * 0.45, 0); ctx.stroke();
    ctx.restore();
    for (let i = 0; i < 5; i++) { const a = R() * TAU; ellipsePath(ctx, cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85, 5 + R() * 4, 3, a); paint(ctx, '#5f9e3a', 1); }   // mech
  }
  function obstacle(ctx, o, R) {
    const n = (o.name || '').toLowerCase();
    if (n.includes('věž') || n.includes('vez')) ruinedTower(ctx, o, R);
    else if (n.includes('útes') || n.includes('utes') || o.width * o.height > 18000) cliff(ctx, o, R);
    else boulder(ctx, o, R);
  }
  // Místo po odstraněné překážce: tráva, vyšlapaná hlína a pár kamínků
  const cleanGrass = new Map();   // tráva pod překážkami (uložená před jejich nakreslením), ať odstranění nenechá čtverec
  const obstKey = function (o) { return o.x + ',' + o.y + ',' + o.width + ',' + o.height; };
  TDS.clearedObstacle = function (ctx, o) {
    const R = makeRng(hash('clr' + o.x + ',' + o.y)), clean = cleanGrass.get(obstKey(o));
    ctx.save(); roundRect(ctx, o.x - 6, o.y - 6, o.width + 12, o.height + 12, 24); ctx.clip();
    if (clean) ctx.drawImage(clean, o.x - 6, o.y - 6, o.width + 12, o.height + 12, o.x - 6, o.y - 6, o.width + 12, o.height + 12);
    else { ctx.fillStyle = GRASS; ctx.fill(); }
    ctx.restore();
    ellipsePath(ctx, o.x + o.width / 2, o.y + o.height / 2, o.width * 0.36, o.height * 0.3, 0); fillA(ctx, '#9b6b38', 0.45);
    for (let i = 0; i < 5; i++) stone(ctx, o.x + o.width * (0.25 + R() * 0.5), o.y + o.height * (0.25 + R() * 0.5), 2.5 + R() * 2, '#9aa0a6', R, 1);
    for (let i = 0; i < 4; i++) tuft(ctx, o.x + o.width * (0.15 + R() * 0.7), o.y + o.height * (0.2 + R() * 0.7), 3.5, R);
  };

  /* ---------- Jeskyně a hrad ---------- */
  function cave(ctx, x, y, ang, R) {   // cesta začíná na okraji mapy → jeskyni posunout dovnitř, ať je vidět
    ctx.save(); ctx.translate(x + Math.cos(ang) * 30, y + Math.sin(ang) * 30); ctx.rotate(ang);
    softShadow(ctx, -14, 2, 50, 56);
    for (let i = 0; i < 9; i++) { const a = PI / 2 + i / 8 * PI; stone(ctx, -10 + Math.cos(a) * 40, Math.sin(a) * 44, 15 + R() * 6, ['#80868d', '#8f959b', '#757b82'][(R() * 3) | 0], R, 2.4); }   // skalní oblouk
    ellipsePath(ctx, -6, 0, 26, 32, 0); paint(ctx, '#2a2320', 2.6);   // ústí
    ellipsePath(ctx, -10, 0, 19, 25, 0); ctx.fillStyle = '#16110f'; ctx.fill();
    ellipsePath(ctx, -14, 0, 11, 15, 0); ctx.fillStyle = '#0a0706'; ctx.fill();
    for (const sy of [-7, 7]) { ellipsePath(ctx, -12, sy, 3, 2.2, 0); ctx.fillStyle = '#d6f53b'; ctx.fill(); circlePath(ctx, -11.4, sy, 1); ctx.fillStyle = '#111'; ctx.fill(); }   // oči ve tmě
    ellipsePath(ctx, 14, 0, 16, 20, 0); paint(ctx, '#4fc93a', 2);   // slizová louže
    ellipsePath(ctx, 16, -3, 10, 12, 0); fillA(ctx, '#86ec5e', 0.8);
    ellipsePath(ctx, 19, -7, 4, 2.6, -0.4); fillA(ctx, '#e2ffc8', 0.9);
    for (const [dx, dy, r] of [[2, -27, 5], [4, 26, 4.5], [-2, -16, 3]]) { ctx.beginPath(); ctx.moveTo(dx - r, dy); ctx.quadraticCurveTo(dx, dy - r * 1.6, dx + r, dy); ctx.arc(dx, dy, r, 0, PI); ctx.closePath(); paint(ctx, '#4fc93a', 1.4); }   // kapky slizu
    for (let i = 0; i < 4; i++) { ellipsePath(ctx, -10 + (R() - 0.5) * 50, (R() < 0.5 ? -1 : 1) * (36 + R() * 10), 6 + R() * 4, 3, R() * PI); paint(ctx, '#5f9e3a', 1.1); }
    ctx.restore();
  }
  function castle(ctx, x, y, ang, R) {   // brána kousek před koncem cesty, hradba přesahuje přes okraj
    ctx.save(); ctx.translate(x - Math.cos(ang) * 44, y - Math.sin(ang) * 44); ctx.rotate(ang);
    softShadow(ctx, 40, 0, 46, 92);
    roundRect(ctx, -6, -78, 80, 156, 6); paint(ctx, '#9da3aa', 3);   // hradba
    ctx.save(); roundRect(ctx, -6, -78, 80, 156, 6); ctx.clip();
    ctx.strokeStyle = 'rgba(40,40,40,0.35)'; ctx.lineWidth = 1.2;
    for (let yy = -78, row = 0; yy < 78; yy += 12, row++) { ctx.beginPath(); ctx.moveTo(-6, yy); ctx.lineTo(74, yy); ctx.stroke(); for (let xx = -6 + (row % 2) * 10; xx < 74; xx += 20) { ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + 12); ctx.stroke(); } }
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-6, -78, 80, 10);
    ctx.restore();
    for (let i = -3; i <= 3; i++) { if (Math.abs(i) <= 1) continue; roundRect(ctx, -12, i * 20 - 6, 12, 12, 2); paint(ctx, '#b4b9bf', 2); }   // cimbuří
    // brána: dřevo s kováním a mříž
    roundRect(ctx, -10, -26, 20, 52, 4); paint(ctx, '#6e4320', 2.6);
    ctx.strokeStyle = 'rgba(30,15,5,0.6)'; ctx.lineWidth = 1.2; for (let yy = -20; yy < 26; yy += 8) { ctx.beginPath(); ctx.moveTo(-8, yy); ctx.lineTo(8, yy); ctx.stroke(); }
    ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 2.4; for (const yy of [-14, 12]) { ctx.beginPath(); ctx.moveTo(-9, yy); ctx.lineTo(9, yy); ctx.stroke(); }
    ctx.fillStyle = '#c9a227'; for (const yy of [-14, 12]) for (const xx of [-6, 6]) { circlePath(ctx, xx, yy, 1.5); ctx.fill(); }
    // dvě kulaté věže s kuželovou střechou (shora) a praporky
    for (const sy of [-1, 1]) {
      const ty = sy * 52;
      softShadow(ctx, 6, ty, 26, 26);
      circlePath(ctx, 4, ty, 26); paint(ctx, '#a9aeb4', 3);
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; roundRect(ctx, 4 + Math.cos(a) * 24 - 4, ty + Math.sin(a) * 24 - 4, 8, 8, 2); paint(ctx, '#bcc1c6', 1.6); }
      circlePath(ctx, 4, ty, 19); paint(ctx, '#c0392b', 2.4);   // střecha
      ctx.save(); circlePath(ctx, 4, ty, 19); ctx.clip();
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.beginPath(); ctx.moveTo(4, ty); ctx.lineTo(4 + Math.cos(a) * 20, ty + Math.sin(a) * 20); ctx.strokeStyle = 'rgba(80,10,5,0.5)'; ctx.lineWidth = 1.4; ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(4, ty); ctx.arc(4, ty, 19, PI, PI * 1.6); ctx.closePath(); fillA(ctx, '#fff', 0.22);
      ctx.restore();
      circlePath(ctx, 4, ty, 3); paint(ctx, '#ffd34a', 1.2);
      ctx.save(); ctx.translate(4, ty); ctx.rotate(-ang - 0.4);   // praporek vlaje vždy stejným směrem
      ctx.beginPath(); ctx.moveTo(0, -2.5); ctx.quadraticCurveTo(12, -5, 22, -1); ctx.quadraticCurveTo(12, 4, 0, 2.5); ctx.closePath(); paint(ctx, sy < 0 ? '#2f6fe0' : '#e23b3b', 1.4);
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- Celé pozadí ---------- */
  const cache = new Map();
  TDS.clearCacheMap = function () { cache.clear(); cleanGrass.clear(); };
  TDS.background = function (map) {
    const paths = map.paths || [], half = (map.track_width_px || 44) / 2, waters = map.water_zones || [], obst = map.obstacles || [];
    const key = (map.id || 'mapa') + '|' + paths.length;
    let c = cache.get(key);
    if (c) return c;
    c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'), R = makeRng(hash(key));
    const free = function (x, y, m) { return distToPaths(paths, x, y) > half + m && !inZones(waters, x, y, m) && !inZones(obst, x, y, m); };
    grass(ctx, R);
    for (let i = 0; i < 110; i++) { const x = R() * W, y = R() * H; if (free(x, y, 10)) tuft(ctx, x, y, 3 + R() * 3, R); }
    for (let i = 0; i < 46; i++) { const x = R() * W, y = R() * H; if (free(x, y, 14)) flowers(ctx, x, y, R); }
    for (let i = 0; i < 9; i++) { const x = R() * W, y = R() * H; if (free(x, y, 20)) mushroom(ctx, x, y, R); }
    for (let i = 0; i < 14; i++) { const x = R() * W, y = R() * H; if (free(x, y, 16)) stone(ctx, x, y, 3 + R() * 3, '#a3a8ad', R, 1.2); }
    if (obst.length) {   // kopie trávy před překážkami
      const clean = document.createElement('canvas'); clean.width = W; clean.height = H; clean.getContext('2d').drawImage(c, 0, 0);
      obst.forEach(function (o) { cleanGrass.set(obstKey(o), clean); });
    }
    waters.forEach(function (z) { pond(ctx, z, R); });
    road(ctx, paths, half, R);
    obst.forEach(function (o) { obstacle(ctx, o, R); });
    // stromy a keře jen při okrajích (nepletou se s místem na stavění)
    const trees = [];
    for (let i = 0; i < 90; i++) {
      const edge = R(), x = edge < 0.5 ? (R() < 0.5 ? R() * 46 : W - R() * 46) : R() * W, y = edge < 0.5 ? R() * H : (R() < 0.5 ? R() * 40 : H - R() * 40);
      if (!free(x, y, 34)) continue;
      trees.push([x, y, R()]);
    }
    trees.sort(function (a, b) { return a[1] - b[1]; });
    for (const [x, y, k] of trees) {
      if (k < 0.22) pine(ctx, x, y, 17 + R() * 8, R);
      else if (k < 0.45) bush(ctx, x, y, 11 + R() * 5, R);
      else canopy(ctx, x, y, 20 + R() * 10, ['#3f9a3a', '#4aa83f', '#56b546'][(R() * 3) | 0], R, k > 0.9 ? '#e8463a' : null);
    }
    // jeskyně na začátku cest, hrad na konci
    const starts = new Map(), ends = new Map();
    paths.forEach(function (p) {
      if (p.length < 2) return;
      const a = p[0], a2 = p[1], b = p[p.length - 1], b2 = p[p.length - 2];
      starts.set(a.x + ',' + a.y, [a.x, a.y, Math.atan2(a2.y - a.y, a2.x - a.x)]);
      ends.set(b.x + ',' + b.y, [b.x, b.y, Math.atan2(b.y - b2.y, b.x - b2.x)]);
    });
    starts.forEach(function (s) { cave(ctx, s[0], s[1], s[2], R); });
    ends.forEach(function (e) { castle(ctx, e[0], e[1], e[2], R); });
    cache.set(key, c);
    return c;
  };

  /* ---------- Živé prostředí (každý snímek) ---------- */
  const CLOUDS = [[0, 140, 1.0], [430, 470, 0.8], [820, 300, 1.2]];
  TDS.ambient = function (ctx, ts) {
    const t = ts / 1000;
    ctx.save();
    ctx.fillStyle = '#0a2a10';
    for (const [x0, y0, s] of CLOUDS) {   // stíny mraků pomalu plují přes mapu
      const x = ((x0 + t * 9 * s) % (W + 420)) - 210, y = y0 + Math.sin(t * 0.05 + x0) * 20;
      ctx.globalAlpha = 0.06;
      for (const [dx, dy, rx, ry] of [[0, 0, 90, 46], [-70, 12, 60, 34], [72, 10, 66, 36], [20, -24, 58, 30], [-30, 26, 54, 26]]) { ellipsePath(ctx, x + dx * s, y + dy * s, rx * s, ry * s, 0); ctx.fill(); }
    }
    ctx.restore();
    // motýli kolem okrajů mapy
    for (let i = 0; i < 3; i++) {
      const ph = t * (0.07 + i * 0.02) + i * 2.1, bx = W / 2 + Math.cos(ph) * (W * 0.46), by = H / 2 + Math.sin(ph * 1.3) * (H * 0.44);
      const flap = Math.abs(Math.sin(t * 14 + i)), dir = Math.atan2(Math.cos(ph * 1.3) * 1.3 * H * 0.44, -Math.sin(ph) * W * 0.46);
      ctx.save(); ctx.translate(bx, by + Math.sin(t * 3 + i) * 4); ctx.rotate(dir);
      const col = ['#ffd84a', '#ff8fb8', '#8fd3ff'][i];
      for (const sd of [-1, 1]) { ellipsePath(ctx, -1, sd * (2 + flap * 2.5), 3.4, 1.2 + flap * 2.6, sd * 0.4); paint(ctx, col, 0.8); }
      ellipsePath(ctx, 0, 0, 2.6, 0.9, 0); ctx.fillStyle = OUT; ctx.fill();
      ctx.restore();
    }
  };
})();

})();
/* ═══ td-super-slimes.js ═══ */
(function () {
/* td-super-slimes.js — Super grafika (td_gfx '2'): všichni slizáci a bossové. Registruje do window.TDSS:
 *   slime(ctx, id, x, y, r, ang, ts, s) — pohled shora, předek = směr pohybu (ang),
 *   slimeIcon(id, size), clearCacheSlimes().
 * Tělo se světlem shora zleva se NEotáčí (světlo zůstává na místě), natáčí se jen oči a ozdoby.
 * Stavy (zmrazení, hoření, kyselina, omráčení, dorůstání, lišta životů, pečeť) kreslí td-render.js.
 * s: camo, revealed, fort, hit, frozen, stunned, seed, burrowed, flying, enraged, healing, spawning,
 *    shellActive, magnetActive, chilling, shield. Styl jako td-super-a.js (obrys #111, bez rozmazání). */
(function () {
  'use strict';
  const TDS = window.TDSS || (window.TDSS = {});
  const OUT = '#111', PI = Math.PI, TAU = PI * 2, SC = 2;   // sprity se kreslí ve 2× rozlišení (ostré na hustých displejích)

  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const shadeMemo = new Map();
  function shade(hex, amt) {
    const key = hex + '|' + amt;
    let out = shadeMemo.get(key);
    if (out) return out;
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    out = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
    shadeMemo.set(key, out);
    return out;
  }
  function circlePath(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
  function ellipsePath(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function polyPath(ctx, pts) { ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
  function paint(ctx, fill, lw) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function fillA(ctx, col, a) { ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col; ctx.fill(); ctx.restore(); }
  function strokeOutlined(ctx, w, col) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = OUT; ctx.lineWidth = w + 2.4; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    ctx.restore();
  }
  function starPath(ctx, x, y, r1, r2, n, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + i * PI / n, r = i % 2 ? r2 : r1; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }
  function gem(ctx, x, y, r, col) {
    polyPath(ctx, [[x, y - r], [x + r * 0.85, y], [x, y + r], [x - r * 0.85, y]]); paint(ctx, col, Math.max(0.8, r * 0.35));
    polyPath(ctx, [[x, y - r], [x + r * 0.85, y], [x, y]]); fillA(ctx, '#fff', 0.4);
  }

  /* ---------- Vzhled slizáků ---------- */
  // col tělo, dark tmavší okraj (spočítá se), lw síla obrysu ×r; eyes: 'normal' | 'angry' | 'boss' | 'ghost' | 'squint' | 'sleepy'
  const LOOK = {
    kapicka_slizu: { col: '#60a5fa', shape: 'drop', eyes: 'normal', big: 1.15 },
    lucni_slizak: { col: '#4ade80', eyes: 'normal' },
    lesni_slizak: { col: '#f59e0b', eyes: 'normal' },
    bleskovy_sliz: { col: '#f472b6', eyes: 'angry', shape: 'sleek' },
    cerny_sliz: { col: '#2e2e35', eyes: 'angry', rim: '#6b6b78' },
    snezny_sliz: { col: '#eef6ff', eyes: 'normal', dark: '#a9c9ec', blush: true },
    runovy_sliz: { col: '#a855f7', eyes: 'normal' },
    prilbosliz: { col: '#94a3b8', eyes: 'normal' },
    duhovy_sliz: { col: '#f472b6', eyes: 'normal', rainbow: true },
    zlaty_sliz: { col: '#eab308', eyes: 'normal', shiny: true },
    slizovy_obr: { col: '#14b8a6', eyes: 'boss', boss: true },
    rudy_arcisliz: { col: '#dc2626', eyes: 'boss', boss: true },
    stinosliz_prizrak: { col: '#2a2563', eyes: 'ghost', boss: true, rim: '#6d5dd3', shape: 'ghost' },
    prastary_kral_slizu: { col: '#7e22ce', eyes: 'boss', boss: true },
    bublinkovy_sliz: { col: '#5eead4', eyes: 'normal', blush: true },
    zuivy_sliz: { col: '#dc2626', eyes: 'angry' },
    delivy_sliz: { col: '#84cc16', eyes: 'normal', shape: 'twin' },
    stitonos_sliz: { col: '#64748b', eyes: 'normal' },
    samansky_sliz: { col: '#059669', eyes: 'sleepy' },
    krtci_sliz: { col: '#92400e', eyes: 'squint' },
    magneticky_sliz: { col: '#cbd5e1', eyes: 'normal', dark: '#8a96a6' },
    mrazivy_plazivec: { col: '#7dd3fc', eyes: 'angry', shape: 'sleek' },
    kralovna_roje: { col: '#f59e0b', eyes: 'boss', boss: true },
    krystalovy_behemot: { col: '#4338ca', eyes: 'boss', boss: true },
  };
  const DEF = { col: '#4ade80', eyes: 'normal' };

  // Obrys těla: hladká uzavřená křivka kolem poloměru r(a); a = 0 je předek (+x)
  function bodyPath(ctx, r, shape) {
    const N = 20, pts = [];
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU, c = Math.cos(a);
      let q = r * (1 + 0.05 * c);
      if (shape === 'drop') q = r * (0.95 + 0.6 * Math.pow(Math.max(0, -c), 3));
      else if (shape === 'sleek') q = r * (1 + 0.1 * c) * (1 - 0.12 * Math.abs(Math.sin(a)));
      else if (shape === 'twin') q = r * (1 - 0.13 * Math.pow(Math.abs(Math.sin(a)), 8) * (c < 0.3 && c > -0.3 ? 1 : 0)) * (1 + 0.04 * c);
      else if (shape === 'ghost') q = r * (1 + 0.32 * Math.pow(Math.max(0, -c), 2) * (0.8 + 0.2 * Math.cos(a * 5)));
      pts.push([Math.cos(a) * q, Math.sin(a) * q]);
    }
    ctx.beginPath();
    const m0 = [(pts[N - 1][0] + pts[0][0]) / 2, (pts[N - 1][1] + pts[0][1]) / 2];
    ctx.moveTo(m0[0], m0[1]);
    for (let i = 0; i < N; i++) { const p = pts[i], n = pts[(i + 1) % N]; ctx.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); }
    ctx.closePath();
  }
  const lineW = function (r) { return Math.max(1.6, r * 0.15); };

  // Tělo (nenatočené, světlo shora zleva): výplň, tmavý půlměsíc vpravo dole, světlo vlevo nahoře, odlesk, bublinky
  // rot = natočení tvaru (u nesouměrných těl); cesta se sestaví natočená, světlo a stín zůstanou vlevo nahoře
  function drawBody(ctx, id, r, L, fort, rot) {
    const col = L.col, dark = L.dark || shade(col, -0.32), R = makeRng(hash(id));
    const shapeAt = function (q) { ctx.save(); ctx.rotate(rot || 0); bodyPath(ctx, q, L.shape); ctx.restore(); };
    shapeAt(r); paint(ctx, col, 0);
    ctx.save(); shapeAt(r); ctx.clip();
    circlePath(ctx, r * 0.3, r * 0.34, r * 1.02); fillA(ctx, dark, 0.95);   // stín vpravo dole
    circlePath(ctx, -r * 0.1, -r * 0.12, r * 0.92); fillA(ctx, L.rainbow ? '#fff' : col, L.rainbow ? 0.0 : 1);
    if (L.rainbow) {   // duha přes celé tělo (pruhy šikmo), stín přes ni
      const C = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
      ctx.save(); ctx.rotate(-0.7);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = C[i]; ctx.fillRect(-r * 1.6 + i * r * 0.53, -r * 1.6, r * 0.54, r * 3.2); }
      ctx.restore();
      ctx.beginPath(); ctx.arc(r * 0.3, r * 0.34, r * 1.02, 0, TAU); ctx.arc(-r * 0.1, -r * 0.12, r * 0.92, 0, TAU, true); fillA(ctx, '#000', 0.25);
    }
    if (L.rim) { shapeAt(r * 0.94); ctx.lineWidth = r * 0.12; ctx.strokeStyle = L.rim; ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1; }
    if (L.shiny) {   // zlatý: plošky jako nuget
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; polyPath(ctx, [[0, 0], [Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2], [Math.cos(a + 0.7) * r * 1.2, Math.sin(a + 0.7) * r * 1.2]]); fillA(ctx, i % 2 ? '#fff6b0' : '#a16207', 0.22); }
    }
    ellipsePath(ctx, -r * 0.32, -r * 0.36, r * 0.52, r * 0.32, -0.6); fillA(ctx, '#fff', 0.32);   // světlo
    for (let i = 0; i < 3; i++) { circlePath(ctx, (R() - 0.3) * r * 0.9, (R() - 0.2) * r * 0.9, r * (0.07 + R() * 0.07)); fillA(ctx, '#fff', 0.28); }   // bublinky v rosolu
    if (fort) {   // kamenný: pancíř z kamenů
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, d = i ? r * 0.62 : 0; polyStone(ctx, Math.cos(a) * d, Math.sin(a) * d, r * 0.36, R); }
    }
    ctx.restore();
    shapeAt(r); paint(ctx, null, lineW(r) * (L.boss ? 1.25 : 1));
    ellipsePath(ctx, -r * 0.45, -r * 0.5, r * 0.17, r * 0.1, -0.6); fillA(ctx, '#fff', 0.95);   // odlesk
    circlePath(ctx, -r * 0.22, -r * 0.6, r * 0.06); fillA(ctx, '#fff', 0.9);
  }
  function polyStone(ctx, x, y, s, R) {
    const n = 6, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU + R() * 0.5, q = s * (0.75 + R() * 0.3); pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
    polyPath(ctx, pts); paint(ctx, R() < 0.5 ? '#8e949a' : '#a3a8ad', Math.max(1, s * 0.14));
    ellipsePath(ctx, x - s * 0.25, y - s * 0.25, s * 0.35, s * 0.2, -0.5); fillA(ctx, '#fff', 0.35);
  }

  // Koruna shora: zlatý prstenec s hroty ven a drahokamy
  function crown(ctx, x, y, s, gemCol, n) {
    n = n || 6;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, a1 = a - PI / n * 0.55, a2 = a + PI / n * 0.55;
      polyPath(ctx, [[x + Math.cos(a1) * s, y + Math.sin(a1) * s], [x + Math.cos(a) * s * 1.55, y + Math.sin(a) * s * 1.55], [x + Math.cos(a2) * s, y + Math.sin(a2) * s]]);
      paint(ctx, '#f5c518', Math.max(1, s * 0.16));
      circlePath(ctx, x + Math.cos(a) * s * 1.5, y + Math.sin(a) * s * 1.5, s * 0.16); paint(ctx, i % 2 ? gemCol : '#fff', Math.max(0.7, s * 0.08));
    }
    circlePath(ctx, x, y, s); ctx.lineWidth = s * 0.42; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = s * 0.3; ctx.strokeStyle = '#f5c518'; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, s, PI * 1.05, PI * 1.6); ctx.lineWidth = s * 0.1; ctx.strokeStyle = '#fff6b0'; ctx.stroke();
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU; gem(ctx, x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.2, gemCol); }
  }
  function leaf(ctx, x, y, len, w, a, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -w, len, 0); ctx.quadraticCurveTo(len * 0.5, w, 0, 0); ctx.closePath(); paint(ctx, col, Math.max(0.9, w * 0.3));
    ctx.beginPath(); ctx.moveTo(len * 0.1, 0); ctx.lineTo(len * 0.85, 0); ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = Math.max(0.6, w * 0.15); ctx.stroke();
    ctx.restore();
  }
  function rune(ctx, x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-s * 0.55, 0); ctx.lineTo(s * 0.55, 0); ctx.moveTo(0, -s * 0.5); ctx.lineTo(s * 0.4, -s * 0.15); ctx.moveTo(0, s * 0.5); ctx.lineTo(-s * 0.4, s * 0.15); ctx.moveTo(-s * 0.3, -s * 0.45); ctx.lineTo(-s * 0.05, -s * 0.1);
    ctx.strokeStyle = col; ctx.globalAlpha = 0.4; ctx.lineWidth = s * 0.45; ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = s * 0.16; ctx.strokeStyle = '#f5e8ff'; ctx.stroke();
    ctx.restore();
  }

  // Ozdoby v souřadnicích těla (+x = předek). layer 'under' (pod tělem) nebo 'over' (na těle)
  function decor(ctx, id, r, layer, R) {
    const lw = lineW(r) * 0.8;
    switch (id) {
      case 'lucni_slizak':
        if (layer === 'over') { leaf(ctx, -r * 0.25, 0, r * 0.75, r * 0.26, -2.4, '#3fa34d'); leaf(ctx, -r * 0.25, 0, r * 0.65, r * 0.24, 2.5, '#58c060'); circlePath(ctx, -r * 0.25, 0, r * 0.1); paint(ctx, '#3fa34d', lw * 0.7); }
        break;
      case 'lesni_slizak':   // čepička žaludu
        if (layer === 'over') {
          circlePath(ctx, -r * 0.28, 0, r * 0.5); paint(ctx, '#8b5a2b', lw);
          ctx.save(); circlePath(ctx, -r * 0.28, 0, r * 0.5); ctx.clip(); ctx.strokeStyle = 'rgba(40,20,5,0.55)'; ctx.lineWidth = Math.max(0.7, r * 0.05);
          for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(-r * 0.8 + i * r * 0.2, -r * 0.6); ctx.lineTo(-r * 0.2 + i * r * 0.2, r * 0.6); ctx.moveTo(-r * 0.2 + i * r * 0.2, -r * 0.6); ctx.lineTo(-r * 0.8 + i * r * 0.2, r * 0.6); ctx.stroke(); }
          ctx.restore();
          ctx.beginPath(); ctx.moveTo(-r * 0.3, 0); ctx.lineTo(-r * 0.62, -r * 0.18); strokeOutlined(ctx, r * 0.1, '#6b4320');
          leaf(ctx, -r * 0.55, -r * 0.15, r * 0.45, r * 0.16, -2.2, '#5fae3b');
        }
        break;
      case 'bleskovy_sliz':   // blesk na zádech a ostré „vlasy“ dozadu
        if (layer === 'under') { for (const sd of [-1, 0, 1]) { polyPath(ctx, [[-r * 0.6, sd * r * 0.35 - r * 0.15], [-r * 1.35, sd * r * 0.55], [-r * 0.6, sd * r * 0.35 + r * 0.15]]); paint(ctx, '#f9a8d4', lw); } }
        if (layer === 'over') { polyPath(ctx, [[r * 0.05, -r * 0.55], [-r * 0.25, -r * 0.02], [-r * 0.02, -r * 0.02], [-r * 0.3, r * 0.55], [r * 0.18, -r * 0.1], [-r * 0.05, -r * 0.1]]); paint(ctx, '#fde047', lw * 0.9); }
        break;
      case 'cerny_sliz':   // kovové kroužky: odolný proti výbuchům
        if (layer === 'over') { for (const [x, y] of [[-r * 0.3, -r * 0.45], [-r * 0.45, r * 0.3], [-r * 0.05, r * 0.55]]) { circlePath(ctx, x, y, r * 0.13); paint(ctx, '#71717a', lw * 0.6); circlePath(ctx, x - r * 0.03, y - r * 0.03, r * 0.05); fillA(ctx, '#fff', 0.7); } }
        break;
      case 'snezny_sliz':
        if (layer === 'over') {
          ctx.save(); ctx.translate(-r * 0.3, 0); ctx.lineCap = 'round';
          for (let i = 0; i < 3; i++) { ctx.rotate(PI / 3); ctx.beginPath(); ctx.moveTo(-r * 0.4, 0); ctx.lineTo(r * 0.4, 0); ctx.moveTo(r * 0.25, 0); ctx.lineTo(r * 0.35, -r * 0.1); ctx.moveTo(r * 0.25, 0); ctx.lineTo(r * 0.35, r * 0.1); ctx.moveTo(-r * 0.25, 0); ctx.lineTo(-r * 0.35, -r * 0.1); ctx.moveTo(-r * 0.25, 0); ctx.lineTo(-r * 0.35, r * 0.1); ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = Math.max(1, r * 0.09); ctx.stroke(); }
          ctx.restore();
        }
        break;
      case 'runovy_sliz':
        if (layer === 'over') { rune(ctx, -r * 0.25, 0, r * 0.75, '#e9d5ff'); }
        break;
      case 'prilbosliz':   // železná přilba s hřebenem; oči koukají zpod kšiltu
        if (layer === 'over') {
          ctx.beginPath(); ctx.arc(-r * 0.1, 0, r * 0.86, PI * 0.38, PI * 1.62); ctx.lineTo(r * 0.28, -r * 0.62); ctx.quadraticCurveTo(r * 0.12, 0, r * 0.28, r * 0.62); ctx.closePath(); paint(ctx, '#9ca3af', lw);
          ctx.save(); ctx.clip(); ellipsePath(ctx, -r * 0.4, -r * 0.35, r * 0.4, r * 0.25, -0.5); fillA(ctx, '#fff', 0.4); ellipsePath(ctx, 0, r * 0.4, r * 0.7, r * 0.35); fillA(ctx, '#000', 0.2); ctx.restore();
          roundRectP(ctx, -r * 0.8, -r * 0.09, r * 0.95, r * 0.18, r * 0.08); paint(ctx, '#c0392b', lw * 0.8);   // hřeben
          for (const [x, y] of [[-r * 0.3, -r * 0.6], [-r * 0.3, r * 0.6], [r * 0.15, -r * 0.5], [r * 0.15, r * 0.5]]) { circlePath(ctx, x, y, r * 0.07); paint(ctx, '#d1d5db', lw * 0.4); }
        }
        break;
      case 'zlaty_sliz':
        if (layer === 'over') { ctx.fillStyle = '#fffbe0'; starPath(ctx, -r * 0.25, -r * 0.2, r * 0.22, r * 0.07, 4, 0); ctx.fill(); starPath(ctx, -r * 0.5, r * 0.35, r * 0.14, r * 0.05, 4, 0.4); ctx.fill(); }
        break;
      case 'duhovy_sliz':
        if (layer === 'over') { ctx.fillStyle = '#fff'; starPath(ctx, -r * 0.35, r * 0.3, r * 0.16, r * 0.05, 4, 0); ctx.fill(); }
        break;
      case 'slizovy_obr':   // obr: ruce po stranách, kosti v rosolu, malá koruna
        if (layer === 'under') { for (const sd of [-1, 1]) { circlePath(ctx, r * 0.35, sd * r * 0.95, r * 0.32); paint(ctx, '#0f9488', lw); circlePath(ctx, r * 0.5, sd * r * 1.05, r * 0.12); fillA(ctx, '#fff', 0.3); } }
        if (layer === 'over') {
          for (const [x, y, a] of [[-r * 0.45, r * 0.35, 0.6], [-r * 0.1, -r * 0.5, -0.4]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-r * 0.16, 0); ctx.lineTo(r * 0.16, 0); strokeOutlined(ctx, r * 0.06, '#f5f5f4'); for (const e of [-1, 1]) { circlePath(ctx, e * r * 0.17, -r * 0.04, r * 0.05); paint(ctx, '#f5f5f4', 0.8); circlePath(ctx, e * r * 0.17, r * 0.04, r * 0.05); paint(ctx, '#f5f5f4', 0.8); } ctx.restore(); }
          crown(ctx, -r * 0.35, 0, r * 0.2, '#22d3ee', 5);
        }
        break;
      case 'rudy_arcisliz':   // plamenné ostny dozadu, rohy, koruna s rubíny
        if (layer === 'under') { for (let i = -2; i <= 2; i++) { const a = PI + i * 0.38; ctx.save(); ctx.rotate(a); polyPath(ctx, [[r * 0.8, -r * 0.2], [r * 1.35, 0], [r * 0.8, r * 0.2]]); paint(ctx, i % 2 ? '#f97316' : '#fb923c', lw); polyPath(ctx, [[r * 0.85, -r * 0.08], [r * 1.15, 0], [r * 0.85, r * 0.08]]); fillA(ctx, '#fde047', 0.9); ctx.restore(); } }
        if (layer === 'over') {
          for (const sd of [-1, 1]) {   // zahnuté kostěné rohy
            ctx.beginPath(); ctx.moveTo(r * 0.02, sd * r * 0.5); ctx.quadraticCurveTo(r * 0.05, sd * r * 0.98, -r * 0.42, sd * r * 1.08); ctx.quadraticCurveTo(-r * 0.12, sd * r * 0.82, -r * 0.22, sd * r * 0.5); ctx.closePath(); paint(ctx, '#f5e6c8', lw);
            ctx.beginPath(); ctx.moveTo(-r * 0.05, sd * r * 0.62); ctx.lineTo(-r * 0.18, sd * r * 0.64); ctx.moveTo(-r * 0.12, sd * r * 0.8); ctx.lineTo(-r * 0.25, sd * r * 0.8); ctx.strokeStyle = 'rgba(90,60,30,0.6)'; ctx.lineWidth = Math.max(0.8, r * 0.04); ctx.stroke();
          }
          crown(ctx, -r * 0.35, 0, r * 0.24, '#ef4444', 6);
        }
        break;
      case 'stinosliz_prizrak':   // přízrak: kápě, zbroj na ramenou, mlžné cáry
        if (layer === 'under') { for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-r * 0.8, i * r * 0.45); ctx.quadraticCurveTo(-r * 1.3, i * r * 0.7 + r * 0.2, -r * 1.6, i * r * 0.5); ctx.strokeStyle = 'rgba(109,93,211,0.45)'; ctx.lineWidth = r * 0.22; ctx.lineCap = 'round'; ctx.stroke(); } }
        if (layer === 'over') {
          for (const sd of [-1, 1]) {   // kovové nárameníky s hroty
            ellipsePath(ctx, -r * 0.2, sd * r * 0.66, r * 0.3, r * 0.2, 0); paint(ctx, '#6b7280', lw);
            ellipsePath(ctx, -r * 0.28, sd * r * 0.6, r * 0.14, r * 0.07, 0); fillA(ctx, '#fff', 0.45);
            polyPath(ctx, [[-r * 0.1, sd * r * 0.78], [-r * 0.2, sd * r * 1.08], [-r * 0.32, sd * r * 0.8]]); paint(ctx, '#d1d5db', lw * 0.7);
          }
          for (let i = 0; i < 3; i++) { const a = PI * 0.75 + i * PI * 0.25; circlePath(ctx, -r * 0.2 + Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.08); fillA(ctx, '#a78bfa', 0.8); }   // duchovní světélka
        }
        break;
      case 'prastary_kral_slizu':   // král: plášť s hermelínem vzadu, velká koruna, žezlo
        if (layer === 'under') {
          ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.95); ctx.quadraticCurveTo(-r * 1.25, -r * 1.05, -r * 1.42, 0); ctx.quadraticCurveTo(-r * 1.25, r * 1.05, -r * 0.2, r * 0.95); ctx.closePath(); paint(ctx, '#b91c1c', lw);
          ctx.beginPath(); ctx.moveTo(-r * 1.0, -r * 0.82); ctx.quadraticCurveTo(-r * 1.5, 0, -r * 1.0, r * 0.82); ctx.lineWidth = r * 0.16; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = r * 0.12; ctx.strokeStyle = '#f8fafc'; ctx.stroke();
          for (let i = -3; i <= 3; i++) { const t = i / 3.5, x = -r * 1.0 - (1 - t * t) * r * 0.37, y = t * r * 0.8; circlePath(ctx, x, y, r * 0.025); ctx.fillStyle = OUT; ctx.fill(); }
          ctx.save(); ctx.translate(r * 0.55, r * 0.95); ctx.rotate(0.5); ctx.beginPath(); ctx.moveTo(-r * 0.55, 0); ctx.lineTo(r * 0.35, 0); strokeOutlined(ctx, r * 0.07, '#a16207'); circlePath(ctx, r * 0.4, 0, r * 0.12); paint(ctx, '#f5c518', lw * 0.6); gem(ctx, r * 0.4, 0, r * 0.07, '#a855f7'); ctx.restore();
        }
        if (layer === 'over') crown(ctx, -r * 0.3, 0, r * 0.26, '#a855f7', 8);
        break;
      case 'bublinkovy_sliz':
        if (layer === 'over') { for (const [x, y, q] of [[-r * 0.4, r * 0.4, 0.13], [-r * 0.55, -r * 0.2, 0.09]]) { circlePath(ctx, x, y, r * q); ctx.lineWidth = Math.max(0.8, r * 0.05); ctx.strokeStyle = '#ecfeff'; ctx.stroke(); } }
        break;
      case 'zuivy_sliz':   // rohy a značka vzteku
        if (layer === 'over') {
          for (const sd of [-1, 1]) { polyPath(ctx, [[-r * 0.05, sd * r * 0.38], [-r * 0.55, sd * r * 0.95], [-r * 0.35, sd * r * 0.3]]); paint(ctx, '#3f0d0d', lw); }
          ctx.save(); ctx.translate(-r * 0.4, -r * 0.05); ctx.strokeStyle = '#fecaca'; ctx.lineWidth = Math.max(1, r * 0.1); ctx.lineCap = 'round';
          const k = r * 0.15; for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { ctx.beginPath(); ctx.moveTo(a * k * 0.4, b * k * 1.3); ctx.quadraticCurveTo(a * k * 0.4, b * k * 0.4, a * k * 1.3, b * k * 0.4); ctx.stroke(); }
          ctx.restore();
        }
        break;
      case 'delivy_sliz':   // šev napříč a pupen vzadu
        if (layer === 'under') { circlePath(ctx, -r * 0.95, r * 0.25, r * 0.38); paint(ctx, '#65a30d', lw); circlePath(ctx, -r * 0.88, r * 0.15, r * 0.07); ctx.fillStyle = OUT; ctx.fill(); }
        if (layer === 'over') { ctx.save(); ctx.setLineDash([r * 0.16, r * 0.12]); ctx.beginPath(); ctx.moveTo(-r * 0.05, -r * 0.95); ctx.quadraticCurveTo(-r * 0.2, 0, -r * 0.05, r * 0.95); ctx.strokeStyle = 'rgba(30,50,10,0.75)'; ctx.lineWidth = Math.max(1, r * 0.09); ctx.stroke(); ctx.restore(); }
        break;
      case 'stitonos_sliz':   // štít vpředu vlevo, přilba
        if (layer === 'over') {
          circlePath(ctx, -r * 0.25, 0, r * 0.55); paint(ctx, '#94a3b8', lw);
          ctx.save(); circlePath(ctx, -r * 0.25, 0, r * 0.55); ctx.clip(); ellipsePath(ctx, -r * 0.45, -r * 0.25, r * 0.3, r * 0.18, -0.5); fillA(ctx, '#fff', 0.45); ctx.restore();
          roundRectP(ctx, -r * 0.65, -r * 0.07, r * 0.75, r * 0.14, r * 0.06); paint(ctx, '#e2e8f0', lw * 0.6);
          ctx.save(); ctx.translate(r * 0.45, -r * 0.72); ctx.rotate(-0.35);
          ellipsePath(ctx, 0, 0, r * 0.28, r * 0.58, 0); paint(ctx, '#92400e', lw);
          ctx.beginPath(); ctx.ellipse(0, 0, r * 0.28, r * 0.58, 0, 0, TAU); ctx.lineWidth = r * 0.1; ctx.strokeStyle = '#cbd5e1'; ctx.stroke();
          circlePath(ctx, 0, 0, r * 0.11); paint(ctx, '#e2e8f0', lw * 0.6);
          ctx.restore();
        }
        break;
      case 'samansky_sliz':   // čelenka s pery, válečné barvy, hůl s koulí
        if (layer === 'under') { ctx.save(); ctx.translate(r * 0.2, r * 0.85); ctx.rotate(-0.2); ctx.beginPath(); ctx.moveTo(-r * 0.7, 0); ctx.lineTo(r * 0.55, 0); strokeOutlined(ctx, r * 0.1, '#7c4a1e'); ctx.restore(); }
        if (layer === 'over') {
          for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(r * 0.05 - i * r * 0.18, sd * r * 0.45); ctx.lineTo(-r * 0.05 - i * r * 0.18, sd * r * 0.68); ctx.strokeStyle = '#fde68a'; ctx.lineWidth = Math.max(1, r * 0.08); ctx.lineCap = 'round'; ctx.stroke(); }
          ctx.beginPath(); ctx.arc(-r * 0.2, 0, r * 0.52, PI * 0.5, PI * 1.5); ctx.lineWidth = r * 0.2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = r * 0.13; ctx.strokeStyle = '#b45309'; ctx.stroke();
          const F = ['#ef4444', '#facc15', '#3b82f6', '#22c55e', '#f97316'];
          for (let i = 0; i < 5; i++) { const a = PI * 0.62 + i * PI * 0.19; leaf(ctx, -r * 0.2 + Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.6, r * 0.14, a, F[i]); }
        }
        break;
      case 'krtci_sliz':   // hrabáky vpředu, růžový čumák, hlína na zádech
        if (layer === 'under') { for (const sd of [-1, 1]) { ellipsePath(ctx, r * 0.65, sd * r * 0.7, r * 0.3, r * 0.2, sd * 0.5); paint(ctx, '#fbcfe8', lw); for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(r * 0.85, sd * r * 0.7 + k * r * 0.1); ctx.lineTo(r * 1.05, sd * r * 0.75 + k * r * 0.12); ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = Math.max(1, r * 0.07); ctx.lineCap = 'round'; ctx.stroke(); } } }
        if (layer === 'over') {
          for (const [x, y, q] of [[-r * 0.45, -r * 0.3, 0.2], [-r * 0.2, r * 0.42, 0.15], [-r * 0.6, r * 0.2, 0.12]]) { circlePath(ctx, x, y, r * q); fillA(ctx, '#451a03', 0.55); }
          ellipsePath(ctx, r * 0.88, 0, r * 0.2, r * 0.17, 0); paint(ctx, '#f472b6', lw * 0.8); circlePath(ctx, r * 0.84, -r * 0.05, r * 0.05); fillA(ctx, '#fff', 0.8);
        }
        break;
      case 'magneticky_sliz':   // podkovový magnet na zádech a nýty
        if (layer === 'over') {
          for (const [x, y] of [[r * 0.1, -r * 0.62], [r * 0.1, r * 0.62], [-r * 0.6, -r * 0.45], [-r * 0.6, r * 0.45]]) { circlePath(ctx, x, y, r * 0.07); paint(ctx, '#64748b', lw * 0.4); }
          ctx.beginPath(); ctx.arc(-r * 0.25, 0, r * 0.38, PI * 0.5, PI * 1.5); ctx.lineWidth = r * 0.34; ctx.strokeStyle = OUT; ctx.lineCap = 'butt'; ctx.stroke(); ctx.lineWidth = r * 0.24; ctx.strokeStyle = '#dc2626'; ctx.stroke();
          for (const sd of [-1, 1]) { roundRectP(ctx, -r * 0.27, sd * r * 0.38 - r * 0.12, r * 0.3, r * 0.24, r * 0.04); paint(ctx, '#e5e7eb', lw * 0.7); }
          ctx.beginPath(); ctx.arc(-r * 0.25, 0, r * 0.4, PI * 0.8, PI * 1.2); ctx.lineWidth = r * 0.06; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke();
        }
        break;
      case 'mrazivy_plazivec':   // rampouchy po hřbetě
        if (layer === 'over') {
          for (let i = 0; i < 5; i++) { const x = -r * 0.75 + i * r * 0.28, h = r * (0.32 + (i % 2) * 0.14); polyPath(ctx, [[x - r * 0.12, -h * 0.2], [x, -h], [x + r * 0.12, -h * 0.2], [x + r * 0.12, h * 0.2], [x, h], [x - r * 0.12, h * 0.2]]); paint(ctx, '#e0f2fe', lw * 0.7); }
        }
        break;
      case 'kralovna_roje':   // průsvitná křídla (živě), pruhy, tykadla, koruna
        if (layer === 'over') {
          ctx.save(); bodyPath(ctx, r * 0.98); ctx.clip();
          for (const x of [-r * 0.15, -r * 0.5, -r * 0.85]) { ctx.beginPath(); ctx.rect(x - r * 0.09, -r, r * 0.18, r * 2); fillA(ctx, '#3b2506', 0.75); }
          ctx.restore();
          for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(r * 0.7, sd * r * 0.25); ctx.quadraticCurveTo(r * 1.15, sd * r * 0.35, r * 1.3, sd * r * 0.65); strokeOutlined(ctx, r * 0.05, '#3b2506'); circlePath(ctx, r * 1.3, sd * r * 0.65, r * 0.08); paint(ctx, '#3b2506', 0.8); }
          crown(ctx, -r * 0.05, 0, r * 0.2, '#ef4444', 5);
        }
        break;
      case 'krystalovy_behemot':   // krystaly prorůstající hřbetem
        if (layer === 'over') {
          for (const [x, y, h, a] of [[-r * 0.5, -r * 0.35, 0.45, -0.7], [-r * 0.3, r * 0.4, 0.5, 0.6], [-r * 0.7, r * 0.05, 0.55, 0.05], [-r * 0.05, -r * 0.55, 0.35, -1.3], [-r * 0.05, r * 0.6, 0.35, 1.3]]) {
            ctx.save(); ctx.translate(x, y); ctx.rotate(a + PI);
            const w = r * 0.14;
            polyPath(ctx, [[0, -w], [r * h * 0.75, -w * 0.8], [r * h, 0], [r * h * 0.75, w * 0.8], [0, w]]); paint(ctx, '#a5b4fc', lw * 0.8);
            polyPath(ctx, [[0, -w], [r * h * 0.75, -w * 0.8], [r * h, 0], [0, 0]]); fillA(ctx, '#fff', 0.45);
            ctx.restore();
          }
          crown(ctx, r * 0.1, 0, r * 0.16, '#a5b4fc', 5);
        }
        break;
    }
  }
  function roundRectP(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* ---------- Oči (živě: mrkání, pohled dopředu) ---------- */
  function eyes(ctx, id, r, L, ts, seed, s) {
    const kind = (s.enraged && L.eyes === 'normal') ? 'angry' : L.eyes, big = L.big || 1;
    const ex = r * (id === 'krtci_sliz' ? 0.45 : 0.38), ey = r * 0.33 * (L.boss ? 0.9 : 1), er = r * 0.24 * big * (L.boss ? 0.8 : 1);
    const blink = ((ts / 1000 + (seed % 97) * 0.37) % 4.2) < 0.12;
    for (const sd of [-1, 1]) {
      const x = ex, y = sd * ey;
      if (kind === 'ghost') {   // svítící oči bez bělma, šikmé
        ellipsePath(ctx, x, y, er * 1.25, er * 0.85, sd * 0.4); fillA(ctx, '#a78bfa', 0.45);
        ellipsePath(ctx, x, y, er * 0.85, er * 0.5, sd * 0.4); paint(ctx, '#c4b5fd', Math.max(1, r * 0.06));
        ellipsePath(ctx, x + er * 0.15, y, er * 0.4, er * 0.24, sd * 0.4); ctx.fillStyle = '#fff'; ctx.fill();
        continue;
      }
      if (kind === 'squint' || blink || s.stunned) {   // zavřené oko = oblouček
        ctx.beginPath(); ctx.arc(x - er * 0.2, y, er * 0.7, -PI / 2.4, PI / 2.4); ctx.lineWidth = Math.max(1.2, r * 0.09); ctx.strokeStyle = OUT; ctx.lineCap = 'round'; ctx.stroke();
        continue;
      }
      ellipsePath(ctx, x, y, er * 0.95, er, 0); paint(ctx, '#fff', Math.max(1, r * 0.08));
      const pr = er * (kind === 'sleepy' ? 0.5 : 0.56);
      circlePath(ctx, x + er * 0.32, y + sd * er * 0.05, pr); ctx.fillStyle = kind === 'boss' ? '#b91c1c' : '#111'; ctx.fill();
      if (kind === 'boss') { circlePath(ctx, x + er * 0.32, y, pr * 0.45); ctx.fillStyle = '#111'; ctx.fill(); }
      circlePath(ctx, x + er * 0.15, y - er * 0.25, pr * 0.38); ctx.fillStyle = '#fff'; ctx.fill();
      if (kind === 'sleepy') {   // přivřená víčka (zadní polovina oka)
        ctx.beginPath(); ctx.ellipse(x, y, er * 0.95, er, 0, PI * 0.5, PI * 1.5); ctx.closePath(); ctx.fillStyle = shade(L.col, -0.15); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x, y - er); ctx.lineTo(x, y + er); ctx.lineWidth = Math.max(1, r * 0.07); ctx.strokeStyle = OUT; ctx.stroke();
      }
      if (kind === 'angry' || kind === 'boss') {   // obočí (šikmo dovnitř)
        ctx.beginPath(); ctx.moveTo(x - er * 0.9, y + sd * er * 1.05); ctx.lineTo(x + er * 0.7, y + sd * er * 0.25);
        ctx.lineWidth = Math.max(1.4, r * (L.boss ? 0.12 : 0.13)); ctx.strokeStyle = OUT; ctx.lineCap = 'round'; ctx.stroke();
      }
    }
    if (L.blush) for (const sd of [-1, 1]) { ellipsePath(ctx, ex - r * 0.05, sd * (ey + er * 1.15), er * 0.45, er * 0.25, 0); fillA(ctx, '#fb7185', 0.5); }
  }

  /* ---------- Mezipaměť spritů ---------- */
  const cache = new Map();
  TDS.clearCacheSlimes = function () { cache.clear(); };
  function sprite(key, r, draw) {
    let c = cache.get(key);
    if (!c) {
      const S = Math.ceil(r * 3.6 * SC); c = document.createElement('canvas'); c.width = c.height = S;
      const g = c.getContext('2d'); g.translate(S / 2, S / 2); g.scale(SC, SC);
      try { draw(g); } catch (_) { /* nic */ }
      cache.set(key, c);
    }
    return c;
  }
  function put(ctx, c) { const h = c.width / SC / 2; ctx.drawImage(c, -h, -h, h * 2, h * 2); }

  /* ---------- Vykreslení slizáka ---------- */
  TDS.slime = function (ctx, id, x, y, r, ang, ts, s) {
    s = s || {};
    const L = LOOK[id] || DEF, seed = s.seed || 0, still = !!(s.frozen || s.stunned);
    const asym = L.shape === 'drop' || L.shape === 'sleek' || L.shape === 'ghost' || L.shape === 'twin';
    if (s.burrowed) { burrowed(ctx, x, y, r, ang, ts); return; }
    const ph = still ? 0 : ts * 0.011 + seed * 1.7, st = still ? 0 : Math.sin(ph) * 0.09;   // houpání: natažení ve směru pohybu
    const lift = s.flying ? r * 0.55 + Math.sin(ts * 0.004 + seed) * 2 : 0;
    ctx.save();
    // stín
    ctx.fillStyle = '#000'; ctx.globalAlpha = s.flying ? 0.16 : 0.22;
    ellipsePath(ctx, x + r * 0.22 + 2, y + r * 0.28 + 3 + lift * 0.4, r * (1 + st) * (s.flying ? 0.8 : 1), r * (1 - st) * (s.flying ? 0.7 : 0.92), ang); ctx.fill();
    ctx.globalAlpha = (s.camo && !s.revealed) ? 0.42 : 1;
    ctx.translate(x, y - lift);
    ctx.save(); ctx.rotate(ang); ctx.scale(1 + st, 1 - st);
    if (id === 'kralovna_roje') wings(ctx, r, ts, seed);
    put(ctx, sprite(id + '|u|' + r, r, function (g) { decor(g, id, r, 'under', makeRng(hash(id))); }));
    ctx.restore();
    // tělo se natahuje ve směru pohybu, ale světlo zůstává vlevo nahoře; nesouměrná těla mají 8 předkreslených směrů
    ctx.save(); ctx.rotate(ang); ctx.scale(1 + st, 1 - st); ctx.rotate(-ang);
    const qi = asym ? ((Math.round(ang / (PI / 4)) % 8) + 8) % 8 : 0, q = qi * PI / 4;
    if (asym) ctx.rotate(ang - q - (ang - q > PI ? TAU : ang - q < -PI ? -TAU : 0));
    put(ctx, sprite(id + '|b|' + r + '|' + (s.fort ? 1 : 0) + '|' + qi, r, function (g) { drawBody(g, id, r, L, s.fort, q); }));
    ctx.restore();
    ctx.save(); ctx.rotate(ang); ctx.scale(1 + st, 1 - st);
    put(ctx, sprite(id + '|o|' + r, r, function (g) { decor(g, id, r, 'over', makeRng(hash(id) + 7)); }));
    eyes(ctx, id, r, L, ts, seed, s);
    live(ctx, id, r, ts, s);
    ctx.restore();
    if (s.hit) { circlePath(ctx, 0, 0, r * 0.95); fillA(ctx, '#fff', 0.45); }
    if (id === 'bublinkovy_sliz') bubble(ctx, r, ts);
    ctx.restore();
  };

  // Živé části: plamínky šamanovy koule, krystaly behemota, mrazivý dech, jiskry blesku, magnet
  function live(ctx, id, r, ts, s) {
    const t = ts / 1000;
    if (id === 'samansky_sliz') {
      const glow = s.healing ? 1 : 0.35 + Math.sin(t * 3) * 0.15;
      ctx.save(); ctx.translate(r * 0.75, r * 0.72);
      circlePath(ctx, 0, 0, r * (0.32 + glow * 0.18)); fillA(ctx, '#86efac', 0.35 * glow + 0.1);
      circlePath(ctx, 0, 0, r * 0.2); paint(ctx, '#4ade80', Math.max(0.8, r * 0.06)); circlePath(ctx, -r * 0.06, -r * 0.06, r * 0.07); fillA(ctx, '#fff', 0.9);
      ctx.restore();
    }
    if (id === 'bleskovy_sliz' && !s.frozen && !s.stunned) {
      for (let i = 0; i < 3; i++) { const k = (t * 6 + i / 3) % 1; ctx.save(); ctx.globalAlpha *= 1 - k; ctx.fillStyle = '#fde047'; starPath(ctx, -r * (1.1 + k * 1.2), Math.sin(i * 2.1 + t * 9) * r * 0.5, r * 0.2, r * 0.07, 4, t * 4); ctx.fill(); ctx.restore(); }
    }
    if (id === 'mrazivy_plazivec' && s.chilling) {
      ctx.save(); ctx.globalAlpha *= 0.55; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = Math.max(1, r * 0.08); ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const a = t * 1.5 + i * 2.1, px = Math.cos(a) * r * 1.35, py = Math.sin(a) * r * 1.35; for (let k = 0; k < 3; k++) { const b = k * PI / 3; ctx.beginPath(); ctx.moveTo(px - Math.cos(b) * r * 0.14, py - Math.sin(b) * r * 0.14); ctx.lineTo(px + Math.cos(b) * r * 0.14, py + Math.sin(b) * r * 0.14); ctx.stroke(); } }
      ctx.restore();
    }
    if (id === 'magneticky_sliz' && s.magnetActive) {
      ctx.save(); ctx.globalAlpha *= 0.5 + Math.sin(t * 8) * 0.3; ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = Math.max(1, r * 0.07);
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(-r * 0.25, sd * r * 0.38, r * 0.3, sd > 0 ? 0 : PI, sd > 0 ? PI : TAU); ctx.stroke(); }
      ctx.restore();
    }
    if (id === 'krystalovy_behemot' && (s.shellActive || s.prism)) {
      ctx.save(); ctx.globalAlpha *= 0.45 + Math.sin(t * 10) * 0.2; circlePath(ctx, -r * 0.3, 0, r * 0.9); ctx.fillStyle = '#c7d2fe'; ctx.fill(); ctx.restore();
    }
    if (id === 'kralovna_roje' && s.spawning) {
      ctx.save(); ctx.globalAlpha *= 0.6; circlePath(ctx, -r * 0.8, 0, r * 0.35); ctx.fillStyle = '#bef264'; ctx.fill(); ctx.restore();
    }
  }
  function wings(ctx, r, ts, seed) {   // královna: dva páry průsvitných křídel, mávají
    const f = Math.sin(ts * 0.03 + seed) * 0.25;
    for (const sd of [-1, 1]) for (const [x, rx, ry, a] of [[-r * 0.15, r * 0.75, r * 0.38, 0.5], [-r * 0.55, r * 0.6, r * 0.3, 0.95]]) {
      ctx.save(); ctx.translate(x, sd * r * 0.55); ctx.rotate(sd * (a + f));
      ellipsePath(ctx, r * 0.1, sd * rx * 0.55, ry, rx, 0); ctx.fillStyle = 'rgba(224,242,254,0.62)'; ctx.fill(); ctx.lineWidth = Math.max(1, r * 0.04); ctx.strokeStyle = 'rgba(17,17,17,0.75)'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.1, 0); ctx.lineTo(r * 0.1, sd * rx * 1.05); ctx.strokeStyle = 'rgba(71,85,105,0.5)'; ctx.stroke();
      ctx.restore();
    }
  }
  function bubble(ctx, r, ts) {   // Bublinkový: celý se vznáší v bublině
    const w = 1 + Math.sin(ts * 0.005) * 0.04;
    ctx.save();
    ellipsePath(ctx, 0, 0, r * 1.42 * w, r * 1.42 / w, 0); ctx.fillStyle = 'rgba(165,243,252,0.16)'; ctx.fill();
    ctx.lineWidth = Math.max(1.4, r * 0.1); ctx.strokeStyle = 'rgba(207,250,254,0.95)'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.2 * w, r * 1.2 / w, 0, PI * 1.05, PI * 1.45); ctx.lineWidth = Math.max(1.2, r * 0.1); ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.stroke();
    circlePath(ctx, r * 0.8, -r * 0.85, r * 0.1); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();
  }
  function burrowed(ctx, x, y, r, ang, ts) {   // Krtčí pod zemí: kupka hlíny, odletující hroudy, čumák
    const t = ts / 1000;
    ctx.save(); ctx.translate(x, y);
    ellipsePath(ctx, 2, 3, r * 1.05, r * 0.7, ang); fillA(ctx, '#000', 0.2);
    ellipsePath(ctx, 0, 0, r * 1.0, r * 0.68, ang); paint(ctx, '#7c4a21', lineW(r) * 0.8);
    ellipsePath(ctx, -r * 0.25, -r * 0.2, r * 0.5, r * 0.28, ang); fillA(ctx, '#a16a35', 0.8);
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + t * 7, k = (t * 3 + i * 0.25) % 1; circlePath(ctx, Math.cos(a) * r * (0.8 + k * 0.6), Math.sin(a) * r * (0.5 + k * 0.5) - k * r * 0.4, r * 0.12 * (1 - k * 0.5)); paint(ctx, '#8b5a2b', 0.8); }
    ctx.rotate(ang); ellipsePath(ctx, r * 0.75, 0, r * 0.18, r * 0.15, 0); paint(ctx, '#f472b6', 1);
    ctx.restore();
  }

  // Lišta životů (boss / Zlatý sliz) a runová pečeť bosse; hp 0–1, seal = { n, left }
  TDS.slimeBars = function (ctx, x, y, r, hp, boss, seal, ts) {
    ctx.save();
    if (seal && seal.left > 0) {
      const R = r + 9, rot = ts * 0.0007;
      ctx.translate(x, y); ctx.rotate(rot); ctx.lineCap = 'round';
      for (let i = 0; i < seal.n; i++) {
        const a1 = i / seal.n * TAU + 0.14, a2 = (i + 1) / seal.n * TAU - 0.14, on = i < seal.left;
        ctx.beginPath(); ctx.arc(0, 0, R, a1, a2); ctx.strokeStyle = OUT; ctx.lineWidth = on ? 7 : 4; ctx.stroke();
        ctx.strokeStyle = on ? '#c4b5fd' : '#475569'; ctx.lineWidth = on ? 4 : 2; ctx.stroke();
        if (on) { const m = (a1 + a2) / 2; ctx.fillStyle = '#fff'; starPath(ctx, Math.cos(m) * R, Math.sin(m) * R, 4.5, 1.8, 4, -rot); ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = OUT; ctx.stroke(); }
      }
      ctx.restore(); ctx.save();   // lišta životů už nenatočená
    }
    if (hp != null) {
      const w = boss ? r * 2.1 : r * 1.9, h = boss ? 7 : 5, bx = x - w / 2, by = y - r * (boss ? 1.75 : 1.5) - h;
      roundRectP(ctx, bx - 1.5, by - 1.5, w + 3, h + 3, 3); ctx.fillStyle = OUT; ctx.fill();
      roundRectP(ctx, bx, by, w, h, 2); ctx.fillStyle = '#3f3f46'; ctx.fill();
      const f = Math.max(0, Math.min(1, hp));
      if (f > 0) { roundRectP(ctx, bx, by, Math.max(h, w * f), h, 2); ctx.fillStyle = boss ? (f > 0.5 ? '#ef4444' : f > 0.25 ? '#f97316' : '#facc15') : '#facc15'; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(bx + 1, by + 1, Math.max(0, w * f - 2), h * 0.35); }
      if (boss) { ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(bx + w * i / 4, by); ctx.lineTo(bx + w * i / 4, by + h); ctx.stroke(); } }
    }
    ctx.restore();
  };
  TDS.slimeIcon = function (id, size) {
    const key = 'icon|' + id + '|' + size;
    let c = cache.get(key);
    if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), def = (window.TD && TD.enemies && TD.enemies[id]) || {}, r = def.r || 11, k = size / 2 / (r * 1.5);
    g.translate(size / 2, size / 2); g.scale(k, k);
    try { TDS.slime(g, id, 0, 0, r, 0, 0, { seed: 1 }); } catch (_) { /* nic */ }
    cache.set(key, c);
    return c;
  };
})();

})();
/* ═══ td-super-heroes.js ═══ */
(function () {
/* td-super-heroes.js — Super grafika (td_gfx '2'): hrdinové Bedřich, Radka a Oskar.
 * Registruje do window.TDSS: heroDrawers[id](ctx, lvl, s), hero(ctx, id, x, y, r, ang, ts, lvl, s),
 * heroIcon(id, size), clearCacheHeroes(). Pohled shora, předek = +x (natáčí se za cílem).
 * Vzhled roste po úrovních 1 / 5 / 10 / 15 / 20. s: crit (Bedřich má nabité kritické šípy), casting (právě sesílá).
 * Styl jako td-super-a.js (obrys #111, světlo shora zleva, vrstvené stíny bez rozmazání). */
(function () {
  'use strict';
  const TDS = window.TDSS || (window.TDSS = {});
  TDS.heroDrawers = TDS.heroDrawers || {};
  const OUT = '#111', PI = Math.PI, TAU = PI * 2, SC = 2, SKIN = '#f1c08f';

  const shadeMemo = new Map();
  function shade(hex, amt) {
    const key = hex + '|' + amt;
    let out = shadeMemo.get(key);
    if (out) return out;
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    out = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
    shadeMemo.set(key, out);
    return out;
  }
  function circlePath(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
  function ellipsePath(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function polyPath(ctx, pts) { ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
  function paint(ctx, fill, lw) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function fillA(ctx, col, a) { ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col; ctx.fill(); ctx.restore(); }
  function strokeA(ctx, col, lw, a) { ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); }
  function strokeOutlined(ctx, w, col) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = OUT; ctx.lineWidth = w + 3; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    ctx.restore();
  }
  function gloss(ctx, x, y, rx, ry, rot, a) { ellipsePath(ctx, x, y, rx, ry, rot); fillA(ctx, '#fff', a); }
  function glow(ctx, x, y, r, col, a) { ctx.save(); ctx.fillStyle = col; for (let i = 0; i < 4; i++) { ctx.globalAlpha = a * 0.22; circlePath(ctx, x, y, r * (1 - i * 0.2)); ctx.fill(); } ctx.restore(); }
  function starPath(ctx, x, y, r1, r2, n, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + i * PI / n, r = i % 2 ? r2 : r1; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }
  function gem(ctx, x, y, r, col) {
    polyPath(ctx, [[x, y - r], [x + r * 0.85, y], [x, y + r], [x - r * 0.85, y]]); paint(ctx, col, 1);
    polyPath(ctx, [[x, y - r], [x + r * 0.85, y], [x, y]]); fillA(ctx, '#fff', 0.4);
  }
  function softShadow(ctx, x, y, rx, ry) {
    ctx.save(); ctx.fillStyle = '#000';
    ctx.globalAlpha = 0.1; ellipsePath(ctx, x + 4, y + 5, rx + 2.5, ry + 2.5); ctx.fill();
    ctx.globalAlpha = 0.13; ellipsePath(ctx, x + 2.5, y + 3, rx + 0.5, ry + 0.5); ctx.fill();
    ctx.restore();
  }
  const tierOf = function (lvl) { return lvl >= 20 ? 4 : lvl >= 15 ? 3 : lvl >= 10 ? 2 : lvl >= 5 ? 1 : 0; };
  // ruka: rukáv od ramene k dlani + dlaň
  function arm(ctx, x0, y0, x1, y1, sleeve, w) {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); strokeOutlined(ctx, w || 3, sleeve);
    circlePath(ctx, x1, y1, 2); paint(ctx, SKIN, 1.1);
  }
  // plášť za zády (pod postavou)
  function cape(ctx, col, trim, len, wide, emblem) {
    ctx.beginPath(); ctx.moveTo(-1, -wide * 0.85); ctx.quadraticCurveTo(-len * 0.75, -wide * 1.1, -len, -wide * 0.55); ctx.quadraticCurveTo(-len * 1.08, 0, -len, wide * 0.55); ctx.quadraticCurveTo(-len * 0.75, wide * 1.1, -1, wide * 0.85); ctx.closePath();
    paint(ctx, col, 1.8);
    ctx.save(); ctx.clip(); ellipsePath(ctx, -len * 0.4, wide * 0.5, len * 0.6, wide * 0.5); fillA(ctx, '#000', 0.18); ctx.restore();
    if (trim) { ctx.beginPath(); ctx.moveTo(-len, -wide * 0.55); ctx.quadraticCurveTo(-len * 1.08, 0, -len, wide * 0.55); strokeOutlined(ctx, 1.6, trim); }
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-len * 0.35, i * wide * 0.35); ctx.lineTo(-len * 0.9, i * wide * 0.45); strokeA(ctx, '#000', 0.9, 0.2); }
    if (emblem) { circlePath(ctx, -len * 0.62, 0, wide * 0.28); paint(ctx, emblem, 1.1); starPath(ctx, -len * 0.62, 0, wide * 0.18, wide * 0.08, 5, 0); ctx.fillStyle = '#fff6b0'; ctx.fill(); }
  }
  function torso(ctx, col, trim, rx, ry) {
    ellipsePath(ctx, -1, 0, rx, ry); paint(ctx, col, 1.8);
    ctx.save(); ellipsePath(ctx, -1, 0, rx, ry); ctx.clip(); ellipsePath(ctx, 1.5, 3, rx, ry * 0.8); fillA(ctx, '#000', 0.16); ctx.restore();
    gloss(ctx, -2.8, -ry * 0.45, rx * 0.45, ry * 0.25, -0.3, 0.22);
    if (trim) { ctx.beginPath(); ctx.moveTo(-1 + rx * 0.15, -ry * 0.95); ctx.lineTo(-1 + rx * 0.15, ry * 0.95); strokeA(ctx, trim, 1.4, 0.9); }
  }

  /* ---------- Královský lovec Bedřich: luk, toulec, klobouk s perem ---------- */
  function bedrich(ctx, lvl, s) {
    const t = tierOf(lvl), crit = !!s.crit;
    const tunic = t >= 4 ? '#8c1d1d' : '#2f6b3a', capeCol = t >= 2 ? '#b91c1c' : '#7a4a26', bowCol = t >= 3 ? '#e8b923' : '#8b5a2b';
    softShadow(ctx, 0, 0, 10, 11);
    if (t >= 1) cape(ctx, capeCol, t >= 3 ? '#f5c518' : null, 15 + t * 1.5, 9.5, t >= 4 ? '#f5c518' : null);
    // toulec se šípy na zádech
    ctx.save(); ctx.translate(-5, -4); ctx.rotate(-0.5);
    roundRect(ctx, -7, -2.6, 9, 5.2, 2); paint(ctx, '#7a4a26', 1.4);
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-7, i * 1.5); ctx.lineTo(-10.5, i * 1.9); strokeA(ctx, '#e5e7eb', 1.1, 1); polyPath(ctx, [[-10.5, i * 1.9 - 1.3], [-12.5, i * 1.9], [-10.5, i * 1.9 + 1.3]]); paint(ctx, i ? '#ef4444' : '#fff', 0.7); }
    ctx.restore();
    // levá ruka drží luk vpředu, pravá natahuje tětivu
    const bx = 9;
    arm(ctx, -0.5, -6, bx - 0.5, -1.2, tunic, 3);
    arm(ctx, -0.5, 6, 2.5, 2, tunic, 3);
    // luk: oblouk napříč předkem
    ctx.beginPath(); ctx.moveTo(bx - 3, -12); ctx.quadraticCurveTo(bx + 5, 0, bx - 3, 12); strokeOutlined(ctx, 2.4, bowCol);
    if (t >= 1) for (const sd of [-1, 1]) { circlePath(ctx, bx - 3, sd * 12, 1.4); paint(ctx, '#f5c518', 0.9); }
    ctx.beginPath(); ctx.moveTo(bx - 3, -12); ctx.lineTo(2.5, 0); ctx.lineTo(bx - 3, 12); strokeA(ctx, '#f8fafc', 0.8, 0.9);   // tětiva
    // šíp na tětivě
    if (crit) glow(ctx, bx + 8, 0, 7, '#f472b6', 0.9);
    ctx.beginPath(); ctx.moveTo(2.5, 0); ctx.lineTo(bx + 7, 0); strokeOutlined(ctx, 1.1, '#d6b98c');
    polyPath(ctx, [[bx + 10.5, 0], [bx + 6.5, -2.2], [bx + 6.5, 2.2]]); paint(ctx, crit ? '#f472b6' : '#cbd5e1', 1);
    polyPath(ctx, [[2.5, 0], [0.5, -2], [4, 0], [0.5, 2]]); paint(ctx, '#ef4444', 0.8);
    torso(ctx, tunic, '#7a4a26', 6.5, 8.5);
    if (t >= 2) for (const sd of [-1, 1]) { ellipsePath(ctx, -1, sd * 6.8, 3.4, 2.6); paint(ctx, t >= 4 ? '#f5c518' : '#9ca3af', 1.3); gloss(ctx, -1.8, sd * 6.8 - 0.8, 1.4, 0.8, 0, 0.5); }
    // hlava: klobouk s krempou a pérem
    circlePath(ctx, 0.5, 0, 4.6); paint(ctx, SKIN, 1.4);
    ellipsePath(ctx, -0.5, 0, 7.4, 6.6); paint(ctx, t >= 4 ? '#7f1d1d' : '#3f6b2f', 1.7);   // krempa
    circlePath(ctx, -0.8, 0, 4.5); paint(ctx, t >= 4 ? '#991b1b' : '#4d7c3a', 1.4);
    ctx.beginPath(); ctx.arc(-0.8, 0, 4.5, PI * 0.15, PI * 0.85); strokeA(ctx, t >= 3 ? '#f5c518' : '#7a4a26', 1.4, 1);   // stužka
    gloss(ctx, -2.5, -2, 1.8, 1, -0.5, 0.5);
    ctx.save(); ctx.translate(-1, -3); ctx.rotate(-2.6);   // pero
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(5, -2.2, 10, 0); ctx.quadraticCurveTo(5, 2.2, 0, 0); ctx.closePath(); paint(ctx, t >= 4 ? '#f5c518' : '#ef4444', 1);
    ctx.beginPath(); ctx.moveTo(0.5, 0); ctx.lineTo(9, 0); strokeA(ctx, '#000', 0.6, 0.35);
    ctx.restore();
  }

  /* ---------- Runová čarodějka Radka: špičatý klobouk, hůl s krystalem, runy ---------- */
  function radka(ctx, lvl, s) {
    const t = tierOf(lvl), cast = !!s.casting;
    const robe = t >= 4 ? '#3b1d7a' : '#6d28d9', trim = t >= 2 ? '#f5c518' : '#c4b5fd', orb = t >= 3 ? '#67e8f9' : '#c084fc';
    softShadow(ctx, 0, 0, 10, 10.5);
    if (t >= 2) {   // runový kruh pod nohama
      circlePath(ctx, 0, 0, 15); strokeA(ctx, '#a78bfa', 1.4, 0.55);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; starPath(ctx, Math.cos(a) * 15, Math.sin(a) * 15, 1.8, 0.7, 4, a); fillA(ctx, '#ddd6fe', 0.85); }
    }
    cape(ctx, robe, trim, 13 + t, 9, null);
    // vlasy splývající dozadu
    ctx.beginPath(); ctx.moveTo(-2, -5); ctx.quadraticCurveTo(-11, -7, -13, -1); ctx.quadraticCurveTo(-12, 5, -2, 5); ctx.closePath(); paint(ctx, '#e0a33a', 1.4);
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-3, i * 2.4); ctx.quadraticCurveTo(-8, i * 3.4, -12, i * 2); strokeA(ctx, '#a16207', 0.7, 0.6); }
    // pravá ruka s holí vpředu vpravo, levá sesílá jiskry
    arm(ctx, -0.5, 6, 6, 6.5, robe, 3);
    ctx.beginPath(); ctx.moveTo(-6, 7.5); ctx.lineTo(13, 5.5); strokeOutlined(ctx, 1.8, '#7c4a1e');
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(12 - i * 1.6, 3.6); ctx.lineTo(12.6 - i * 1.6, 7.4); strokeA(ctx, trim, 1, 0.9); }
    if (cast) glow(ctx, 15, 5.3, 10, orb, 1);
    circlePath(ctx, 15, 5.3, 3.2); paint(ctx, orb, 1.3); gloss(ctx, 14, 4.3, 1.2, 0.8, -0.5, 0.9);
    arm(ctx, -0.5, -6, 6.5, -5, robe, 3);
    if (cast || t >= 1) { glow(ctx, 8.5, -5, cast ? 6 : 3.5, '#a78bfa', cast ? 1 : 0.6); starPath(ctx, 8.5, -5, 2.4, 0.9, 4, 0.4); ctx.fillStyle = '#f5f3ff'; ctx.fill(); }
    torso(ctx, robe, trim, 6.2, 8);
    // špičatý klobouk shora: široká krempa, kužel se špičkou trochu dozadu, hvězdy
    ellipsePath(ctx, -0.5, 0, 8.6, 8); paint(ctx, robe, 1.8);
    ctx.save(); ellipsePath(ctx, -0.5, 0, 8.6, 8); ctx.clip(); ellipsePath(ctx, 2, 2.5, 8, 7); fillA(ctx, '#000', 0.2); ctx.restore();
    circlePath(ctx, -1, 0, 5); paint(ctx, shade(robe, 0.12), 1.4);
    ctx.beginPath(); ctx.arc(-1, 0, 5, 0, TAU); strokeA(ctx, trim, 1.2, 1);
    circlePath(ctx, -2.5, 0, 3.1); paint(ctx, shade(robe, 0.22), 1.2);
    circlePath(ctx, -3.6, 0, 1.4); paint(ctx, shade(robe, 0.32), 1);
    for (const [x, y] of [[3.5, -4.5], [2.5, 5], [-5.5, 4]]) { starPath(ctx, x, y, 1.5, 0.6, 5, 0.3); ctx.fillStyle = t >= 2 ? '#fde047' : '#e9d5ff'; ctx.fill(); }
    if (t >= 4) for (let i = 0; i < 5; i++) { const a = PI * 0.6 + i * PI * 0.2; ctx.beginPath(); ctx.moveTo(-1 + Math.cos(a) * 5, Math.sin(a) * 5); ctx.lineTo(-1 + Math.cos(a) * 8, Math.sin(a) * 8); ctx.lineTo(-1 + Math.cos(a + 0.12) * 6.5, Math.sin(a + 0.12) * 6.5); ctx.lineTo(-1 + Math.cos(a + 0.2) * 9.5, Math.sin(a + 0.2) * 9.5); strokeA(ctx, '#fde047', 1.1, 1); }   // koruna z blesků
    gloss(ctx, -3, -4, 2.4, 1.2, -0.5, 0.35);
  }

  /* ---------- Královský kronikář Oskar: baret, brýle, otevřená kniha, svitky ---------- */
  function oskar(ctx, lvl, s) {
    const t = tierOf(lvl), cast = !!s.casting;
    const robe = t >= 4 ? '#134e4a' : '#0f766e', trim = t >= 2 ? '#f5c518' : '#99f6e4', cover = t >= 3 ? '#b8860b' : '#7c2d12';
    softShadow(ctx, 0, 0, 10, 11);
    cape(ctx, robe, trim, 12 + t, 9.5, null);
    // brašna se svitky na zádech
    ctx.save(); ctx.translate(-6, 5); ctx.rotate(0.4);
    roundRect(ctx, -5, -3.5, 9, 7, 2); paint(ctx, '#8b5a2b', 1.4);
    for (let i = -1; i <= 1; i++) { roundRect(ctx, -7.5, i * 2 - 0.9, 4, 1.8, 0.8); paint(ctx, '#fef3c7', 0.8); }
    ctx.restore();
    // ruce drží otevřenou knihu vpředu
    arm(ctx, -0.5, -6, 6, -4.2, robe, 3);
    arm(ctx, -0.5, 6, 6, 4.2, robe, 3);
    if (cast) glow(ctx, 10, 0, 10, '#fde68a', 1);
    ctx.save(); ctx.translate(9.5, 0);
    roundRect(ctx, -3.5, -7.5, 7, 15, 1.5); paint(ctx, cover, 1.6);
    roundRect(ctx, -2.8, -6.6, 5.6, 6.2, 0.8); paint(ctx, '#fffbeb', 0.9); roundRect(ctx, -2.8, 0.4, 5.6, 6.2, 0.8); paint(ctx, '#fffbeb', 0.9);
    for (const sy of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-1.8 + i * 1.4, sy * 1.4); ctx.lineTo(-1.8 + i * 1.4, sy * 5.6); strokeA(ctx, '#78716c', 0.5, 0.7); }
    ctx.beginPath(); ctx.moveTo(-3.5, 0); ctx.lineTo(3.5, 0); strokeA(ctx, OUT, 1, 1);
    if (t >= 1) { circlePath(ctx, 3.5, 0, 1.3); paint(ctx, '#f5c518', 0.8); }
    ctx.restore();
    torso(ctx, robe, trim, 6.5, 8.5);
    if (t >= 4) { ctx.beginPath(); ctx.arc(1, 0, 6.2, -1.2, 1.2); strokeOutlined(ctx, 1, '#f5c518'); circlePath(ctx, 7, 0, 2); paint(ctx, '#f5c518', 1); gem(ctx, 7, 0, 1.1, '#ef4444'); }   // řetěz s medailonem
    // hlava: baret, brýle a brk za uchem
    circlePath(ctx, 0.8, 0, 4.6); paint(ctx, SKIN, 1.4);
    for (const sd of [-1, 1]) { circlePath(ctx, 4.2, sd * 1.8, 1.4); strokeA(ctx, OUT, 0.9, 1); circlePath(ctx, 4.2, sd * 1.8, 1.4); fillA(ctx, '#e0f2fe', 0.6); }
    ellipsePath(ctx, -1.2, 0, 5.6, 5.4); paint(ctx, t >= 2 ? '#7c2d12' : '#1f2937', 1.6);   // baret
    circlePath(ctx, -1.6, 0, 1.2); paint(ctx, t >= 2 ? '#f5c518' : '#4b5563', 0.8);
    gloss(ctx, -3, -2.2, 2, 1.1, -0.5, 0.4);
    ctx.save(); ctx.translate(0.5, 4); ctx.rotate(2.5);   // brk
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4.5, -1.8, 9, 0); ctx.quadraticCurveTo(4.5, 1.8, 0, 0); ctx.closePath(); paint(ctx, t >= 3 ? '#fde047' : '#f8fafc', 0.9);
    ctx.restore();
    if (t >= 4) for (let i = 0; i < 5; i++) { const a = PI * 0.7 + i * PI * 0.15; ellipsePath(ctx, -1.2 + Math.cos(a) * 5.4, Math.sin(a) * 5.4, 1.8, 0.9, a + PI / 2); paint(ctx, '#65a30d', 0.7); }   // vavřín
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  TDS.heroDrawers.lovec_bedrich = bedrich;
  TDS.heroDrawers.carodejka_radka = radka;
  TDS.heroDrawers.kronikar_oskar = oskar;

  /* ---------- Živé doplňky (každý snímek): runy kolem Radky, svitky kolem Oskara ---------- */
  function live(ctx, id, lvl, ts, s) {
    const t = tierOf(lvl), sec = ts / 1000;
    if (id === 'carodejka_radka' && t >= 3) {
      for (let i = 0; i < 3; i++) {
        const a = sec * 1.4 + i * TAU / 3, x = Math.cos(a) * 17, y = Math.sin(a) * 17;
        glow(ctx, x, y, 5, '#a78bfa', 0.7);
        polyPath(ctx, [[x, y - 3.4], [x + 2.2, y], [x, y + 3.4], [x - 2.2, y]]); paint(ctx, '#c4b5fd', 1);
      }
    }
    if (id === 'kronikar_oskar' && t >= 2) {
      for (let i = 0; i < 2; i++) {
        const a = -sec * 0.9 + i * PI, x = Math.cos(a) * 16, y = Math.sin(a) * 16 + Math.sin(sec * 3 + i) * 1.5;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a + PI / 2);
        roundRect(ctx, -3.5, -2.2, 7, 4.4, 0.8); paint(ctx, '#fef3c7', 1);
        for (const e of [-3.6, 3.6]) { roundRect(ctx, e - 0.9, -2.8, 1.8, 5.6, 0.8); paint(ctx, '#b45309', 0.8); }
        ctx.restore();
      }
    }
    if (id === 'lovec_bedrich' && s.crit) {
      const k = (sec * 2) % 1;
      circlePath(ctx, 0, 0, 13 + k * 6); strokeA(ctx, '#f472b6', 1.6, 0.6 * (1 - k));
    }
  }

  /* ---------- Vykreslení s mezipamětí (2× rozlišení) ---------- */
  const cache = new Map();
  TDS.clearCacheHeroes = function () { cache.clear(); };
  function sprite(id, lvl, s) {
    const key = id + '|' + tierOf(lvl) + '|' + (s.crit ? 1 : 0) + '|' + (s.casting ? 1 : 0);
    let c = cache.get(key);
    if (!c) {
      const S = 80 * SC; c = document.createElement('canvas'); c.width = c.height = S;
      const g = c.getContext('2d'); g.translate(S / 2, S / 2); g.scale(SC, SC);
      try { TDS.heroDrawers[id](g, lvl, s); } catch (_) { /* nic */ }
      cache.set(key, c);
    }
    return c;
  }
  TDS.hero = function (ctx, id, x, y, r, ang, ts, lvl, s) {
    if (!TDS.heroDrawers[id]) return;
    s = s || {};
    const k = (r || 20) / 20;   // kresby jsou pro poloměr 20
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    // zlatá záře hrdiny na zemi
    const pulse = Math.sin(ts * 0.0025) * 1.5;
    circlePath(ctx, 0, 0, 24 + pulse); strokeA(ctx, '#facc15', 2, 0.45);
    circlePath(ctx, 0, 0, 24 + pulse); fillA(ctx, '#fde68a', 0.1);
    ctx.save(); ctx.rotate(ang || 0); ctx.scale(1.22, 1.22); ctx.drawImage(sprite(id, lvl, s), -40, -40, 80, 80); live(ctx, id, lvl, ts, s); ctx.restore();   // postava vyplní kruh
    // odznak úrovně
    if (!s.icon) {
      const bx = 15, by = -15;
      circlePath(ctx, bx, by, 7.5); paint(ctx, '#1e1b4b', 1.6);
      ctx.beginPath(); ctx.arc(bx, by, 7.5, 0, TAU); strokeA(ctx, '#f5c518', 1.2, 1);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 9px Geist, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lvl, bx, by + 0.5); ctx.textBaseline = 'alphabetic';
    }
    ctx.restore();
  };
  TDS.heroIcon = function (id, size) {
    const key = 'icon|' + id + '|' + size;
    let c = cache.get(key);
    if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); g.scale(size / 60, size / 60); g.translate(30, 30);
    try { TDS.hero(g, id, 0, 0, 20, -0.5, 0, 1, { icon: true }); } catch (_) { /* nic */ }
    cache.set(key, c);
    return c;
  };
})();

})();
/* ═══ td-super-fx.js ═══ */
(function () {
/* td-super-fx.js — Super grafika (td_gfx '2'): efekty. Registruje do window.TDSS:
 *   fx(ctx, f, k, ts) → true, když efekt nakreslil. f = { kind, x, y, r, tx, ty, ang, col, t0 }, k = průběh 0–1.
 * Druhy: boom, boomFire, boomGold, boomSmall, frost, frostRing, acid, ring, reveal, horn, rune, tracer, beam, zap,
 *   missile, meteor, splat, bossdie, sealbreak, upgrade, levelup, place, sell, gold, goldSplash, blade, trap, shrink,
 *   potion, drop, regrow, flame, leak. Celoplošné (bossin, carpet, blizzard) kreslí td-render.js.
 * Styl jako td-super-a.js: tmavé obrysy #111, vrstvené průhledné kruhy místo rozmazání, žádné gradienty. */
(function () {
  'use strict';
  const TDS = window.TDSS || (window.TDSS = {});
  const OUT = '#111', PI = Math.PI, TAU = PI * 2;

  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function circlePath(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); }
  function ellipsePath(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); }
  function polyPath(ctx, pts) { ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
  function paint(ctx, fill, lw) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function fillA(ctx, col, a) { ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col; ctx.fill(); ctx.restore(); }
  function strokeA(ctx, col, lw, a) { ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); }
  function glow(ctx, x, y, r, col, a) { ctx.save(); ctx.fillStyle = col; for (let i = 0; i < 4; i++) { ctx.globalAlpha = a * 0.2; circlePath(ctx, x, y, r * (1 - i * 0.2)); ctx.fill(); } ctx.restore(); }
  function starPath(ctx, x, y, r1, r2, n, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + i * PI / n, r = i % 2 ? r2 : r1; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }
  function spiky(ctx, x, y, r, n, R, jag) {   // nepravidelný výbuchový tvar
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = i * PI / n, q = i % 2 ? r * (0.62 + R() * 0.1) : r * (1 + (R() - 0.5) * (jag || 0.25)); if (i) ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else ctx.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    ctx.closePath();
  }
  function puff(ctx, x, y, r, a, col) {
    ctx.save(); ctx.globalAlpha *= a;
    circlePath(ctx, x, y, r); paint(ctx, col || '#9ca3af', Math.max(1, r * 0.14));
    circlePath(ctx, x - r * 0.3, y - r * 0.3, r * 0.5); ctx.fillStyle = '#e5e7eb'; ctx.fill();
    ctx.restore();
  }
  function coin(ctx, x, y, s, spin) {
    const w = Math.max(0.25, Math.abs(Math.cos(spin)));
    ellipsePath(ctx, x, y, s * w, s); paint(ctx, '#f5c518', Math.max(1, s * 0.28));
    ellipsePath(ctx, x, y, s * w * 0.6, s * 0.6); ctx.strokeStyle = '#b8860b'; ctx.lineWidth = Math.max(0.6, s * 0.15); ctx.stroke();
    ellipsePath(ctx, x - s * 0.3 * w, y - s * 0.35, s * 0.25 * w, s * 0.18); fillA(ctx, '#fff', 0.8);
  }
  function zig(ctx, x0, y0, x1, y1, R, amp) {   // klikatá čára blesku
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, n = Math.max(3, Math.round(len / 16));
    ctx.beginPath(); ctx.moveTo(x0, y0);
    for (let i = 1; i < n; i++) { const t = i / n, o = (R() - 0.5) * (amp || 14); ctx.lineTo(x0 + dx * t + nx * o, y0 + dy * t + ny * o); }
    ctx.lineTo(x1, y1);
  }
  const hexToRgb = function (hex) { const n = parseInt((hex || '#ffffff').slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const darker = function (hex, k) { const c = hexToRgb(hex); return 'rgb(' + (c[0] * k | 0) + ',' + (c[1] * k | 0) + ',' + (c[2] * k | 0) + ')'; };
  const seedOf = function (f) { return ((f.x * 73856093) ^ (f.y * 19349663) ^ ((f.t0 || 0) * 1000 | 0)) >>> 0; };

  /* ---------- Výbuchy ---------- */
  function boom(ctx, f, k) {
    const R = makeRng(seedOf(f)), r = f.r || 30, small = f.kind === 'boomSmall';
    const C = f.kind === 'boomFire' ? ['#b91c1c', '#ef4444', '#fb923c', '#fde68a'] : f.kind === 'boomGold' ? ['#a16207', '#f5c518', '#fde047', '#fffbe0'] : ['#c2410c', '#f97316', '#fbbf24', '#fef9c3'];
    const a = 1 - k;
    if (k < 0.18) { circlePath(ctx, f.x, f.y, r * (0.5 + k * 3)); fillA(ctx, '#fff', 0.8 * (1 - k / 0.18)); }   // záblesk
    // kouř: šedé obláčky rostou a blednou
    const nP = small ? 4 : 7;
    for (let i = 0; i < nP; i++) { const an = i / nP * TAU + R() * 0.6, d = r * (0.35 + k * 0.75) * (0.8 + R() * 0.4); puff(ctx, f.x + Math.cos(an) * d, f.y + Math.sin(an) * d - k * r * 0.25, r * (0.22 + k * 0.18) * (0.8 + R() * 0.4), a * 0.85, '#8b8f96'); }
    // ohnivý výbuch
    if (k < 0.7) {
      const q = k / 0.7, s = r * (0.45 + q * 0.6), fa = 1 - q * q;
      ctx.save(); ctx.globalAlpha *= fa;
      spiky(ctx, f.x, f.y, s, small ? 7 : 10, R, 0.35); paint(ctx, C[1], Math.max(1.5, r * 0.07));
      spiky(ctx, f.x, f.y, s * 0.72, small ? 6 : 9, R, 0.3); ctx.fillStyle = C[2]; ctx.fill();
      circlePath(ctx, f.x, f.y, s * 0.4); ctx.fillStyle = C[3]; ctx.fill();
      ctx.restore();
    }
    // úlomky a jiskry letí ven
    const nD = small ? 5 : 9;
    for (let i = 0; i < nD; i++) { const an = R() * TAU, d = r * (0.3 + k * (1 + R() * 0.6)); const x = f.x + Math.cos(an) * d, y = f.y + Math.sin(an) * d + k * k * 10; ctx.save(); ctx.globalAlpha *= a; circlePath(ctx, x, y, 1.6 + R() * 1.6); paint(ctx, i % 3 ? C[2] : '#57534e', 0.9); ctx.restore(); }
    if (f.kind === 'boomGold' && k > 0.1) for (let i = 0; i < 4; i++) { const an = i / 4 * TAU + 0.4, d = r * (0.2 + k * 0.9); ctx.save(); ctx.globalAlpha *= a; coin(ctx, f.x + Math.cos(an) * d, f.y + Math.sin(an) * d - Math.sin(k * PI) * 14, 3.6, k * 12 + i); ctx.restore(); }
  }

  /* ---------- Mráz, kyselina, kruhy ---------- */
  function frost(ctx, f, k) {
    const R = makeRng(seedOf(f)), r = f.r || 40, a = 1 - k, ring = f.kind === 'frostRing', rr = r * (ring ? 0.3 + k * 0.7 : 0.55 + k * 0.45);
    circlePath(ctx, f.x, f.y, rr); fillA(ctx, '#e0f2fe', a * 0.25);
    ctx.beginPath(); ctx.arc(f.x, f.y, rr, 0, TAU); strokeA(ctx, OUT, 4.5, a * 0.6); ctx.beginPath(); ctx.arc(f.x, f.y, rr, 0, TAU); strokeA(ctx, '#bae6fd', 2.6, a);
    const n = ring ? 12 : 8;
    for (let i = 0; i < n; i++) {   // ledové střepy po obvodu
      const an = i / n * TAU + R() * 0.3, x = f.x + Math.cos(an) * rr, y = f.y + Math.sin(an) * rr, s = 3.5 + R() * 3;
      ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.rotate(an);
      polyPath(ctx, [[-s * 0.4, -s * 0.5], [s, 0], [-s * 0.4, s * 0.5], [-s * 0.8, 0]]); paint(ctx, '#e0f2fe', 1);
      polyPath(ctx, [[-s * 0.4, -s * 0.5], [s, 0], [-s * 0.6, 0]]); fillA(ctx, '#fff', 0.7);
      ctx.restore();
    }
    for (let i = 0; i < 4; i++) {   // vločky
      const an = R() * TAU, d = rr * R(), x = f.x + Math.cos(an) * d, y = f.y + Math.sin(an) * d - k * 8;
      ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      for (let j = 0; j < 3; j++) { const b = j * PI / 3 + k * 2; ctx.beginPath(); ctx.moveTo(x - Math.cos(b) * 3, y - Math.sin(b) * 3); ctx.lineTo(x + Math.cos(b) * 3, y + Math.sin(b) * 3); ctx.stroke(); }
      ctx.restore();
    }
  }
  function acid(ctx, f, k) {
    const R = makeRng(seedOf(f)), r = f.r || 30, a = 1 - k;
    ctx.save(); ctx.globalAlpha *= a;
    const pr = r * (0.45 + k * 0.45);
    ctx.beginPath(); for (let i = 0; i < 14; i++) { const an = i / 14 * TAU, q = pr * (0.85 + R() * 0.25); if (i) ctx.lineTo(f.x + Math.cos(an) * q, f.y + Math.sin(an) * q * 0.85); else ctx.moveTo(f.x + Math.cos(an) * q, f.y + Math.sin(an) * q * 0.85); } ctx.closePath();
    paint(ctx, '#84cc16', 1.6); ctx.globalAlpha *= 0.6;
    ellipsePath(ctx, f.x - pr * 0.25, f.y - pr * 0.2, pr * 0.45, pr * 0.25, -0.4); ctx.fillStyle = '#d9f99d'; ctx.fill();
    ctx.globalAlpha /= 0.6;
    for (let i = 0; i < 5; i++) { const x = f.x + (R() - 0.5) * pr * 1.4, y = f.y + (R() - 0.5) * pr - k * 10 * R(), s = 1.5 + R() * 2.5 * (1 - k); circlePath(ctx, x, y, s); paint(ctx, '#bef264', 0.8); circlePath(ctx, x - s * 0.3, y - s * 0.3, s * 0.35); ctx.fillStyle = '#fff'; ctx.fill(); }
    ctx.restore();
  }
  function rings(ctx, f, k) {
    const r = f.r || 40, a = 1 - k, kind = f.kind;
    if (kind === 'ring') { ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, TAU); strokeA(ctx, OUT, 6, a * 0.5); ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, TAU); strokeA(ctx, f.col || '#fb923c', 3.5, a * 0.85); return; }
    const rr = r * (0.3 + k * 0.7);
    if (kind === 'reveal') {   // odhalení: tečkovaný kruh a oko uprostřed
      ctx.save(); ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.arc(f.x, f.y, rr, k * 2, k * 2 + TAU); strokeA(ctx, '#fff', 2.6, a * 0.8); ctx.restore();
      if (k < 0.6) { const ea = 1 - k / 0.6; ctx.save(); ctx.globalAlpha *= ea; ellipsePath(ctx, f.x, f.y, 9, 5.5); paint(ctx, '#fff', 1.4); circlePath(ctx, f.x, f.y, 3); paint(ctx, '#3b82f6', 1); circlePath(ctx, f.x - 1, f.y - 1, 1); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore(); }
      return;
    }
    if (kind === 'horn') {   // roh: zvukové vlny a noty
      for (let i = 0; i < 3; i++) { const q = (k + i / 3) % 1; ctx.beginPath(); ctx.arc(f.x, f.y, r * (0.25 + q * 0.75), 0, TAU); strokeA(ctx, '#facc15', 3 * (1 - q), (1 - q) * a); }
      for (let i = 0; i < 3; i++) { const an = i * 2.1 + 0.5, x = f.x + Math.cos(an) * rr * 0.6, y = f.y + Math.sin(an) * rr * 0.6 - k * 14; ctx.save(); ctx.globalAlpha *= a; ellipsePath(ctx, x, y, 2.6, 2, -0.4); paint(ctx, '#fde047', 1); ctx.beginPath(); ctx.moveTo(x + 2.2, y - 0.5); ctx.lineTo(x + 2.2, y - 8); ctx.lineTo(x + 5, y - 6.5); ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore(); }
      return;
    }
    // runa: fialový kruh se symboly, točí se
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(k * 2.5); ctx.globalAlpha *= a;
    ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); strokeA(ctx, '#7c3aed', 4, 0.7); ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); strokeA(ctx, '#ddd6fe', 1.6, 1);
    ctx.beginPath(); ctx.arc(0, 0, rr * 0.8, 0, TAU); strokeA(ctx, '#c4b5fd', 1, 0.8);
    for (let i = 0; i < 6; i++) { const an = i / 6 * TAU, x = Math.cos(an) * rr * 0.9, y = Math.sin(an) * rr * 0.9; starPath(ctx, x, y, 3.4, 1.3, 4, an); paint(ctx, '#f5f3ff', 0.8); }
    ctx.restore();
  }

  /* ---------- Čáry: stopa střely, paprsek, blesk ---------- */
  function tracer(ctx, f, k) {
    const a = 1 - k; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.tx, f.ty);
    strokeA(ctx, OUT, 3.4, a * 0.5); ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.tx, f.ty); strokeA(ctx, f.col || '#fde68a', 2, a);
    circlePath(ctx, f.tx, f.ty, 3.5 * a + 1); fillA(ctx, '#fff', a);
  }
  function beam(ctx, f, k, ts) {
    const col = f.col || '#f97316', w = (f.r || 5) * (1 + Math.sin(ts * 0.05) * 0.12);
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.tx, f.ty); strokeA(ctx, col, w * 2.6, 0.25);
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.tx, f.ty); strokeA(ctx, OUT, w + 2.5, 0.6);
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.tx, f.ty); strokeA(ctx, col, w, 0.95);
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.tx, f.ty); strokeA(ctx, '#fff', w * 0.4, 1);
    glow(ctx, f.tx, f.ty, w * 2.6, col, 1); circlePath(ctx, f.tx, f.ty, w * 0.8); ctx.fillStyle = '#fff'; ctx.fill();
  }
  function zap(ctx, f, k, ts) {
    const R = makeRng(seedOf(f) + ((ts / 50) | 0)), a = 1 - k * 0.7, col = f.col || '#c4b5fd';
    zig(ctx, f.x, f.y, f.tx, f.ty, R, 16); strokeA(ctx, col, 6, a * 0.35);
    const R2 = makeRng(seedOf(f) + ((ts / 50) | 0));
    zig(ctx, f.x, f.y, f.tx, f.ty, R2, 16); strokeA(ctx, OUT, 3.6, a * 0.7);
    const R3 = makeRng(seedOf(f) + ((ts / 50) | 0));
    zig(ctx, f.x, f.y, f.tx, f.ty, R3, 16); strokeA(ctx, '#fff', 1.6, a);
    glow(ctx, f.tx, f.ty, 8, col, a); starPath(ctx, f.tx, f.ty, 5, 2, 4, ts * 0.01); fillA(ctx, '#fff', a);
  }

  /* ---------- Létající: raketa, meteor, lahvička, puma ---------- */
  function missile(ctx, f, k) {
    const x = f.x + (f.tx - f.x) * k, y = f.y + (f.ty - f.y) * k, ang = Math.atan2(f.ty - f.y, f.tx - f.x);
    for (let i = 1; i <= 5; i++) { const q = Math.max(0, k - i * 0.05); puff(ctx, f.x + (f.tx - f.x) * q, f.y + (f.ty - f.y) * q, 2.5 + i * 0.8, 0.6 * (1 - i / 6)); }
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    polyPath(ctx, [[-6, -2.4], [-11 - Math.random() * 3, 0], [-6, 2.4]]); paint(ctx, '#fb923c', 0); polyPath(ctx, [[-6, -1.2], [-9, 0], [-6, 1.2]]); ctx.fillStyle = '#fde047'; ctx.fill();
    polyPath(ctx, [[-6, -4.5], [-3, -2.5], [-3, 2.5], [-6, 4.5]]); paint(ctx, '#991b1b', 1);
    ctx.beginPath(); ctx.moveTo(-6, -2.6); ctx.lineTo(4, -2.6); ctx.quadraticCurveTo(9, 0, 4, 2.6); ctx.lineTo(-6, 2.6); ctx.closePath(); paint(ctx, '#e5e7eb', 1.2);
    ctx.fillStyle = '#dc2626'; ctx.fillRect(-1, -2.6, 2, 5.2);
    ctx.restore();
  }
  function meteor(ctx, f, k, ts) {
    const sx = f.x + 70, sy = f.y - 230, x = sx + (f.x - sx) * k, y = sy + (f.y - sy) * k, ang = Math.atan2(f.y - sy, f.x - sx);
    ellipsePath(ctx, f.x + 3, f.y + 4, 10 + k * 8, 5 + k * 3); fillA(ctx, '#000', 0.12 + k * 0.18);   // stín na zemi roste
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-4, -8 + i * 8 - 1); ctx.quadraticCurveTo(-30, -6 + i * 6, -55 - i * 6, (i - 1) * 4); ctx.quadraticCurveTo(-30, -2 + i * 6, -4, -8 + i * 8 + 5); ctx.closePath(); ctx.fillStyle = ['#ef4444', '#fb923c', '#fde047'][i]; ctx.globalAlpha = 0.8; ctx.fill(); }
    ctx.globalAlpha = 1;
    const R = makeRng(seedOf(f)); ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = i / 8 * TAU, q = 9 * (0.8 + R() * 0.35); if (i) ctx.lineTo(Math.cos(an) * q, Math.sin(an) * q); else ctx.moveTo(Math.cos(an) * q, Math.sin(an) * q); } ctx.closePath();
    paint(ctx, '#57534e', 1.8);
    for (let i = 0; i < 3; i++) { circlePath(ctx, (R() - 0.5) * 9, (R() - 0.5) * 9, 1.4 + R()); ctx.fillStyle = '#f97316'; ctx.fill(); }
    ctx.restore();
  }
  function potion(ctx, f, k) {
    const x = f.x + (f.tx - f.x) * k, y = f.y + (f.ty - f.y) * k - Math.sin(k * PI) * 34;
    ellipsePath(ctx, f.x + (f.tx - f.x) * k + 2, f.y + (f.ty - f.y) * k + 3, 4, 2); fillA(ctx, '#000', 0.2);
    ctx.save(); ctx.translate(x, y); ctx.rotate(k * 9);
    circlePath(ctx, 0, 1.5, 4.2); paint(ctx, f.col && f.col[0] === '#' ? f.col : '#f472b6', 1.3);
    ctx.fillStyle = '#e5e7eb'; ctx.fillRect(-1.5, -5.5, 3, 3.5); ctx.lineWidth = 1; ctx.strokeStyle = OUT; ctx.strokeRect(-1.5, -5.5, 3, 3.5);
    ctx.fillStyle = '#92400e'; ctx.fillRect(-1.8, -7, 3.6, 1.8);
    circlePath(ctx, -1.4, 0, 1.2); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
    ctx.restore();
  }
  function drop(ctx, f, k, ts) {   // puma padá z gryfa: zmenšující se stín, jiskra zápalnice
    const h = 40 * (1 - k);
    ellipsePath(ctx, f.x + 2, f.y + 3, 4 + k * 3, 2 + k * 1.5); fillA(ctx, '#000', 0.15 + k * 0.2);
    const s = 4 + 3 * (1 - k);
    circlePath(ctx, f.x, f.y - h, s); paint(ctx, '#1f2937', 1.4);
    circlePath(ctx, f.x - s * 0.35, f.y - h - s * 0.35, s * 0.3); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    ctx.fillStyle = Math.sin(ts * 0.05) > 0 ? '#fde047' : '#f97316'; starPath(ctx, f.x, f.y - h - s - 2, 2.6, 1, 4, ts * 0.02); ctx.fill();
  }

  /* ---------- Slizové cákance ---------- */
  function splat(ctx, f, k) {
    const R = makeRng(seedOf(f)), boss = f.kind === 'bossdie', r = (f.r || 10) * (boss ? 1 : 1), a = 1 - k;
    const rainbow = f.col === 'rainbow', col = rainbow ? '#f472b6' : (f.col && f.col[0] === '#' ? f.col : '#4ade80');
    const C = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
    ctx.save(); ctx.globalAlpha *= a;
    if (k < 0.5) {   // louže uprostřed
      const q = k / 0.5, pr = r * (0.6 + q * 0.6);
      ctx.beginPath(); for (let i = 0; i < 12; i++) { const an = i / 12 * TAU, d = pr * (0.7 + R() * 0.5); if (i) ctx.lineTo(f.x + Math.cos(an) * d, f.y + Math.sin(an) * d); else ctx.moveTo(f.x + Math.cos(an) * d, f.y + Math.sin(an) * d); } ctx.closePath();
      ctx.save(); ctx.globalAlpha *= 1 - q; paint(ctx, col, 1.4); ctx.restore();
    }
    const n = boss ? 16 : 7;
    for (let i = 0; i < n; i++) {   // kapky letí ven
      const an = i / n * TAU + R() * 0.5, d = r * (0.5 + k * (1.4 + R())), s = (boss ? 4.5 : 2.6) * (1 - k * 0.6) * (0.7 + R() * 0.6);
      const x = f.x + Math.cos(an) * d, y = f.y + Math.sin(an) * d;
      ellipsePath(ctx, x, y, s * 1.3, s, an); paint(ctx, rainbow ? C[i % 6] : col, 1);
      ellipsePath(ctx, x - s * 0.3, y - s * 0.3, s * 0.4, s * 0.25, an); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
    }
    if (boss && k < 0.6) for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + k * 3, d = r * (0.8 + k * 1.2); starPath(ctx, f.x + Math.cos(an) * d, f.y + Math.sin(an) * d, 6, 2.4, 4, an); paint(ctx, '#fde047', 1); }
    ctx.restore();
  }
  function sealbreak(ctx, f, k) {
    const R = makeRng(seedOf(f)), r = (f.r || 30) + 8, a = 1 - k;
    if (k < 0.3) { starPath(ctx, f.x, f.y, r * (0.6 + k * 2), r * 0.25, 8, 0); fillA(ctx, '#ede9fe', 0.6 * (1 - k / 0.3)); }
    for (let i = 0; i < 10; i++) {   // střepy pečeti
      const an = i / 10 * TAU + R() * 0.3, d = r * (1 + k * 0.9), x = f.x + Math.cos(an) * d, y = f.y + Math.sin(an) * d, s = 4 + R() * 3;
      ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.rotate(an + k * 6 * (R() - 0.5));
      polyPath(ctx, [[-s, -s * 0.4], [s * 0.8, -s * 0.6], [s * 0.4, s * 0.7]]); paint(ctx, '#c4b5fd', 1.1);
      polyPath(ctx, [[-s, -s * 0.4], [s * 0.8, -s * 0.6], [0, 0]]); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
      ctx.restore();
    }
  }

  /* ---------- Vylepšení, stavba, zlato ---------- */
  function upgrade(ctx, f, k) {
    const a = 1 - k, lvl = f.kind === 'levelup';
    ctx.beginPath(); ctx.arc(f.x, f.y, 14 + k * 20, 0, TAU); strokeA(ctx, '#facc15', 3 * a, a * 0.8);
    for (let i = 0; i < 7; i++) { const an = i / 7 * TAU + k * 2, d = 10 + k * 26; ctx.save(); ctx.globalAlpha *= a; starPath(ctx, f.x + Math.cos(an) * d, f.y + Math.sin(an) * d - k * 12, 4.5, 1.8, 4, an); paint(ctx, '#fde047', 1); ctx.restore(); }
    const y = f.y - 18 - k * 22;   // šipka nahoru
    ctx.save(); ctx.globalAlpha *= Math.min(1, a * 1.6);
    polyPath(ctx, [[f.x, y - 9], [f.x + 8, y], [f.x + 3.5, y], [f.x + 3.5, y + 8], [f.x - 3.5, y + 8], [f.x - 3.5, y], [f.x - 8, y]]); paint(ctx, lvl ? '#a855f7' : '#22c55e', 1.8);
    polyPath(ctx, [[f.x, y - 9], [f.x - 8, y], [f.x - 3.5, y], [f.x - 3.5, y + 8], [f.x, y + 8]]); fillA(ctx, '#fff', 0.3);
    ctx.restore();
  }
  function place(ctx, f, k) {
    const R = makeRng(seedOf(f)), r = f.r || 20, a = 1 - k;
    for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + R() * 0.4, d = r * (0.9 + k * 0.8); puff(ctx, f.x + Math.cos(an) * d, f.y + Math.sin(an) * d * 0.8 + 3, 3.5 + k * 3, a * 0.8, '#d6c29a'); }
    ctx.beginPath(); ctx.arc(f.x, f.y, r * (1 + k * 0.5), 0, TAU); strokeA(ctx, '#fff', 2.5, a * 0.6);
  }
  function gold(ctx, f, k) {
    const R = makeRng(seedOf(f)), a = Math.min(1, (1 - k) * 2), n = f.kind === 'sell' ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const an = -PI / 2 + (R() - 0.5) * 2.2, v = 26 + R() * 18, x = f.x + Math.cos(an) * v * k, y = f.y + Math.sin(an) * v * k + 60 * k * k;   // vyletí a spadnou
      ctx.save(); ctx.globalAlpha *= a; coin(ctx, x, y, 3.6, k * 14 + i); ctx.restore();
    }
    if (k < 0.4) { ctx.save(); ctx.globalAlpha *= 1 - k / 0.4; starPath(ctx, f.x, f.y - 4, 8, 3, 4, 0); ctx.fillStyle = '#fffbe0'; ctx.fill(); ctx.restore(); }
  }
  function goldSplash(ctx, f, k, ts) {
    const r = f.r || 40, a = 1 - k;
    circlePath(ctx, f.x, f.y, r); fillA(ctx, '#fde047', 0.18 * a);
    ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, TAU); strokeA(ctx, '#f5c518', 2.5, a * 0.8);
    for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + ts * 0.002, d = r * (0.5 + 0.4 * Math.sin(ts * 0.004 + i)); starPath(ctx, f.x + Math.cos(an) * d, f.y + Math.sin(an) * d, 3.4, 1.2, 4, 0); fillA(ctx, '#fffbe0', a); }
  }

  /* ---------- Ostatní ---------- */
  function blade(ctx, f, k) {
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(k * 14); ctx.globalAlpha *= 1 - k;
    for (let i = 0; i < 4; i++) { ctx.rotate(PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, -3, 11, 0); ctx.quadraticCurveTo(6, 1, 2, 2.5); ctx.closePath(); paint(ctx, '#e5e7eb', 1.2); }
    circlePath(ctx, 0, 0, 2.6); paint(ctx, '#6b7280', 1);
    ctx.restore();
  }
  function trap(ctx, f, k) {   // past sklapla: čelisti se zavřou
    const r = (f.r || 12) + 4, a = 1 - k, close = Math.min(1, k * 4);
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(f.x, f.y);
    for (const sd of [-1, 1]) {
      ctx.save(); ctx.rotate(sd * (1 - close) * 0.8);
      ctx.beginPath(); ctx.arc(0, 0, r, sd > 0 ? 0.2 : PI + 0.2, sd > 0 ? PI - 0.2 : TAU - 0.2); strokeA(ctx, OUT, 6, 1); ctx.beginPath(); ctx.arc(0, 0, r, sd > 0 ? 0.2 : PI + 0.2, sd > 0 ? PI - 0.2 : TAU - 0.2); strokeA(ctx, '#78716c', 3.5, 1);
      for (let i = 1; i < 6; i++) { const an = (sd > 0 ? 0 : PI) + i * PI / 6; polyPath(ctx, [[Math.cos(an) * r, Math.sin(an) * r], [Math.cos(an) * (r - 5), Math.sin(an) * (r - 5)], [Math.cos(an + 0.15) * r, Math.sin(an + 0.15) * r]]); paint(ctx, '#e7e5e4', 0.8); }
      ctx.restore();
    }
    ctx.restore();
  }
  function shrink(ctx, f, k) {
    const r = f.r || 14, a = 1 - k;
    for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + k * 3, d = r * 1.6 * (1 - k); ctx.save(); ctx.globalAlpha *= a; starPath(ctx, f.x + Math.cos(an) * d, f.y + Math.sin(an) * d, 4, 1.6, 4, an); paint(ctx, '#f9a8d4', 0.9); ctx.restore(); }
    circlePath(ctx, f.x, f.y, r * (1 - k * 0.6)); fillA(ctx, '#fbcfe8', 0.3 * a);
  }
  function regrow(ctx, f, k) {
    const r = (f.r || 12) + 6, a = 1 - k;
    for (let i = 0; i < 5; i++) {
      const an = i / 5 * TAU + k * 4, d = r + k * 6, x = f.x + Math.cos(an) * d, y = f.y + Math.sin(an) * d;
      ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.rotate(an + PI / 2);
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(3.5, 0, 0, 4); ctx.quadraticCurveTo(-3.5, 0, 0, -4); ctx.closePath(); paint(ctx, '#4ade80', 1);
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, TAU); strokeA(ctx, '#22c55e', 2, a * 0.7);
  }
  function flame(ctx, f, k, ts) {   // plamenomet: kužel z vrstvených plamínků
    const r = f.r || 60, a = 1 - k * 0.5;
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang || 0); ctx.globalAlpha *= a;
    for (let i = 0; i < 9; i++) {
      const q = ((ts * 0.004 + i / 9) % 1), d = r * q, s = 4 + q * r * 0.22, wob = Math.sin(ts * 0.02 + i * 1.7) * q * r * 0.12;
      const C = q < 0.35 ? ['#fde047', '#fef9c3'] : q < 0.7 ? ['#fb923c', '#fde047'] : ['#ef4444', '#fb923c'];
      ctx.save(); ctx.globalAlpha *= 1 - q * 0.7;
      circlePath(ctx, d, wob, s); paint(ctx, C[0], 1); circlePath(ctx, d - s * 0.2, wob - s * 0.2, s * 0.55); ctx.fillStyle = C[1]; ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  function leak(ctx, f, k) {   // slizák prošel do hradu: červený záblesk a puklé srdce
    const a = 1 - k;
    ctx.beginPath(); ctx.arc(f.x, f.y, 26 + k * 30, 0, TAU); strokeA(ctx, '#ef4444', 5 * a, a);
    circlePath(ctx, f.x, f.y, 22 + k * 20); fillA(ctx, '#ef4444', 0.25 * a);
    const y = f.y - 8 - k * 20; ctx.save(); ctx.globalAlpha *= a; ctx.translate(f.x, y);
    ctx.beginPath(); ctx.moveTo(0, 7); ctx.bezierCurveTo(-10, 0, -8, -9, 0, -4); ctx.bezierCurveTo(8, -9, 10, 0, 0, 7); ctx.closePath(); paint(ctx, '#ef4444', 1.6);
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(-1.5, 0); ctx.lineTo(1.5, 2); ctx.lineTo(0, 6); ctx.strokeStyle = OUT; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.restore();
  }

  const KIND = { boom: boom, boomFire: boom, boomGold: boom, boomSmall: boom, frost: frost, frostRing: frost, acid: acid, ring: rings, reveal: rings, horn: rings, rune: rings,
    tracer: tracer, beam: beam, zap: zap, missile: missile, meteor: meteor, splat: splat, bossdie: splat, sealbreak: sealbreak, upgrade: upgrade, levelup: upgrade,
    place: place, sell: gold, gold: gold, goldSplash: goldSplash, blade: blade, trap: trap, shrink: shrink, potion: potion, drop: drop, regrow: regrow, flame: flame, leak: leak };
  TDS.fx = function (ctx, f, k, ts) {
    const d = KIND[f.kind];
    if (!d) return false;
    ctx.save();
    try { d(ctx, f, Math.max(0, Math.min(1, k)), ts); } catch (_) { /* nic */ }
    ctx.restore();
    return true;
  };
})();

})();
/* ═══ td-super-proj.js ═══ */
(function () {
/* td-super-proj.js — Super grafika (td_gfx '2'): střely věží a hrdinů (kromě těch z td-super-a.js).
 * Registruje do window.TDSS.projectileDrawers[kind](ctx): střela míří k +x, vejde se do 48×48 kolem počátku.
 * Točící se střely (blade, shuriken, barrel, flask, scroll) roztáčí td-render.js podle TDSS.projectileSpin.
 * Styl jako td-super-a.js (obrys #111, světlo shora zleva, bez rozmazání). */
(function () {
  'use strict';
  const TDS = window.TDSS || (window.TDSS = {});
  const OUT = '#111', PI = Math.PI, TAU = PI * 2;

  function circlePath(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
  function ellipsePath(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function polyPath(ctx, pts) { ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
  function paint(ctx, fill, lw) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function fillA(ctx, col, a) { ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col; ctx.fill(); ctx.restore(); }
  function strokeOutlined(ctx, w, col) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = OUT; ctx.lineWidth = w + 2.4; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    ctx.restore();
  }
  function glow(ctx, x, y, r, col, a) { ctx.save(); ctx.fillStyle = col; for (let i = 0; i < 4; i++) { ctx.globalAlpha = a * 0.22; circlePath(ctx, x, y, r * (1 - i * 0.2)); ctx.fill(); } ctx.restore(); }
  function starPath(ctx, x, y, r1, r2, n, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + i * PI / n, r = i % 2 ? r2 : r1; if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }
  function teardrop(ctx, len, w) {   // kapka: kulatý konec v počátku, špička v (len, 0)
    const r = w * 0.55;
    ctx.beginPath(); ctx.moveTo(len, 0); ctx.quadraticCurveTo(len * 0.4, -w, 0, -r); ctx.arc(0, 0, r, -PI / 2, PI / 2, true); ctx.quadraticCurveTo(len * 0.4, w, len, 0); ctx.closePath();
  }
  function line(ctx, x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); }

  // Šíp: dřík, hrot a letky; crit = růžově žhnoucí
  function arrow(ctx, crit, big) {
    const L = big ? 15 : 11, w = big ? 2.2 : 1.4;
    if (crit) { glow(ctx, 3, 0, 10, '#f472b6', 0.9); }
    line(ctx, -L, 0, L - 4, 0); strokeOutlined(ctx, w, big ? '#6b4320' : '#d6b98c');
    polyPath(ctx, [[L + 2, 0], [L - 5, -3.2 * (big ? 1.4 : 1)], [L - 3.5, 0], [L - 5, 3.2 * (big ? 1.4 : 1)]]); paint(ctx, crit ? '#f472b6' : '#cbd5e1', 1.1);
    polyPath(ctx, [[L + 2, 0], [L - 5, -3.2 * (big ? 1.4 : 1)], [L - 3.5, 0]]); fillA(ctx, '#fff', 0.5);
    for (const sd of [-1, 1]) { polyPath(ctx, [[-L + 5, 0], [-L - 1, sd * 3.6], [-L - 2.5, sd * 3.2], [-L + 1, 0]]); paint(ctx, crit ? '#fde047' : '#ef4444', 0.9); }
  }
  const P = TDS.projectileDrawers = Object.assign(TDS.projectileDrawers || {}, {
    arrow: function (ctx) { arrow(ctx, false, false); },
    arrowCrit: function (ctx) { arrow(ctx, true, false); },
    ballista: function (ctx) { arrow(ctx, false, true); },
    spike: function (ctx) {   // ocelový hrot z čepové věže
      polyPath(ctx, [[9, 0], [-4, -3], [-6, 0], [-4, 3]]); paint(ctx, '#d1d5db', 1.2);
      polyPath(ctx, [[9, 0], [-4, -3], [-6, 0]]); fillA(ctx, '#fff', 0.55);
    },
    shard: function (ctx) {   // krystalový střep
      polyPath(ctx, [[9, 0], [1, -3.6], [-6, -1.5], [-5, 2], [1, 3.4]]); paint(ctx, '#a5f3fc', 1.2);
      polyPath(ctx, [[9, 0], [1, -3.6], [-6, -1.5], [1, 0]]); fillA(ctx, '#fff', 0.6);
    },
    icicle: function (ctx) {   // rampouch mrazivého mága
      glow(ctx, 0, 0, 9, '#bae6fd', 0.6);
      polyPath(ctx, [[11, 0], [-3, -3.8], [-7, -1.4], [-6, 1.6], [-3, 3.8]]); paint(ctx, '#e0f2fe', 1.3);
      polyPath(ctx, [[11, 0], [-3, -3.8], [-7, -1.4], [0, 0]]); fillA(ctx, '#7dd3fc', 0.5);
      line(ctx, -4, 0, 8, 0); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1; ctx.stroke();
    },
    blade: function (ctx) {   // točivá čepel (roztáčí se živě)
      for (let i = 0; i < 4; i++) { ctx.rotate(PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, -3.5, 11, 0); ctx.quadraticCurveTo(6, 1, 2, 3); ctx.closePath(); paint(ctx, '#e5e7eb', 1.2); }
      circlePath(ctx, 0, 0, 2.8); paint(ctx, '#6b7280', 1.1); circlePath(ctx, -0.8, -0.8, 0.9); ctx.fillStyle = '#fff'; ctx.fill();
    },
    flame: function (ctx) {   // plamínek
      teardrop(ctx, -12, 7); paint(ctx, '#ef4444', 1.2);
      teardrop(ctx, -8.5, 4.8); ctx.fillStyle = '#fb923c'; ctx.fill();
      teardrop(ctx, -5, 2.8); ctx.fillStyle = '#fde047'; ctx.fill();
    },
    iceball: function (ctx) {
      glow(ctx, 0, 0, 12, '#bae6fd', 0.8);
      circlePath(ctx, 0, 0, 7); paint(ctx, '#e0f2fe', 1.5);
      for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(i * PI / 3); line(ctx, -4.5, 0, 4.5, 0); ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 1.1; ctx.stroke(); ctx.restore(); }
      circlePath(ctx, -2.5, -2.5, 1.8); ctx.fillStyle = '#fff'; ctx.fill();
    },
    barrel: function (ctx) {   // sud z katapultu (točí se)
      ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 7, 0, 0, TAU); paint(ctx, '#92400e', 1.6);
      for (const x of [-4.5, 4.5]) { line(ctx, x, -6.6, x, 6.6); ctx.strokeStyle = OUT; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 1.5; ctx.stroke(); }
      for (const y of [-3, 0, 3]) { line(ctx, -7.5, y, 7.5, y); ctx.strokeStyle = 'rgba(60,30,10,0.45)'; ctx.lineWidth = 0.8; ctx.stroke(); }
      polyPath(ctx, [[-1.5, -2], [1.5, -2], [0, 2.5]]); paint(ctx, '#fde047', 0.8);   // výbušnina
      ellipsePath(ctx, -3, -3.5, 3, 1.4, -0.3); fillA(ctx, '#fff', 0.25);
    },
    harpoonBolt: function (ctx) {   // harpuna galéry
      line(ctx, -14, 0, 8, 0); strokeOutlined(ctx, 2.6, '#4b5563');
      polyPath(ctx, [[15, 0], [7, -5], [9, 0], [7, 5]]); paint(ctx, '#e5e7eb', 1.3);
      for (const sd of [-1, 1]) { polyPath(ctx, [[6, sd * 1.5], [2, sd * 4.5], [3.5, sd * 1.5]]); paint(ctx, '#9ca3af', 0.9); }
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(-18, 4, -22, 1); ctx.strokeStyle = '#d6b98c'; ctx.lineWidth = 1.2; ctx.stroke();   // lano
    },
    cannon: function (ctx) {   // dělová koule
      circlePath(ctx, 0, 0, 6.5); paint(ctx, '#27272a', 1.6);
      circlePath(ctx, -2.2, -2.2, 2.2); fillA(ctx, '#fff', 0.45); circlePath(ctx, 2, 2.2, 3); fillA(ctx, '#000', 0.3);
    },
    dart: function (ctx) {   // šipka ostrostřelce
      line(ctx, -9, 0, 6, 0); strokeOutlined(ctx, 1.5, '#e5e7eb');
      polyPath(ctx, [[10, 0], [5, -2.2], [5, 2.2]]); paint(ctx, '#9ca3af', 1);
      for (const sd of [-1, 1]) { polyPath(ctx, [[-6, 0], [-11, sd * 4], [-12, sd * 3.4], [-9, 0]]); paint(ctx, '#0e7490', 0.9); }
    },
    dartSmall: function (ctx) {
      line(ctx, -6, 0, 4, 0); strokeOutlined(ctx, 1.1, '#e5e7eb');
      polyPath(ctx, [[7, 0], [3, -1.8], [3, 1.8]]); paint(ctx, '#9ca3af', 0.9);
      polyPath(ctx, [[-4, 0], [-8, -3], [-8, 3]]); paint(ctx, '#0e7490', 0.8);
    },
    bolt: function (ctx) {   // magická střela čaroděje
      glow(ctx, 0, 0, 11, '#c084fc', 0.9);
      teardrop(ctx, -13, 6); paint(ctx, '#a855f7', 1.2);
      circlePath(ctx, 0, 0, 3.2); ctx.fillStyle = '#f5f3ff'; ctx.fill();
      starPath(ctx, 0, 0, 5, 1.6, 4, PI / 4); fillA(ctx, '#fff', 0.8);
    },
    boltTrue: function (ctx) {   // pravá (nezastavitelná) střela: zlatobílá
      glow(ctx, 0, 0, 12, '#fde68a', 0.9);
      teardrop(ctx, -14, 6.5); paint(ctx, '#f5d0fe', 1.2);
      circlePath(ctx, 0, 0, 3.4); ctx.fillStyle = '#fff'; ctx.fill();
      starPath(ctx, 0, 0, 6, 1.8, 4, 0); fillA(ctx, '#fde047', 0.9);
    },
    phoenixFire: function (ctx) {   // ohnivé pírko fénixe
      glow(ctx, 0, 0, 11, '#fb923c', 0.9);
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.quadraticCurveTo(0, -6, -11, -2); ctx.lineTo(-8, 0); ctx.lineTo(-11, 2); ctx.quadraticCurveTo(0, 6, 9, 0); ctx.closePath(); paint(ctx, '#f97316', 1.2);
      ctx.beginPath(); ctx.moveTo(7, 0); ctx.quadraticCurveTo(0, -3, -7, -0.8); ctx.lineTo(-7, 0.8); ctx.quadraticCurveTo(0, 3, 7, 0); ctx.closePath(); ctx.fillStyle = '#fde047'; ctx.fill();
    },
    fireball: function (ctx) {
      glow(ctx, 0, 0, 15, '#fb923c', 0.9);
      teardrop(ctx, -17, 10); paint(ctx, '#ef4444', 1.4);
      teardrop(ctx, -12, 7); ctx.fillStyle = '#fb923c'; ctx.fill();
      circlePath(ctx, 0.5, 0, 4.5); ctx.fillStyle = '#fde047'; ctx.fill();
      circlePath(ctx, 1.5, -1.2, 1.8); ctx.fillStyle = '#fff'; ctx.fill();
    },
    flask: function (ctx) {   // lahvička alchymisty (točí se)
      circlePath(ctx, 0, 2, 5.5); paint(ctx, '#a3e635', 1.4);
      ctx.save(); circlePath(ctx, 0, 2, 5.5); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-6, -4, 12, 3.8); ctx.restore();
      ctx.beginPath(); ctx.rect(-2, -7, 4, 5); paint(ctx, '#e5e7eb', 1.1);
      ctx.beginPath(); ctx.rect(-2.6, -9, 5.2, 2.4); paint(ctx, '#92400e', 1);
      circlePath(ctx, -2, 0.5, 1.4); ctx.fillStyle = '#fff'; ctx.fill();
      circlePath(ctx, 1.8, 3.5, 1); ctx.fillStyle = '#ecfccb'; ctx.fill();
    },
    scroll: function (ctx) {   // svitek kronikáře (točí se)
      ctx.beginPath(); ctx.rect(-6, -4.5, 12, 9); paint(ctx, '#fef3c7', 1.2);
      for (const y of [-1.8, 0, 1.8]) { line(ctx, -4, y, 4, y); ctx.strokeStyle = 'rgba(120,80,30,0.5)'; ctx.lineWidth = 0.7; ctx.stroke(); }
      for (const x of [-6.5, 6.5]) { ctx.beginPath(); ctx.ellipse(x, 0, 1.8, 5.5, 0, 0, TAU); paint(ctx, '#b45309', 1); }
      circlePath(ctx, 0, 4.5, 1.6); paint(ctx, '#dc2626', 0.8);   // pečeť
    },
    thorn: function (ctx) {   // trn druida
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.quadraticCurveTo(0, -1.5, -6, -4); ctx.lineTo(-5, 3.6); ctx.quadraticCurveTo(1, 1.8, 10, 0); ctx.closePath(); paint(ctx, '#166534', 1.2);
      ctx.beginPath(); ctx.moveTo(8, -0.3); ctx.lineTo(-3.5, -2.4); ctx.lineTo(-3, -0.8); ctx.closePath(); fillA(ctx, '#86efac', 0.8);
      ctx.save(); ctx.translate(-4, 2); ctx.rotate(0.9); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(2.5, -2, 5, 0); ctx.quadraticCurveTo(2.5, 2, 0, 0); ctx.closePath(); paint(ctx, '#4ade80', 0.8); ctx.restore();
    },
    shuriken: function (ctx) {   // hvězdice zvěda (točí se)
      starPath(ctx, 0, 0, 9, 2.8, 4, 0); paint(ctx, '#475569', 1.3);
      starPath(ctx, 0, 0, 9, 2.8, 4, 0); ctx.save(); ctx.clip(); ctx.beginPath(); ctx.rect(-10, -10, 10, 10); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill(); ctx.restore();
      for (let i = 0; i < 4; i++) { const a = i * PI / 2; line(ctx, Math.cos(a) * 2.6, Math.sin(a) * 2.6, Math.cos(a) * 7.5, Math.sin(a) * 7.5); ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 0.9; ctx.stroke(); }
      circlePath(ctx, 0, 0, 1.6); ctx.fillStyle = OUT; ctx.fill();
    },
    dagger: function (ctx) {   // stínová dýka
      ellipsePath(ctx, -3, 0, 12, 5); fillA(ctx, '#7c3aed', 0.3);
      polyPath(ctx, [[11, 0], [0, -2.6], [0, 2.6]]); paint(ctx, '#e2e8f0', 1.1);
      line(ctx, 1, 0, 9, 0); ctx.strokeStyle = 'rgba(100,116,139,0.6)'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.beginPath(); ctx.rect(-1.4, -4.5, 2.4, 9); paint(ctx, '#a16207', 1);
      ctx.beginPath(); ctx.rect(-7.5, -1.5, 6, 3); paint(ctx, '#3f2a14', 1);
      circlePath(ctx, -8.5, 0, 2); paint(ctx, '#7c3aed', 0.9);
    },
    flashBomb: function (ctx) {   // záblesková bomba
      glow(ctx, 0, 0, 11, '#fde047', 0.7);
      circlePath(ctx, 0, 0, 6); paint(ctx, '#f8fafc', 1.5);
      starPath(ctx, 0, 0, 4, 1.6, 4, PI / 4); ctx.fillStyle = '#facc15'; ctx.fill();
      ctx.beginPath(); ctx.rect(-1, -9, 2, 3.5); paint(ctx, '#78716c', 0.8);
      starPath(ctx, 0, -10, 2.6, 1, 5, 0); paint(ctx, '#fb923c', 0.7);
      circlePath(ctx, -2.2, -2.2, 1.6); ctx.fillStyle = '#fff'; ctx.fill();
    },
  });
  // otáčky za sekundu u točících se střel
  TDS.projectileSpin = Object.assign(TDS.projectileSpin || {}, { blade: 18, shuriken: 20, barrel: 6, flask: 8, scroll: 7 });
  void P;
})();

})();
/* ── Kreslení bez textur (emoji a jednoduché tvary) ────────────── */
// Textury od Gemini přijdou přes TDS.<id>Extra(ctx, kind, x, y, ang, ts, s) — dokud nejsou, kreslí se tohle.
const XR = (() => {
  const TAU = Math.PI * 2;
  // textura doplňku: Super (TDSS), jinak Detailní (TDS); v Kreslené null
  const ex = id => { const m = TR.gfx(); return (m === '2' && window.TDSS?.[id + 'Extra']) || (m !== '0' && typeof TDS !== 'undefined' && TDS[id + 'Extra']) || null; };
  const has = id => !!ex(id);
  const TRAP_SRC = { spike: 'kladec_pasti', jaw: 'kladec_pasti', mine: 'kladec_pasti', crystal: 'kladec_pasti', caltrop: 'stinovy_zved', foam: 'trpaslici_inzenyr', cage: 'trpaslici_inzenyr' };
  function emoji(g, ch, x, y, size) { g.fillStyle = '#111'; g.font = `${size}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, x, y); g.textBaseline = 'alphabetic'; }
  function trap(g, tr, ts) {
    const id = TRAP_SRC[tr.kind];
    if (has(id)) { ex(id)(g, tr.kind, tr.x, tr.y, 0, ts, { hp: tr.hp, fill: tr.cap ? 1 - tr.hp / tr.cap : 0 }); return; }
    const fade = Math.min(1, (tr.until - G.time) / 2);
    g.save(); g.globalAlpha = Math.max(0.3, fade); g.translate(tr.x, tr.y);
    trapOwn(g, tr, ts);
    g.restore();
  }
  // Pasti v kreslené grafice (pohled shora)
  function spikeTri(g, x, y, s, col) {
    g.fillStyle = col; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.7, y + s * 0.5); g.lineTo(x - s * 0.7, y + s * 0.5); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(x, y - s * 0.8); g.lineTo(x - s * 0.35, y + s * 0.3); g.lineTo(x - s * 0.05, y + s * 0.3); g.closePath(); g.fill();
  }
  function trapOwn(g, tr, ts) {
    g.lineJoin = 'round';
    switch (tr.kind) {
      case 'spike':   // prkno s hroty
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-10, -6, 22, 15);
        g.fillStyle = '#92400e'; g.strokeStyle = '#451a03'; g.lineWidth = 1.2; g.fillRect(-11, -7, 22, 14); g.strokeRect(-11, -7, 22, 14);
        g.strokeStyle = 'rgba(69,26,3,.5)'; g.beginPath(); g.moveTo(-11, 0); g.lineTo(11, 0); g.stroke();
        g.strokeStyle = '#1c1917'; g.lineWidth = 0.8;
        for (const [x, y] of [[-6, -2], [0, -2], [6, -2], [-3, 4], [3, 4]]) spikeTri(g, x, y, 3.6, '#d6d3d1');
        break;
      case 'caltrop':   // rozházené ježky
        g.strokeStyle = '#0c0a09'; g.lineWidth = 0.8;
        for (const [x, y, a] of [[-7, -3, 0.3], [5, -5, 1.1], [1, 5, 2.2], [9, 4, 0.7]]) {
          g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#57534e';
          for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -4.5); g.lineTo(1.4, 0); g.lineTo(-1.4, 0); g.closePath(); g.fill(); g.stroke(); }
          g.fillStyle = '#a8a29e'; g.beginPath(); g.arc(0, 0, 1.2, 0, TAU); g.fill(); g.restore();
        }
        break;
      case 'jaw': {   // medvědí past: otevřené čelisti se zuby a řetěz
        g.strokeStyle = '#44403c'; g.lineWidth = 1.5; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(9, 6); g.quadraticCurveTo(14, 10, 16, 4); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#57534e'; g.strokeStyle = '#1c1917'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 4.5, 0, TAU); g.fill(); g.stroke();
        for (const sd of [-1, 1]) {
          g.strokeStyle = '#78716c'; g.lineWidth = 2.6;
          const a0 = sd > 0 ? 0.15 : Math.PI + 0.15, a1 = sd > 0 ? Math.PI - 0.15 : TAU - 0.15;
          g.beginPath(); g.arc(0, sd * 2, 10, a0, a1); g.stroke();
          g.fillStyle = '#e7e5e4';
          for (let i = 1; i < 6; i++) {
            const a = (sd > 0 ? 0 : Math.PI) + i * Math.PI / 6, cx = DM.cos(a), cy = DM.sin(a);
            g.beginPath(); g.moveTo(cx * 9, sd * 2 + cy * 9); g.lineTo(cx * 6 - cy * 1.5, sd * 2 + cy * 6 + cx * 1.5); g.lineTo(cx * 6 + cy * 1.5, sd * 2 + cy * 6 - cx * 1.5); g.closePath(); g.fill();
          }
        }
        break;
      }
      case 'mine': {   // zakopaná mina s blikající kontrolkou
        g.fillStyle = '#78350f'; g.beginPath(); g.ellipse(0, 1, 11, 8, 0, 0, TAU); g.fill();
        g.fillStyle = '#a16207'; for (const [x, y] of [[-8, -3], [7, -5], [9, 4], [-6, 6]]) { g.beginPath(); g.arc(x, y, 1.6, 0, TAU); g.fill(); }
        g.fillStyle = '#3f3f46'; g.strokeStyle = '#18181b'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.stroke();
        g.strokeStyle = '#71717a'; g.beginPath(); g.arc(0, 0, 4.5, 0, TAU); g.stroke();
        g.fillStyle = Math.floor(ts / 300) % 2 ? '#ef4444' : '#7f1d1d'; g.beginPath(); g.arc(0, 0, 2.2, 0, TAU); g.fill();
        break;
      }
      case 'crystal': {   // zářící krystalová past
        g.fillStyle = 'rgba(56,189,248,' + (0.16 + DM.sin(ts / 200) * 0.06) + ')'; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill();
        g.strokeStyle = '#0c4a6e'; g.lineWidth = 0.9;
        for (const [x, y, h, a] of [[-5, 2, 9, -0.35], [0, 0, 12, 0], [5, 2, 8, 0.4]]) {
          g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#7dd3fc';
          g.beginPath(); g.moveTo(-2.6, 3); g.lineTo(-2.6, -h + 3); g.lineTo(0, -h); g.lineTo(2.6, -h + 3); g.lineTo(2.6, 3); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(-1.8, -h + 3, 1.2, h - 3); g.restore();
        }
        break;
      }
      case 'foam': {   // lepivá pěna z hadice
        g.fillStyle = 'rgba(253,230,138,.35)'; g.beginPath(); g.ellipse(0, 0, 17, 12, 0, 0, TAU); g.fill();
        g.fillStyle = '#f8fafc'; g.strokeStyle = 'rgba(148,163,184,.7)'; g.lineWidth = 1;
        for (const [x, y, r] of [[-8, -2, 6], [0, -5, 7], [8, -1, 6], [-3, 5, 6], [6, 6, 5], [-11, 5, 4]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); }
        g.fillStyle = 'rgba(255,255,255,.95)'; for (const [x, y] of [[-9, -4], [-1, -8], [7, -3]]) { g.beginPath(); g.arc(x, y, 1.5, 0, TAU); g.fill(); }
        break;
      }
      case 'cage': {   // klec shora: rám, mříže a plnění
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-12, -10, 28, 26);
        g.fillStyle = 'rgba(41,37,36,.55)'; g.fillRect(-13, -13, 26, 26);
        g.strokeStyle = '#a8a29e'; g.lineWidth = 2; for (let i = -6.5; i <= 6.5; i += 6.5) { g.beginPath(); g.moveTo(i, -13); g.lineTo(i, 13); g.moveTo(-13, i); g.lineTo(13, i); g.stroke(); }
        g.strokeStyle = '#facc15'; g.lineWidth = 2.5; g.strokeRect(-13, -13, 26, 26);
        g.fillStyle = '#facc15'; for (const [x, y] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) { g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); }
        g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(-13, 16, 26, 4); g.fillStyle = '#facc15'; g.fillRect(-13, 16, 26 * (tr.cap ? 1 - tr.hp / tr.cap : 0), 4);
        break;
      }
    }
  }
  function ground(g, ts, view) {
    for (const t of G.towers) if (t.type === 'lesni_druid' && t.fx.full_track_thorns_dps) {   // trny po celé cestě
      g.save(); g.strokeStyle = 'rgba(21,128,61,.35)'; g.lineWidth = 30; g.lineJoin = 'round'; g.setLineDash([4, 10]);
      for (const p of G.paths) { g.beginPath(); p.pts.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.stroke(); }
      g.restore(); break;
    }
    for (const tr of G.traps) trap(g, tr, ts);
    for (const t of G.towers) if (t.type === 'oblehaci_mozdir' && t.aim && !(t.follow && t.fx.allow_auto_follow_target)) {   // terč moždíře
      const sel = view?.sel === t, R = t.st.expl || 52;
      if (has('oblehaci_mozdir')) { ex('oblehaci_mozdir')(g, 'target', t.aim.x, t.aim.y, 0, ts, { r: R, sel }); continue; }
      g.save(); g.strokeStyle = sel ? 'rgba(239,68,68,.95)' : 'rgba(239,68,68,.5)'; g.lineWidth = sel ? 2.5 : 1.5; g.setLineDash([6, 5]);
      g.beginPath(); g.arc(t.aim.x, t.aim.y, R, 0, TAU); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(t.aim.x - 9, t.aim.y); g.lineTo(t.aim.x + 9, t.aim.y); g.moveTo(t.aim.x, t.aim.y - 9); g.lineTo(t.aim.x, t.aim.y + 9); g.stroke(); g.restore();
    }
    for (const m of G.movers) {
      if (m.kind === 'tornado') {
        if (has('lesni_druid')) { ex('lesni_druid')(g, 'tornado', m.x, m.y, 0, ts, {}); continue; }
        moverOwn(g, m, ts);
      } else if (m.kind === 'ball') {
        if (has('lesni_druid')) { ex('lesni_druid')(g, 'ball', m.x, m.y, 0, ts, { r: m.r }); continue; }
        moverOwn(g, m, ts);
      } else if (m.kind === 'vine') {
        if (has('lesni_druid')) { ex('lesni_druid')(g, 'vine', m.x, m.y, 0, ts, {}); continue; }
        moverOwn(g, m, ts);
      } else if (m.kind === 'sticky') {
        if (has('stinovy_zved')) { ex('stinovy_zved')(g, 'sticky', m.x, m.y, 0, ts, { left: m.at - G.time }); continue; }
        moverOwn(g, m, ts);
      }
    }
  }
  // Tornádo, kulový blesk, úponky a lepicí bomba v kreslené grafice
  function moverOwn(g, m, ts) {
    g.save(); g.translate(m.x, m.y);
    switch (m.kind) {
      case 'tornado': {
        g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(0, 6, 14, 5, 0, 0, TAU); g.fill();
        for (let i = 0; i < 5; i++) {
          const y = 4 - i * 6, w = 6 + i * 3.2, sw = DM.sin(ts / 90 + i) * 2.5;
          g.fillStyle = 'rgba(' + (226 - i * 8) + ',' + (232 - i * 6) + ',240,' + (0.75 - i * 0.08) + ')'; g.strokeStyle = 'rgba(100,116,139,.6)'; g.lineWidth = 1;
          g.beginPath(); g.ellipse(sw, y, w, w * 0.32, 0, 0, TAU); g.fill(); g.stroke();
        }
        g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.4; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, -8, 8 + i * 4, ts / 80 + i * 2, ts / 80 + i * 2 + 1.4); g.stroke(); }
        g.fillStyle = '#4ade80'; for (let i = 0; i < 3; i++) { const a = ts / 110 + i * 2.1; g.beginPath(); g.ellipse(DM.cos(a) * 13, -10 + DM.sin(a) * 4, 2.6, 1.3, a, 0, TAU); g.fill(); }
        break;
      }
      case 'ball': {
        g.strokeStyle = 'rgba(96,165,250,.45)'; g.lineWidth = 1.5; g.setLineDash([5, 6]); g.beginPath(); g.arc(0, 0, m.r, ts / 400, ts / 400 + TAU); g.stroke(); g.setLineDash([]);
        g.fillStyle = 'rgba(147,197,253,.14)'; g.beginPath(); g.arc(0, 0, m.r, 0, TAU); g.fill();
        const R = 9 + DM.sin(ts / 60) * 1.5;
        g.fillStyle = 'rgba(191,219,254,.5)'; g.beginPath(); g.arc(0, 0, R + 5, 0, TAU); g.fill();
        g.fillStyle = '#3b82f6'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
        g.fillStyle = '#eff6ff'; g.beginPath(); g.arc(-2, -2, R * 0.45, 0, TAU); g.fill();
        g.strokeStyle = '#fef08a'; g.lineWidth = 1.6;
        for (let i = 0; i < 3; i++) { const a = ts / 70 * (i % 2 ? 1 : -1) + i * 2.1; g.beginPath(); g.moveTo(DM.cos(a) * R, DM.sin(a) * R); g.lineTo(DM.cos(a + 0.3) * (R + 6), DM.sin(a + 0.3) * (R + 6)); g.lineTo(DM.cos(a - 0.1) * (R + 10), DM.sin(a - 0.1) * (R + 10)); g.stroke(); }
        break;
      }
      case 'vine': {   // úponky obtočené kolem slizáka
        g.strokeStyle = '#15803d'; g.lineWidth = 2.6; g.lineCap = 'round';
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + DM.sin(ts / 300) * 0.2; g.beginPath(); g.moveTo(DM.cos(a) * 15, DM.sin(a) * 15 + 6); g.bezierCurveTo(DM.cos(a + 1) * 16, DM.sin(a + 1) * 12, DM.cos(a + 2) * 9, DM.sin(a + 2) * 9, DM.cos(a + 2.6) * 11, DM.sin(a + 2.6) * 11); g.stroke(); }
        g.fillStyle = '#4ade80'; for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; g.beginPath(); g.ellipse(DM.cos(a) * 12, DM.sin(a) * 12, 3.4, 1.8, a + 0.8, 0, TAU); g.fill(); }
        g.fillStyle = '#f472b6'; g.beginPath(); g.arc(-10, -9, 2, 0, TAU); g.fill();
        break;
      }
      case 'sticky': {   // bomba přilepená na slizákovi, kroužek odpočtu
        const left = Math.max(0, m.at - G.time), tot = m.src?.fx?.sticky_bomb_fuse || 2;
        g.translate(8, -8);
        g.strokeStyle = 'rgba(239,68,68,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 8.5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, left / tot)); g.stroke();
        g.fillStyle = '#1f2937'; g.strokeStyle = '#030712'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 5.5, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = '#a3e635'; g.fillRect(-5.5, -1, 11, 2);   // lepicí páska
        g.fillStyle = (Math.floor(ts / (left < 0.7 ? 60 : 150)) % 2) ? '#ef4444' : '#7f1d1d'; g.beginPath(); g.arc(0, -2.8, 1.6, 0, TAU); g.fill();
        break;
      }
    }
    g.restore();
  }
  // Střílna trpaslíka: trojnožka a hlavice podle druhu
  function sentryOwn(g, s, ts) {
    const fire = s.firedAt ? Math.max(0, 1 - (G.time - s.firedAt) / 0.1) : 0;
    g.save(); g.translate(s.x, s.y);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(2, 5, 11, 5, 0, 0, TAU); g.fill();
    g.strokeStyle = '#44403c'; g.lineWidth = 2.2; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(DM.cos(a) * 11, DM.sin(a) * 11); g.stroke(); }
    g.fillStyle = '#78716c'; g.strokeStyle = '#1c1917'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 6.5, 0, TAU); g.fill(); g.stroke();
    g.rotate(s.ang);
    const col = { basic: '#a16207', crushing_mace: '#57534e', explosion_bomb: '#b91c1c', laser_beam: '#ea580c', frost_pulse: '#0ea5e9', plasma: '#a855f7' }[s.kind] || '#a16207';
    switch (s.kind) {
      case 'crushing_mace':
        g.fillStyle = '#44403c'; g.fillRect(0, -1.5, 9, 3); g.fillStyle = '#a8a29e'; g.beginPath(); g.arc(11, 0, 4, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = '#e7e5e4'; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.beginPath(); g.arc(11 + DM.cos(a) * 4.5, DM.sin(a) * 4.5, 1.2, 0, TAU); g.fill(); }
        break;
      case 'explosion_bomb':
        g.fillStyle = '#292524'; g.fillRect(0, -4.5, 10, 9); g.strokeRect(0, -4.5, 10, 9); g.fillStyle = '#7f1d1d'; g.fillRect(8, -5, 3, 10);
        break;
      case 'laser_beam':
        g.fillStyle = '#44403c'; g.fillRect(0, -2.5, 9, 5); g.fillStyle = '#fdba74'; g.beginPath(); g.arc(10, 0, 3.2, 0, TAU); g.fill();
        g.fillStyle = 'rgba(254,215,170,' + (0.4 + fire * 0.6) + ')'; g.beginPath(); g.arc(10, 0, 5.5, 0, TAU); g.fill();
        break;
      case 'frost_pulse':
        g.fillStyle = '#bae6fd'; g.strokeStyle = '#0369a1'; g.beginPath(); g.ellipse(5, 0, 4, 8, 0, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = '#e0f2fe'; g.beginPath(); g.moveTo(5, -3); g.lineTo(10, 0); g.lineTo(5, 3); g.closePath(); g.fill();
        break;
      case 'plasma':
        g.fillStyle = '#44403c'; g.fillRect(0, -2.5, 8, 5);
        g.fillStyle = 'rgba(192,132,252,' + (0.5 + DM.sin(ts / 80) * 0.2) + ')'; g.beginPath(); g.arc(10, 0, 5, 0, TAU); g.fill(); g.fillStyle = '#67e8f9'; g.beginPath(); g.arc(10, 0, 2.4, 0, TAU); g.fill();
        break;
      default:
        g.fillStyle = '#292524'; g.fillRect(0, -2, 12, 4); g.fillRect(0, -4, 4, 8);
    }
    if (fire > 0 && s.kind !== 'laser_beam' && s.kind !== 'frost_pulse') { g.fillStyle = 'rgba(253,224,71,' + fire + ')'; star(g, 15, 0, 4 + fire * 3); }
    g.rotate(-s.ang);
    g.fillStyle = col; g.beginPath(); g.arc(0, 0, 3.6, 0, TAU); g.fill();   // barevný kryt podle druhu
    g.fillStyle = '#facc15'; g.beginPath(); g.arc(-1, -1, 1.2, 0, TAU); g.fill();
    g.restore();
  }
  function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; g.lineTo(x + DM.cos(a) * q, y + DM.sin(a) * q); } g.closePath(); g.fill(); }
  function air(g, ts) {
    for (const s of G.sentries) {
      if (has('trpaslici_inzenyr')) { ex('trpaslici_inzenyr')(g, 'sentry_' + s.kind, s.x, s.y, s.ang, ts, { firing: s.firedAt ? Math.max(0, 1 - (G.time - s.firedAt) / 0.1) : 0 }); continue; }
      sentryOwn(g, s, ts);
    }
    for (const t of G.towers) if (t.gryf) {
      const gr = t.gryf;
      if (has('gryfi_jezdec')) { ex('gryfi_jezdec')(g, 'gryf', gr.x, gr.y, gr.ang, ts, { up: t.up }); continue; }
      gryf(g, gr, t, ts);
    }
  }
  // Gryf v kresleném stylu: tělo, mávající křídla, bílá hlava se zobákem a jezdec (zbroj podle úrovní)
  function gryf(g, gr, t, ts) {
    const tier = Math.max(...t.up), s = 1 + tier * 0.06, flap = DM.sin(ts / 90) * 0.35;
    const armor = tier >= 5 ? '#facc15' : tier >= 4 ? '#60a5fa' : null;
    g.save();
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(gr.x + 10, gr.y + 18, 16 * s, 7 * s, 0, 0, TAU); g.fill();
    g.translate(gr.x, gr.y); g.rotate(gr.ang); g.scale(s, s);
    for (const sd of [-1, 1]) {   // křídla
      g.save(); g.rotate(sd * (0.25 + flap));
      g.fillStyle = tier >= 5 ? '#fde68a' : '#d6a35c'; g.strokeStyle = '#5b3a1e'; g.lineWidth = 1.4;
      // široké křídlo: náběžná hrana dopředu, zadní hrana z vroubkovaných letek
      g.beginPath(); g.moveTo(3, sd * 3); g.quadraticCurveTo(8, sd * 18, -1, sd * 30);
      const fe = [[-7, 27], [-11, 20], [-13, 13], [-9, 5]];
      let px = -1, py = 30;
      for (const [fx, fy] of fe) { g.quadraticCurveTo((px + fx) / 2 - 4, sd * ((py + fy) / 2), fx, sd * fy); px = fx; py = fy; }
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = tier >= 5 ? '#fef3c7' : '#e9c48a';   // světlejší krovky u ramene
      g.beginPath(); g.moveTo(3, sd * 3); g.quadraticCurveTo(6, sd * 12, 1, sd * 17); g.quadraticCurveTo(-4, sd * 12, -6, sd * 5); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(91,58,30,.45)'; g.lineWidth = 1; for (const [fx, fy] of fe.slice(0, 3)) { g.beginPath(); g.moveTo(fx + 1, sd * fy); g.lineTo(2, sd * (fy * 0.55)); g.stroke(); }
      g.restore();
    }
    g.fillStyle = '#b07d3e'; g.strokeStyle = '#5b3a1e'; g.lineWidth = 1.5;   // tělo lva
    g.beginPath(); g.ellipse(-3, 0, 11, 6.5, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-13, 0); g.quadraticCurveTo(-20, 4 + flap * 6, -23, 1); g.stroke();   // ocas
    if (armor) { g.fillStyle = armor; g.fillRect(-8, -4, 7, 8); }
    g.fillStyle = '#f8fafc'; g.beginPath(); g.arc(8, 0, 5, 0, TAU); g.fill(); g.stroke();   // orlí hlava
    g.fillStyle = '#f59e0b'; g.beginPath(); g.moveTo(12, -2); g.lineTo(17, 0); g.lineTo(12, 2.2); g.closePath(); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(9.5, -2.2, 0.9, 0, TAU); g.arc(9.5, 2.2, 0.9, 0, TAU); g.fill();
    g.fillStyle = t.up[1] >= 3 ? '#b91c1c' : '#2563eb'; g.beginPath(); g.arc(-3, 0, 3.6, 0, TAU); g.fill();   // jezdec
    g.fillStyle = armor || '#cbd5e1'; g.beginPath(); g.arc(-2.4, 0, 2.2, 0, TAU); g.fill();
    g.restore();
  }
  return { ground, air, emoji };
})();

// ═══ td-render.js — vykreslení hry Obrana království na canvas
// Pozadí mapy se předkreslí jednou, slizáci a věže se kreslí z jednoduchých tvarů
// (procedurální grafika; časem ji nahradí sprity). Kreslí se ve světových
// souřadnicích 1040×720, škálování řeší td.js.

const TR = (() => {
  const TAU = Math.PI * 2;
  const bgCache = new Map();
  const spriteCache = new Map();
  function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  function off(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  // Styl grafiky (localStorage td_gfx): '1' Detailní (Gemini, js/td-sprites-*.js), '0' Kreslená (tady),
  // '2' Super (js/td-super-*.js do window.TDSS; co ještě nemá, kreslí Detailní)
  const gfx = () => { try { const v = localStorage.getItem('td_gfx'); return v === '0' || v === '2' ? v : '1'; } catch (_) { return '1'; } };
  const useTDS = () => !!window.TDS?.background && gfx() !== '0';
  const sup = () => (gfx() === '2' && window.TDSS) || null;

  /* ── Super grafika: věže a střely z registru TDSS (vlastní mezipaměť, ať se nepere s Detailní) ── */
  const supCache = new Map();
  function supCached(key, size, draw) {
    let c = supCache.get(key);
    if (!c) { c = off(size, size); const g = c.getContext('2d'); g.translate(size / 2, size / 2); try { draw(g); } catch (_) { /* nic */ } supCache.set(key, c); }
    return c;
  }
  function supTower(g, t, x, y, ang, s) {
    const d = TDSS.drawers[t.type], size = Math.ceil(Math.max(24, t.r) * 4), up = t.up.join();
    g.drawImage(supCached(['b', t.type, up, size].join('|'), size, c => d.base(c, t.up)), x - size / 2, y - size / 2);
    g.save(); g.translate(x, y); g.rotate(ang);
    if (s.firing > 0) d.turret(g, t.up, s);   // zákluz a záblesk se kreslí živě, jinak z mezipaměti
    else g.drawImage(supCached(['t', t.type, up, s.buffed ? 1 : 0, s.cock == null ? '' : Math.round(s.cock * 6), s.beast ? 1 : 0, s.mode || '', size].join('|'), size, c => d.turret(c, t.up, s)), -size / 2, -size / 2);
    g.restore();
  }
  function supProj(g, kind, x, y, ang) {
    const d = TDSS.projectileDrawers[kind];
    const spin = TDSS.projectileSpin?.[kind];   // čepele, sudy a lahvičky se za letu točí
    g.save(); g.translate(x, y); g.rotate(ang + (spin ? performance.now() / 1000 * spin : 0)); g.drawImage(supCached('p|' + kind, 48, d), -24, -24); g.restore();
  }
  function hasSup(id) { return !!sup()?.drawers?.[id]; }
  function supTowerIcon(id, size) {   // stejné měřítko jako ikony Detailní grafiky (plocha 60×60)
    const d = window.TDSS?.drawers?.[id]; if (!d) return null;
    const c = off(size, size), g = c.getContext('2d'); g.scale(size / 60, size / 60); g.translate(30, 30);
    try { d.base(g, [0, 0, 0]); d.turret(g, [0, 0, 0], {}); } catch (_) { /* nic */ }
    return c;
  }

  /* ── Pozadí mapy ───────────────────────────────────────────── */
  function background(map, paths) {
    const S = sup();
    if (S?.background) return S.background({ id: map.id, paths: map.paths, track_width_px: TRACK_HALF * 2, water_zones: map.water_zones || [], obstacles: map.obstacles || [] });
    if (useTDS()) return TDS.background({ id: map.id, paths: map.paths, track_width_px: TRACK_HALF * 2, water_zones: map.water_zones || [], obstacles: map.obstacles || [] });
    if (bgCache.has(map.id)) return bgCache.get(map.id);
    const c = off(TW, TH), g = c.getContext('2d'), r = rng(map.id.length * 977 + 13);
    // tráva
    const grd = g.createLinearGradient(0, 0, TW, TH);
    grd.addColorStop(0, '#4d8a3f'); grd.addColorStop(1, '#3f7a35');
    g.fillStyle = grd; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 2600; i++) {
      const x = r() * TW, y = r() * TH;
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)';
      g.fillRect(x, y, 2 + r() * 3, 2 + r() * 3);
    }
    for (let i = 0; i < 380; i++) {   // trsy trávy
      const x = r() * TW, y = r() * TH;
      g.strokeStyle = r() < 0.5 ? '#5fa34c' : '#356b2c'; g.lineWidth = 1.4;
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + k * 3 + (r() - 0.5) * 2, y - 5 - r() * 4); g.stroke(); }
    }
    for (let i = 0; i < 90; i++) {   // kvítka
      const x = r() * TW, y = r() * TH;
      g.fillStyle = ['#fde68a', '#fca5a5', '#f9a8d4', '#ffffff', '#c4b5fd'][Math.floor(r() * 5)];
      g.beginPath(); g.arc(x, y, 1.8, 0, TAU); g.fill();
    }
    // stromy na okrajích (nezasahují do cesty)
    for (let i = 0; i < 46; i++) {
      const edge = r() < 0.5, x = edge ? (r() < 0.5 ? r() * 40 : TW - r() * 40) : r() * TW, y = edge ? r() * TH : (r() < 0.5 ? r() * 34 : TH - r() * 34);
      if (distToTrackOn(paths, x, y) < 60) continue;
      tree(g, x, y, 14 + r() * 10, r);
    }
    // voda
    (map.water_zones || []).forEach(z => {
      g.save();
      rrect(g, z.x - 6, z.y - 6, z.width + 12, z.height + 12, 26); g.fillStyle = '#8b6b3e'; g.fill();
      rrect(g, z.x, z.y, z.width, z.height, 22);
      const wg = g.createLinearGradient(z.x, z.y, z.x, z.y + z.height); wg.addColorStop(0, '#3b82c4'); wg.addColorStop(1, '#1e5a96');
      g.fillStyle = wg; g.fill();
      g.strokeStyle = 'rgba(191,219,254,.6)'; g.lineWidth = 2; g.stroke();
      g.restore();
    });
    // cesta
    paths.forEach(p => {
      g.lineJoin = 'round'; g.lineCap = 'round';
      const line = () => { g.beginPath(); p.pts.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); };
      line(); g.strokeStyle = '#6b4a24'; g.lineWidth = TRACK_HALF * 2 + 10; g.stroke();
      line(); g.strokeStyle = '#b98b52'; g.lineWidth = TRACK_HALF * 2; g.stroke();
      line(); g.strokeStyle = 'rgba(255,240,200,.18)'; g.lineWidth = TRACK_HALF; g.stroke();
    });
    // kamínky na cestě
    paths.forEach(p => {
      for (let d = 0; d < p.len; d += 9) {
        const q = posAtOn(p, d), o = (r() - 0.5) * TRACK_HALF * 1.6;
        g.fillStyle = r() < 0.5 ? 'rgba(90,60,30,.35)' : 'rgba(255,235,200,.25)';
        g.beginPath(); g.arc(q.x + Math.cos(q.ang + 1.57) * o, q.y + Math.sin(q.ang + 1.57) * o, 1 + r() * 2, 0, TAU); g.fill();
      }
    });
    // překážky
    (map.obstacles || []).forEach(o => obstacle(g, o, r));
    // jeskyně na začátku, hrad na konci
    const starts = new Map(), ends = new Map();
    paths.forEach(p => { const a = p.pts[0], b = p.pts[p.pts.length - 1]; starts.set(a.x + ',' + a.y, a); ends.set(b.x + ',' + b.y, b); });
    starts.forEach(a => cave(g, a));
    ends.forEach(b => castle(g, b));
    bgCache.set(map.id, c);
    return c;
  }
  function posAtOn(p, d) {
    for (const s of p.segs) if (d <= s.from + s.l) { const k = (d - s.from) / s.l; return { x: s.a.x + (s.b.x - s.a.x) * k, y: s.a.y + (s.b.y - s.a.y) * k, ang: s.ang }; }
    const s = p.segs[p.segs.length - 1]; return { x: s.b.x, y: s.b.y, ang: s.ang };
  }
  function distToTrackOn(paths, x, y) { let m = Infinity; for (const p of paths) for (const s of p.segs) m = Math.min(m, distToSeg(x, y, s.a, s.b)); return m; }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function tree(g, x, y, s, r) {
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x + 4, y + 5, s, s * 0.7, 0, 0, TAU); g.fill();
    const cols = ['#2f6b2a', '#3a7d32', '#255a22'];
    for (let i = 0; i < 4; i++) { g.fillStyle = cols[i % 3]; g.beginPath(); g.arc(x + (r() - 0.5) * s * 0.7, y + (r() - 0.5) * s * 0.7, s * (0.55 + r() * 0.3), 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(x - s * 0.25, y - s * 0.3, s * 0.35, 0, TAU); g.fill();
  }
  function obstacle(g, o, r) {
    const cx = o.x + o.width / 2, cy = o.y + o.height / 2, n = o.name.toLowerCase();
    g.save();
    if (n.includes('věž')) {   // rozbořená strážní věž
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(cx + 6, cy + 8, o.width * 0.48, o.height * 0.42, 0, 0, TAU); g.fill();
      g.fillStyle = '#78716c'; g.beginPath(); g.arc(cx, cy, Math.min(o.width, o.height) * 0.42, 0, TAU); g.fill();
      g.fillStyle = '#a8a29e';
      for (let a = 0; a < TAU; a += TAU / 12) { if (r() < 0.25) continue; g.save(); g.translate(cx + Math.cos(a) * o.width * 0.36, cy + Math.sin(a) * o.height * 0.36); g.rotate(a); rrect(g, -9, -6, 18, 12, 3); g.fill(); g.restore(); }
      g.fillStyle = '#57534e'; g.beginPath(); g.arc(cx, cy, o.width * 0.22, 0, TAU); g.fill();
      for (let i = 0; i < 8; i++) { g.fillStyle = '#a8a29e'; g.beginPath(); g.arc(cx + (r() - 0.5) * o.width, cy + (r() - 0.5) * o.height, 3 + r() * 5, 0, TAU); g.fill(); }
    } else {   // balvan / skalní útes
      const k = n.includes('útes') ? 6 : 3;
      for (let i = 0; i < k; i++) {
        const rx = cx + (r() - 0.5) * o.width * 0.5, ry = cy + (r() - 0.5) * o.height * 0.5, rr = Math.min(o.width, o.height) * (0.25 + r() * 0.2);
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(rx + 5, ry + 6, rr, rr * 0.8, 0, 0, TAU); g.fill();
        g.fillStyle = '#6b7280'; g.beginPath();
        for (let a = 0; a < TAU; a += TAU / 9) { const q = rr * (0.8 + r() * 0.3); a ? g.lineTo(rx + Math.cos(a) * q, ry + Math.sin(a) * q) : g.moveTo(rx + q, ry); }
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(rx - rr * 0.3, ry - rr * 0.3, rr * 0.4, 0, TAU); g.fill();
        if (n.includes('mech') || r() < 0.4) { g.fillStyle = '#4d7c0f'; g.beginPath(); g.arc(rx + rr * 0.2, ry - rr * 0.45, rr * 0.35, 0, TAU); g.fill(); }
      }
    }
    g.restore();
  }
  function cave(g, a) {
    const x = Math.max(18, Math.min(TW - 18, a.x)), y = a.y;
    g.save(); g.translate(x, y);
    g.fillStyle = '#57534e'; g.beginPath(); g.arc(0, 0, 40, 0, TAU); g.fill();
    g.fillStyle = '#44403c'; g.beginPath(); g.arc(4, 0, 30, 0, TAU); g.fill();
    g.fillStyle = '#0c0a09'; g.beginPath(); g.ellipse(6, 0, 18, 24, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(132,204,22,.35)'; g.beginPath(); g.ellipse(8, 10, 12, 6, 0, 0, TAU); g.fill();
    g.restore();
  }
  function castle(g, b) {
    const x = Math.max(30, Math.min(TW - 30, b.x)), y = b.y;
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(-26, -54, 60, 112);
    g.fillStyle = '#9ca3af'; g.fillRect(-30, -58, 60, 116);
    g.fillStyle = '#6b7280';
    for (let i = -58; i < 58; i += 14) { g.fillRect(-30, i, 60, 2); }
    for (let i = 0; i < 5; i++) { g.fillStyle = '#9ca3af'; g.fillRect(-34, -64 + i * 28, 10, 12); }
    g.fillStyle = '#4b2e14'; rrect(g, -20, -18, 26, 36, 10); g.fill();
    g.strokeStyle = '#1f1308'; g.lineWidth = 2; for (let i = -14; i < 6; i += 6) { g.beginPath(); g.moveTo(i, -16); g.lineTo(i, 16); g.stroke(); }
    g.fillStyle = '#2563eb'; g.beginPath(); g.moveTo(0, -58); g.lineTo(0, -84); g.lineTo(18, -77); g.lineTo(0, -70); g.fill();
    g.strokeStyle = '#3f3f46'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -58); g.lineTo(0, -86); g.stroke();
    g.restore();
  }

  /* ── Slizáci ───────────────────────────────────────────────── */
  function slimeSprite(e) {
    const key = e.t + (e.fort ? 'F' : '') + (e.armored ? 'A' : '');
    if (spriteCache.has(key)) return spriteCache.get(key);
    const r = e.def.r, S = Math.ceil(r * (e.def.isNew ? 3.4 : 2.8)), c = off(S, S), g = c.getContext('2d');
    g.translate(S / 2, S / 2 + r * 0.1);
    const col = e.def.col === 'rainbow' ? '#f472b6' : e.def.col;
    newDeco(g, e.t, r, 'back');
    // tělo (kapka u Kapičky, jinak rosol)
    const body = () => {
      g.beginPath();
      if (e.t === 'kapicka_slizu') { g.moveTo(0, -r * 1.25); g.bezierCurveTo(r * 0.9, -r * 0.2, r, r * 0.9, 0, r * 0.9); g.bezierCurveTo(-r, r * 0.9, -r * 0.9, -r * 0.2, 0, -r * 1.25); }
      else { g.moveTo(-r, r * 0.75); g.bezierCurveTo(-r * 1.15, -r * 0.3, -r * 0.55, -r * 1.05, 0, -r * 1.05); g.bezierCurveTo(r * 0.55, -r * 1.05, r * 1.15, -r * 0.3, r, r * 0.75); g.quadraticCurveTo(0, r * 1.05, -r, r * 0.75); }
      g.closePath();
    };
    body();
    if (e.def.col === 'rainbow') {
      const lg = g.createLinearGradient(-r, -r, r, r);
      ['#ef4444', '#f59e0b', '#eab308', '#22c55e', '#3b82f6', '#a855f7'].forEach((cc, i) => lg.addColorStop(i / 5, cc));
      g.fillStyle = lg;
    } else {
      const rg = g.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r * 1.2);
      rg.addColorStop(0, lighten(col, 0.35)); rg.addColorStop(1, col);
      g.fillStyle = rg;
    }
    g.fill();
    g.lineWidth = Math.max(1.5, r * 0.12); g.strokeStyle = darken(col === '#f1f5f9' ? '#93c5fd' : col, 0.45); g.stroke();
    if (e.fort) { g.save(); g.clip(); g.fillStyle = 'rgba(120,113,108,.55)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc((i % 3 - 1) * r * 0.7, (i > 2 ? 0.4 : -0.3) * r, r * 0.35, 0, TAU); g.fill(); } g.restore(); g.strokeStyle = '#57534e'; g.lineWidth = r * 0.18; g.stroke(); }
    // odlesk
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(-r * 0.38, -r * 0.5, r * 0.22, r * 0.14, -0.6, 0, TAU); g.fill();
    // zvláštnosti
    if (e.t === 'zlaty_sliz') { g.strokeStyle = 'rgba(120,80,0,.6)'; g.lineWidth = 1.5; [[-0.5, -0.2, -0.1, 0.3], [0.2, -0.6, 0.5, 0], [0.1, 0.2, 0.5, 0.5]].forEach(([a, b, c2, d]) => { g.beginPath(); g.moveTo(a * r, b * r); g.lineTo((a + c2) / 2 * r + 3, (b + d) / 2 * r); g.lineTo(c2 * r, d * r); g.stroke(); }); }
    if (e.t === 'runovy_sliz') { g.strokeStyle = '#f5d0fe'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -r * 0.55); g.lineTo(r * 0.3, 0); g.lineTo(0, r * 0.45); g.lineTo(-r * 0.3, 0); g.closePath(); g.stroke(); }
    if (e.t === 'cerny_sliz') { g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(r * 0.3, -r * 0.2, r * 0.18, 0, TAU); g.fill(); }
    if (e.t === 'snezny_sliz') { g.strokeStyle = '#bae6fd'; g.lineWidth = 1.2; for (let a = 0; a < 3; a++) { g.save(); g.rotate(a * Math.PI / 3); g.beginPath(); g.moveTo(-r * 0.3, r * 0.25); g.lineTo(r * 0.3, r * 0.25); g.stroke(); g.restore(); } }
    if (e.t === 'stinosliz_prizrak') { g.fillStyle = 'rgba(167,139,250,.35)'; g.beginPath(); g.arc(0, 0, r * 0.6, 0, TAU); g.fill(); }
    if (e.def.isNew) { g.save(); body(); g.clip(); newDeco(g, e.t, r, 'body'); g.restore(); }
    // oči
    const eo = r * 0.32, ey = -r * 0.15, es = Math.max(2.2, r * 0.22);
    [-1, 1].forEach(s => {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * eo, ey, es, es * 1.15, 0, 0, TAU); g.fill();
      g.fillStyle = e.def.boss ? '#dc2626' : '#111'; g.beginPath(); g.arc(s * eo + es * 0.3, ey + es * 0.15, es * 0.55, 0, TAU); g.fill();
    });
    if (e.def.boss) {   // zamračené obočí a koruna
      g.strokeStyle = '#111'; g.lineWidth = Math.max(2, r * 0.07);
      [-1, 1].forEach(s => { g.beginPath(); g.moveTo(s * eo * 1.7, ey - es * 1.6); g.lineTo(s * eo * 0.4, ey - es * 1.0); g.stroke(); });
      g.fillStyle = '#facc15'; g.strokeStyle = '#a16207'; g.lineWidth = 2;
      const cw = r * 0.9, ch = r * 0.45, cy = -r * 1.02;
      g.beginPath(); g.moveTo(-cw / 2, cy); g.lineTo(-cw / 2, cy - ch); g.lineTo(-cw / 4, cy - ch * 0.55); g.lineTo(0, cy - ch * 1.1); g.lineTo(cw / 4, cy - ch * 0.55); g.lineTo(cw / 2, cy - ch); g.lineTo(cw / 2, cy); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ef4444'; g.beginPath(); g.arc(0, cy - ch * 0.4, r * 0.08, 0, TAU); g.fill();
    }
    if (e.armored) {   // železná helma
      g.fillStyle = '#9ca3af'; g.strokeStyle = '#374151'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(0, -r * 0.35, r * 0.82, Math.PI * 1.05, Math.PI * 1.95); g.lineTo(r * 0.82, -r * 0.2); g.lineTo(-r * 0.82, -r * 0.2); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#4b5563'; g.fillRect(-r * 0.55, -r * 0.3, r * 1.1, r * 0.16);
      g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(-r * 0.35, -r * 0.75, r * 0.12, 0, TAU); g.fill();
    }
    newDeco(g, e.t, r, 'front');
    spriteCache.set(key, c);
    return c;
  }
  // Kreslené znaky nových slizáků: 'back' za tělem, 'body' na těle (ořezané tvarem), 'front' přes oči
  function newDeco(g, id, r, layer) {
    const L = (w) => { g.lineWidth = Math.max(1.2, r * w); };
    const poly = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * r, y * r) : g.moveTo(x * r, y * r)); g.closePath(); };
    switch (id) {
      case 'bublinkovy_sliz':   // vznáší se v bublině
        if (layer === 'front') {
          g.fillStyle = 'rgba(165,243,252,.16)'; g.strokeStyle = 'rgba(207,250,254,.9)'; L(0.09);
          g.beginPath(); g.arc(0, -r * 0.1, r * 1.3, 0, TAU); g.fill(); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.85)'; L(0.1); g.beginPath(); g.arc(0, -r * 0.1, r * 1.08, -2.6, -1.9); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(r * 0.75, -r * 0.85, r * 0.12, 0, TAU); g.fill();
          g.fillStyle = 'rgba(207,250,254,.8)'; g.beginPath(); g.arc(-r * 1.05, r * 0.65, r * 0.1, 0, TAU); g.arc(r * 1.1, r * 0.45, r * 0.07, 0, TAU); g.fill();
        }
        break;
      case 'zuivy_sliz':   // zamračené obočí, růžky a vztekající se pára
        if (layer === 'back') { g.fillStyle = '#7f1d1d'; poly([[-0.55, -0.8], [-0.75, -1.3], [-0.25, -0.95]]); g.fill(); poly([[0.55, -0.8], [0.75, -1.3], [0.25, -0.95]]); g.fill(); }
        if (layer === 'front') {
          g.strokeStyle = '#111'; L(0.13); g.lineCap = 'round';
          for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * r * 0.62, -r * 0.6); g.lineTo(s * r * 0.12, -r * 0.36); g.stroke(); }
          g.beginPath(); g.moveTo(-r * 0.3, r * 0.42); g.quadraticCurveTo(0, r * 0.22, r * 0.3, r * 0.42); g.stroke();
          g.strokeStyle = '#fecaca'; L(0.1);   // značka vzteku
          const vx = r * 0.62, vy = -r * 0.95, k = r * 0.16;
          for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.beginPath(); g.moveTo(vx + a * k * 0.4, vy + b * k * 1.3); g.quadraticCurveTo(vx + a * k * 0.4, vy + b * k * 0.4, vx + a * k * 1.3, vy + b * k * 0.4); g.stroke(); }
          g.lineCap = 'butt';
        }
        break;
      case 'delivy_sliz':   // šev uprostřed a pupen, ze kterého se oddělí dvojčata
        if (layer === 'back') { g.fillStyle = '#65a30d'; g.strokeStyle = '#365314'; L(0.1); g.beginPath(); g.arc(-r * 0.95, r * 0.35, r * 0.38, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(-r * 0.98, r * 0.28, r * 0.07, 0, TAU); g.fill(); }
        if (layer === 'body') { g.strokeStyle = 'rgba(54,83,20,.75)'; L(0.09); g.setLineDash([r * 0.16, r * 0.12]); g.beginPath(); g.moveTo(0, -r * 1.1); g.quadraticCurveTo(r * 0.12, 0, 0, r * 1); g.stroke(); g.setLineDash([]); }
        break;
      case 'stitonos_sliz':   // přilba a kulatý štít vpředu
        if (layer === 'front') {
          g.fillStyle = '#94a3b8'; g.strokeStyle = '#1e293b'; L(0.08);
          g.beginPath(); g.arc(0, -r * 0.5, r * 0.62, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#e2e8f0'; g.beginPath(); g.moveTo(-r * 0.08, -r * 1.12); g.lineTo(r * 0.08, -r * 1.12); g.lineTo(r * 0.05, -r * 1.42); g.lineTo(-r * 0.05, -r * 1.42); g.closePath(); g.fill();
          const sx = r * 0.78, sy = r * 0.3, sr = r * 0.58;
          g.fillStyle = '#92400e'; g.strokeStyle = '#cbd5e1'; L(0.13); g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill(); g.stroke();
          g.strokeStyle = 'rgba(69,26,3,.6)'; L(0.06); g.beginPath(); g.moveTo(sx - sr * 0.85, sy); g.lineTo(sx + sr * 0.85, sy); g.moveTo(sx, sy - sr * 0.85); g.lineTo(sx, sy + sr * 0.85); g.stroke();
          g.fillStyle = '#e2e8f0'; g.beginPath(); g.arc(sx, sy, sr * 0.28, 0, TAU); g.fill();
        }
        break;
      case 'samansky_sliz':   // čelenka s pery, válečné barvy a hůl se zelenou koulí
        if (layer === 'back') {
          g.strokeStyle = '#78350f'; L(0.14); g.beginPath(); g.moveTo(-r * 0.95, r * 0.95); g.lineTo(-r * 0.75, -r * 1.05); g.stroke();
          g.fillStyle = '#4ade80'; g.strokeStyle = '#14532d'; L(0.07); g.beginPath(); g.arc(-r * 0.74, -r * 1.12, r * 0.24, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(-r * 0.8, -r * 1.18, r * 0.07, 0, TAU); g.fill();
        }
        if (layer === 'body') { g.fillStyle = 'rgba(254,240,138,.85)'; for (const s of [-1, 1]) for (let i = 0; i < 2; i++) g.fillRect(s * r * 0.32 - r * 0.2, r * (0.18 + i * 0.16), r * 0.4, r * 0.07); }
        if (layer === 'front') {
          g.fillStyle = '#b45309'; g.fillRect(-r * 0.72, -r * 0.78, r * 1.44, r * 0.18);
          [['#ef4444', -0.38, -0.25], ['#facc15', 0, 0], ['#3b82f6', 0.38, 0.25]].forEach(([c, x, a]) => {
            g.save(); g.translate(x * r, -r * 0.8); g.rotate(a); g.fillStyle = c; g.beginPath(); g.ellipse(0, -r * 0.3, r * 0.11, r * 0.32, 0, 0, TAU); g.fill();
            g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * 0.55); g.stroke(); g.restore();
          });
        }
        break;
      case 'krtci_sliz':   // hrabáky, růžový čumáček a hlína na zádech
        if (layer === 'back') { g.fillStyle = '#fbcfe8'; g.strokeStyle = '#831843'; L(0.06); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * r * 0.85, r * 0.72, r * 0.3, r * 0.2, s * 0.4, 0, TAU); g.fill(); g.stroke(); } }
        if (layer === 'body') { g.fillStyle = 'rgba(69,26,3,.5)'; for (const [x, y, q] of [[-0.5, -0.75, 0.16], [0.1, -0.95, 0.12], [0.55, -0.7, 0.1], [-0.15, -0.6, 0.08]]) { g.beginPath(); g.arc(x * r, y * r, q * r, 0, TAU); g.fill(); } }
        if (layer === 'front') {
          g.fillStyle = '#f9a8d4'; g.strokeStyle = '#9d174d'; L(0.05); g.beginPath(); g.ellipse(0, r * 0.2, r * 0.22, r * 0.16, 0, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * r * 0.95, r * 0.6); g.lineTo(s * r * 1.15, r * 0.82); g.lineTo(s * r * 0.98, r * 0.85); g.closePath(); g.fill(); }
        }
        break;
      case 'magneticky_sliz':   // podkovový magnet na hlavě a nýty
        if (layer === 'body') { g.fillStyle = '#64748b'; for (const [x, y] of [[-0.6, 0.35], [0.6, 0.35], [-0.2, 0.62], [0.2, 0.62]]) { g.beginPath(); g.arc(x * r, y * r, r * 0.07, 0, TAU); g.fill(); } }
        if (layer === 'front') {
          g.lineCap = 'butt'; g.strokeStyle = '#dc2626'; L(0.26); g.beginPath(); g.arc(0, -r * 1.0, r * 0.36, Math.PI, TAU); g.stroke();
          g.beginPath(); g.moveTo(-r * 0.36, -r * 1.0); g.lineTo(-r * 0.36, -r * 0.84); g.moveTo(r * 0.36, -r * 1.0); g.lineTo(r * 0.36, -r * 0.84); g.stroke();
          g.strokeStyle = '#f1f5f9'; g.beginPath(); g.moveTo(-r * 0.36, -r * 0.84); g.lineTo(-r * 0.36, -r * 0.68); g.moveTo(r * 0.36, -r * 0.84); g.lineTo(r * 0.36, -r * 0.68); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.5)'; L(0.06); g.beginPath(); g.arc(0, -r * 1.0, r * 0.4, 3.6, 4.4); g.stroke();
        }
        break;
      case 'mrazivy_plazivec':   // rampouchy na zádech a mrazivé vločky na těle
        if (layer === 'back') { g.fillStyle = '#e0f2fe'; g.strokeStyle = '#0369a1'; L(0.06); for (const [x, h] of [[-0.6, 0.45], [-0.2, 0.65], [0.2, 0.55], [0.55, 0.4]]) { poly([[x - 0.15, -0.8], [x, -0.8 - h], [x + 0.15, -0.8]]); g.fill(); g.stroke(); } }
        if (layer === 'body') {
          g.strokeStyle = 'rgba(255,255,255,.75)'; L(0.06);
          for (const [x, y] of [[-0.45, 0.4], [0.5, 0.45]]) for (let a = 0; a < 3; a++) { g.beginPath(); g.moveTo(x * r + Math.cos(a * 1.05) * r * 0.16, y * r + Math.sin(a * 1.05) * r * 0.16); g.lineTo(x * r - Math.cos(a * 1.05) * r * 0.16, y * r - Math.sin(a * 1.05) * r * 0.16); g.stroke(); }
        }
        if (layer === 'front') { g.fillStyle = '#f0f9ff'; poly([[-0.2, 0.32], [-0.12, 0.55], [-0.04, 0.32]]); g.fill(); poly([[0.04, 0.32], [0.12, 0.5], [0.2, 0.32]]); g.fill(); }
        break;
      case 'kralovna_roje':   // průsvitná křídla, pruhy a tykadla
        if (layer === 'back') {
          g.fillStyle = 'rgba(224,242,254,.7)'; g.strokeStyle = 'rgba(71,85,105,.7)'; L(0.03);
          for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * r * 0.75, -r * 0.6, r * 0.5, r * 0.26, s * -0.7, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.ellipse(s * r * 0.95, -r * 0.2, r * 0.4, r * 0.2, s * -0.3, 0, TAU); g.fill(); g.stroke(); }
        }
        if (layer === 'body') { g.fillStyle = 'rgba(41,24,0,.55)'; for (const y of [0.25, 0.55, 0.85]) g.fillRect(-r * 1.2, y * r, r * 2.4, r * 0.13); }
        if (layer === 'front') {
          g.strokeStyle = '#292524'; L(0.04);
          for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * r * 0.3, -r * 0.95); g.quadraticCurveTo(s * r * 0.55, -r * 1.35, s * r * 0.78, -r * 1.28); g.stroke(); g.fillStyle = '#292524'; g.beginPath(); g.arc(s * r * 0.78, -r * 1.28, r * 0.05, 0, TAU); g.fill(); }
        }
        break;
      case 'krystalovy_behemot':   // krystaly prorůstající hřbetem, plošky na těle
        if (layer === 'back') {
          for (const [x, h, w, a] of [[-0.6, 0.45, 0.16, -0.35], [-0.2, 0.6, 0.2, -0.1], [0.25, 0.5, 0.18, 0.15], [0.65, 0.35, 0.14, 0.45]]) {
            g.save(); g.translate(x * r, -r * 0.82); g.rotate(a);
            g.fillStyle = '#a5b4fc'; g.strokeStyle = '#312e81'; L(0.035); poly([[-w, 0], [-w * 0.6, -h], [0, -h - 0.12], [w * 0.6, -h], [w, 0]]); g.fill(); g.stroke();
            g.fillStyle = 'rgba(255,255,255,.45)'; poly([[-w * 0.5, -0.02], [-w * 0.3, -h], [0, -h - 0.1], [0, -0.02]]); g.fill();
            g.restore();
          }
        }
        if (layer === 'body') {
          g.strokeStyle = 'rgba(199,210,254,.45)'; L(0.03);
          g.beginPath(); g.moveTo(-r, r * 0.1); g.lineTo(-r * 0.4, r * 0.35); g.lineTo(r * 0.2, r * 0.15); g.lineTo(r, r * 0.4); g.moveTo(-r * 0.4, r * 0.35); g.lineTo(-r * 0.3, r); g.moveTo(r * 0.2, r * 0.15); g.lineTo(r * 0.35, r); g.stroke();
        }
        break;
    }
  }
  function lighten(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255; r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; return `rgb(${r | 0},${g | 0},${b | 0})`; }
  function darken(hex, k) { const n = parseInt(hex.slice(1), 16); return `rgb(${(n >> 16) * (1 - k) | 0},${(n >> 8 & 255) * (1 - k) | 0},${(n & 255) * (1 - k) | 0})`; }

  // Super grafika: slizák z TDSS.slime, stavy a značky jako u ostatních stylů, lišta životů a pečeť ve stylu Super
  function superSlime(g, e, t, S) {
    const tp = e.def.tp || {};
    const s = { camo: e.camo, revealed: e.revealed || G.revealUntil > t, fort: e.fort, frozen: e.frozenUntil > t, stunned: e.stunUntil > t,
      hit: t - e.lastHit < 0.06 && e.lastHit > 0, seed: e.id || 0, flying: !!e.flying, burrowed: e.burrowUntil > t, enraged: e.rageUntil > t,
      healing: tp.pulse_interval_s ? (e.healAt || 0) - tp.pulse_interval_s > t - 0.6 : false,
      spawning: tp.spawn_interval_s ? (e.broodAt || 0) - tp.spawn_interval_s > t - 0.7 : false,
      shellActive: e.prismUntil > t, magnetActive: !!tp.magnet_radius_px, chilling: !!tp.tower_attack_speed_slow_pct };
    S.slime(g, e.t, e.x, e.y, e.def.r, e.ang || 0, performance.now(), s);
    if (s.burrowed) return;
    stateMarks(g, e, t);
    if (e.regrow) regrowMark(g, e, t);
    traitMarks(g, e, t);
    if (S.slimeBars && (e.def.boss || e.def.hp > 1)) S.slimeBars(g, e.x, e.y, e.def.r, e.hp / e.maxHp, !!e.def.boss, e.seal && e.seal.s > 0 ? { n: e.seal.n, left: Math.ceil(e.seal.s * e.seal.n - 1e-6) } : null, performance.now());
    if (e.immuneFlash && t - e.immuneFlash < 0.25) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y, e.def.r + 5, -0.6, 0.6); g.stroke(); }
  }
  function drawEnemy(g, e, t) {
    const S = sup();
    if (S?.slime) { superSlime(g, e, t, S); return; }
    const tex = useTDS() && window.TDS?.slimeDrawers?.[e.t];
    if (e.burrowUntil > t && !tex) { burrowMark(g, e, t); return; }   // pod zemí je vidět jen hromádka hlíny (textura si zahrabání kreslí sama)
    if (e.flying) { g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(e.x + 6, e.y + e.def.r + 8, e.def.r * 0.85, e.def.r * 0.3, 0, 0, TAU); g.fill(); }
    // noví slizáci (part5): vlastní textura přes TDS.slimeDrawers, jinak náhradní grafika s jejich barvou
    if (useTDS() && TDS.slime && (!e.def.isNew || window.TDS?.slimeDrawers?.[e.t])) {
      const s = { camo: e.camo, revealed: e.revealed || G.revealUntil > t, regrow: e.regrow, fort: e.fort, armored: e.armored,
        frozen: e.frozenUntil > t, stunned: e.stunUntil > t, burn: !!(e.burn && e.burn.until > t), acid: !!(e.acid && e.acid.until > t),
        gold: e.goldMul > 1, hit: t - e.lastHit < 0.06 && e.lastHit > 0 };
      if (e.def.boss) { s.hpPct = Math.max(0, e.hp / e.maxHp); s.sealsTotal = e.seal ? e.seal.n : 0; s.sealsLeft = e.seal ? Math.ceil(e.seal.s * e.seal.n - 1e-6) : 0; }
      if (e.def.isNew) { newSlime(g, e, t, s); stateMarks(g, e, t); } else TDS.slime(g, e.t, e.x, e.y, e.def.r, e.ang || 0, performance.now(), s);
      if (e.regrow) regrowMark(g, e, t);
      traitMarks(g, e, t);
      if (!e.def.boss && e.def.hp > 1) {   // životy Zlatého slizu
        const w = e.def.r * 1.8, y = e.y - e.def.r * 1.5;
        g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(e.x - w / 2 - 1, y - 1, w + 2, 6);
        g.fillStyle = '#facc15'; g.fillRect(e.x - w / 2, y, w * Math.max(0, e.hp / e.maxHp), 4);
      }
      if (e.immuneFlash && t - e.immuneFlash < 0.25) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y, e.def.r + 5, -0.6, 0.6); g.stroke(); }
      return;
    }
    const r = e.def.r, spr = slimeSprite(e);
    const moving = !(e.frozenUntil > t || e.stunUntil > t);
    const sq = moving ? Math.sin(t * (e.def.speed / 9) + e.wob) * 0.08 : 0;
    // stín
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(e.x + 2, e.y + r * 0.8, r * 0.9, r * 0.32, 0, 0, TAU); g.fill();
    g.save();
    g.translate(e.x, e.y);
    if (e.camo && !e.revealed && !(G.revealUntil > t)) g.globalAlpha = 0.42;
    if (e.t === 'bleskovy_sliz' && moving) { g.fillStyle = 'rgba(253,224,71,.7)'; for (let i = 1; i < 4; i++) { g.beginPath(); g.arc(-Math.cos(e.ang || 0) * i * 7, -Math.sin(e.ang || 0) * i * 7 + Math.sin(t * 20 + i) * 3, 2, 0, TAU); g.fill(); } }
    g.scale(1 + sq, 1 - sq);
    if ((e.ang || 0) > Math.PI / 2 || (e.ang || 0) < -Math.PI / 2) g.scale(-1, 1);
    g.drawImage(spr, -spr.width / 2, -spr.height / 2 - r * 0.1);
    g.restore();
    // stavy
    if (e.regrow) { g.fillStyle = '#22c55e'; g.beginPath(); g.ellipse(e.x + 2, e.y - r * 1.1, 3, 5.5, 0.6, 0, TAU); g.fill(); g.strokeStyle = '#166534'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(e.x, e.y - r * 0.85); g.lineTo(e.x + 2, e.y - r * 1.3); g.stroke(); }
    if (e.camo && !e.revealed) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.setLineDash([3, 4]); g.lineWidth = 1.2; g.beginPath(); g.arc(e.x, e.y, r + 3, 0, TAU); g.stroke(); g.setLineDash([]); }
    if (e.frozenUntil > t) { g.fillStyle = 'rgba(186,230,253,.55)'; g.beginPath(); g.arc(e.x, e.y, r * 1.08, 0, TAU); g.fill(); g.strokeStyle = '#e0f2fe'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const a = i * 2.1; g.beginPath(); g.moveTo(e.x + Math.cos(a) * r * 0.3, e.y + Math.sin(a) * r * 0.3); g.lineTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r); g.stroke(); } }
    if (e.stunUntil > t) { for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; g.fillStyle = '#fde047'; star(g, e.x + Math.cos(a) * r * 0.9, e.y - r * 1.1 + Math.sin(a) * 3, 3.5); } }
    if (e.burn && e.burn.until > t) { g.fillStyle = `rgba(249,115,22,${0.6 + Math.sin(t * 20) * 0.2})`; g.beginPath(); g.ellipse(e.x + Math.sin(t * 9) * 2, e.y - r * 0.6, 3.5, 6, 0, 0, TAU); g.fill(); }
    if (e.acid && e.acid.until > t) { g.fillStyle = 'rgba(163,230,53,.75)'; g.beginPath(); g.arc(e.x + Math.sin(t * 7 + e.id) * r * 0.5, e.y - r * 0.3 - ((t * 20 + e.id) % 10), 2, 0, TAU); g.fill(); }
    if (e.goldMul > 1) { g.strokeStyle = 'rgba(250,204,21,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y, r + 2, 0, TAU); g.stroke(); }
    if (e.immuneFlash && t - e.immuneFlash < 0.25) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y, r + 5, -0.6, 0.6); g.stroke(); }
    if (e.regrow) regrowMark(g, e, t);
    traitMarks(g, e, t);
    // bossové: životy a pečeť
    if (e.def.boss || e.def.hp > 1) {
      const w = e.def.boss ? r * 2 : r * 1.8, y = e.y - r * (e.def.boss ? 1.75 : 1.4);
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(e.x - w / 2 - 1, y - 1, w + 2, 6);
      g.fillStyle = e.def.boss ? '#ef4444' : '#facc15'; g.fillRect(e.x - w / 2, y, w * Math.max(0, e.hp / e.maxHp), 4);
    }
    if (e.seal && e.seal.s > 0) {
      const n = e.seal.n, left = Math.ceil(e.seal.s * n - 1e-6);
      g.save(); g.translate(e.x, e.y); g.rotate(t * 0.8);
      g.strokeStyle = 'rgba(196,181,253,.85)'; g.lineWidth = 3;
      for (let i = 0; i < n; i++) {
        if (i >= left) continue;
        const a0 = i * TAU / n + 0.12, a1 = (i + 1) * TAU / n - 0.12;
        g.beginPath(); g.arc(0, 0, r + 8, a0, a1); g.stroke();
        g.fillStyle = '#ede9fe'; star(g, Math.cos((a0 + a1) / 2) * (r + 8), Math.sin((a0 + a1) / 2) * (r + 8), 4);
      }
      g.restore();
    }
  }
  // Textura nového slizáka od Gemini (TDS.slimeDrawers[id](ctx, r, ts, s)): natočená po směru pohybu
  function newSlime(g, e, t, s) {
    g.save(); g.translate(e.x, e.y);
    if (e.camo && !s.revealed) g.globalAlpha = 0.42;
    if (!e.def.boss) g.rotate(e.ang || 0);   // bossové se netočí (lišta životů a pečeť zůstanou vodorovně)
    const tp = e.def.tp || {};
    const st = { ...s, shield: e.shieldUntil > t, enraged: e.rageUntil > t, bubble: e.bubble > 0, flying: !!e.flying,
      shieldAura: !!tp.ally_damage_reduction_pct, healing: tp.pulse_interval_s ? (e.healAt || 0) - tp.pulse_interval_s > t - 0.6 : false,
      burrowed: e.burrowUntil > t, magnetActive: !!tp.magnet_radius_px, chilling: !!tp.tower_attack_speed_slow_pct,
      spawning: tp.spawn_interval_s ? (e.broodAt || 0) - tp.spawn_interval_s > t - 0.7 : false, shellActive: e.prismUntil > t, prism: e.prismUntil > t };
    try { TDS.slimeDrawers[e.t](g, e.def.r, performance.now(), st); } catch (_) { /* nic */ }
    g.restore();
  }
  // Stavy pro textury nových slizáků (ty kreslí jen tělo)
  function stateMarks(g, e, t) {
    const r = e.def.r;
    if (e.frozenUntil > t) { g.fillStyle = 'rgba(186,230,253,.55)'; g.beginPath(); g.arc(e.x, e.y, r * 1.08, 0, TAU); g.fill(); g.strokeStyle = '#e0f2fe'; g.lineWidth = 1.5; g.stroke(); }
    if (e.stunUntil > t) for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; g.fillStyle = '#fde047'; star(g, e.x + Math.cos(a) * r * 0.9, e.y - r * 1.1 + Math.sin(a) * 3, 3.5); }
    if (e.burn && e.burn.until > t) { g.fillStyle = `rgba(249,115,22,${0.6 + Math.sin(t * 20) * 0.2})`; g.beginPath(); g.ellipse(e.x + Math.sin(t * 9) * 2, e.y - r * 0.6, 3.5, 6, 0, 0, TAU); g.fill(); }
    if (e.acid && e.acid.until > t) { g.fillStyle = 'rgba(163,230,53,.75)'; g.beginPath(); g.arc(e.x + Math.sin(t * 7 + e.id) * r * 0.5, e.y - r * 0.3 - ((t * 20 + e.id) % 10), 2, 0, TAU); g.fill(); }
    if (e.goldMul > 1) { g.strokeStyle = 'rgba(250,204,21,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y, r + 2, 0, TAU); g.stroke(); }
    if (e.camo && !e.revealed && !(G.revealUntil > t)) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.setLineDash([3, 4]); g.lineWidth = 1.2; g.beginPath(); g.arc(e.x, e.y, r + 3, 0, TAU); g.stroke(); g.setLineDash([]); }
  }
  // Značky schopností nových slizáků (aby šly poznat i bez textur)
  function traitMarks(g, e, t) {
    const r = e.def.r, tp = e.def.tp;
    if (e.shieldUntil > t) { g.strokeStyle = 'rgba(96,165,250,.75)'; g.lineWidth = 1.6; g.beginPath(); g.arc(e.x, e.y, r + 2.5, -2.4, -0.7); g.stroke(); }
    if (tp?.ally_damage_reduction_pct) { g.fillStyle = 'rgba(96,165,250,.08)'; g.strokeStyle = 'rgba(96,165,250,.35)'; g.lineWidth = 1; g.beginPath(); g.arc(e.x, e.y, tp.aura_radius_px || 75, 0, TAU); g.fill(); g.stroke(); }
    if (e.rageUntil > t) { g.strokeStyle = `rgba(239,68,68,${0.5 + Math.sin(t * 14) * 0.3})`; g.lineWidth = 2.5; g.beginPath(); g.arc(e.x, e.y, r + 3, 0, TAU); g.stroke(); }
    if (e.bubble > 0) { g.strokeStyle = 'rgba(165,243,252,.9)'; g.fillStyle = 'rgba(165,243,252,.15)'; g.lineWidth = 1.5; g.beginPath(); g.arc(e.x, e.y, r + 5, 0, TAU); g.fill(); g.stroke(); }
    if (e.haste) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.4; const a = (e.ang || 0) + Math.PI; for (let i = -1; i <= 1; i++) { const ox = e.x + Math.cos(a) * (r + 3) + Math.cos(a + 1.57) * i * r * 0.45, oy = e.y + Math.sin(a) * (r + 3) + Math.sin(a + 1.57) * i * r * 0.45; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + Math.cos(a) * 7, oy + Math.sin(a) * 7); g.stroke(); } }
    if (e.prismUntil > t) { g.strokeStyle = 'rgba(196,181,253,.95)'; g.fillStyle = 'rgba(167,139,250,.22)'; g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t; i ? g.lineTo(e.x + Math.cos(a) * (r + 8), e.y + Math.sin(a) * (r + 8)) : g.moveTo(e.x + Math.cos(a) * (r + 8), e.y + Math.sin(a) * (r + 8)); } g.closePath(); g.fill(); g.stroke(); }
    if (tp?.magnet_radius_px) { g.strokeStyle = 'rgba(59,130,246,.45)'; g.lineWidth = 1.2; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(e.x, e.y, r + 6 + i * 6, t * 3 + i, t * 3 + i + 2.2); g.stroke(); } }
    if (e.flying && e.t !== 'bublinkovy_sliz' && (!useTDS() || !window.TDS?.slimeDrawers?.[e.t])) { g.fillStyle = 'rgba(255,255,255,.85)'; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(e.x + sd * r * 0.95, e.y - r * 0.2, r * 0.45, r * 0.22, sd * (0.5 + Math.sin(t * 18) * 0.3), 0, TAU); g.fill(); } }
  }
  function burrowMark(g, e, t) {
    const r = e.def.r;
    g.fillStyle = '#78350f'; g.beginPath(); g.ellipse(e.x, e.y + 2, r * 0.95, r * 0.55, 0, 0, TAU); g.fill();
    g.fillStyle = '#a16207'; for (let i = 0; i < 4; i++) { const a = i * 1.6 + t * 6; g.beginPath(); g.arc(e.x + Math.cos(a) * r * 0.7, e.y + Math.sin(a) * r * 0.35, 2, 0, TAU); g.fill(); }
  }
  // Dorůstající slizák: pulzující zelený kruh a odznak se šipkou dokola (lísteček na hlavě byl moc nenápadný)
  function regrowMark(g, e, t) {
    const r = e.def.r, a = 0.45 + Math.sin(t * 5 + e.wob) * 0.25;
    g.strokeStyle = `rgba(74,222,128,${a})`; g.lineWidth = 2;
    g.beginPath(); g.arc(e.x, e.y, r + 3.5, 0, TAU); g.stroke();
    const br = Math.max(4.5, Math.min(8, r * 0.45)), bx = e.x + r * 0.8, by = e.y - r * 0.8;
    g.fillStyle = '#16a34a'; g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill();
    g.strokeStyle = '#052e16'; g.lineWidth = 1; g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.2, br * 0.28);
    g.beginPath(); g.arc(bx, by, br * 0.52, -0.2, 4.6); g.stroke();
    const ex = bx + Math.cos(-0.2) * br * 0.52, ey = by + Math.sin(-0.2) * br * 0.52;
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(ex + br * 0.32, ey - br * 0.05); g.lineTo(ex - br * 0.28, ey - br * 0.1); g.lineTo(ex + br * 0.02, ey + br * 0.42); g.closePath(); g.fill();
  }
  function star(g, x, y, s) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? s * 0.45 : s; i ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }

  /* ── Věže ──────────────────────────────────────────────────── */
  const PATH_COL = ['#f97316', '#38bdf8', '#a3e635'];
  function drawTower(g, t, time, sel) {
    const def = TDEF[t.type], r = t.r, tier = Math.max(...t.up);
    if (hasSup(t.type)) {   // Super grafika (js/td-super-*.js)
      const firing = t.firedAt != null && G ? Math.max(0, 1 - (G.time - t.firedAt) / 0.12) : 0;
      const cock = t.type === 'oblehaci_katapult' ? Math.max(0, Math.min(1, 1 - Math.max(0, t.cd || 0) / (t.st?.interval || 1))) : null;
      // Hnízdo gryfa stojí: t.ang je směr, kterým letí gryf nad mapou, a otáčel by s ním i gryfem na hnízdě
      const ang = t.type === 'strazni_hlaska' || t.type === 'zlaty_dul' || t.type === 'gryfi_jezdec' ? 0 : t.type === 'cepova_vez' ? (t.ang || 0) + performance.now() * ((t.up[1] >= 4 || t.up[2] >= 4) ? 0.005 : 0.002) : t.ang || 0;
      if (t.beastUntil > (G?.time || 0)) { g.fillStyle = `rgba(232,121,249,${0.28 + Math.sin(time * 12) * 0.14})`; g.beginPath(); g.arc(t.x, t.y, r * 1.35, 0, TAU); g.fill(); }   // lektvar běsnění
      supTower(g, t, t.x, t.y, ang, { firing: t.type === 'cepova_vez' ? 0 : firing, buffed: !!(t.buff && t.buff.until > G?.time), cock, beast: t.beastUntil > (G?.time || 0), mode: t.mode });
      if (tier >= 5) { g.strokeStyle = `rgba(250,204,21,${0.4 + Math.sin(time * 3) * 0.25})`; g.lineWidth = 3; g.beginPath(); g.arc(t.x, t.y, r + 6, 0, TAU); g.stroke(); }
    } else if (useTDS() && window.TDS?.drawers?.[t.type]) {   // nová grafika (js/td-sprites-b/c.js)
      const fired = t.firedAt != null ? Math.max(0, 1 - (G.time - t.firedAt) / 0.1) : 0;
      const cock = Math.max(0, Math.min(1, 1 - Math.max(0, t.cd || 0) / (t.st?.interval || 1)));
      const still = t.type === 'strazni_hlaska' || t.type === 'zlaty_dul';   // budovy se neotáčí za cílem
      TDS.tower(g, t.type, t.x, t.y, t.r, still ? 0 : (t.ang || 0), performance.now(), t.up, { cock, mode: t.mode, beast: t.beastUntil > G.time, buffed: !!(t.buff && t.buff.until > G.time), firing: fired });
      if (tier >= 5) { g.strokeStyle = `rgba(250,204,21,${0.4 + Math.sin(time * 3) * 0.25})`; g.lineWidth = 3; g.beginPath(); g.arc(t.x, t.y, r + 6, 0, TAU); g.stroke(); }
    } else {
    g.save(); g.translate(t.x, t.y);
    // stín a podstavec
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(3, r * 0.55, r * 1.05, r * 0.5, 0, 0, TAU); g.fill();
    if (t.type !== 'ricni_galera') {
      g.fillStyle = tier >= 5 ? '#fde68a' : tier >= 4 ? '#d6d3d1' : '#a8a29e';
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      g.strokeStyle = tier >= 5 ? '#ca8a04' : '#57534e'; g.lineWidth = tier >= 4 ? 3 : 2; g.stroke();
      g.fillStyle = 'rgba(0,0,0,.12)'; for (let a = 0; a < TAU; a += TAU / 8) { g.beginPath(); g.arc(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, 1.4, 0, TAU); g.fill(); }
    }
    if (tier >= 5) { g.strokeStyle = `rgba(250,204,21,${0.4 + Math.sin(time * 3) * 0.25})`; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r + 5, 0, TAU); g.stroke(); }
    const col = def.col, ang = t.ang || 0;
    switch (t.type) {
      case 'kralovsky_lucistnik': figure(g, r, col, ang, '#14532d', () => bow(g, r, ang, t.up[2] >= 3)); break;
      case 'cepova_vez': {
        const spin = t.fx?.strip_regrow ? time * 4 : 0;
        g.save(); g.rotate(spin);
        const n = Math.max(8, Math.round(t.st?.projectiles || 8));
        g.fillStyle = t.fx?.burn_dps || t.fx?.continuous_aura ? '#f97316' : '#d6d3d1';
        for (let i = 0; i < n; i++) { const a = i / n * TAU; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); g.lineTo(Math.cos(a + 0.12) * r * 0.95, Math.sin(a + 0.12) * r * 0.95); g.lineTo(Math.cos(a - 0.12) * r * 0.95, Math.sin(a - 0.12) * r * 0.95); g.fill(); }
        g.restore();
        g.fillStyle = '#78350f'; g.beginPath(); g.arc(0, 0, r * 0.6, 0, TAU); g.fill();
        g.strokeStyle = '#a16207'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, r * 0.45, 0, TAU); g.stroke();
        if (t.fx?.continuous_aura) { g.fillStyle = `rgba(253,186,116,${0.5 + Math.sin(time * 9) * 0.3})`; g.beginPath(); g.arc(0, 0, r * 0.3, 0, TAU); g.fill(); }
        break;
      }
      case 'mrazivy_mag': figure(g, r, '#0ea5e9', ang, '#e0f2fe', () => { g.fillStyle = '#bae6fd'; star(g, Math.cos(ang) * r * 0.85, Math.sin(ang) * r * 0.85, 6); }); break;
      case 'orli_ostrostrelec': {
        g.fillStyle = '#92400e'; g.fillRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
        g.strokeStyle = '#451a03'; g.lineWidth = 2; g.strokeRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
        g.rotate(ang); g.fillStyle = '#1f2937'; g.fillRect(0, -2.5, r * 1.35, 5); g.fillStyle = '#a16207'; g.fillRect(-r * 0.3, -4, r * 0.6, 8);
        g.rotate(-ang); g.fillStyle = '#fde68a'; g.beginPath(); g.arc(0, 0, r * 0.32, 0, TAU); g.fill();
        break;
      }
      case 'oblehaci_katapult': {
        g.rotate(ang);
        g.fillStyle = '#92400e'; g.fillRect(-r * 0.7, -r * 0.55, r * 1.4, r * 1.1);
        g.strokeStyle = '#451a03'; g.lineWidth = 2; g.strokeRect(-r * 0.7, -r * 0.55, r * 1.4, r * 1.1);
        g.fillStyle = '#57534e'; [-1, 1].forEach(s => { g.beginPath(); g.arc(-r * 0.5, s * r * 0.62, r * 0.2, 0, TAU); g.fill(); g.beginPath(); g.arc(r * 0.5, s * r * 0.62, r * 0.2, 0, TAU); g.fill(); });
        const cock = Math.max(0, Math.min(1, 1 - Math.max(0, t.cd || 0) / (t.st?.interval || 1)));
        g.strokeStyle = '#78350f'; g.lineWidth = 4; g.beginPath(); g.moveTo(-r * 0.2, 0); g.lineTo(r * (0.2 + 0.6 * cock), 0); g.stroke();
        g.fillStyle = '#3f3f46'; g.beginPath(); g.arc(r * (0.2 + 0.6 * cock), 0, r * 0.25, 0, TAU); g.fill();
        break;
      }
      case 'ricni_galera': {
        g.rotate(ang);
        g.fillStyle = '#7c2d12'; g.beginPath(); g.moveTo(r * 1.2, 0); g.quadraticCurveTo(r * 0.4, r * 0.75, -r, r * 0.55); g.lineTo(-r, -r * 0.55); g.quadraticCurveTo(r * 0.4, -r * 0.75, r * 1.2, 0); g.fill();
        g.strokeStyle = '#431407'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#a16207'; g.fillRect(-r * 0.7, -r * 0.3, r * 1.3, r * 0.6);
        g.fillStyle = t.mode === 'lighthouse' ? '#fde047' : '#f5f5f4'; g.beginPath(); g.moveTo(-r * 0.1, -r * 0.9); g.lineTo(r * 0.5, 0); g.lineTo(-r * 0.1, r * 0.9); g.closePath(); g.fill();
        g.fillStyle = '#44403c'; g.beginPath(); g.arc(-r * 0.1, 0, 2.5, 0, TAU); g.fill();
        if (t.mode === 'lighthouse') { g.rotate(-ang); g.fillStyle = `rgba(253,224,71,${0.25 + Math.sin(time * 4) * 0.15})`; g.beginPath(); g.arc(0, 0, r * 1.5, 0, TAU); g.fill(); }
        break;
      }
      case 'arkanni_carodej': figure(g, r, '#6d28d9', ang, '#4c1d95', () => {
        g.strokeStyle = '#a16207'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(Math.cos(ang) * r * 0.2, Math.sin(ang) * r * 0.2); g.lineTo(Math.cos(ang) * r * 0.95, Math.sin(ang) * r * 0.95); g.stroke();
        g.fillStyle = t.st?.type === 'true' ? '#f5d0fe' : '#c084fc'; g.beginPath(); g.arc(Math.cos(ang) * r, Math.sin(ang) * r, 4.5 + Math.sin(time * 6) * 0.8, 0, TAU); g.fill();
      }, true); break;
      case 'kralovsky_alchymista': figure(g, r, '#4d7c0f', ang, '#d9f99d', () => {
        g.fillStyle = '#a3e635'; g.beginPath(); g.arc(Math.cos(ang) * r * 0.8, Math.sin(ang) * r * 0.8, 5, 0, TAU); g.fill();
        g.fillStyle = '#e7e5e4'; g.fillRect(Math.cos(ang) * r * 0.8 - 1.5, Math.sin(ang) * r * 0.8 - 9, 3, 5);
      }); if (t.beastUntil > G.time) { g.fillStyle = `rgba(232,121,249,${0.3 + Math.sin(time * 12) * 0.2})`; g.beginPath(); g.arc(0, 0, r * 1.3, 0, TAU); g.fill(); } break;
      case 'strazni_hlaska': {
        g.fillStyle = '#6b7280'; g.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
        g.fillStyle = '#9ca3af'; for (let i = 0; i < 4; i++) { g.fillRect(-r * 0.7 + i * r * 0.42, -r * 0.88, r * 0.26, r * 0.22); }
        g.strokeStyle = '#374151'; g.lineWidth = 2; g.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
        g.strokeStyle = '#3f3f46'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -r * 0.2); g.lineTo(0, -r * 1.35); g.stroke();
        g.fillStyle = '#2563eb'; g.beginPath(); g.moveTo(0, -r * 1.35); g.quadraticCurveTo(r * 0.5, -r * 1.25 + Math.sin(time * 5) * 2, r * 0.8, -r * 1.15); g.lineTo(0, -r * 0.85); g.fill();
        break;
      }
      case 'zlaty_dul': {
        g.fillStyle = '#78716c'; g.beginPath(); g.arc(0, 0, r * 0.95, Math.PI, 0); g.lineTo(r * 0.95, r * 0.5); g.lineTo(-r * 0.95, r * 0.5); g.closePath(); g.fill();
        g.fillStyle = '#1c1917'; g.beginPath(); g.arc(0, r * 0.2, r * 0.5, Math.PI, 0); g.lineTo(r * 0.5, r * 0.5); g.lineTo(-r * 0.5, r * 0.5); g.closePath(); g.fill();
        g.strokeStyle = '#92400e'; g.lineWidth = 3; g.beginPath(); g.arc(0, r * 0.2, r * 0.55, Math.PI, 0); g.stroke();
        g.fillStyle = '#facc15'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-r * 0.35 + i * r * 0.22, r * 0.72, r * 0.12, 0, TAU); g.fill(); }
        if (t.bank) { g.fillStyle = '#fde68a'; g.font = 'bold 10px Geist, sans-serif'; g.textAlign = 'center'; g.fillText(Math.round(t.bank), 0, -r * 1.05); }
        break;
      }
      // ── nové věže v kresleném stylu (podle úrovní cest) ──
      case 'kladec_pasti': {   // dřevěná dílna s házecím ramenem a bednou ježků
        const u = t.up, crystal = u[2] >= 3, mine = u[0] >= 4;
        g.fillStyle = crystal ? '#64748b' : '#8b5a2b'; g.fillRect(-r * 0.62, -r * 0.62, r * 1.24, r * 1.24);
        g.strokeStyle = '#3f2a14'; g.lineWidth = 2; g.strokeRect(-r * 0.62, -r * 0.62, r * 1.24, r * 1.24);
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-r * 0.62, -r * 0.62 + i * r * 0.31); g.lineTo(r * 0.62, -r * 0.62 + i * r * 0.31); g.stroke(); }
        g.fillStyle = crystal ? '#38bdf8' : u[0] >= 2 ? '#f97316' : '#a8a29e';   // bedna s hroty (rozžhavené / krystalové)
        for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; g.beginPath(); g.moveTo(-r * 0.32 + Math.cos(a) * 5, r * 0.3 + Math.sin(a) * 5); g.lineTo(-r * 0.32 + Math.cos(a + 1.2) * 1.5, r * 0.3 + Math.sin(a + 1.2) * 1.5); g.lineTo(-r * 0.32 + Math.cos(a - 1.2) * 1.5, r * 0.3 + Math.sin(a - 1.2) * 1.5); g.fill(); }
        if (u[0] >= 3) { g.strokeStyle = '#d6d3d1'; g.lineWidth = 2; g.beginPath(); g.arc(r * 0.32, r * 0.32, r * 0.2, Math.PI, 0); g.stroke(); }   // ocelové čelisti
        if (mine) { g.fillStyle = '#b91c1c'; [[-0.45, -0.45], [0.45, -0.45]].forEach(([x, y]) => { g.beginPath(); g.arc(x * r, y * r, r * 0.14, 0, TAU); g.fill(); }); }   // výbušné soudky
        g.save(); g.rotate(ang); g.strokeStyle = '#5b3a1e'; g.lineWidth = 3.5; g.lineCap = 'round';   // házecí rameno
        g.beginPath(); g.moveTo(-r * 0.1, 0); g.lineTo(r * 0.75, 0); g.stroke(); g.fillStyle = '#44403c'; g.beginPath(); g.arc(r * 0.75, 0, r * 0.16, 0, TAU); g.fill();
        if (u[1] >= 1) { g.lineWidth = 2.5; g.beginPath(); g.moveTo(-r * 0.1, r * 0.25); g.lineTo(r * 0.55, r * 0.25); g.stroke(); }
        g.restore(); g.lineCap = 'butt';
        break;
      }
      case 'lesni_druid': {
        const u = t.up, bear = u[2] >= 3;
        if (u[1] >= 3) { g.strokeStyle = '#15803d'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 0, r * 0.86, i * 2.1 + time * 0.4, i * 2.1 + 1.2 + time * 0.4); g.stroke(); } g.fillStyle = '#f43f5e'; for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.6 + time * 0.4; g.beginPath(); g.arc(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, 2.2, 0, TAU); g.fill(); } }
        if (u[0] >= 3) { g.strokeStyle = 'rgba(226,232,240,.6)'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, r * 0.95, time * 3, time * 3 + 4); g.stroke(); }
        figure(g, r, bear ? '#78350f' : u[0] >= 3 ? '#e2e8f0' : '#166534', ang, bear ? '#451a03' : '#4d7c0f', () => {
          g.save(); g.rotate(ang); g.strokeStyle = '#78350f'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, r * 0.35); g.lineTo(r * 0.95, r * 0.35); g.stroke();   // hůl
          g.lineWidth = 1.6; g.beginPath(); g.moveTo(r * 0.95, r * 0.35); g.lineTo(r * 1.12, r * 0.18); g.moveTo(r * 0.95, r * 0.35); g.lineTo(r * 1.12, r * 0.52); g.stroke();   // paroží
          if (u[0] >= 2) { g.fillStyle = `rgba(96,165,250,${0.7 + Math.sin(time * 9) * 0.3})`; g.beginPath(); g.arc(r * 0.95, r * 0.35, 3, 0, TAU); g.fill(); }
          g.restore();
        });
        if (bear) { g.fillStyle = '#78350f'; [-1, 1].forEach(s => { g.beginPath(); g.arc(Math.cos(ang + s * 0.9) * r * 0.32, Math.sin(ang + s * 0.9) * r * 0.32, r * 0.12, 0, TAU); g.fill(); }); }   // medvědí uši
        break;
      }
      case 'stinovy_zved': {
        const u = t.up;
        if (u[1] >= 2) { g.fillStyle = `rgba(147,51,234,${0.18 + Math.sin(time * 3) * 0.06})`; g.beginPath(); g.arc(0, 0, r * 1.05, 0, TAU); g.fill(); }
        figure(g, r, '#1e293b', ang, u[0] >= 4 ? '#e2e8f0' : '#b91c1c', () => {
          const n = u[0] >= 4 ? 3 : u[0] >= 3 ? 2 : 1;
          for (let i = 0; i < n; i++) { const a = ang + (i - (n - 1) / 2) * 0.7; g.fillStyle = u[0] >= 5 ? '#facc15' : '#cbd5e1'; star(g, Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, 4.5); }
          if (u[2] >= 3) { g.fillStyle = '#111'; g.beginPath(); g.arc(Math.cos(ang - 1.6) * r * 0.6, Math.sin(ang - 1.6) * r * 0.6, 3.6, 0, TAU); g.fill(); g.fillStyle = '#f97316'; g.beginPath(); g.arc(Math.cos(ang - 1.6) * r * 0.6 + 2.5, Math.sin(ang - 1.6) * r * 0.6 - 2.5, 1.5, 0, TAU); g.fill(); }
        });
        g.fillStyle = '#0f172a'; g.beginPath(); g.arc(Math.cos(ang) * 1, Math.sin(ang) * 1, r * 0.34, ang - 2.4, ang + 2.4, true); g.fill();   // kukla
        break;
      }
      case 'gryfi_jezdec': {   // proutěné hnízdo, gryf sám létá nad mapou
        g.fillStyle = '#a16207'; g.beginPath(); g.arc(0, 0, r * 0.8, 0, TAU); g.fill();
        g.strokeStyle = '#713f12'; g.lineWidth = 1.5; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.beginPath(); g.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.32, a + 1, a + 2.4); g.stroke(); }
        g.fillStyle = '#fef3c7'; [[-0.2, 0.05], [0.18, -0.1], [0.05, 0.25]].forEach(([x, y]) => { g.beginPath(); g.ellipse(x * r, y * r, r * 0.13, r * 0.17, 0.4, 0, TAU); g.fill(); });
        g.strokeStyle = '#44403c'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(r * 0.55, -r * 0.2); g.lineTo(r * 0.55, -r * 1.05); g.stroke();
        g.fillStyle = t.up[1] >= 3 ? '#b91c1c' : '#2563eb'; g.beginPath(); g.moveTo(r * 0.55, -r * 1.05); g.lineTo(r * 1.05, -r * 0.92 + Math.sin(time * 5) * 2); g.lineTo(r * 0.55, -r * 0.78); g.fill();
        break;
      }
      case 'oblehaci_mozdir': {
        const u = t.up, two = u[1] >= 3, rich = u[2] >= 4 || u[0] >= 5;
        g.fillStyle = '#78716c'; g.beginPath(); g.arc(0, 0, r * 0.82, 0, TAU); g.fill();
        g.fillStyle = '#57534e'; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.fillRect(Math.cos(a) * r * 0.7 - 2.5, Math.sin(a) * r * 0.7 - 2.5, 5, 5); }
        g.save(); g.rotate(ang);
        const tube = (dy, w) => { g.fillStyle = rich ? '#7f1d1d' : '#292524'; g.beginPath(); g.ellipse(r * 0.2, dy, r * 0.55, w, 0, 0, TAU); g.fill();
          g.fillStyle = rich ? '#facc15' : '#a8a29e'; g.beginPath(); g.arc(r * 0.62, dy, w * 0.95, 0, TAU); g.fill(); g.fillStyle = '#0c0a09'; g.beginPath(); g.arc(r * 0.62, dy, w * 0.62, 0, TAU); g.fill(); };
        const w = r * (u[0] >= 1 ? 0.32 : 0.27);
        if (two) { tube(-w * 0.9, w * 0.8); tube(w * 0.9, w * 0.8); } else tube(0, w);
        if (u[2] >= 2) { g.fillStyle = `rgba(249,115,22,${0.5 + Math.sin(time * 10) * 0.3})`; g.beginPath(); g.arc(r * 0.62, 0, w * 0.4, 0, TAU); g.fill(); }
        g.restore();
        break;
      }
      case 'trpaslici_inzenyr': {
        const u = t.up;
        if (u[0] >= 2) { g.fillStyle = '#b45309'; g.beginPath(); g.arc(Math.cos(ang + Math.PI) * r * 0.55, Math.sin(ang + Math.PI) * r * 0.55, r * 0.3, 0, TAU); g.fill(); g.strokeStyle = '#78350f'; g.lineWidth = 1.5; g.stroke(); }   // parní kotel na zádech
        figure(g, r, '#c2410c', ang, '#7c2d12', () => {
          const gun = off => { g.save(); g.rotate(ang + off); g.fillStyle = '#57534e'; g.fillRect(r * 0.2, -2.5, r * 0.75, 5); g.fillStyle = '#d97706'; g.fillRect(r * 0.15, -3.5, r * 0.3, 7); g.restore(); };
          gun(u[2] >= 3 ? -0.35 : 0); if (u[2] >= 3) gun(0.35);
          if (u[1] >= 3) { g.strokeStyle = '#e5e7eb'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(Math.cos(ang - 1.4) * r * 0.5, Math.sin(ang - 1.4) * r * 0.5); g.quadraticCurveTo(Math.cos(ang - 0.8) * r, Math.sin(ang - 0.8) * r, Math.cos(ang - 0.3) * r * 0.95, Math.sin(ang - 0.3) * r * 0.95); g.stroke(); }   // hadice s pěnou
        });
        g.fillStyle = '#facc15'; g.beginPath(); g.arc(Math.cos(ang) * 1, Math.sin(ang) * 1, r * 0.36, 0, TAU); g.fill();   // hornická přilba
        g.fillStyle = '#fef9c3'; g.beginPath(); g.arc(Math.cos(ang) * r * 0.3, Math.sin(ang) * r * 0.3, 2.4, 0, TAU); g.fill();
        break;
      }
      default: {   // nové věže, dokud nemají textury: barevný kruh se znakem, který se natáčí za cílem
        g.fillStyle = col; g.beginPath(); g.arc(0, 0, r * 0.72, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.stroke();
        if (t.type !== 'kladec_pasti' && t.type !== 'gryfi_jezdec') { g.save(); g.rotate(ang); g.fillStyle = '#292524'; g.fillRect(r * 0.35, -2.5, r * 0.6, 5); g.restore(); }
        if (typeof XR !== 'undefined') XR.emoji(g, def.ico, 0, 1, r * 1.05);
      }
    }
    g.restore();
    }
    if (t.stunUntil > G.time) { g.fillStyle = 'rgba(186,230,253,.45)'; g.strokeStyle = '#e0f2fe'; g.lineWidth = 2; g.beginPath(); g.arc(t.x, t.y, r + 4, 0, TAU); g.fill(); g.stroke(); }
    else if (t.chillUntil > G.time) { g.strokeStyle = 'rgba(125,211,252,.7)'; g.lineWidth = 2; g.setLineDash([3, 4]); g.beginPath(); g.arc(t.x, t.y, r + 4, 0, TAU); g.stroke(); g.setLineDash([]); }
    // vyznačení úrovní cest (tečky pod věží)
    let py = t.y + r + 5;
    if (!t.preview) t.up.forEach((n, i) => {
      if (!n) return;
      for (let k = 0; k < n; k++) { g.fillStyle = PATH_COL[i]; g.beginPath(); g.arc(t.x - (n - 1) * 3.5 + k * 7, py, 2.6, 0, TAU); g.fill(); }
      py += 6;
    });
    if (t.buff && t.buff.until > G.time) { g.fillStyle = '#f472b6'; g.beginPath(); g.arc(t.x + r * 0.8, t.y - r * 0.8, 4, 0, TAU); g.fill(); }
    if (t.hornUntil > G.time || G.hornAll > G.time) { g.strokeStyle = 'rgba(250,204,21,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(t.x, t.y, r + 3, 0, TAU); g.stroke(); }
    if (t.phoenix && t.phoenix.x) drawPhoenix(g, t.phoenix, time);
  }
  // Ikony do obchodu v kreslené grafice: stejná kresba jako na mapě (bez vylepšení), vystředěná na plátně
  function iconCanvas(size, r, draw) {
    const c = off(size, size), g = c.getContext('2d'), k = size / 2 / (r + 6);
    g.translate(size / 2 - 1.5 * k, size / 2 - 2 * k); g.scale(k, k);
    const own = !G; if (own) G = { time: 0, hornAll: 0 };   // mimo hru (úvodní obrazovka) stačí prázdný stav
    try { draw(g); } catch (_) { /* nic */ }
    if (own) G = null;
    return c;
  }
  function towerIcon(type, size) {
    const r = TDEF[type]?.base.radius_px || 20;
    return iconCanvas(size, r, g => drawTower(g, { type, x: 0, y: 0, r, up: [0, 0, 0], ang: -0.6, fx: {}, st: {} }, 0, false));
  }
  // Náhled věže na dané úrovni (prohlížeč vylepšení) ve zvoleném stylu grafiky
  function towerPreview(g, type, x, y, k, up) {
    const r = TDEF[type]?.base.radius_px || 20, own = !G;
    if (own) G = { time: 0, hornAll: 0 };
    g.save(); g.translate(x, y); g.scale(k, k);
    try { drawTower(g, { type, x: 0, y: 0, r, up, ang: -Math.PI / 4, fx: {}, st: {}, preview: true }, 0, false); } catch (_) { /* náhled není nutný */ }
    g.restore();
    if (own) G = null;
  }
  function heroIcon(id, size) {
    const r = HDEF[id]?.base.radius_px || 20;
    return iconCanvas(size, r, g => drawHero(g, { hero: true, icon: true, id, type: id, x: 0, y: 0, r, level: 1, ang: -0.6, fx: {}, st: {} }, 0));
  }
  // postavička shora: plášť, hlava s kápí, ruka se zbraní
  function figure(g, r, col, ang, trim, weapon, hat) {
    g.fillStyle = col; g.beginPath(); g.arc(0, 0, r * 0.72, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = trim; g.beginPath(); g.arc(0, 0, r * 0.72, ang + 2.2, ang + 4.1); g.lineTo(0, 0); g.fill();
    weapon && weapon();
    g.fillStyle = '#f3d2b3'; g.beginPath(); g.arc(Math.cos(ang) * 2, Math.sin(ang) * 2, r * 0.32, 0, TAU); g.fill();
    if (hat) { g.fillStyle = col; g.beginPath(); g.arc(Math.cos(ang) * 1, Math.sin(ang) * 1, r * 0.36, 0, TAU); g.fill(); g.fillStyle = '#facc15'; star(g, Math.cos(ang) * 1, Math.sin(ang) * 1, 3); }
  }
  function bow(g, r, ang, xbow) {
    g.save(); g.rotate(ang);
    g.strokeStyle = '#78350f'; g.lineWidth = xbow ? 4 : 2.5;
    g.beginPath(); g.arc(r * 0.35, 0, r * 0.62, -1.1, 1.1); g.stroke();
    g.strokeStyle = '#e7e5e4'; g.lineWidth = 1; g.beginPath(); g.moveTo(r * 0.35 + Math.cos(-1.1) * r * 0.62, Math.sin(-1.1) * r * 0.62); g.lineTo(r * 0.35 + Math.cos(1.1) * r * 0.62, Math.sin(1.1) * r * 0.62); g.stroke();
    if (xbow) { g.fillStyle = '#57534e'; g.fillRect(0, -2, r * 1.05, 4); }
    g.restore();
  }
  function drawPhoenix(g, ph, time) {
    if (sup()?.phoenix || (useTDS() && window.TDS?.phoenix)) {   // směr letu = derivace kroužení z td-engine.js
      const a = ph.ang || 0, P = sup()?.phoenix ? sup() : TDS;
      P.phoenix(g, ph.x, ph.y, performance.now(), Math.atan2(1.3 * Math.cos(a * 1.3) * 220, -Math.sin(a) * 320));
      return;
    }
    g.save(); g.translate(ph.x, ph.y);
    const glow = g.createRadialGradient(0, 0, 2, 0, 0, 34); glow.addColorStop(0, 'rgba(254,215,170,.9)'); glow.addColorStop(1, 'rgba(249,115,22,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(0, 0, 34, 0, TAU); g.fill();
    const f = Math.sin(time * 14) * 0.5;
    g.fillStyle = '#f97316';
    [-1, 1].forEach(s => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 22, -14 - f * 8, s * 30, 4); g.quadraticCurveTo(s * 14, 0, 0, 6); g.fill(); });
    g.fillStyle = '#fde047'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill();
    g.restore();
  }
  function drawHero(g, h, time) {
    const r = h.r, S = sup();
    if (S?.hero && S.heroDrawers?.[h.id]) {   // Super grafika (js/td-super-heroes.js)
      S.hero(g, h.id, h.x, h.y, r, h.ang || 0, performance.now(), h.level, { crit: h.critShots > 0, casting: G.time - (h.castAt ?? -9) < 0.6, icon: !!h.icon });
      return;
    }
    if (useTDS() && window.TDS?.heroDrawers?.[h.id]) {
      g.fillStyle = 'rgba(250,204,21,.18)'; g.beginPath(); g.arc(h.x, h.y, r + 6 + Math.sin(time * 2.5) * 1.5, 0, TAU); g.fill();
      TDS.hero(g, h.id, h.x, h.y, r, h.ang || 0, performance.now(), h.level, { crit: h.critShots > 0, casting: G.time - (h.castAt ?? -9) < 0.6 });
      g.fillStyle = '#1e1b4b'; g.beginPath(); g.arc(h.x + r * 0.85, h.y - r * 0.85, 8, 0, TAU); g.fill();
      g.fillStyle = '#fde68a'; g.font = 'bold 10px Geist, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(h.level, h.x + r * 0.85, h.y - r * 0.85 + 0.5);
      g.textBaseline = 'alphabetic';
      return;
    }
    g.save(); g.translate(h.x, h.y);
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(3, r * 0.55, r * 1.05, r * 0.5, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(250,204,21,.18)'; g.beginPath(); g.arc(0, 0, r + 6 + Math.sin(time * 2.5) * 1.5, 0, TAU); g.fill();
    g.strokeStyle = '#facc15'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, r + 1, 0, TAU); g.stroke();
    const def = HDEF[h.id], ang = h.ang || 0;
    if (h.id === 'lovec_bedrich') figure(g, r, def.col, ang, '#7f1d1d', () => bow(g, r, ang, true));
    else if (h.id === 'carodejka_radka') figure(g, r, def.col, ang, '#a78bfa', () => {
      g.strokeStyle = '#fde68a'; g.lineWidth = 2; g.beginPath(); g.moveTo(Math.cos(ang) * r * 0.2, Math.sin(ang) * r * 0.2); g.lineTo(Math.cos(ang) * r * 1.0, Math.sin(ang) * r * 1.0); g.stroke();
      g.fillStyle = '#e9d5ff'; star(g, Math.cos(ang) * r * 1.05, Math.sin(ang) * r * 1.05, 5 + Math.sin(time * 8));
    }, true);
    else figure(g, r, def.col, ang, '#99f6e4', () => { g.save(); g.rotate(ang); g.fillStyle = '#fef3c7'; g.fillRect(r * 0.4, -r * 0.35, r * 0.4, r * 0.7); g.fillStyle = '#92400e'; g.fillRect(r * 0.38, -r * 0.4, r * 0.08, r * 0.8); g.fillRect(r * 0.78, -r * 0.4, r * 0.08, r * 0.8); g.restore(); });
    g.restore();
    if (h.icon) return;   // ikona do obchodu bez odznaku úrovně
    g.fillStyle = '#1e1b4b'; g.beginPath(); g.arc(h.x + r * 0.85, h.y - r * 0.85, 8, 0, TAU); g.fill();
    g.fillStyle = '#fde68a'; g.font = 'bold 10px Geist, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(h.level, h.x + r * 0.85, h.y - r * 0.85 + 0.5);
    g.textBaseline = 'alphabetic';
  }

  /* ── Střely ────────────────────────────────────────────────── */
  // Střely nových věží, dokud nemají vlastní texturu, vypadají jako podobné stávající
  const PROJ_ALIAS = { thorn: 'spike', shuriken: 'blade', dagger: 'boltTrue', nail: 'spike', plasma: 'bolt', gryfDart: 'dart', rocket: 'harpoonBolt', shell: 'cannon', mortarShell: 'cannon', flashBomb: 'cannon' };
  // Střely nových věží v kreslené grafice (souřadnice natočené po směru letu, +x dopředu)
  function newProj(g, p, time) {
    switch (p.kind) {
      case 'thorn':
        g.fillStyle = '#166534'; g.strokeStyle = '#052e16'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(8, 0); g.quadraticCurveTo(0, -1, -5, -3.5); g.lineTo(-4, 3); g.quadraticCurveTo(1, 1.5, 8, 0); g.fill(); g.stroke();
        g.fillStyle = '#86efac'; g.beginPath(); g.moveTo(6, -0.3); g.lineTo(-3, -2); g.lineTo(-2.5, -0.6); g.closePath(); g.fill(); return true;
      case 'shuriken':
        g.rotate(time * 22); g.fillStyle = '#475569'; g.strokeStyle = '#0f172a'; g.lineWidth = 1;
        g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? 2.4 : 8; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = '#e2e8f0'; g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.moveTo(Math.cos(a) * 2.5, Math.sin(a) * 2.5); g.lineTo(Math.cos(a) * 7, Math.sin(a) * 7); } g.stroke();
        g.fillStyle = '#0f172a'; g.beginPath(); g.arc(0, 0, 1.4, 0, TAU); g.fill(); return true;
      case 'dagger':
        g.fillStyle = 'rgba(167,139,250,.3)'; g.beginPath(); g.ellipse(-3, 0, 11, 4.5, 0, 0, TAU); g.fill();   // stínový závoj
        g.fillStyle = '#e2e8f0'; g.strokeStyle = '#475569'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(10, 0); g.lineTo(0, -2.4); g.lineTo(0, 2.4); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#a16207'; g.fillRect(-1.2, -4, 2.2, 8);
        g.fillStyle = '#3f2a14'; g.fillRect(-6.5, -1.4, 5.4, 2.8); g.fillStyle = '#7c3aed'; g.beginPath(); g.arc(-7.4, 0, 1.8, 0, TAU); g.fill(); return true;
      case 'nail':
        g.fillStyle = '#9ca3af'; g.fillRect(-6, -1.1, 11, 2.2); g.beginPath(); g.moveTo(9, 0); g.lineTo(5, -1.1); g.lineTo(5, 1.1); g.fill();
        g.fillStyle = '#4b5563'; g.fillRect(-7.5, -3, 2, 6); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(-5, -1.1, 9, 0.7); return true;
      case 'plasma': {
        const pulse = 1 + Math.sin(time * 30) * 0.12;
        g.fillStyle = 'rgba(168,85,247,.25)'; g.beginPath(); g.ellipse(-6, 0, 12, 5, 0, 0, TAU); g.fill();
        g.fillStyle = 'rgba(192,132,252,.55)'; g.beginPath(); g.arc(0, 0, 7 * pulse, 0, TAU); g.fill();
        g.fillStyle = '#67e8f9'; g.beginPath(); g.arc(0, 0, 4 * pulse, 0, TAU); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(0.8, -0.8, 1.8, 0, TAU); g.fill(); return true;
      }
      case 'gryfDart':   // zlaté pero
        g.strokeStyle = '#78350f'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-9, 0); g.lineTo(8, 0); g.stroke();
        g.fillStyle = '#facc15'; g.strokeStyle = '#a16207'; g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(7, 0); g.quadraticCurveTo(0, -5, -9, -3); g.lineTo(-7, 0); g.lineTo(-9, 3); g.quadraticCurveTo(0, 5, 7, 0); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(161,98,7,.6)'; for (let i = -6; i < 4; i += 3) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i - 2, -2.6); g.moveTo(i, 0); g.lineTo(i - 2, 2.6); g.stroke(); }
        return true;
      case 'rocket': {
        const fl = 5 + Math.sin(time * 40) * 2;
        g.fillStyle = '#fb923c'; g.beginPath(); g.moveTo(-6, -2.2); g.lineTo(-6 - fl, 0); g.lineTo(-6, 2.2); g.fill();
        g.fillStyle = '#fde047'; g.beginPath(); g.moveTo(-6, -1.2); g.lineTo(-6 - fl * 0.55, 0); g.lineTo(-6, 1.2); g.fill();
        g.fillStyle = '#b91c1c'; g.beginPath(); g.moveTo(-6, -4.5); g.lineTo(-3, -2.5); g.lineTo(-3, 2.5); g.lineTo(-6, 4.5); g.closePath(); g.fill();
        g.fillStyle = '#e5e7eb'; g.strokeStyle = '#374151'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-6, -2.5); g.lineTo(4, -2.5); g.quadraticCurveTo(9, 0, 4, 2.5); g.lineTo(-6, 2.5); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#dc2626'; g.fillRect(-1, -2.5, 2, 5); return true;
      }
      case 'shell': case 'mortarShell': case 'flashBomb': {
        const flash = p.kind === 'flashBomb', big = p.kind === 'mortarShell', R = big ? 7.5 : 6;
        g.rotate(-p.ang + time * (big ? 4 : 8));
        g.fillStyle = flash ? '#f8fafc' : '#1f2937'; g.strokeStyle = flash ? '#94a3b8' : '#030712'; g.lineWidth = 1.2;
        g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.stroke();
        if (big) { g.strokeStyle = '#78716c'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.stroke(); }
        if (flash) { g.fillStyle = '#facc15'; star(g, 0, 0, R * 0.55); }
        g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(-R * 0.35, -R * 0.35, R * 0.28, 0, TAU); g.fill();
        g.fillStyle = '#78716c'; g.fillRect(-1, -R - 3, 2, 3);   // zápalnice s jiskrou
        g.fillStyle = Math.sin(time * 50) > 0 ? '#fde047' : '#f97316'; star(g, 0, -R - 4, 2.6);
        return true;
      }
    }
    return false;
  }
  function drawProj(g, p, time) {
    // granát moždíře letí obloukem: stín na zemi, střela nad ním
    let lift = 0;
    if (p.arc && p.dist > 0) {
      const k = Math.min(1, p.trav / p.dist); lift = Math.sin(Math.PI * k) * Math.min(90, p.dist * 0.3);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(p.x, p.y + 3, 6 - lift / 30, 3 - lift / 60, 0, 0, TAU); g.fill();
    }
    const py = p.y - lift;
    if (sup()?.projectileDrawers?.[p.kind]) { supProj(g, p.kind, p.x, py, p.ang); return; }
    if (useTDS() && window.TDS?.projectileDrawers?.[p.kind]) { TDS.projectile(g, p.kind, p.x, py, p.ang, performance.now()); return; }
    const kind = PROJ_ALIAS[p.kind];
    if (kind && useTDS() && window.TDS?.projectileDrawers?.[kind]) { TDS.projectile(g, kind, p.x, py, p.ang, performance.now()); return; }
    g.save(); g.translate(p.x, py); g.rotate(p.ang);
    if (newProj(g, p, time)) { g.restore(); return; }
    switch (kind || p.kind) {
      case 'arrow': case 'arrowCrit': case 'ballista':
        g.strokeStyle = p.kind === 'arrowCrit' ? '#f472b6' : '#78350f'; g.lineWidth = p.kind === 'ballista' ? 3.5 : 2;
        g.beginPath(); g.moveTo(-10, 0); g.lineTo(6, 0); g.stroke();
        g.fillStyle = '#d6d3d1'; g.beginPath(); g.moveTo(9, 0); g.lineTo(4, -3); g.lineTo(4, 3); g.fill();
        g.fillStyle = '#fef3c7'; g.fillRect(-11, -2, 3, 4); break;
      case 'spike': case 'shard': case 'icicle':
        g.fillStyle = p.kind === 'icicle' ? '#bae6fd' : '#e7e5e4'; g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -2.5); g.lineTo(-4, 2.5); g.fill(); break;
      case 'blade': g.rotate(time * 18); g.fillStyle = '#e5e7eb'; star(g, 0, 0, 7); break;
      case 'flame': g.fillStyle = 'rgba(249,115,22,.9)'; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill(); g.fillStyle = '#fde047'; g.beginPath(); g.arc(1, 0, 2.5, 0, TAU); g.fill(); break;
      case 'iceball': g.fillStyle = '#e0f2fe'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.strokeStyle = '#38bdf8'; g.lineWidth = 2; g.stroke(); break;
      case 'barrel': g.rotate(time * 6); g.fillStyle = '#92400e'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.strokeStyle = '#451a03'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#fde047'; g.beginPath(); g.arc(5, -5, 2.5, 0, TAU); g.fill(); break;
      case 'harpoonBolt': g.fillStyle = '#374151'; g.fillRect(-12, -2, 22, 4); g.fillStyle = '#ef4444'; g.beginPath(); g.moveTo(14, 0); g.lineTo(8, -5); g.lineTo(8, 5); g.fill(); break;
      case 'cannon': g.fillStyle = '#18181b'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill(); break;
      case 'dart': case 'dartSmall': g.fillStyle = '#e5e7eb'; g.fillRect(-7, -1.5, 12, 3); g.fillStyle = '#0e7490'; g.beginPath(); g.moveTo(-7, 0); g.lineTo(-11, -4); g.lineTo(-11, 4); g.fill(); break;
      case 'bolt': case 'boltTrue': case 'phoenixFire': {
        const c = p.kind === 'phoenixFire' ? '249,115,22' : p.kind === 'boltTrue' ? '245,208,254' : '192,132,252';
        g.fillStyle = `rgba(${c},.35)`; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill();
        g.fillStyle = `rgb(${c})`; g.beginPath(); g.ellipse(0, 0, 6, 3.5, 0, 0, TAU); g.fill(); break;
      }
      case 'fireball': g.fillStyle = 'rgba(249,115,22,.4)'; g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.fill(); g.fillStyle = '#fb923c'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.fillStyle = '#fef08a'; g.beginPath(); g.arc(1, 0, 3.5, 0, TAU); g.fill(); break;
      case 'flask': g.rotate(time * 8); g.fillStyle = '#a3e635'; g.beginPath(); g.arc(0, 2, 5, 0, TAU); g.fill(); g.fillStyle = '#e7e5e4'; g.fillRect(-1.5, -6, 3, 5); break;
      case 'scroll': g.fillStyle = '#fef3c7'; g.fillRect(-6, -4, 12, 8); g.fillStyle = '#92400e'; g.fillRect(-7, -5, 2, 10); g.fillRect(5, -5, 2, 10); break;
      default: g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fill();
    }
    g.restore();
  }

  /* ── Efekty ────────────────────────────────────────────────── */
  // Efekty z části D (leak a missile zůstávají vlastní, celoplošné kreslí overlay)
  const TDS_FX = new Set(['boom', 'boomFire', 'boomGold', 'boomSmall', 'frost', 'frostRing', 'acid', 'ring', 'reveal', 'horn', 'rune', 'tracer', 'zap', 'beam', 'meteor',
    'splat', 'bossdie', 'sealbreak', 'upgrade', 'levelup', 'place', 'sell', 'gold', 'goldSplash', 'trap', 'shrink', 'potion', 'regrow', 'flame', 'blade']);
  function drawFx(g, f, time) {
    const k = Math.min(1, (time - f.t0) / f.dur), a = 1 - k;
    if (sup()?.fx?.(g, f, k, performance.now())) return;   // Super grafika (js/td-super-fx.js)
    if (useTDS() && window.TDS?.fx && TDS_FX.has(f.kind)) {
      const now = performance.now(), col = f.col === 'rainbow' ? '#f472b6' : f.col;
      if (f.kind === 'meteor') TDS.fx(g, 'meteor', f.x + 60, f.y, 9, k, now, { tx: f.x, ty: f.y });
      else TDS.fx(g, f.kind, f.x, f.y, f.r || (f.kind === 'tracer' ? 2 : f.kind === 'beam' ? 5 : 26), k, now, { tx: f.tx, ty: f.ty, ang: f.ang, col });
      return;
    }
    switch (f.kind) {
      case 'boom': case 'boomFire': case 'boomGold': case 'boomSmall': {
        const c = f.kind === 'boomGold' ? '250,204,21' : f.kind === 'boomFire' ? '239,68,68' : '249,115,22';
        g.fillStyle = `rgba(${c},${a * 0.55})`; g.beginPath(); g.arc(f.x, f.y, f.r * (0.4 + k * 0.7), 0, TAU); g.fill();
        g.fillStyle = `rgba(254,240,138,${a * 0.8})`; g.beginPath(); g.arc(f.x, f.y, f.r * 0.35 * (1 - k), 0, TAU); g.fill();
        g.strokeStyle = `rgba(120,113,108,${a * 0.5})`; g.lineWidth = 3; g.beginPath(); g.arc(f.x, f.y, f.r * (0.6 + k * 0.6), 0, TAU); g.stroke();
        break;
      }
      case 'frost': case 'frostRing':
        g.strokeStyle = `rgba(186,230,253,${a * 0.9})`; g.lineWidth = 3; g.beginPath(); g.arc(f.x, f.y, f.r * (f.kind === 'frostRing' ? 0.3 + k * 0.7 : 0.5 + k * 0.5), 0, TAU); g.stroke();
        g.fillStyle = `rgba(224,242,254,${a * 0.18})`; g.fill(); break;
      case 'acid': g.fillStyle = `rgba(163,230,53,${a * 0.5})`; g.beginPath(); g.arc(f.x, f.y, f.r * (0.5 + k * 0.5), 0, TAU); g.fill(); break;
      case 'ring': case 'reveal': case 'horn': case 'rune': {
        const c = f.kind === 'reveal' ? '255,255,255' : f.kind === 'horn' ? '250,204,21' : f.kind === 'rune' ? '196,181,253' : '249,115,22';
        g.strokeStyle = `rgba(${c},${a * 0.6})`; g.lineWidth = f.kind === 'ring' ? 4 : 2.5;
        if (f.kind === 'reveal') g.setLineDash([6, 6]);
        g.beginPath(); g.arc(f.x, f.y, f.r * (f.kind === 'ring' ? 1 : 0.3 + k * 0.7), 0, TAU); g.stroke(); g.setLineDash([]); break;
      }
      case 'tracer': g.strokeStyle = f.col || `rgba(254,240,138,${a})`; g.globalAlpha = a; g.lineWidth = 2; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.tx, f.ty); g.stroke(); g.globalAlpha = 1; break;
      case 'beam': g.strokeStyle = f.col; g.globalAlpha = 0.85; g.lineWidth = 5; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.tx, f.ty); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1; break;
      case 'zap': {
        g.strokeStyle = f.col || '#c4b5fd'; g.globalAlpha = a; g.lineWidth = 2.2; g.beginPath(); g.moveTo(f.x, f.y);
        const n = 5; for (let i = 1; i < n; i++) { const q = i / n; g.lineTo(f.x + (f.tx - f.x) * q + (Math.random() - 0.5) * 10, f.y + (f.ty - f.y) * q + (Math.random() - 0.5) * 10); }
        g.lineTo(f.tx, f.ty); g.stroke(); g.globalAlpha = 1; break;
      }
      case 'missile': {
        const x = f.x + (f.tx - f.x) * k, y = f.y + (f.ty - f.y) * k;
        g.strokeStyle = `rgba(255,255,255,${a * 0.6})`; g.lineWidth = 3; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(x, y); g.stroke();
        g.fillStyle = '#ef4444'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); break;
      }
      case 'meteor': { const y = f.y - 200 * (1 - k); g.fillStyle = `rgba(249,115,22,${0.8})`; g.beginPath(); g.arc(f.x + (1 - k) * 60, y, 9, 0, TAU); g.fill(); g.strokeStyle = 'rgba(254,215,170,.6)'; g.lineWidth = 4; g.beginPath(); g.moveTo(f.x + (1 - k) * 60, y); g.lineTo(f.x + (1 - k) * 60 + 30, y - 60); g.stroke(); break; }
      case 'splat': case 'bossdie': {
        const n = f.kind === 'bossdie' ? 14 : 6;
        g.fillStyle = f.col === 'rainbow' ? `hsla(${(f.x * 7) % 360},80%,60%,${a})` : hexA(f.col, a);
        for (let i = 0; i < n; i++) { const an = i / n * TAU + f.x, d = f.r * (0.5 + k * 1.6); g.beginPath(); g.arc(f.x + Math.cos(an) * d, f.y + Math.sin(an) * d, (f.kind === 'bossdie' ? 5 : 2.5) * a + 1, 0, TAU); g.fill(); }
        break;
      }
      case 'sealbreak': g.fillStyle = `rgba(237,233,254,${a})`; for (let i = 0; i < 8; i++) { const an = i / 8 * TAU, d = (f.r + 8) * (1 + k); star(g, f.x + Math.cos(an) * d, f.y + Math.sin(an) * d, 4); } break;
      case 'upgrade': case 'levelup': g.fillStyle = `rgba(250,204,21,${a})`; for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + k * 2, d = 10 + k * 26; star(g, f.x + Math.cos(an) * d, f.y + Math.sin(an) * d - k * 10, 4); } break;
      case 'place': g.strokeStyle = `rgba(214,211,209,${a})`; g.lineWidth = 3; g.beginPath(); g.arc(f.x, f.y, f.r * (1 + k), 0, TAU); g.stroke(); break;
      case 'sell': case 'gold': g.fillStyle = `rgba(250,204,21,${a})`; for (let i = 0; i < 7; i++) { const an = i / 7 * TAU, d = k * 30; g.beginPath(); g.arc(f.x + Math.cos(an) * d, f.y + Math.sin(an) * d - k * 14, 3.5, 0, TAU); g.fill(); } break;
      case 'goldSplash': g.fillStyle = `rgba(250,204,21,${a * 0.4})`; g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill(); break;
      case 'blade': g.save(); g.translate(f.x, f.y); g.rotate(k * 12); g.fillStyle = `rgba(229,231,235,${a})`; star(g, 0, 0, 9); g.restore(); break;
      case 'trap': g.strokeStyle = `rgba(55,65,81,${a})`; g.lineWidth = 4; g.beginPath(); g.arc(f.x, f.y, f.r + 4, 0, TAU); g.stroke(); break;
      case 'shrink': g.fillStyle = `rgba(244,114,182,${a})`; for (let i = 0; i < 8; i++) { const an = i / 8 * TAU, d = f.r * (1 - k); star(g, f.x + Math.cos(an) * d, f.y + Math.sin(an) * d, 4); } break;
      case 'potion': { const x = f.x + (f.tx - f.x) * k, y = f.y + (f.ty - f.y) * k - Math.sin(k * Math.PI) * 30; g.fillStyle = '#f472b6'; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); break; }
      case 'drop': g.fillStyle = '#1c1917'; g.beginPath(); g.arc(f.x, f.y - 40 * (1 - k), 3 + 3 * (1 - k), 0, TAU); g.fill(); break;   // puma padající z gryfa
      case 'regrow': g.strokeStyle = `rgba(34,197,94,${a})`; g.lineWidth = 2; g.beginPath(); g.arc(f.x, f.y, f.r + 8 * k, 0, TAU); g.stroke(); break;
      case 'flame': { g.save(); g.translate(f.x, f.y); g.rotate(f.ang); const lg = g.createLinearGradient(0, 0, f.r, 0); lg.addColorStop(0, 'rgba(254,240,138,.8)'); lg.addColorStop(1, 'rgba(249,115,22,0)'); g.fillStyle = lg; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, f.r, -0.35, 0.35); g.closePath(); g.fill(); g.restore(); break; }
      case 'leak': g.fillStyle = `rgba(239,68,68,${a * 0.6})`; g.beginPath(); g.arc(f.x, f.y, 30 * (1 + k), 0, TAU); g.fill(); break;
      case 'bossin': case 'carpet': case 'blizzard': break;   // celoplošné efekty kreslí overlay()
    }
  }
  function hexA(hex, a) { if (!hex || hex[0] !== '#') return `rgba(255,255,255,${a})`; const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }

  function drawZone(g, z, time) {
    const left = Math.min(1, (z.until - G.time) / 1);
    if (sup()?.zone) { sup().zone(g, z.kind, z.x, z.y, z.r, performance.now(), Math.max(0.2, left)); return; }
    if (useTDS() && window.TDS?.zone) { TDS.zone(g, z.kind, z.x, z.y, z.r, performance.now(), Math.max(0.2, left)); return; }
    g.save(); g.globalAlpha = Math.max(0.2, left);
    if (z.kind === 'fire') { for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + time, d = z.r * 0.55; g.fillStyle = i % 2 ? 'rgba(249,115,22,.75)' : 'rgba(253,224,71,.75)'; g.beginPath(); g.ellipse(z.x + Math.cos(an) * d, z.y + Math.sin(an) * d * 0.6, 6, 10 + Math.sin(time * 12 + i) * 3, 0, 0, TAU); g.fill(); } }
    else if (z.kind === 'acid') { g.fillStyle = 'rgba(132,204,22,.45)'; g.beginPath(); g.ellipse(z.x, z.y, z.r, z.r * 0.7, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(217,249,157,.7)'; g.beginPath(); g.arc(z.x + Math.sin(time * 3) * 8, z.y, 3, 0, TAU); g.fill(); }
    else if (z.kind === 'storm') { g.strokeStyle = 'rgba(167,139,250,.5)'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(z.x, z.y, z.r * (0.4 + i * 0.25), time * (1 + i) , time * (1 + i) + 2); g.stroke(); } g.fillStyle = 'rgba(139,92,246,.12)'; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.fill(); }
    g.restore();
  }
  function drawAlly(g, a) {
    if (sup()?.ally) { sup().ally(g, a.big, a.x, a.y, a.ang || 0, performance.now()); return; }
    if (useTDS() && window.TDS?.ally) { TDS.ally(g, a.big, a.x, a.y, a.ang || 0, performance.now()); return; }
    g.save(); g.translate(a.x, a.y);
    g.fillStyle = a.big ? '#e7e5e4' : '#f5f5f4';
    if (a.big) { g.beginPath(); g.moveTo(-14, 0); g.lineTo(0, -8); g.lineTo(14, 0); g.lineTo(0, 8); g.closePath(); g.fill(); g.fillStyle = '#16a34a'; g.beginPath(); g.arc(0, -2, 3, 0, TAU); g.fill(); }
    else { g.beginPath(); g.arc(0, -4, 4, 0, TAU); g.fill(); g.fillRect(-1.5, 0, 3, 7); g.fillStyle = '#16a34a'; g.fillRect(-2, -5, 1.5, 1.5); g.fillRect(0.5, -5, 1.5, 1.5); }
    g.restore();
  }

  // Celoplošné efekty (vánice, nálet, příchod bosse)
  function overlay(g, time) {
    for (const f of G.fx) {
      const k = Math.min(1, (time - f.t0) / f.dur), a = 1 - k;
      if (f.kind === 'blizzard') { g.fillStyle = `rgba(224,242,254,${a * 0.35})`; g.fillRect(0, 0, TW, TH); }
      if (f.kind === 'carpet') { g.fillStyle = `rgba(249,115,22,${a * 0.18})`; g.fillRect(0, 0, TW, TH); }
      if (f.kind === 'bossin') { g.strokeStyle = `rgba(167,139,250,${a * 0.85})`; g.lineWidth = 4; g.beginPath(); g.arc(f.x, f.y, 30 + k * 110, 0, TAU); g.stroke(); }   // příchod krále: jen kruh na místě, ne celá obrazovka
    }
    if (G.revealUntil > time) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(0, 0, TW, TH); }
    if (G.slowmo) { g.fillStyle = 'rgba(30,27,75,.18)'; g.fillRect(0, 0, TW, TH); }
  }

  /* ── Hlavní vykreslení ─────────────────────────────────────── */
  function render(g, view) {
    const time = G.time;
    g.drawImage(background(G.map, G.paths), 0, 0);
    // odstraněné překážky
    const nova = useTDS();
    const S = sup();
    (G.map.obstacles || []).forEach(o => { if (o.removed) { if (S?.clearedObstacle) { S.clearedObstacle(g, o); return; } g.fillStyle = nova ? '#5ec447' : '#4a8a3d'; rrect(g, o.x, o.y, o.width, o.height, 20); g.fill(); } });
    if (S?.water) (G.map.water_zones || []).forEach(z => waterFrozenAt(z.x + z.width / 2, z.y + z.height / 2) ? S.frozenWater(g, z) : S.water(g, z, performance.now()));
    else if (nova) (G.map.water_zones || []).forEach(z => waterFrozenAt(z.x + z.width / 2, z.y + z.height / 2) ? TDS.frozenWater(g, z) : TDS.water(g, z, performance.now()));
    else
    // voda se třpytí
    (G.map.water_zones || []).forEach(z => {
      g.strokeStyle = 'rgba(219,234,254,.35)'; g.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) { const yy = z.y + 20 + i * (z.height - 40) / 4, xx = z.x + 20 + ((time * 14 + i * 37) % (z.width - 50)); g.beginPath(); g.moveTo(xx, yy); g.quadraticCurveTo(xx + 8, yy - 3, xx + 16, yy); g.stroke(); }
      if (waterFrozenAt(z.x + z.width / 2, z.y + z.height / 2)) { g.fillStyle = 'rgba(224,242,254,.35)'; rrect(g, z.x, z.y, z.width, z.height, 22); g.fill(); }
    });
    G.zones.forEach(z => drawZone(g, z, time));
    if (typeof XR !== 'undefined') XR.ground(g, performance.now(), view);   // pasti, terč moždíře, tornáda (td-xtowers.js)
    // dosah vybrané věže (výběr může být i boss nebo překážka — ty nemají dosah)
    const pick = view.sel, sel = pick && (pick.hero || pick.st) ? pick : null;
    if (pick?.obst) { const o = pick.obst; g.strokeStyle = '#facc15'; g.lineWidth = 2.5; g.setLineDash([6, 4]); rrect(g, o.x - 4, o.y - 4, o.width + 8, o.height + 8, 18); g.stroke(); g.setLineDash([]); }
    if (sel) {
      const r = sel.hero ? sel.st.range : effRange(sel);
      if (r < 1900) { g.fillStyle = 'rgba(255,255,255,.12)'; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.beginPath(); g.arc(sel.x, sel.y, r, 0, TAU); g.fill(); g.stroke(); }
    }
    G.allies.forEach(a => drawAlly(g, a));
    // slizáci (bossové navrch)
    const list = G.enemies.slice().sort((a, b) => (a.def.boss - b.def.boss) || (a.y - b.y));
    for (const e of list) drawEnemy(g, e, time);
    if (pick?.boss && !pick.boss.dead) { const e = pick.boss; g.strokeStyle = '#facc15'; g.lineWidth = 2.5; g.setLineDash([5, 4]); g.beginPath(); g.arc(e.x, e.y, e.def.r + 8, 0, TAU); g.stroke(); g.setLineDash([]); }
    // věže a hrdina (podle y, ať se překrývají přirozeně)
    const tw = [...G.towers, ...allHeroes()].sort((a, b) => a.y - b.y);
    for (const t of tw) t.hero ? drawHero(g, t, time) : drawTower(g, t, time, t === sel);
    if (sel) { g.strokeStyle = '#facc15'; g.lineWidth = 2; g.setLineDash([4, 3]); g.beginPath(); g.arc(sel.x, sel.y, sel.r + 4, 0, TAU); g.stroke(); g.setLineDash([]); }
    if (typeof XR !== 'undefined') XR.air(g, performance.now());   // střílny inženýra, gryf
    for (const p of G.projs) drawProj(g, p, time);
    for (const f of G.fx) drawFx(g, f, time);
    // plovoucí čísla (zlato)
    g.textAlign = 'center'; g.font = 'bold 13px Geist, sans-serif';
    for (const f of G.floats) { const k = (time - f.t0) / 1.2; g.globalAlpha = 1 - k; g.fillStyle = 'rgba(0,0,0,.5)'; g.fillText(f.txt, f.x + 1, f.y - k * 24 + 1); g.fillStyle = f.col; g.fillText(f.txt, f.x, f.y - k * 24); }
    g.globalAlpha = 1;
    // náhled stavby
    const gh = view.ghost;
    if (gh) {
      const def = TDEF[gh.type] || HDEF[gh.type];
      const range = TDEF[gh.type] ? def.base.range_px : def.base.range_px;
      g.fillStyle = gh.bad ? 'rgba(239,68,68,.16)' : 'rgba(255,255,255,.14)'; g.strokeStyle = gh.bad ? 'rgba(239,68,68,.7)' : 'rgba(255,255,255,.6)';
      if (range < 1900) { g.beginPath(); g.arc(gh.x, gh.y, range, 0, TAU); g.fill(); g.stroke(); }
      g.globalAlpha = 0.75;
      const fake = TDEF[gh.type] ? { type: gh.type, x: gh.x, y: gh.y, r: def.base.radius_px, up: [0, 0, 0], ang: -Math.PI / 2, st: {}, fx: {} } : { hero: true, id: gh.type, x: gh.x, y: gh.y, r: def.base.radius_px, level: 1, ang: -Math.PI / 2 };
      fake.hero ? drawHero(g, fake, time) : drawTower(g, fake, time);
      g.globalAlpha = 1;
      if (gh.bad) { g.fillStyle = '#fecaca'; g.font = 'bold 12px Geist, sans-serif'; g.fillText(gh.bad, gh.x, gh.y - def.base.radius_px - 10); }
    }
    S?.ambient?.(g, performance.now());   // stíny mraků, motýli (Super)
    overlay(g, time);
  }

  // Malý náhled mapy pro výběr na úvodní obrazovce
  function mapPreview(map, w, h) {
    const paths = map.paths.map(p => { const segs = []; let len = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b.x - a.x, b.y - a.y); segs.push({ a, b, l, from: len, ang: Math.atan2(b.y - a.y, b.x - a.x) }); len += l; } return { pts: p, segs, len }; });
    const bg = background(map, paths), c = off(w, h);
    c.getContext('2d').drawImage(bg, 0, 0, w, h);
    return c;
  }

  // Prohlížeč může při nedostatku grafické paměti zahodit obsah canvasů (i předkreslených).
  // Pak se všechny předkreslené obrázky smažou a vykreslí znovu.
  function clearCaches() {
    bgCache.clear(); spriteCache.clear(); supCache.clear(); window.TDSS?.clearCacheMap?.(); window.TDSS?.clearCacheSlimes?.(); window.TDSS?.clearCacheHeroes?.();
    if (window.TDS) { TDS.clearCacheA?.(); TDS.clearCacheD?.(); TDS.cache = {}; TDS._iconCache = {}; }
  }
  function cachesLost() {
    const mo = { id: G.map.id, paths: G.map.paths, track_width_px: TRACK_HALF * 2, water_zones: G.map.water_zones || [], obstacles: G.map.obstacles || [] };
    const bg = sup()?.background ? sup().background(mo) : useTDS() ? TDS.background({ id: G.map.id, paths: G.map.paths, track_width_px: TRACK_HALF * 2, water_zones: G.map.water_zones || [], obstacles: G.map.obstacles || [] }) : bgCache.get(G.map.id);
    try { return !!bg?.getContext('2d').isContextLost?.(); } catch (_) { return false; }
  }
  return { render, mapPreview, slimeSprite, clearCaches, cachesLost, towerIcon, heroIcon, towerPreview, hasSup, supTowerIcon, gfx };
})();

return { TR, TDS, TDSS, nastav(stav) { G = stav; } };
}
