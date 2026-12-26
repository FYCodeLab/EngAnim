// Component Engine v1 — deterministic SVG scenes, shared by preview, Remotion and the offline renderer.
// A scene is a pure function of time: scene(t) -> SVG string. No randomness, no state.
// Works in Node (require) and in the browser (window.Engine), so the preview page
// runs exactly the same code as the render.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- timing helpers (the part authors use most) ----------
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const mix = (a, b, p) => a + (b - a) * p;
  const EASE = {
    linear: (x) => clamp(x),
    ease: (x) => { x = clamp(x); return x * x * (3 - 2 * x); },          // smoothstep
    out: (x) => 1 - Math.pow(1 - clamp(x), 3),
    inOut: (x) => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; },
    back: (x) => { x = clamp(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }, // overshoot, for pop-in
  };
  // at(t, start, dur): 0 before start, 1 after start+dur, eased in between.
  const at = (t, start, dur = 0.5, ease = 'ease') => (EASE[ease] || EASE.ease)((t - start) / dur);
  // track(t, [[time, value], ...]) or [[time, x, y], ...]: keyframed value(s).
  function track(t, keys, ease = 'inOut') {
    if (t <= keys[0][0]) return keys[0].length > 2 ? keys[0].slice(1) : keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const p = (EASE[ease] || EASE.inOut)((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
        if (keys[i].length > 2) return keys[i].slice(1).map((v, j) => mix(keys[i - 1][j + 1], v, p));
        return mix(keys[i - 1][1], keys[i][1], p);
      }
    }
    const last = keys[keys.length - 1];
    return last.length > 2 ? last.slice(1) : last[1];
  }
  const pulse = (t, period = 1) => 0.5 + 0.5 * Math.sin((t / period) * Math.PI * 2);
  const blink = (t) => 1 - 0.96 * Math.pow(Math.max(0, Math.cos(t * 1.7 + 0.7)), 180);

  // Style theme: 'classic' (gradients, glow, soft shadow) or 'ligne-claire'
  // (Hergé: uniform ink outlines, flat colours, no gradients, no glow, comic caption boxes).
  let STYLE = 'classic';
  const lc = () => STYLE === 'ligne-claire';
  const INK = '#161616';
  const metal = () => (lc() ? '#eceff1' : 'url(#metal)');


  // ---------- SVG primitives ----------
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rect = (x, y, w, h, fill, r = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
  const circle = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
  const ellipse = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
  const path = (d, fill, stroke = 'none', sw = 1, extra = '') => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const group = (s, transform = '', extra = '') => `<g transform="${transform}" ${extra}>${s}</g>`;
  const caps = (v) => String(v).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const FONT_DIALOGUE = "'Kalam', 'Neucha', 'Comic Sans MS', sans-serif";
  const FONT_DISPLAY = "'Bangers', 'Just Another Hand', 'Comic Sans MS', sans-serif";
  const FONT_TECH = "'DejaVu Sans', Arial, Helvetica, sans-serif";
  const text = (x, y, v, size = 28, color = '#142c36', anchor = 'middle', weight = 'bold', font = null, extra = '') =>
    `<text x="${x}" y="${y}" font-family="${font || FONT_TECH}" font-size="${size}" font-weight="${font ? 'normal' : weight}" text-anchor="${anchor}" fill="${color}" ${extra}>${esc(v)}</text>`;
  const DEFS = `<defs>
    <linearGradient id="pcb" x2="1" y2="1"><stop stop-color="#35414b"/><stop offset="1" stop-color="#111820"/></linearGradient>
    <linearGradient id="metal"><stop stop-color="#8996a3"/><stop offset=".5" stop-color="#eef1f3"/><stop offset="1" stop-color="#a1acb7"/></linearGradient>
    <linearGradient id="wood" x2="1" y2="1"><stop stop-color="#edcda0"/><stop offset="1" stop-color="#b48350"/></linearGradient>
    <radialGradient id="glow"><stop stop-color="#fff1f1"/><stop offset=".18" stop-color="#ff5252"/><stop offset=".45" stop-color="#ff1744" stop-opacity=".75"/><stop offset="1" stop-color="#ff1744" stop-opacity="0"/></radialGradient>
    <radialGradient id="glowWarm"><stop stop-color="#fff6c9"/><stop offset=".35" stop-color="#ffd54b"/><stop offset="1" stop-color="#ffb300" stop-opacity="0"/></radialGradient>
  </defs>`;

  function rainbow(h) {
    const a = h / 60, k = (n) => (n + a) % 6;
    const f = (n) => Math.round(255 * (1 - 0.85 * Math.max(0, Math.min(k(n), 4 - k(n), 1))));
    return `rgb(${f(5)},${f(3)},${f(1)})`;
  }

  // ---------- component library ----------
  // Each component draws itself centred on (0,0). `size` is its nominal [w,h],
  // used for shadows and highlight rings. Props are plain data; t is seconds.
  // Phylactere generator (see lib/bubble.cjs + docs/PHYLACTERE.md).
  const PHYLACTERE = { fill:'#FFFFFF', stroke:'#181818', strokeWidth:1.7, strokeVariation:0.15, cornerRadius:5, roughness:0.8, tailStyle:'lightning', tailPosition:0.75, tailLength:42, tailWidth:12, tailLean:-18, seed:42 };
  const TAIL = [
    [0, 0], [-8, 14], [-4, 21], [-18, 44], [4, 22], [0, 15], [11, 0],
  ];

  function phyRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const phyF = (n) => Math.round(n * 10) / 10;

  // Centreline points of the closed outline, clockwise from top-left.
  function phylactereCentreline(o) {
    const rand = phyRng(o.seed);
    const cx = o.cx || 0, cy = o.cy || 0;
    const w = o.width, h = o.height, r = o.cornerRadius;
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
    const scale = w / 350; // deviations quoted at 350 px width
    const dev = () => (0.3 + rand() * 0.9) * o.roughness * scale * (rand() < 0.5 ? -1 : 1);
    const pts = [];
    // Edge with irregular knots 25-70 px apart (scaled), endpoints and knots
    // deviating perpendicular, low frequency only.
    function edge(ax, ay, bx, by) {
      const len = Math.hypot(bx - ax, by - ay);
      const px = -(by - ay) / (len || 1), py = (bx - ax) / (len || 1);
      let d = 0;
      while (true) {
        d += (25 + rand() * 45) * Math.max(scale, 0.6);
        if (d >= len - 12) break;
        const t = d / len, e = dev();
        pts.push([ax + (bx - ax) * t + px * e, ay + (by - ay) * t + py * e]);
      }
      pts.push([bx, by]);
    }
    const rTL = r * (0.85 + rand() * 0.4), rTR = r * (0.85 + rand() * 0.4);
    const rBR = r * (0.85 + rand() * 0.4), rBL = r * (0.85 + rand() * 0.4);
    pts.push([x0 + rTL, y0]);
    edge(x0 + rTL, y0, x1 - rTR, y0);
    pts.push([x1 - rTR * 0.3, y0 + rTR * 0.3], [x1, y0 + rTR]);
    edge(x1, y0 + rTR, x1, y1 - rBR);
    pts.push([x1 - rBR * 0.3, y1 - rBR * 0.3], [x1 - rBR, y1]);
    if (o.tail !== false && o.tailStyle === 'lightning') {
      // Bottom edge right-to-left, interrupted by the canonical tail.
      const tipX = o.tailTo ? o.tailTo[0] : null;
      const tipY = o.tailTo ? o.tailTo[1] : y1 + o.tailLength;
      let baseX = o.tailTo
        ? Math.max(x0 + rBL + o.tailWidth * 0.9, Math.min(x1 - rBR - o.tailWidth * 1.2, tipX + o.tailWidth * 1.9))
        : x0 + w * o.tailPosition;
      const mirror = tipX !== null && tipX > baseX + o.tailWidth ? -1 : 1;
      const sx = (o.tailWidth / 11) * mirror;
      const sy = Math.max(0.4, (tipY - y1) / 44);
      const tailPts = TAIL.map(([tx, ty]) => [baseX + tx * sx, y1 + ty * sy]);
      if (tipX !== null) { // land the sharp tip exactly on the speaker point
        const dx = tipX - tailPts[3][0];
        tailPts[2][0] += dx * 0.5; tailPts[3][0] = tipX; tailPts[4][0] += dx * 0.5;
      }
      edge(x1 - rBR, y1, tailPts[6][0], y1);
      // tail traversed right-to-left along the bottom edge
      pts.sharp = new Set();
      for (let i = 5; i >= 0; i--) { pts.sharp.add(pts.length); pts.push(tailPts[i]); }
      edge(tailPts[0][0], y1, x0 + rBL, y1);
    } else {
      edge(x1 - rBR, y1, x0 + rBL, y1);
    }
    pts.push([x0 + rBL * 0.3, y1 - rBL * 0.3], [x0, y1 - rBL]);
    edge(x0, y1 - rBL, x0, y0 + rTL);
    pts.push([x0 + rTL * 0.3, y0 + rTL * 0.3]);
    return pts;
  }

  // Smooth closed path through centreline points (quadratic midpoints).
  function phylactereSmooth(pts) {
    const n = pts.length;
    let d = `M${phyF((pts[0][0] + pts[n - 1][0]) / 2)} ${phyF((pts[0][1] + pts[n - 1][1]) / 2)}`;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      if (pts.sharp && (pts.sharp.has(i) || pts.sharp.has((i + 1) % n))) {
        d += ` L${phyF(p[0])} ${phyF(p[1])} L${phyF((p[0] + q[0]) / 2)} ${phyF((p[1] + q[1]) / 2)}`;
      } else {
        d += ` Q${phyF(p[0])} ${phyF(p[1])} ${phyF((p[0] + q[0]) / 2)} ${phyF((p[1] + q[1]) / 2)}`;
      }
    }
    return d + ' Z';
  }

  // Variable-ink outline: offset centreline by local normals, width varying
  // gradually (seeded, low frequency) around the nominal thickness.
  function phylactereInk(pts, o) {
    const rand = phyRng(o.seed + 7);
    const n = pts.length;
    const phase = rand() * 6.28, phase2 = rand() * 6.28;
    const widthAt = (t) => o.strokeWidth * (1 + o.strokeVariation *
      (Math.sin(t * 6.28 * 2 + phase) * 0.7 + Math.sin(t * 6.28 * 5 + phase2) * 0.3));
    const outer = [], inner = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      const hw = widthAt(i / n) / 2;
      outer.push([a[0] - dy * hw, a[1] + dx * hw], [b[0] - dy * hw, b[1] + dx * hw]);
      inner.push([a[0] + dy * hw, a[1] - dx * hw], [b[0] + dy * hw, b[1] - dx * hw]);
    }
    const poly = (arr) => arr.map((p, i) => `${i ? 'L' : 'M'}${phyF(p[0])} ${phyF(p[1])}`).join(' ') + ' Z';
    return poly(outer) + ' ' + poly(inner.reverse());
  }


  // Smooth closed path through centreline points (quadratic midpoints).
  function phylactereSmooth(pts) {
    const n = pts.length;
    let d = `M${phyF((pts[0][0] + pts[n - 1][0]) / 2)} ${phyF((pts[0][1] + pts[n - 1][1]) / 2)}`;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      if (pts.sharp && (pts.sharp.has(i) || pts.sharp.has((i + 1) % n))) {
        d += ` L${phyF(p[0])} ${phyF(p[1])} L${phyF((p[0] + q[0]) / 2)} ${phyF((p[1] + q[1]) / 2)}`;
      } else {
        d += ` Q${phyF(p[0])} ${phyF(p[1])} ${phyF((p[0] + q[0]) / 2)} ${phyF((p[1] + q[1]) / 2)}`;
      }
    }
    return d + ' Z';
  }

  // Variable-ink outline: offset centreline by local normals, width varying
  // gradually (seeded, low frequency) around the nominal thickness.
  function phylactereInk(pts, o) {
    const rand = phyRng(o.seed + 7);
    const n = pts.length;
    const phase = rand() * 6.28, phase2 = rand() * 6.28;
    const outer = [], inner = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      const t = i / n;
      const wdt = o.strokeWidth * (1 + o.strokeVariation *
        (Math.sin(t * 6.28 * 2 + phase) * 0.7 + Math.sin(t * 6.28 * 5 + phase2) * 0.3));
      const hw = wdt / 2;
      outer.push([p[0] - dy * hw, p[1] + dx * hw]);
      inner.push([p[0] + dy * hw, p[1] - dx * hw]);
    }
    const poly = (arr) => arr.map((p, i) => `${i ? 'L' : 'M'}${phyF(p[0])} ${phyF(p[1])}`).join(' ') + ' Z';
    return poly(outer) + ' ' + poly(inner.reverse());
  }


  // Smooth closed path through centreline points (quadratic midpoints).
  function phylactereSmooth(pts) {
    const n = pts.length;
    let d = `M${phyF((pts[0][0] + pts[n - 1][0]) / 2)} ${phyF((pts[0][1] + pts[n - 1][1]) / 2)}`;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      d += ` Q${phyF(p[0])} ${phyF(p[1])} ${phyF((p[0] + q[0]) / 2)} ${phyF((p[1] + q[1]) / 2)}`;
    }
    return d + ' Z';
  }

  // Variable-ink outline: offset centreline by local normals, width varying
  // gradually (seeded, low frequency) around the nominal thickness.
  function phylactereInk(pts, o) {
    const rand = phyRng(o.seed + 7);
    const n = pts.length;
    const phase = rand() * 6.28, phase2 = rand() * 6.28;
    const outer = [], inner = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      const t = i / n;
      const wdt = o.strokeWidth * (1 + o.strokeVariation *
        (Math.sin(t * 6.28 * 2 + phase) * 0.7 + Math.sin(t * 6.28 * 5 + phase2) * 0.3));
      const hw = wdt / 2;
      outer.push([p[0] - dy * hw, p[1] + dx * hw]);
      inner.push([p[0] + dy * hw, p[1] - dx * hw]);
    }
    const poly = (arr) => arr.map((p, i) => `${i ? 'L' : 'M'}${phyF(p[0])} ${phyF(p[1])}`).join(' ') + ' Z';
    return poly(outer) + ' ' + poly(inner.reverse());
  }


  // Closed outline path for a bubble centred at (cx, cy).
  // opts: DEFAULTS fields + cx, cy, tailTo:[x,y] (speaker point, optional),
  // tail:false to omit the tail.
  function phylacterePath(opts) {
    const o = Object.assign({}, PHYLACTERE, opts || {});
    const rand = rng(o.seed);
    const cx = o.cx || 0, cy = o.cy || 0;
    const w = o.width, h = o.height, r = o.cornerRadius;
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
    // Slightly asymmetric corners.
    const rTL = r * (0.85 + rand() * 0.4), rTR = r * (0.85 + rand() * 0.4);
    const rBR = r * (0.85 + rand() * 0.4), rBL = r * (0.85 + rand() * 0.4);
    let d = `M${f(x0 + rTL)} ${f(y0)}`;
    d += edge(rand, x0 + rTL, y0, x1 - rTR, y0, o.roughness);            // top
    d += ` Q${f(x1)} ${f(y0)} ${f(x1)} ${f(y0 + rTR)}`;                   // TR corner
    d += edge(rand, x1, y0 + rTR, x1, y1 - rBR, o.roughness);            // right
    d += ` Q${f(x1)} ${f(y1)} ${f(x1 - rBR)} ${f(y1)}`;                   // BR corner
    if (o.tail !== false && o.tailStyle === 'lightning') {
      // Bottom edge right-to-left, interrupted by the integrated lightning tail.
      const baseX = o.tailTo
        ? Math.max(x0 + rBL + o.tailWidth * 2.2, Math.min(x1 - rBR - o.tailWidth * 2.2, o.tailTo[0] + o.tailWidth * 2.4))
        : x0 + w * o.tailPosition;
      const tipX = o.tailTo ? o.tailTo[0] : baseX + o.tailLean;
      const tipY = o.tailTo ? o.tailTo[1] : y1 + o.tailLength;
      const tw = o.tailWidth;
      d += edge(rand, x1 - rBR, y1, baseX + tw / 2, y1, o.roughness);
      // Asymmetric lightning: long down stroke, small notch, sharp point, return.
      const midX = baseX + (tipX - baseX) * 0.55 - tw * 0.55;
      const midY = y1 + (tipY - y1) * 0.45;
      d += ` L${f(midX)} ${f(midY)}`;
      d += ` Q${f(midX - 1)} ${f(midY + 3)} ${f(midX + tw * 0.55)} ${f(midY + (tipY - y1) * 0.14)}`;
      d += ` L${f(tipX)} ${f(tipY)}`;
      d += ` L${f(baseX + tw * 0.9)} ${f(y1 + (tipY - y1) * 0.42)}`;
      d += ` Q${f(baseX + tw * 0.4)} ${f(y1 + 2)} ${f(baseX - tw / 2)} ${f(y1)}`;
      d += edge(rand, baseX - tw / 2, y1, x0 + rBL, y1, o.roughness);
    } else {
      d += edge(rand, x1 - rBR, y1, x0 + rBL, y1, o.roughness);          // bottom
    }
    d += ` Q${f(x0)} ${f(y1)} ${f(x0)} ${f(y1 - rBL)}`;                   // BL corner
    d += edge(rand, x0, y1 - rBL, x0, y0 + rTL, o.roughness);            // left
    d += ` Q${f(x0)} ${f(y0)} ${f(x0 + rTL)} ${f(y0)} Z`;                 // TL corner
    return d;
  }


  const COMPONENTS = {
    // Frank's ESP32 board, extracted once from the three K1000 scenes.
    // props: mood 'talk'|'happy'|'sleep', gaze [x,y], highlight 'chip'|'pins'|'antenna'|'usb'|null, alive (bend+bob)
    esp32: {
      size: [156, 272],
      draw(p, t) {
        const bend = p.alive === false ? 0 : 5 * Math.sin(t * 2.6);
        const dx = (y) => bend * (1 - (y / 130) ** 2);
        let b = path(`M-72 -130 Q0 ${-136 + bend} 72 -130 Q${78 + bend} 0 72 130 Q0 136 -72 130 Q${-78 + bend} 0 -72 -130Z`, (lc() ? '#455a64' : 'url(#pcb)'), lc() ? INK : '#101820', lc() ? 5 : 3);
        for (let i = 0; i < 9; i++) { const y = -114 + i * 27; for (const x of [-60, 60]) b += circle(x + dx(y), y, 8, '#f2c14e', lc() ? `stroke="${INK}" stroke-width="2"` : '') + circle(x + dx(y), y, 4, '#14202a'); }
        for (let i = 0; i < 6; i++) { const y = -85 + i * 26; b += group(path(`M-49 ${y} h9 l8 8 h8 M49 ${y} h-9 l-8 8 h-8`, 'none', '#607b70', 1.2), `translate(${dx(y)} 0)`); }
        b += group(rect(-33, -12, 66, 24, '#e4572e', 3, lc() ? `stroke="${INK}" stroke-width="3"` : '') + path('M-26 -6 h10 v12 h10 v-12 h10 v12 h10 v-12 h10', 'none', '#f8dca4', 2.5), `translate(${dx(-112)} -112)`);
        for (let i = 0; i < 9; i++) for (const x of [-49, 43]) b += rect(x + dx(-54 + i * 10), -54 + i * 10, 6, 4, '#aeb8bf', 1);
        b += group(rect(-43, -45, 86, 94, '#080f17', 6, lc() ? `stroke="${INK}" stroke-width="4"` : 'stroke="#71808b"') + rect(-36, -37, 72, 65, '#182632', 5), `translate(${dx(-15)} -15)`);
        const bl = p.mood === 'sleep' ? 0.08 : blink(t);
        const [gx, gy] = p.gaze || [0, 0];
        b += group(rect(-30, -20 * bl, 24, 40 * bl, '#b9f27d', Math.min(9, 20 * bl), lc() ? `stroke="${INK}" stroke-width="2.5"` : '') + rect(5, -23 * bl, 24, 46 * bl, '#b9f27d', Math.min(9, 23 * bl), lc() ? `stroke="${INK}" stroke-width="2.5"` : ''), `translate(${dx(-15) + gx} ${-15 + gy})`);
        const mouth = p.mood === 'happy' || p.mood === 'sleep'
          ? path('M-10 28 Q0 40 10 28', 'none', '#c5ff9b', 3)
          : ellipse(0, 29, 5 + 2 * Math.sin(t * 11), 1.5 + 3 * Math.abs(Math.sin(t * 14) * Math.sin(t * 5)), '#c5ff9b');
        b += group(mouth, `translate(${dx(-15)} -15)`);
        for (const x of [-27, 27]) b += rect(x - 12 + dx(63), 51, 24, 24, metal(), 3, lc() ? `stroke="${INK}" stroke-width="3"` : '') + circle(x + dx(63), 63, 7, '#202a33');
        b += circle(dx(63), 63, 3, '#a3e635');
        b += rect(-29 + dx(111), 94, 58, 38, metal(), 5, lc() ? `stroke="${INK}" stroke-width="3.5"` : '') + rect(-23 + dx(111), 120, 46, 9, '#111820', 4);
        if (p.highlight) {
          const a = 0.65 + 0.35 * Math.sin(t * 4) ** 2;
          const ring = (x, y, w, h, r) => rect(x, y, w, h, 'none', r, `stroke="${lc() ? '#d84315' : '#a3e635'}" stroke-width="${lc() ? 5 : 3}" opacity="${a}"`);
          if (p.highlight === 'chip') b += ring(-47 + dx(-15), -64, 94, 102, 9);
          if (p.highlight === 'antenna') b += ring(-37 + dx(-112), -128, 74, 32, 5);
          if (p.highlight === 'usb') b += ring(-33 + dx(111), 90, 66, 46, 7);
          if (p.highlight === 'pins') for (const x of [-60, 60]) for (let i = 0; i < 9; i++) { const y = -114 + i * 27; b += circle(x + dx(y), y, 10.5, 'none', `stroke="${lc() ? '#d84315' : '#a3e635'}" stroke-width="${lc() ? 4 : 2.5}" opacity="${a}"`); }
        }
        return b;
      },
    },

    // 16x16 LED matrix. props: pattern 'heart'|'rainbow'|'smile'|'off', progress 0..1 (reveal), color
    matrix16: {
      size: [312, 312],
      draw(p, t) {
        const pattern = p.pattern || 'heart';
        const progress = p.progress === undefined ? 1 : p.progress;
        let out = rect(-156, -156, 312, 312, '#263238', 8, lc() ? `stroke="${INK}" stroke-width="5"` : 'stroke="#52656a" stroke-width="3"');
        for (let row = 0; row < 16; row++) for (let col = 0; col < 16; col++) {
          const x = -149 + col * 18.6, y = -149 + row * 18.6;
          let on = false;
          if (pattern === 'heart') { const a = (col - 7.5) / 6.1, z = (8.5 - row) / 6.1; on = (a * a + z * z - 1) ** 3 - a * a * z * z * z < 0; }
          else if (pattern === 'smile') { const d = Math.hypot(col - 7.5, row - 7.5); on = (d > 6 && d < 7.4) || (Math.hypot(col - 5, row - 6) < 1.2) || (Math.hypot(col - 10, row - 6) < 1.2) || (row === 10 && col > 4 && col < 11); }
          else if (pattern === 'rainbow') on = true;
          on = on && col < 16 * progress;
          const color = !on ? (lc() ? '#eceff1' : '#777d78') : pattern === 'rainbow' ? rainbow((col * 24 + row * 5 + t * 40) % 360) : (p.color || '#ff2929');
          out += rect(x, y, 18.6, 18.6, lc() ? '#fff8e1' : '#c7c4b5', 0)
            + (on ? rect(x, y, 18.6, 18.6, color, 0, lc() ? `stroke="${INK}" stroke-width="1"` : '')
                  : circle(x + 7.5, y + 7.5, 5, color));
          if (on && pattern !== 'rainbow' && !lc()) out += circle(x + 7.5, y + 7.5, 12, 'url(#glow)', 'opacity="0.5"');
        }
        return out;
      },
    },




    // HC-SR04 ultrasonic sensor. props: ping 0..1 (sound arcs), label
    hcsr04: {
      size: [240, 150],
      draw(p, t) {
        let out = rect(-118, -58, 236, 116, lc() ? '#1e88e5' : '#1565c0', 10, lc() ? `stroke="${INK}" stroke-width="5"` : 'stroke="#0d3c73" stroke-width="3"');
        for (const x of [-62, 62]) {
          out += circle(x, -8, 44, metal(), lc() ? `stroke="${INK}" stroke-width="4.5"` : 'stroke="#546e7a" stroke-width="3"');
          out += circle(x, -8, 30, '#455a64', lc() ? `stroke="${INK}" stroke-width="3"` : '');
          out += circle(x, -8, 18, '#263238');
          out += ellipse(x - 12, -26, 12, 7, '#ffffff', 'opacity="0.5"');
        }
        out += rect(-14, -34, 28, 20, '#90a4ae', 3);
        for (let i = 0; i < 4; i++) out += rect(-33 + i * 18, 58, 7, 26, '#f2c14e', 2, lc() ? `stroke="${INK}" stroke-width="2"` : '');
        out += text(0, 48, p.label || 'HC-SR04', 13, '#e3f2fd');
        const ping = p.ping === undefined ? 0 : p.ping;
        if (ping > 0) for (let i = 1; i <= 3; i++) {
          const r = 30 + i * 34 * ping;
          out += path(`M${-r * 0.7} ${-70 - r * 0.7} A${r} ${r} 0 0 1 ${r * 0.7} ${-70 - r * 0.7}`, 'none', lc() ? '#1565c0' : '#4fc3f7', lc() ? 7 : 6, `opacity="${ping * (1 - i / 4)}"`);
        }
        return out;
      },
    },




    // AA battery. props: label
    battery: {
      size: [76, 200],
      draw(p) {
        let out = rect(-16, -100, 32, 16, metal(), 3, lc() ? `stroke="${INK}" stroke-width="3"` : '');
        out += rect(-36, -86, 72, 182, '#37474f', 12, lc() ? `stroke="${INK}" stroke-width="5"` : 'stroke="#101820" stroke-width="3"');
        out += rect(-36, -86, 72, 62, '#ffb300', 12, lc() ? `stroke="${INK}" stroke-width="3.5"` : '');
        out += text(0, -38, '+', 34, '#263238');
        out += text(0, 38, p.label || 'AA', 30, '#eceff1');
        out += text(0, 78, '1.5V', 20, '#90a4ae');
        return out;
      },
    },

    // Pointing glove; index tip at local (0,0). props: flip
    glove: {
      size: [260, 125],
      draw(p) {
        const flip = p.flip ? 1 : -1;
        return `<g transform="scale(${flip} 1) scale(0.18571) translate(-763 -549)"><path fill="#fffaf1" fill-rule="evenodd" d="M1449.0,269.0C1447.8,265.8 1443.5,259.0 1442.0,257.0C1440.5,255.0 1436.7,251.0 1434.0,249.0C1431.3,247.0 1419.6,239.1 1415.0,237.0C1410.4,234.9 1391.7,229.1 1388.0,228.0C1384.3,226.9 1381.1,226.3 1378.0,226.0C1374.9,225.7 1359.2,225.2 1357.0,225.0C1354.8,224.8 1356.2,224.0 1356.0,224.0C1355.8,224.0 1355.2,225.0 1355.0,225.0C1354.8,225.0 1356.7,224.1 1354.0,224.0C1351.3,223.9 1330.7,223.9 1328.0,224.0C1325.3,224.1 1328.2,224.9 1327.0,225.0C1325.8,225.1 1317.2,224.9 1316.0,225.0C1314.8,225.1 1315.8,225.9 1315.0,226.0C1314.2,226.1 1308.8,225.9 1308.0,226.0C1307.2,226.1 1307.2,227.0 1307.0,227.0C1306.8,227.0 1306.2,226.0 1306.0,226.0C1305.8,226.0 1307.8,226.7 1305.0,227.0C1302.2,227.3 1280.8,228.7 1278.0,229.0C1275.2,229.3 1288.7,230.0 1277.0,230.0C1265.3,230.0 1172.7,229.0 1161.0,229.0C1149.3,229.0 1161.7,229.9 1160.0,230.0C1158.3,230.1 1145.7,229.9 1144.0,230.0C1142.3,230.1 1145.4,230.9 1143.0,231.0C1140.6,231.1 1123.7,230.8 1120.0,231.0C1116.3,231.2 1114.2,232.7 1106.0,233.0C1097.8,233.3 1044.9,234.0 1038.0,234.0C1031.1,234.0 1038.6,233.1 1037.0,233.0C1035.4,232.9 1023.6,233.1 1022.0,233.0C1020.4,232.9 1021.2,232.0 1021.0,232.0C1020.8,232.0 1020.2,233.0 1020.0,233.0C1019.8,233.0 1020.6,232.1 1019.0,232.0C1017.4,231.9 1006.7,232.2 1004.0,232.0C1001.3,231.8 996.0,230.3 992.0,230.0C988.0,229.7 967.7,229.3 964.0,229.0C960.3,228.7 958.2,227.2 955.0,227.0C951.8,226.8 934.4,227.1 932.0,227.0C929.6,226.9 932.7,226.2 931.0,226.0C929.3,225.8 917.2,225.3 915.0,225.0C912.8,224.7 911.4,223.3 909.0,223.0C906.6,222.7 892.9,222.2 891.0,222.0C889.1,221.8 891.7,221.1 890.0,221.0C888.3,220.9 875.7,221.1 874.0,221.0C872.3,220.9 875.4,220.1 873.0,220.0C870.6,219.9 852.4,219.9 850.0,220.0C847.6,220.1 850.5,220.9 849.0,221.0C847.5,221.1 837.2,220.8 835.0,221.0C832.8,221.2 827.9,222.9 827.0,223.0C826.1,223.1 831.4,221.1 826.0,222.0C820.6,222.9 781.0,230.1 773.0,232.0C765.0,233.9 751.1,239.1 746.0,241.0C740.9,242.9 727.7,248.4 722.0,251.0C716.3,253.6 696.7,262.8 689.0,267.0C681.3,271.2 652.7,288.0 645.0,293.0C637.3,298.0 619.7,310.7 612.0,317.0C604.3,323.3 576.2,348.3 568.0,356.0C559.8,363.7 535.9,387.7 530.0,394.0C524.1,400.3 513.2,413.4 509.0,419.0C504.8,424.6 491.0,446.3 488.0,450.0C485.0,453.7 482.5,454.8 479.0,456.0C475.5,457.2 455.8,461.6 453.0,462.0C450.2,462.4 451.2,460.6 451.0,460.0C450.8,459.4 451.3,457.3 451.0,456.0C450.7,454.7 448.8,448.9 448.0,447.0C447.2,445.1 444.0,438.6 443.0,437.0C442.0,435.4 439.2,432.0 438.0,431.0C436.8,430.0 432.9,427.5 431.0,427.0C429.1,426.5 420.3,426.0 419.0,426.0C417.7,426.0 420.6,426.8 418.0,427.0C415.4,427.2 397.9,427.5 393.0,428.0C388.1,428.5 372.4,431.6 369.0,432.0C365.6,432.4 360.5,432.9 359.0,432.0C357.5,431.1 355.0,424.4 354.0,423.0C353.0,421.6 350.1,418.7 349.0,418.0C347.9,417.3 345.9,416.0 343.0,416.0C340.1,416.0 326.3,417.0 320.0,418.0C313.7,419.0 285.5,425.1 280.0,426.0C274.5,426.9 268.2,426.6 265.0,427.0C261.8,427.4 255.5,429.6 248.0,430.0C240.5,430.4 195.9,431.0 190.0,431.0C184.1,431.0 190.5,430.1 189.0,430.0C187.5,429.9 176.5,430.1 175.0,430.0C173.5,429.9 176.2,429.1 174.0,429.0C171.8,428.9 156.6,427.0 153.0,429.0C149.4,431.0 139.6,446.7 138.0,449.0C136.4,451.3 137.8,450.9 137.0,452.0C136.2,453.1 133.5,454.5 130.0,460.0C126.5,465.5 105.0,501.5 102.0,507.0C99.0,512.5 100.6,513.6 100.0,515.0C99.4,516.4 96.4,520.1 96.0,521.0C95.6,521.9 96.6,522.5 96.0,524.0C95.4,525.5 90.7,534.2 90.0,536.0C89.3,537.8 89.3,541.2 89.0,542.0C88.7,542.8 87.2,543.5 87.0,544.0C86.8,544.5 87.3,546.1 87.0,547.0C86.7,547.9 85.0,549.3 84.0,553.0C83.0,556.7 77.6,580.7 77.0,584.0C76.4,587.3 78.1,585.4 78.0,586.0C77.9,586.6 76.2,588.9 76.0,590.0C75.8,591.1 76.2,595.5 76.0,597.0C75.8,598.5 74.2,603.5 74.0,605.0C73.8,606.5 73.8,611.1 74.0,612.0C74.2,612.9 76.0,612.4 76.0,614.0C76.0,615.6 74.3,623.6 74.0,628.0C73.7,632.4 73.3,654.0 73.0,658.0C72.7,662.0 71.1,666.8 71.0,668.0C70.9,669.2 72.0,667.0 72.0,670.0C72.0,673.0 70.9,693.8 71.0,698.0C71.1,702.2 72.7,706.1 73.0,712.0C73.3,717.9 73.3,748.4 74.0,757.0C74.7,765.6 79.1,793.0 80.0,798.0C80.9,803.0 82.7,805.5 83.0,807.0C83.3,808.5 82.7,811.8 83.0,813.0C83.3,814.2 85.5,817.3 86.0,819.0C86.5,820.7 87.6,828.7 88.0,830.0C88.4,831.3 89.6,831.0 90.0,832.0C90.4,833.0 91.6,839.0 92.0,840.0C92.4,841.0 92.8,839.1 94.0,842.0C95.2,844.9 102.5,866.2 104.0,869.0C105.5,871.8 105.6,870.5 109.0,870.0C112.4,869.5 133.3,864.7 138.0,864.0C142.7,863.3 153.5,863.3 156.0,863.0C158.5,862.7 160.2,861.2 163.0,861.0C165.8,860.8 179.0,860.5 184.0,861.0C189.0,861.5 206.4,864.4 213.0,866.0C219.6,867.6 245.4,875.9 250.0,877.0C254.6,878.1 257.4,877.4 259.0,877.0C260.6,876.6 264.3,874.8 266.0,873.0C267.7,871.2 274.1,861.9 276.0,859.0C277.9,856.1 284.1,845.7 285.0,844.0C285.9,842.3 284.6,842.5 285.0,842.0C285.4,841.5 286.3,839.2 289.0,839.0C291.7,838.8 307.8,839.5 312.0,840.0C316.2,840.5 328.9,843.7 331.0,844.0C333.1,844.3 331.3,842.8 333.0,843.0C334.7,843.2 343.7,845.7 348.0,846.0C352.3,846.3 373.1,846.1 376.0,846.0C378.9,845.9 376.7,845.0 377.0,845.0C377.3,845.0 378.0,846.5 379.0,846.0C380.0,845.5 385.2,842.2 387.0,840.0C388.8,837.8 394.6,828.5 397.0,824.0C399.4,819.5 408.9,800.0 411.0,795.0C413.1,790.0 416.6,777.6 418.0,774.0C419.4,770.4 424.1,761.3 425.0,759.0C425.9,756.7 426.4,752.3 427.0,751.0C427.6,749.7 427.1,747.2 431.0,746.0C434.9,744.8 459.7,740.0 466.0,739.0C472.3,738.0 491.1,736.4 494.0,736.0C496.9,735.6 493.6,735.2 495.0,735.0C496.4,734.8 506.3,733.9 508.0,734.0C509.7,734.1 511.5,735.6 512.0,736.0C512.5,736.4 509.8,735.4 513.0,738.0C516.2,740.6 539.4,758.7 544.0,762.0C548.6,765.3 555.5,769.4 559.0,771.0C562.5,772.6 573.9,776.6 579.0,778.0C584.1,779.4 602.1,784.4 610.0,785.0C617.9,785.6 652.6,784.3 658.0,784.0C663.4,783.7 662.7,782.2 664.0,782.0C665.3,781.8 667.2,782.8 671.0,782.0C674.8,781.2 698.3,774.8 702.0,774.0C705.7,773.2 706.8,773.8 708.0,774.0C709.2,774.2 711.1,775.8 714.0,776.0C716.9,776.2 733.2,776.3 737.0,776.0C740.8,775.7 749.0,773.9 752.0,773.0C755.0,772.1 765.0,767.6 767.0,767.0C769.0,766.4 769.3,766.2 772.0,767.0C774.7,767.8 790.1,773.9 794.0,775.0C797.9,776.1 808.9,777.5 811.0,778.0C813.1,778.5 813.7,779.8 815.0,780.0C816.3,780.2 823.0,779.9 824.0,780.0C825.0,780.1 821.5,781.0 825.0,781.0C828.5,781.0 854.9,780.2 859.0,780.0C863.1,779.8 863.5,779.7 866.0,779.0C868.5,778.3 880.4,774.8 884.0,773.0C887.6,771.2 899.3,763.2 902.0,761.0C904.7,758.8 908.8,754.1 911.0,751.0C913.2,747.9 922.2,733.4 924.0,730.0C925.8,726.6 928.3,719.5 929.0,717.0C929.7,714.5 930.6,706.6 931.0,705.0C931.4,703.4 932.8,702.2 933.0,701.0C933.2,699.8 932.7,694.1 933.0,693.0C933.3,691.9 933.9,690.6 936.0,690.0C938.1,689.4 949.7,688.3 954.0,687.0C958.3,685.7 975.9,678.4 979.0,677.0C982.1,675.6 983.3,674.5 985.0,673.0C986.7,671.5 994.3,663.9 996.0,662.0C997.7,660.1 1000.1,657.0 1002.0,654.0C1003.9,651.0 1013.1,635.9 1015.0,632.0C1016.9,628.1 1020.3,620.2 1021.0,615.0C1021.7,609.8 1022.2,584.5 1022.0,580.0C1021.8,575.5 1019.3,571.5 1019.0,570.0C1018.7,568.5 1016.9,566.6 1019.0,565.0C1021.1,563.4 1036.1,556.4 1040.0,554.0C1043.9,551.6 1054.5,544.2 1058.0,541.0C1061.5,537.8 1072.4,525.7 1075.0,522.0C1077.6,518.3 1082.8,507.2 1084.0,504.0C1085.2,500.8 1086.7,493.7 1087.0,490.0C1087.3,486.3 1087.5,471.3 1087.0,467.0C1086.5,462.7 1083.3,450.5 1082.0,447.0C1080.7,443.5 1075.8,434.9 1074.0,432.0C1072.2,429.1 1068.0,422.4 1064.0,418.0C1060.0,413.6 1036.6,391.3 1034.0,388.0C1031.4,384.7 1036.2,385.3 1038.0,385.0C1039.8,384.7 1050.5,385.1 1052.0,385.0C1053.5,384.9 1039.6,384.3 1053.0,384.0C1066.4,383.7 1172.6,382.3 1186.0,382.0C1199.4,381.7 1183.2,381.2 1187.0,381.0C1190.8,380.8 1220.2,380.2 1224.0,380.0C1227.8,379.8 1224.7,379.0 1225.0,379.0C1225.3,379.0 1225.2,380.0 1227.0,380.0C1228.8,380.0 1239.4,378.7 1243.0,379.0C1246.6,379.3 1258.2,382.4 1263.0,383.0C1267.8,383.6 1288.1,384.7 1291.0,385.0C1293.9,385.3 1287.4,385.9 1292.0,386.0C1296.6,386.1 1332.4,386.1 1337.0,386.0C1341.6,385.9 1336.0,385.2 1338.0,385.0C1340.0,384.8 1352.9,384.6 1357.0,384.0C1361.1,383.4 1375.2,380.1 1379.0,379.0C1382.8,377.9 1390.9,375.0 1395.0,373.0C1399.1,371.0 1415.7,362.1 1420.0,359.0C1424.3,355.9 1435.7,344.4 1438.0,342.0C1440.3,339.6 1441.7,337.3 1443.0,335.0C1444.3,332.7 1449.9,321.9 1451.0,319.0C1452.1,316.1 1453.7,309.0 1454.0,306.0C1454.3,303.0 1454.5,292.7 1454.0,289.0C1453.5,285.3 1450.2,272.2 1449.0,269.0Z"/>
<path fill="#ffc18d" fill-rule="evenodd" d="M459.0,671.0C459.5,671.4 463.0,671.9 458.0,674.0C453.0,676.1 414.3,690.3 409.0,692.0C403.7,693.7 405.4,691.3 405.0,691.0C404.6,690.7 404.8,689.4 405.0,689.0C405.2,688.6 405.4,687.9 407.0,687.0C408.6,686.1 419.3,680.7 421.0,680.0C422.7,679.3 422.3,680.6 424.0,680.0C425.7,679.4 436.2,674.6 438.0,674.0C439.8,673.4 440.5,674.4 442.0,674.0C443.5,673.6 451.3,670.3 453.0,670.0C454.7,669.7 458.5,670.6 459.0,671.0Z M704.0,631.0C702.7,634.1 697.7,649.7 697.0,653.0C696.3,656.3 696.9,662.8 697.0,664.0C697.1,665.2 697.9,664.1 698.0,665.0C698.1,665.9 697.3,670.5 698.0,673.0C698.7,675.5 703.4,687.1 705.0,690.0C706.6,692.9 711.8,699.5 714.0,702.0C716.2,704.5 724.0,712.4 727.0,715.0C730.0,717.6 739.2,724.9 744.0,728.0C748.8,731.1 770.7,743.7 775.0,746.0C779.3,748.3 783.1,749.7 787.0,751.0C790.9,752.3 809.5,757.9 814.0,759.0C818.5,760.1 828.1,761.8 832.0,762.0C835.9,762.2 849.3,761.5 853.0,761.0C856.7,760.5 866.3,758.0 869.0,757.0C871.7,756.0 877.5,752.9 880.0,751.0C882.5,749.1 891.5,741.0 894.0,738.0C896.5,735.0 903.4,724.4 905.0,721.0C906.6,717.6 909.5,706.8 910.0,704.0C910.5,701.2 910.2,694.4 910.0,693.0C909.8,691.6 909.0,690.5 908.0,690.0C907.0,689.5 903.6,688.5 900.0,688.0C896.4,687.5 878.5,686.1 872.0,685.0C865.5,683.9 841.1,678.7 835.0,677.0C828.9,675.3 816.1,670.4 811.0,668.0C805.9,665.6 786.9,654.5 784.0,653.0C781.1,651.5 782.8,652.4 782.0,653.0C781.2,653.6 777.6,657.1 776.0,659.0C774.4,660.9 767.9,669.0 766.0,672.0C764.1,675.0 758.4,686.0 757.0,689.0C755.6,692.0 752.5,700.4 752.0,702.0C751.5,703.6 752.3,704.6 752.0,705.0C751.7,705.4 749.5,706.1 749.0,706.0C748.5,705.9 747.2,705.2 747.0,704.0C746.8,702.8 746.6,696.3 747.0,694.0C747.4,691.7 750.1,683.3 751.0,681.0C751.9,678.7 754.9,672.8 756.0,671.0C757.1,669.2 759.9,665.2 762.0,663.0C764.1,660.8 777.5,651.8 777.0,649.0C776.5,646.2 760.6,637.9 757.0,635.0C753.4,632.1 743.6,622.9 741.0,620.0C738.4,617.1 732.9,607.0 731.0,606.0C729.1,605.0 724.1,608.4 722.0,610.0C719.9,611.6 711.8,619.9 710.0,622.0C708.2,624.1 705.3,627.9 704.0,631.0Z M496.0,566.0C496.3,566.4 497.4,567.6 497.0,570.0C496.6,572.4 492.8,585.8 492.0,590.0C491.2,594.2 489.6,609.7 489.0,612.0C488.4,614.3 486.5,613.4 486.0,613.0C485.5,612.6 484.0,610.6 484.0,608.0C484.0,605.4 485.2,591.0 486.0,587.0C486.8,583.0 491.2,570.1 492.0,568.0C492.8,565.9 493.6,566.2 494.0,566.0C494.4,565.8 495.7,565.6 496.0,566.0Z M516.0,552.0C516.4,552.3 517.2,554.9 517.0,556.0C516.8,557.1 514.8,560.3 514.0,563.0C513.2,565.7 509.8,579.2 509.0,583.0C508.2,586.8 506.4,597.0 506.0,601.0C505.6,605.0 505.4,620.7 505.0,623.0C504.6,625.3 502.6,624.9 502.0,624.0C501.4,623.1 499.3,615.9 499.0,614.0C498.7,612.1 498.9,606.0 499.0,605.0C499.1,604.0 500.0,604.5 500.0,604.0C500.0,603.5 498.9,601.7 499.0,600.0C499.1,598.3 499.9,591.1 501.0,587.0C502.1,582.9 508.8,562.4 510.0,559.0C511.2,555.6 512.4,553.7 513.0,553.0C513.6,552.3 515.6,551.7 516.0,552.0Z M738.0,555.0C737.5,556.9 736.2,563.1 736.0,565.0C735.8,566.9 735.6,571.5 736.0,574.0C736.4,576.5 738.7,586.8 740.0,590.0C741.3,593.2 746.9,603.1 749.0,606.0C751.1,608.9 757.6,616.0 761.0,619.0C764.4,622.0 778.9,633.2 783.0,636.0C787.1,638.8 798.1,645.0 802.0,647.0C805.9,649.0 816.9,654.2 822.0,656.0C827.1,657.8 848.9,664.0 853.0,665.0C857.1,666.0 860.9,665.6 863.0,666.0C865.1,666.4 872.2,668.7 874.0,669.0C875.8,669.3 879.7,668.8 881.0,669.0C882.3,669.2 885.3,670.8 887.0,671.0C888.7,671.2 896.0,670.8 898.0,671.0C900.0,671.2 903.4,672.9 907.0,673.0C910.6,673.1 929.1,672.6 934.0,672.0C938.9,671.4 952.4,668.3 956.0,667.0C959.6,665.7 967.3,661.1 970.0,659.0C972.7,656.9 980.7,648.8 983.0,646.0C985.3,643.2 991.2,634.8 993.0,631.0C994.8,627.2 1000.1,612.3 1001.0,608.0C1001.9,603.7 1002.3,591.4 1002.0,588.0C1001.7,584.6 999.1,575.4 998.0,574.0C996.9,572.6 992.3,573.8 991.0,574.0C989.7,574.2 986.6,575.8 985.0,576.0C983.4,576.2 976.1,575.9 975.0,576.0C973.9,576.1 977.7,576.9 974.0,577.0C970.3,577.1 941.7,577.1 938.0,577.0C934.3,576.9 937.8,575.6 937.0,576.0C936.2,576.4 932.3,579.8 930.0,581.0C927.7,582.2 917.5,586.9 914.0,588.0C910.5,589.1 899.1,591.6 895.0,592.0C890.9,592.4 876.6,592.3 873.0,592.0C869.4,591.7 861.8,589.8 859.0,589.0C856.2,588.2 847.7,585.2 845.0,584.0C842.3,582.8 835.0,579.0 832.0,577.0C829.0,575.0 816.9,565.3 815.0,564.0C813.1,562.7 814.0,563.0 813.0,564.0C812.0,565.0 806.4,571.8 805.0,574.0C803.6,576.2 800.4,582.0 799.0,586.0C797.6,590.0 792.2,611.1 791.0,614.0C789.8,616.9 787.5,615.0 787.0,615.0C786.5,615.0 786.1,615.6 786.0,614.0C785.9,612.4 785.8,600.9 786.0,599.0C786.2,597.1 787.7,596.1 788.0,595.0C788.3,593.9 788.2,590.2 789.0,588.0C789.8,585.8 794.6,575.5 796.0,573.0C797.4,570.5 801.8,564.4 803.0,563.0C804.2,561.6 807.5,559.6 808.0,559.0C808.5,558.4 809.1,558.4 808.0,557.0C806.9,555.6 798.9,547.4 797.0,545.0C795.1,542.6 790.7,536.1 789.0,533.0C787.3,529.9 781.6,516.0 780.0,514.0C778.4,512.0 775.0,512.4 773.0,513.0C771.0,513.6 762.4,518.1 760.0,520.0C757.6,521.9 750.9,529.4 749.0,532.0C747.1,534.6 742.1,543.7 741.0,546.0C739.9,548.3 738.5,553.1 738.0,555.0Z M683.0,458.0C683.0,457.2 684.0,455.3 686.0,457.0C688.0,458.7 700.1,472.4 703.0,475.0C705.9,477.6 713.7,481.9 715.0,483.0C716.3,484.1 716.3,485.6 716.0,486.0C715.7,486.4 713.5,487.5 712.0,487.0C710.5,486.5 703.6,483.2 701.0,481.0C698.4,478.8 687.8,467.3 686.0,465.0C684.2,462.7 683.0,458.8 683.0,458.0Z M824.0,456.0C824.3,456.3 826.7,456.5 825.0,459.0C823.3,461.5 809.1,478.5 807.0,481.0C804.9,483.5 804.5,483.7 804.0,484.0C803.5,484.3 802.3,484.5 802.0,484.0C801.7,483.5 800.6,480.3 801.0,479.0C801.4,477.7 804.7,472.7 806.0,471.0C807.3,469.3 812.4,463.5 814.0,462.0C815.6,460.5 821.0,456.6 822.0,456.0C823.0,455.4 823.7,455.7 824.0,456.0Z M1004.0,390.0C1001.7,389.3 993.6,388.9 991.0,389.0C988.4,389.1 980.7,390.3 978.0,391.0C975.3,391.7 967.3,394.4 964.0,396.0C960.7,397.6 948.5,405.2 945.0,407.0C941.5,408.8 930.2,411.6 929.0,414.0C927.8,416.4 932.3,429.0 933.0,431.0C933.7,433.0 935.3,433.7 936.0,434.0C936.7,434.3 938.2,434.5 940.0,434.0C941.8,433.5 951.1,429.8 954.0,429.0C956.9,428.2 966.2,426.4 969.0,426.0C971.8,425.6 979.6,424.8 982.0,425.0C984.4,425.2 992.0,427.4 993.0,428.0C994.0,428.6 993.6,430.4 992.0,431.0C990.4,431.6 978.8,433.5 977.0,434.0C975.2,434.5 975.3,435.6 974.0,436.0C972.7,436.4 967.5,436.9 964.0,438.0C960.5,439.1 941.5,445.5 939.0,447.0C936.5,448.5 938.8,451.7 939.0,453.0C939.2,454.3 940.3,458.2 941.0,460.0C941.7,461.8 944.6,467.2 946.0,471.0C947.4,474.8 953.7,493.0 955.0,498.0C956.3,503.0 958.6,517.5 959.0,521.0C959.4,524.5 959.2,530.6 959.0,533.0C958.8,535.4 957.4,543.2 957.0,545.0C956.6,546.8 955.9,549.2 955.0,551.0C954.1,552.8 947.8,561.8 948.0,563.0C948.2,564.2 953.7,563.5 957.0,563.0C960.3,562.5 977.6,558.9 981.0,558.0C984.4,557.1 989.3,554.5 991.0,554.0C992.7,553.5 994.6,554.3 998.0,553.0C1001.4,551.7 1021.3,542.8 1025.0,541.0C1028.7,539.2 1032.7,536.8 1035.0,535.0C1037.3,533.2 1045.8,525.4 1048.0,523.0C1050.2,520.6 1055.3,514.0 1057.0,511.0C1058.7,508.0 1064.0,496.2 1065.0,493.0C1066.0,489.8 1067.0,482.1 1067.0,479.0C1067.0,475.9 1065.4,463.9 1065.0,462.0C1064.6,460.1 1063.4,461.0 1063.0,460.0C1062.6,459.0 1062.1,454.5 1061.0,452.0C1059.9,449.5 1054.1,438.2 1052.0,435.0C1049.9,431.8 1042.6,422.9 1040.0,420.0C1037.4,417.1 1028.6,408.4 1026.0,406.0C1023.4,403.6 1016.2,397.6 1014.0,396.0C1011.8,394.4 1006.3,390.7 1004.0,390.0Z M1146.0,276.0C1146.3,276.3 1147.9,276.6 1147.0,279.0C1146.1,281.4 1138.7,295.6 1137.0,300.0C1135.3,304.4 1130.7,320.3 1130.0,323.0C1129.3,325.7 1130.2,326.4 1130.0,327.0C1129.8,327.6 1128.5,328.8 1128.0,329.0C1127.5,329.2 1125.4,329.1 1125.0,329.0C1124.6,328.9 1124.1,329.2 1124.0,328.0C1123.9,326.8 1123.6,319.5 1124.0,317.0C1124.4,314.5 1126.9,305.9 1128.0,303.0C1129.1,300.1 1133.4,290.7 1135.0,288.0C1136.6,285.3 1142.9,277.2 1144.0,276.0C1145.1,274.8 1145.7,275.7 1146.0,276.0Z M1127.0,266.0C1127.5,266.2 1128.6,267.4 1128.0,269.0C1127.4,270.6 1122.4,278.7 1121.0,282.0C1119.6,285.3 1115.1,297.8 1114.0,302.0C1112.9,306.2 1110.6,321.6 1110.0,324.0C1109.4,326.4 1108.4,325.8 1108.0,326.0C1107.6,326.2 1106.4,327.2 1106.0,326.0C1105.6,324.8 1103.9,316.7 1104.0,314.0C1104.1,311.3 1106.3,301.7 1107.0,299.0C1107.7,296.3 1110.1,289.2 1111.0,287.0C1111.9,284.8 1114.8,279.0 1116.0,277.0C1117.2,275.0 1121.9,268.1 1123.0,267.0C1124.1,265.9 1126.5,265.8 1127.0,266.0Z M1369.0,263.0C1369.0,263.4 1370.5,265.3 1368.0,266.0C1365.5,266.7 1348.6,268.8 1344.0,270.0C1339.4,271.2 1326.7,275.8 1322.0,278.0C1317.3,280.2 1301.0,289.3 1297.0,292.0C1293.0,294.7 1283.8,303.8 1282.0,305.0C1280.2,306.2 1279.2,304.5 1279.0,304.0C1278.8,303.5 1279.0,301.4 1280.0,300.0C1281.0,298.6 1286.6,292.1 1289.0,290.0C1291.4,287.9 1301.4,280.7 1304.0,279.0C1306.6,277.3 1312.1,274.3 1315.0,273.0C1317.9,271.7 1329.2,267.1 1333.0,266.0C1336.8,264.9 1349.5,262.4 1353.0,262.0C1356.5,261.6 1366.4,261.9 1368.0,262.0C1369.6,262.1 1369.0,262.6 1369.0,263.0Z M1324.0,256.0C1324.4,256.4 1324.5,258.1 1323.0,259.0C1321.5,259.9 1311.9,263.4 1309.0,265.0C1306.1,266.6 1295.8,274.1 1294.0,275.0C1292.2,275.9 1291.3,274.3 1291.0,274.0C1290.7,273.7 1289.7,273.3 1291.0,272.0C1292.3,270.7 1301.2,262.7 1304.0,261.0C1306.8,259.3 1317.0,255.5 1319.0,255.0C1321.0,254.5 1323.6,255.6 1324.0,256.0Z M1431.0,274.0C1430.1,271.7 1426.5,265.0 1425.0,263.0C1423.5,261.0 1417.6,255.3 1416.0,254.0C1414.4,252.7 1411.5,251.0 1409.0,250.0C1406.5,249.0 1395.6,245.0 1391.0,244.0C1386.4,243.0 1370.5,240.2 1363.0,240.0C1355.5,239.8 1320.8,241.7 1316.0,242.0C1311.2,242.3 1318.0,242.6 1315.0,243.0C1312.0,243.4 1290.0,245.4 1286.0,246.0C1282.0,246.6 1277.9,248.8 1275.0,249.0C1272.1,249.2 1258.9,248.2 1257.0,248.0C1255.1,247.8 1265.7,247.1 1256.0,247.0C1246.3,246.9 1169.7,246.9 1160.0,247.0C1150.3,247.1 1163.4,247.9 1159.0,248.0C1154.6,248.1 1120.4,247.9 1116.0,248.0C1111.6,248.1 1116.8,248.9 1115.0,249.0C1113.2,249.1 1099.8,248.9 1098.0,249.0C1096.2,249.1 1097.4,250.0 1097.0,250.0C1096.6,250.0 1094.4,249.0 1094.0,249.0C1093.6,249.0 1097.6,249.9 1093.0,250.0C1088.4,250.1 1053.2,249.9 1048.0,250.0C1042.8,250.1 1041.8,251.0 1041.0,251.0C1040.2,251.0 1043.6,250.1 1040.0,250.0C1036.4,249.9 1008.6,250.1 1005.0,250.0C1001.4,249.9 1006.1,249.1 1004.0,249.0C1001.9,248.9 986.1,249.1 984.0,249.0C981.9,248.9 987.0,248.2 983.0,248.0C979.0,247.8 948.0,247.2 944.0,247.0C940.0,246.8 946.1,246.1 943.0,246.0C939.9,245.9 919.3,246.6 913.0,246.0C906.7,245.4 885.7,240.7 880.0,240.0C874.3,239.3 858.5,239.0 856.0,239.0C853.5,239.0 857.8,239.8 855.0,240.0C852.2,240.2 834.2,240.3 828.0,241.0C821.8,241.7 800.0,245.3 793.0,247.0C786.0,248.7 762.5,256.4 758.0,258.0C753.5,259.6 749.3,262.5 748.0,263.0C746.7,263.5 745.5,262.8 745.0,263.0C744.5,263.2 745.0,264.1 743.0,265.0C741.0,265.9 731.8,268.5 725.0,272.0C718.2,275.5 682.7,295.4 675.0,300.0C667.3,304.6 654.5,313.3 648.0,318.0C641.5,322.7 616.7,341.5 610.0,347.0C603.3,352.5 588.9,365.3 581.0,373.0C573.1,380.7 539.0,414.7 531.0,424.0C523.0,433.3 505.6,460.1 501.0,466.0C496.4,471.9 487.0,481.2 485.0,483.0C483.0,484.8 481.5,484.6 481.0,484.0C480.5,483.4 480.5,477.7 480.0,477.0C479.5,476.3 480.2,476.0 476.0,477.0C471.8,478.0 442.7,485.9 438.0,487.0C433.3,488.1 430.3,487.7 429.0,488.0C427.7,488.3 425.8,489.8 425.0,490.0C424.2,490.2 421.9,489.8 421.0,490.0C420.1,490.2 417.2,491.8 416.0,492.0C414.8,492.2 410.1,491.8 409.0,492.0C407.9,492.2 406.8,489.5 405.0,494.0C403.2,498.5 394.2,524.8 391.0,537.0C387.8,549.2 375.2,603.1 373.0,616.0C370.8,628.9 369.1,660.8 369.0,666.0C368.9,671.2 369.8,668.3 372.0,668.0C374.2,667.7 384.6,664.3 391.0,663.0C397.4,661.7 430.4,655.8 436.0,655.0C441.6,654.2 445.8,654.7 447.0,655.0C448.2,655.3 449.7,657.0 448.0,658.0C446.3,659.0 437.7,662.8 430.0,665.0C422.3,667.2 377.1,678.3 371.0,680.0C364.9,681.7 369.2,679.9 369.0,682.0C368.8,684.1 368.9,699.0 369.0,701.0C369.1,703.0 369.7,698.4 370.0,702.0C370.3,705.6 371.1,733.4 372.0,737.0C372.9,740.6 377.0,738.3 379.0,738.0C381.0,737.7 389.4,734.5 392.0,734.0C394.6,733.5 403.2,733.3 405.0,733.0C406.8,732.7 408.9,731.2 410.0,731.0C411.1,730.8 408.8,732.3 416.0,731.0C423.2,729.7 471.2,719.7 482.0,718.0C492.8,716.3 518.3,713.0 524.0,714.0C529.7,715.0 535.0,724.7 539.0,728.0C543.0,731.3 559.8,744.3 564.0,747.0C568.2,749.7 576.9,753.5 581.0,755.0C585.1,756.5 601.2,761.2 605.0,762.0C608.8,762.8 617.5,762.8 619.0,763.0C620.5,763.2 616.6,763.9 620.0,764.0C623.4,764.1 647.8,764.3 653.0,764.0C658.2,763.7 667.2,762.2 672.0,761.0C676.8,759.8 696.3,753.9 701.0,752.0C705.7,750.1 717.0,743.2 719.0,742.0C721.0,740.8 720.9,740.6 721.0,740.0C721.1,739.4 721.8,738.1 720.0,736.0C718.2,733.9 706.0,722.7 703.0,719.0C700.0,715.3 692.1,702.9 690.0,699.0C687.9,695.1 682.9,682.9 682.0,680.0C681.1,677.1 681.3,671.6 681.0,670.0C680.7,668.4 679.2,665.9 679.0,664.0C678.8,662.1 678.5,654.5 679.0,651.0C679.5,647.5 682.9,632.4 684.0,629.0C685.1,625.6 688.1,619.9 690.0,617.0C691.9,614.1 701.8,601.8 703.0,600.0C704.2,598.2 702.8,599.1 702.0,599.0C701.2,598.9 699.6,596.6 695.0,599.0C690.4,601.4 661.8,619.8 656.0,623.0C650.2,626.2 640.2,629.9 637.0,631.0C633.8,632.1 625.6,633.8 624.0,634.0C622.4,634.2 621.2,633.4 621.0,633.0C620.8,632.6 619.6,631.6 622.0,630.0C624.4,628.4 641.4,619.4 645.0,617.0C648.6,614.6 659.1,606.2 658.0,606.0C656.9,605.8 638.8,613.4 634.0,615.0C629.2,616.6 614.9,621.2 610.0,622.0C605.1,622.8 588.8,623.2 585.0,623.0C581.2,622.8 573.2,620.6 572.0,620.0C570.8,619.4 571.4,617.5 573.0,617.0C574.6,616.5 586.2,615.4 588.0,615.0C589.8,614.6 590.4,613.2 591.0,613.0C591.6,612.8 590.2,614.2 594.0,613.0C597.8,611.8 623.9,603.0 629.0,601.0C634.1,599.0 643.1,593.8 645.0,593.0C646.9,592.2 645.3,594.3 648.0,593.0C650.7,591.7 668.1,582.3 672.0,580.0C675.9,577.7 683.7,572.5 687.0,570.0C690.3,567.5 702.0,557.8 705.0,555.0C708.0,552.2 714.7,544.9 717.0,542.0C719.3,539.1 726.1,529.2 728.0,526.0C729.9,522.8 734.8,512.8 736.0,510.0C737.2,507.2 739.6,499.7 740.0,498.0C740.4,496.3 742.0,495.4 740.0,493.0C738.0,490.6 722.9,477.2 720.0,474.0C717.1,470.8 712.6,463.7 711.0,461.0C709.4,458.3 705.1,449.6 704.0,447.0C702.9,444.4 700.6,437.2 700.0,435.0C699.4,432.8 698.1,426.4 698.0,425.0C697.9,423.6 698.6,421.3 699.0,421.0C699.4,420.7 701.3,420.9 702.0,422.0C702.7,423.1 704.3,428.9 706.0,432.0C707.7,435.1 716.4,449.5 719.0,453.0C721.6,456.5 728.8,464.4 732.0,467.0C735.2,469.6 747.7,477.4 751.0,479.0C754.3,480.6 762.0,482.5 765.0,483.0C768.0,483.5 778.9,484.1 781.0,484.0C783.1,483.9 785.4,482.7 786.0,482.0C786.6,481.3 785.9,479.4 787.0,477.0C788.1,474.6 795.1,461.0 797.0,458.0C798.9,455.0 804.7,448.4 806.0,447.0C807.3,445.6 809.2,444.4 810.0,444.0C810.8,443.6 813.5,442.8 814.0,443.0C814.5,443.2 815.6,444.6 815.0,446.0C814.4,447.4 809.5,454.0 808.0,457.0C806.5,460.0 800.8,472.9 800.0,476.0C799.2,479.1 800.2,486.0 800.0,488.0C799.8,490.0 798.0,493.4 798.0,496.0C798.0,498.6 799.4,511.1 800.0,514.0C800.6,516.9 802.6,522.3 804.0,525.0C805.4,527.7 811.6,538.0 814.0,541.0C816.4,544.0 825.1,552.6 828.0,555.0C830.9,557.4 840.2,563.4 843.0,565.0C845.8,566.6 853.6,570.2 856.0,571.0C858.4,571.8 865.5,572.6 867.0,573.0C868.5,573.4 868.2,574.7 871.0,575.0C873.8,575.3 891.4,576.1 895.0,576.0C898.6,575.9 904.1,574.9 907.0,574.0C909.9,573.1 920.9,569.0 924.0,567.0C927.1,565.0 936.0,556.6 938.0,554.0C940.0,551.4 943.3,543.0 944.0,541.0C944.7,539.0 945.0,536.4 945.0,534.0C945.0,531.6 944.8,520.9 944.0,517.0C943.2,513.1 938.3,498.6 937.0,495.0C935.7,491.4 931.9,482.6 931.0,481.0C930.1,479.4 929.5,479.1 928.0,479.0C926.5,478.9 918.4,479.3 916.0,480.0C913.6,480.7 906.6,484.2 904.0,486.0C901.4,487.8 892.0,495.9 890.0,498.0C888.0,500.1 884.5,504.2 884.0,507.0C883.5,509.8 884.3,522.3 885.0,526.0C885.7,529.7 889.9,541.5 891.0,544.0C892.1,546.5 895.6,549.9 896.0,551.0C896.4,552.1 895.5,554.7 895.0,555.0C894.5,555.3 892.0,554.8 891.0,554.0C890.0,553.2 886.4,549.5 885.0,547.0C883.6,544.5 878.0,531.9 877.0,529.0C876.0,526.1 875.2,520.0 875.0,518.0C874.8,516.0 874.9,510.4 875.0,509.0C875.1,507.6 875.3,505.6 876.0,504.0C876.7,502.4 879.7,495.7 882.0,493.0C884.3,490.3 895.7,479.4 899.0,477.0C902.3,474.6 912.4,470.0 915.0,469.0C917.6,468.0 925.4,472.4 925.0,467.0C924.6,461.6 912.6,420.4 911.0,415.0C909.4,409.6 909.7,414.6 909.0,413.0C908.3,411.4 905.3,401.5 904.0,399.0C902.7,396.5 897.9,390.0 896.0,388.0C894.1,386.0 887.8,380.8 885.0,379.0C882.2,377.2 875.2,372.8 868.0,370.0C860.8,367.2 820.5,354.2 813.0,351.0C805.5,347.8 796.9,340.3 793.0,338.0C789.1,335.7 776.2,329.0 774.0,328.0C771.8,327.0 772.7,328.6 771.0,328.0C769.3,327.4 759.6,322.8 757.0,322.0C754.4,321.2 748.8,320.2 745.0,320.0C741.2,319.8 722.0,319.8 719.0,320.0C716.0,320.2 715.8,321.8 715.0,322.0C714.2,322.2 711.5,322.3 711.0,322.0C710.5,321.7 709.3,319.8 710.0,319.0C710.7,318.2 716.1,314.9 718.0,314.0C719.9,313.1 726.7,310.6 729.0,310.0C731.3,309.4 737.8,308.1 741.0,308.0C744.2,307.9 757.1,308.3 761.0,309.0C764.9,309.7 776.0,313.2 780.0,315.0C784.0,316.8 798.2,325.6 801.0,327.0C803.8,328.4 807.1,329.3 808.0,329.0C808.9,328.7 809.7,325.6 810.0,324.0C810.3,322.4 810.4,315.6 811.0,313.0C811.6,310.4 814.9,300.5 816.0,298.0C817.1,295.5 820.8,289.6 822.0,288.0C823.2,286.4 827.1,282.6 828.0,282.0C828.9,281.4 830.6,281.6 831.0,282.0C831.4,282.4 832.2,285.0 832.0,286.0C831.8,287.0 829.8,289.7 829.0,292.0C828.2,294.3 824.5,306.5 824.0,309.0C823.5,311.5 824.2,315.6 824.0,317.0C823.8,318.4 822.1,321.0 822.0,323.0C821.9,325.0 822.2,335.2 823.0,337.0C823.8,338.8 826.4,339.7 830.0,341.0C833.6,342.3 854.9,348.6 859.0,350.0C863.1,351.4 867.8,353.4 871.0,355.0C874.2,356.6 888.7,364.6 891.0,366.0C893.3,367.4 893.2,368.6 894.0,369.0C894.8,369.4 897.4,371.2 899.0,370.0C900.6,368.8 908.0,359.9 910.0,357.0C912.0,354.1 917.5,344.2 919.0,341.0C920.5,337.8 924.4,327.0 925.0,325.0C925.6,323.0 924.8,321.8 925.0,321.0C925.2,320.2 926.7,318.3 927.0,317.0C927.3,315.7 927.7,309.4 928.0,308.0C928.3,306.6 929.7,304.5 930.0,303.0C930.3,301.5 930.7,294.3 931.0,293.0C931.3,291.7 932.6,290.3 933.0,290.0C933.4,289.7 934.5,289.7 935.0,290.0C935.5,290.3 937.7,290.9 938.0,293.0C938.3,295.1 938.5,306.8 938.0,311.0C937.5,315.2 934.2,330.7 933.0,335.0C931.8,339.3 927.3,350.9 926.0,354.0C924.7,357.1 921.6,363.3 920.0,366.0C918.4,368.7 910.0,378.2 910.0,381.0C910.0,383.8 918.6,391.8 920.0,394.0C921.4,396.2 923.4,402.1 924.0,403.0C924.6,403.9 924.4,403.7 926.0,403.0C927.6,402.3 936.5,398.3 940.0,396.0C943.5,393.7 957.6,383.2 961.0,380.0C964.4,376.8 972.0,366.8 974.0,364.0C976.0,361.2 980.0,353.1 981.0,352.0C982.0,350.9 983.7,352.4 984.0,353.0C984.3,353.6 984.5,356.3 984.0,358.0C983.5,359.7 976.7,369.3 979.0,370.0C981.3,370.7 1002.8,365.5 1007.0,365.0C1011.2,364.5 1019.5,365.1 1021.0,365.0C1022.5,364.9 1019.8,364.1 1022.0,364.0C1024.2,363.9 1040.8,364.1 1043.0,364.0C1045.2,363.9 1041.9,363.1 1044.0,363.0C1046.1,362.9 1061.9,363.1 1064.0,363.0C1066.1,362.9 1061.2,362.1 1065.0,362.0C1068.8,361.9 1098.2,362.1 1102.0,362.0C1105.8,361.9 1101.0,361.0 1103.0,361.0C1105.0,361.0 1120.0,362.0 1122.0,362.0C1124.0,362.0 1120.7,361.1 1123.0,361.0C1125.3,360.9 1142.7,361.1 1145.0,361.0C1147.3,360.9 1144.0,360.1 1146.0,360.0C1148.0,359.9 1163.0,360.1 1165.0,360.0C1167.0,359.9 1165.6,359.0 1166.0,359.0C1166.4,359.0 1168.4,360.0 1169.0,360.0C1169.6,360.0 1169.5,359.1 1172.0,359.0C1174.5,358.9 1191.7,358.9 1194.0,359.0C1196.3,359.1 1194.8,360.0 1195.0,360.0C1195.2,360.0 1193.7,359.1 1196.0,359.0C1198.3,358.9 1215.7,359.1 1218.0,359.0C1220.3,358.9 1216.9,358.1 1219.0,358.0C1221.1,357.9 1236.9,358.1 1239.0,358.0C1241.1,357.9 1238.7,357.1 1240.0,357.0C1241.3,356.9 1250.5,356.8 1252.0,357.0C1253.5,357.2 1253.9,358.6 1255.0,359.0C1256.1,359.4 1260.4,360.7 1263.0,361.0C1265.6,361.3 1279.1,361.8 1281.0,362.0C1282.9,362.2 1280.6,362.9 1282.0,363.0C1283.4,363.1 1293.6,362.9 1295.0,363.0C1296.4,363.1 1293.4,363.9 1296.0,364.0C1298.6,364.1 1318.2,364.1 1321.0,364.0C1323.8,363.9 1323.2,363.0 1324.0,363.0C1324.8,363.0 1325.7,364.3 1329.0,364.0C1332.3,363.7 1352.9,360.8 1357.0,360.0C1361.1,359.2 1368.3,356.4 1370.0,356.0C1371.7,355.6 1373.3,356.2 1374.0,356.0C1374.7,355.8 1375.3,354.6 1377.0,354.0C1378.7,353.4 1388.2,351.1 1391.0,350.0C1393.8,348.9 1402.5,344.5 1405.0,343.0C1407.5,341.5 1414.2,336.6 1416.0,335.0C1417.8,333.4 1421.7,328.8 1423.0,327.0C1424.3,325.2 1427.9,319.4 1429.0,317.0C1430.1,314.6 1433.5,306.1 1434.0,303.0C1434.5,299.9 1434.3,288.9 1434.0,286.0C1433.7,283.1 1431.9,276.3 1431.0,274.0Z"/>
<path fill="#467bb9" fill-rule="evenodd" d="M218.0,745.0C218.3,745.3 221.4,745.0 219.0,748.0C216.6,751.0 199.2,769.0 194.0,775.0C188.8,781.0 169.9,804.7 167.0,808.0C164.1,811.3 165.3,808.3 165.0,808.0C164.7,807.7 161.7,808.5 164.0,805.0C166.3,801.5 183.4,778.5 188.0,773.0C192.6,767.5 207.2,752.8 210.0,750.0C212.8,747.2 215.2,745.5 216.0,745.0C216.8,744.5 217.7,744.7 218.0,745.0Z M210.0,729.0C210.4,729.3 213.7,728.9 211.0,732.0C208.3,735.1 187.5,755.3 183.0,760.0C178.5,764.7 170.0,774.8 166.0,779.0C162.0,783.2 145.5,799.7 143.0,802.0C140.5,804.3 141.3,802.3 141.0,802.0C140.7,801.7 135.8,804.1 140.0,799.0C144.2,793.9 176.3,758.0 183.0,751.0C189.7,744.0 204.3,731.2 207.0,729.0C209.7,726.8 209.6,728.7 210.0,729.0Z M212.0,700.0C212.3,700.3 215.3,700.5 213.0,703.0C210.7,705.5 193.1,721.0 189.0,725.0C184.9,729.0 176.5,737.9 172.0,743.0C167.5,748.1 148.6,770.4 144.0,776.0C139.4,781.6 128.0,796.7 126.0,799.0C124.0,801.3 124.3,799.3 124.0,799.0C123.7,798.7 121.0,799.3 123.0,796.0C125.0,792.7 140.1,771.1 144.0,766.0C147.9,760.9 157.2,750.1 162.0,745.0C166.8,739.9 187.2,719.5 192.0,715.0C196.8,710.5 208.0,701.5 210.0,700.0C212.0,698.5 211.7,699.7 212.0,700.0Z M155.0,674.0C155.3,674.3 158.3,674.2 156.0,677.0C153.7,679.8 138.4,694.7 132.0,702.0C125.6,709.3 96.3,745.1 92.0,750.0C87.7,754.9 89.4,751.2 89.0,751.0C88.6,750.8 87.6,749.1 88.0,748.0C88.4,746.9 90.2,743.7 93.0,740.0C95.8,736.3 110.9,716.8 116.0,711.0C121.1,705.2 140.3,685.7 144.0,682.0C147.7,678.3 151.9,674.8 153.0,674.0C154.1,673.2 154.7,673.7 155.0,674.0Z M211.0,669.0C211.3,669.3 216.5,667.0 212.0,672.0C207.5,677.0 172.6,711.9 166.0,719.0C159.4,726.1 152.4,734.7 146.0,743.0C139.6,751.3 107.1,795.4 102.0,802.0C96.9,808.6 95.9,808.3 95.0,809.0C94.1,809.7 93.3,809.3 93.0,809.0C92.7,808.7 90.5,808.6 92.0,806.0C93.5,803.4 102.6,790.2 108.0,783.0C113.4,775.8 138.8,742.7 146.0,734.0C153.2,725.3 173.7,702.5 180.0,696.0C186.3,689.5 205.9,671.7 209.0,669.0C212.1,666.3 210.7,668.7 211.0,669.0Z M146.0,658.0C146.3,658.3 149.9,657.3 147.0,661.0C144.1,664.7 123.6,687.0 117.0,695.0C110.4,703.0 84.8,736.4 81.0,741.0C77.2,745.6 79.3,741.4 79.0,741.0C78.7,740.6 75.2,741.4 78.0,737.0C80.8,732.6 102.3,703.1 107.0,697.0C111.7,690.9 121.3,679.9 125.0,676.0C128.7,672.1 141.9,659.8 144.0,658.0C146.1,656.2 145.7,657.7 146.0,658.0Z M173.0,597.0C173.3,597.3 177.5,596.3 174.0,600.0C170.5,603.7 144.5,627.4 138.0,634.0C131.5,640.6 115.1,658.8 109.0,666.0C102.9,673.2 80.4,702.0 77.0,706.0C73.6,710.0 75.3,706.5 75.0,706.0C74.7,705.5 73.8,702.0 74.0,701.0C74.2,700.0 73.0,701.1 77.0,696.0C81.0,690.9 107.5,657.5 114.0,650.0C120.5,642.5 136.3,626.3 142.0,621.0C147.7,615.7 167.9,599.4 171.0,597.0C174.1,594.6 172.7,596.7 173.0,597.0Z M138.0,583.0C138.6,583.2 140.9,583.5 139.0,586.0C137.1,588.5 123.7,602.1 119.0,608.0C114.3,613.9 95.5,640.0 92.0,645.0C88.5,650.0 85.2,656.3 84.0,658.0C82.8,659.7 80.7,661.6 80.0,662.0C79.3,662.4 77.4,662.5 77.0,662.0C76.6,661.5 72.3,662.8 76.0,657.0C79.7,651.2 108.3,611.3 114.0,604.0C119.7,596.7 130.6,586.1 133.0,584.0C135.4,581.9 137.4,582.8 138.0,583.0Z M320.0,441.0C321.1,438.8 319.1,439.7 317.0,440.0C314.9,440.3 302.8,443.4 299.0,444.0C295.2,444.6 281.5,445.6 279.0,446.0C276.5,446.4 278.1,447.6 274.0,448.0C269.9,448.4 242.7,449.5 238.0,450.0C233.3,450.5 230.1,452.6 227.0,453.0C223.9,453.4 210.9,453.6 207.0,454.0C203.1,454.4 193.9,456.8 188.0,457.0C182.1,457.2 154.0,453.1 148.0,456.0C142.0,458.9 131.7,479.7 128.0,486.0C124.3,492.3 112.9,514.9 111.0,519.0C109.1,523.1 109.8,525.1 109.0,527.0C108.2,528.9 103.6,536.6 103.0,538.0C102.4,539.4 103.5,539.6 103.0,541.0C102.5,542.4 98.7,549.9 98.0,552.0C97.3,554.1 96.4,560.8 96.0,562.0C95.6,563.2 94.3,563.1 94.0,564.0C93.7,564.9 93.4,569.6 93.0,571.0C92.6,572.4 91.0,574.2 90.0,578.0C89.0,581.8 84.4,605.2 83.0,609.0C81.6,612.8 76.8,615.0 76.0,616.0C75.2,617.0 75.3,614.8 75.0,619.0C74.7,623.2 73.4,653.1 73.0,658.0C72.6,662.9 71.1,666.8 71.0,668.0C70.9,669.2 72.0,667.0 72.0,670.0C72.0,673.0 70.9,693.8 71.0,698.0C71.1,702.2 72.7,706.1 73.0,712.0C73.3,717.9 73.8,752.4 74.0,757.0C74.2,761.6 74.6,755.1 75.0,758.0C75.4,760.9 74.4,787.6 78.0,786.0C81.6,784.4 104.7,749.9 111.0,742.0C117.3,734.1 132.4,716.1 141.0,707.0C149.6,697.9 190.3,657.5 197.0,651.0C203.7,644.5 206.7,642.9 208.0,642.0C209.3,641.1 209.7,641.7 210.0,642.0C210.3,642.3 217.2,638.4 211.0,645.0C204.8,651.6 159.3,695.6 148.0,708.0C136.7,720.4 104.3,761.1 98.0,769.0C91.7,776.9 86.9,785.1 85.0,787.0C83.1,788.9 79.5,786.9 79.0,788.0C78.5,789.1 79.6,796.1 80.0,798.0C80.4,799.9 82.7,805.5 83.0,807.0C83.3,808.5 82.7,811.8 83.0,813.0C83.3,814.2 85.5,817.3 86.0,819.0C86.5,820.7 87.6,828.7 88.0,830.0C88.4,831.3 89.5,830.9 90.0,832.0C90.5,833.1 92.3,840.5 93.0,841.0C93.7,841.5 96.3,837.3 97.0,837.0C97.7,836.7 98.9,838.0 100.0,838.0C101.1,838.0 106.5,837.4 108.0,837.0C109.5,836.6 113.7,834.3 115.0,834.0C116.3,833.7 118.7,834.5 121.0,834.0C123.3,833.5 135.9,829.5 138.0,829.0C140.1,828.5 141.3,829.2 142.0,829.0C142.7,828.8 143.5,827.4 145.0,827.0C146.5,826.6 153.6,825.2 157.0,825.0C160.4,824.8 174.9,824.6 179.0,825.0C183.1,825.4 193.1,827.3 198.0,829.0C202.9,830.7 224.8,841.1 228.0,842.0C231.2,842.9 229.8,839.2 230.0,838.0C230.2,836.8 230.1,830.9 230.0,830.0C229.9,829.1 229.1,830.3 229.0,829.0C228.9,827.7 228.9,818.3 229.0,817.0C229.1,815.7 230.0,820.8 230.0,816.0C230.0,811.2 232.4,769.8 229.0,769.0C225.6,768.2 199.5,804.1 196.0,808.0C192.5,811.9 194.3,808.3 194.0,808.0C193.7,807.7 191.4,807.6 193.0,805.0C194.6,802.4 206.3,786.6 210.0,782.0C213.7,777.4 227.7,766.2 230.0,759.0C232.3,751.8 232.6,715.0 233.0,710.0C233.4,705.0 233.9,710.1 234.0,709.0C234.1,707.9 233.7,701.5 234.0,699.0C234.3,696.5 236.6,687.0 237.0,684.0C237.4,681.0 237.7,671.1 238.0,669.0C238.3,666.9 239.7,665.0 240.0,663.0C240.3,661.0 240.6,651.5 241.0,649.0C241.4,646.5 243.5,640.6 244.0,638.0C244.5,635.4 245.1,627.3 246.0,623.0C246.9,618.7 251.0,602.0 253.0,595.0C255.0,588.0 262.6,562.6 266.0,553.0C269.4,543.4 283.0,508.1 287.0,499.0C291.0,489.9 302.7,467.8 306.0,462.0C309.3,456.2 318.9,443.2 320.0,441.0Z"/>
<path fill="#10100f" fill-rule="evenodd" d="M313.0,756.0C314.5,756.9 318.3,761.0 319.0,762.0C319.7,763.0 320.0,764.7 320.0,766.0C320.0,767.3 319.7,773.2 319.0,775.0C318.3,776.8 314.3,782.6 313.0,784.0C311.7,785.4 307.3,788.3 306.0,789.0C304.7,789.7 301.7,790.8 300.0,791.0C298.3,791.2 290.5,791.2 289.0,791.0C287.5,790.8 285.9,789.7 285.0,789.0C284.1,788.3 280.7,785.1 280.0,784.0C279.3,782.9 278.2,779.1 278.0,778.0C277.8,776.9 277.6,774.4 278.0,773.0C278.4,771.6 280.5,765.8 282.0,764.0C283.5,762.2 290.8,756.1 293.0,755.0C295.2,753.9 302.0,752.9 304.0,753.0C306.0,753.1 311.5,755.1 313.0,756.0Z M317.0,750.0C315.3,748.9 310.0,747.3 308.0,747.0C306.0,746.7 299.1,746.6 297.0,747.0C294.9,747.4 289.1,749.6 287.0,751.0C284.9,752.4 277.6,758.9 276.0,761.0C274.4,763.1 271.5,770.0 271.0,772.0C270.5,774.0 270.8,779.5 271.0,781.0C271.2,782.5 272.2,785.6 273.0,787.0C273.8,788.4 277.4,793.8 279.0,795.0C280.6,796.2 286.8,798.6 289.0,799.0C291.2,799.4 298.8,799.4 301.0,799.0C303.2,798.6 308.9,796.4 311.0,795.0C313.1,793.6 320.4,787.0 322.0,785.0C323.6,783.0 326.4,776.9 327.0,775.0C327.6,773.1 328.2,767.7 328.0,766.0C327.8,764.3 326.1,759.6 325.0,758.0C323.9,756.4 318.7,751.1 317.0,750.0Z M221.0,742.0C219.9,742.7 213.2,747.9 210.0,751.0C206.8,754.1 193.5,767.6 189.0,773.0C184.5,778.4 167.5,801.4 165.0,805.0C162.5,808.6 163.5,809.1 164.0,809.0C164.5,808.9 167.1,807.4 170.0,804.0C172.9,800.6 188.5,780.2 193.0,775.0C197.5,769.8 212.2,755.1 215.0,752.0C217.8,748.9 220.4,745.0 221.0,744.0C221.6,743.0 222.1,741.3 221.0,742.0Z M219.0,721.0C217.8,721.5 201.5,734.0 198.0,737.0C194.5,740.0 189.7,744.8 184.0,751.0C178.3,757.2 145.6,793.6 141.0,799.0C136.4,804.4 135.6,807.0 138.0,805.0C140.4,803.0 160.6,783.5 165.0,779.0C169.4,774.5 177.5,764.7 182.0,760.0C186.5,755.3 206.3,735.9 210.0,732.0C213.7,728.1 220.2,720.5 219.0,721.0Z M218.0,696.0C222.4,691.4 217.6,695.0 215.0,697.0C212.4,699.0 197.2,711.2 192.0,716.0C186.8,720.8 168.3,739.2 163.0,745.0C157.7,750.8 142.9,768.9 139.0,774.0C135.1,779.1 125.8,793.1 124.0,796.0C122.2,798.9 121.0,802.5 121.0,803.0C121.0,803.5 121.8,803.7 124.0,801.0C126.2,798.3 138.3,781.8 143.0,776.0C147.7,770.2 163.5,751.0 171.0,743.0C178.5,735.0 213.6,700.6 218.0,696.0Z M462.0,670.0C461.1,669.9 451.0,671.5 449.0,672.0C447.0,672.5 443.1,674.7 442.0,675.0C440.9,675.3 439.8,674.4 438.0,675.0C436.2,675.6 425.7,680.4 424.0,681.0C422.3,681.6 422.7,680.3 421.0,681.0C419.3,681.7 408.6,687.0 407.0,688.0C405.4,689.0 404.8,690.7 405.0,691.0C405.2,691.3 407.1,691.6 409.0,691.0C410.9,690.4 422.2,685.6 424.0,685.0C425.8,684.4 423.6,686.2 427.0,685.0C430.4,683.8 454.5,674.5 458.0,673.0C461.5,671.5 462.9,670.1 462.0,670.0Z M161.0,670.0C161.8,668.8 159.7,669.7 158.0,671.0C156.3,672.3 148.1,679.0 144.0,683.0C139.9,687.0 122.4,704.7 117.0,711.0C111.6,717.3 92.9,741.9 90.0,746.0C87.1,750.1 87.9,751.6 88.0,752.0C88.1,752.4 86.7,755.0 91.0,750.0C95.3,745.0 125.1,708.7 131.0,702.0C136.9,695.3 147.0,686.2 150.0,683.0C153.0,679.8 160.2,671.2 161.0,670.0Z M215.0,666.0C212.4,668.0 194.7,682.5 189.0,688.0C183.3,693.5 166.0,711.5 158.0,721.0C150.0,730.5 115.5,774.5 109.0,783.0C102.5,791.5 94.5,803.4 93.0,806.0C91.5,808.6 92.8,809.9 94.0,809.0C95.2,808.1 103.4,799.0 105.0,797.0C106.6,795.0 104.6,796.1 110.0,789.0C115.4,781.9 152.1,734.5 159.0,726.0C165.9,717.5 173.4,709.8 179.0,704.0C184.6,698.2 211.4,671.8 215.0,668.0C218.6,664.2 217.6,664.0 215.0,666.0Z M149.0,656.0C148.4,656.0 142.1,659.9 138.0,664.0C133.9,668.1 113.9,689.7 108.0,697.0C102.1,704.3 82.1,732.4 79.0,737.0C75.9,741.6 76.6,742.9 77.0,743.0C77.4,743.1 80.4,741.2 83.0,738.0C85.6,734.8 98.6,716.6 103.0,711.0C107.4,705.4 122.9,686.7 127.0,682.0C131.1,677.3 141.8,666.6 144.0,664.0C146.2,661.4 149.6,656.0 149.0,656.0Z M214.0,640.0C220.5,633.2 213.7,638.8 212.0,640.0C210.3,641.2 204.0,645.3 197.0,652.0C190.0,658.7 150.5,698.0 142.0,707.0C133.5,716.0 117.4,735.4 112.0,742.0C106.6,748.6 91.1,768.8 88.0,773.0C84.9,777.2 81.9,782.8 81.0,784.0C80.1,785.2 79.2,784.7 79.0,785.0C78.8,785.3 78.7,786.7 79.0,787.0C79.3,787.3 81.5,788.0 82.0,788.0C82.5,788.0 82.5,788.9 84.0,787.0C85.5,785.1 90.7,776.9 97.0,769.0C103.3,761.1 135.3,720.9 147.0,708.0C158.7,695.1 207.5,646.8 214.0,640.0Z M703.0,631.0C704.3,627.9 707.1,624.2 709.0,622.0C710.9,619.8 719.8,610.7 722.0,609.0C724.2,607.3 729.0,603.9 731.0,605.0C733.0,606.1 739.4,617.1 742.0,620.0C744.6,622.9 753.4,631.1 757.0,634.0C760.6,636.9 777.4,646.1 778.0,649.0C778.6,651.9 765.1,660.8 763.0,663.0C760.9,665.2 758.1,669.2 757.0,671.0C755.9,672.8 752.9,678.7 752.0,681.0C751.1,683.3 748.3,691.5 748.0,694.0C747.7,696.5 748.7,704.9 749.0,706.0C749.3,707.1 750.8,705.4 751.0,705.0C751.2,704.6 750.5,703.6 751.0,702.0C751.5,700.4 754.6,692.0 756.0,689.0C757.4,686.0 763.1,675.0 765.0,672.0C766.9,669.0 773.3,661.0 775.0,659.0C776.7,657.0 781.1,652.7 782.0,652.0C782.9,651.3 781.1,650.5 784.0,652.0C786.9,653.5 805.9,664.6 811.0,667.0C816.1,669.4 828.9,674.3 835.0,676.0C841.1,677.7 865.5,682.9 872.0,684.0C878.5,685.1 896.4,686.5 900.0,687.0C903.6,687.5 906.9,688.4 908.0,689.0C909.1,689.6 910.7,691.5 911.0,693.0C911.3,694.5 911.5,701.2 911.0,704.0C910.5,706.8 907.6,717.6 906.0,721.0C904.4,724.4 897.6,734.9 895.0,738.0C892.4,741.1 882.6,750.0 880.0,752.0C877.4,754.0 871.7,757.0 869.0,758.0C866.3,759.0 856.7,761.5 853.0,762.0C849.3,762.5 835.9,763.2 832.0,763.0C828.1,762.8 817.9,760.9 814.0,760.0C810.1,759.1 796.9,755.3 793.0,754.0C789.1,752.7 779.9,749.5 775.0,747.0C770.1,744.5 748.8,732.1 744.0,729.0C739.2,725.9 730.1,718.7 727.0,716.0C723.9,713.3 715.3,704.6 713.0,702.0C710.7,699.4 705.6,692.9 704.0,690.0C702.4,687.1 697.7,675.5 697.0,673.0C696.3,670.5 697.1,665.9 697.0,665.0C696.9,664.1 696.1,665.2 696.0,664.0C695.9,662.8 695.3,656.3 696.0,653.0C696.7,649.7 701.7,634.1 703.0,631.0Z M173.0,598.0C172.8,597.8 174.1,595.6 171.0,598.0C167.9,600.4 147.6,616.8 142.0,622.0C136.4,627.2 120.9,643.3 115.0,650.0C109.1,656.7 86.9,684.1 83.0,689.0C79.1,693.9 76.8,697.4 76.0,699.0C75.2,700.6 74.9,704.4 75.0,705.0C75.1,705.6 75.1,707.2 77.0,705.0C78.9,702.8 89.4,688.6 94.0,683.0C98.6,677.4 118.6,654.0 123.0,649.0C127.4,644.0 133.0,637.9 138.0,633.0C143.0,628.1 169.5,603.5 173.0,600.0C176.5,596.5 173.2,598.2 173.0,598.0Z M139.0,582.0C138.5,581.9 135.4,582.8 133.0,585.0C130.6,587.2 120.6,596.8 115.0,604.0C109.4,611.2 80.7,651.2 77.0,657.0C73.3,662.8 77.4,661.9 78.0,662.0C78.6,662.1 81.7,659.7 83.0,658.0C84.3,656.3 87.5,650.0 91.0,645.0C94.5,640.0 113.3,613.9 118.0,608.0C122.7,602.1 135.9,588.6 138.0,586.0C140.1,583.4 139.5,582.1 139.0,582.0Z M497.0,564.0C497.2,561.8 494.0,565.7 493.0,568.0C492.0,570.3 487.8,583.8 487.0,587.0C486.2,590.2 485.1,597.4 485.0,600.0C484.9,602.6 485.7,611.8 486.0,613.0C486.3,614.2 487.5,614.3 488.0,612.0C488.5,609.7 490.1,594.8 491.0,590.0C491.9,585.2 496.8,566.2 497.0,564.0Z M518.0,547.0C518.9,543.4 517.7,545.8 517.0,547.0C516.3,548.2 512.5,555.0 511.0,559.0C509.5,563.0 503.1,582.9 502.0,587.0C500.9,591.1 500.1,598.4 500.0,600.0C499.9,601.6 501.0,601.6 501.0,603.0C501.0,604.4 499.8,611.9 500.0,614.0C500.2,616.1 502.6,623.1 503.0,624.0C503.4,624.9 503.9,624.3 504.0,623.0C504.1,621.7 503.6,615.0 504.0,611.0C504.4,607.0 506.6,589.4 508.0,583.0C509.4,576.6 517.1,550.6 518.0,547.0Z M737.0,555.0C737.8,552.5 741.6,542.7 743.0,540.0C744.4,537.3 748.9,530.4 751.0,528.0C753.1,525.6 762.1,517.5 764.0,516.0C765.9,514.5 768.8,513.4 770.0,513.0C771.2,512.6 774.9,511.9 776.0,512.0C777.1,512.1 779.6,511.9 781.0,514.0C782.4,516.1 788.3,529.9 790.0,533.0C791.7,536.1 796.1,542.6 798.0,545.0C799.9,547.4 807.9,555.6 809.0,557.0C810.1,558.4 809.5,558.4 809.0,559.0C808.5,559.6 805.2,561.6 804.0,563.0C802.8,564.4 798.4,570.5 797.0,573.0C795.6,575.5 790.8,585.8 790.0,588.0C789.2,590.2 789.3,593.9 789.0,595.0C788.7,596.1 787.2,597.1 787.0,599.0C786.8,600.9 786.9,612.3 787.0,614.0C787.1,615.7 787.6,616.2 788.0,616.0C788.4,615.8 790.7,612.8 791.0,612.0C791.3,611.2 790.3,610.6 791.0,608.0C791.7,605.4 796.7,589.4 798.0,586.0C799.3,582.6 802.5,576.3 804.0,574.0C805.5,571.7 811.9,564.1 813.0,563.0C814.1,561.9 814.0,562.3 815.0,563.0C816.0,563.7 820.0,568.0 823.0,570.0C826.0,572.0 841.4,581.2 845.0,583.0C848.6,584.8 856.2,587.2 859.0,588.0C861.8,588.8 868.7,590.8 873.0,591.0C877.3,591.2 897.1,590.7 902.0,590.0C906.9,589.3 918.5,585.5 922.0,584.0C925.5,582.5 935.4,575.8 937.0,575.0C938.6,574.2 934.3,575.9 938.0,576.0C941.7,576.1 970.3,576.1 974.0,576.0C977.7,575.9 973.9,575.1 975.0,575.0C976.1,574.9 983.4,575.2 985.0,575.0C986.6,574.8 989.7,573.2 991.0,573.0C992.3,572.8 997.1,572.8 998.0,573.0C998.9,573.2 999.5,573.5 1000.0,575.0C1000.5,576.5 1002.8,584.7 1003.0,588.0C1003.2,591.3 1002.9,603.7 1002.0,608.0C1001.1,612.3 995.8,627.2 994.0,631.0C992.2,634.8 986.4,643.1 984.0,646.0C981.6,648.9 972.8,657.8 970.0,660.0C967.2,662.2 959.6,666.7 956.0,668.0C952.4,669.3 937.0,672.5 934.0,673.0C931.0,673.5 926.9,672.9 926.0,673.0C925.1,673.1 926.6,673.9 925.0,674.0C923.4,674.1 911.6,674.1 910.0,674.0C908.4,673.9 909.3,673.0 909.0,673.0C908.7,673.0 912.1,674.6 907.0,674.0C901.9,673.4 865.3,668.3 858.0,667.0C850.7,665.7 839.2,662.7 834.0,661.0C828.8,659.3 811.1,652.4 806.0,650.0C800.9,647.6 787.5,640.0 783.0,637.0C778.5,634.0 764.5,623.1 761.0,620.0C757.5,616.9 750.2,609.0 748.0,606.0C745.8,603.0 740.3,593.2 739.0,590.0C737.7,586.8 735.4,576.5 735.0,574.0C734.6,571.5 734.8,566.9 735.0,565.0C735.2,563.1 736.2,557.5 737.0,555.0Z M825.0,456.0C824.4,456.1 820.4,458.0 819.0,459.0C817.6,460.0 812.7,464.0 811.0,466.0C809.3,468.0 802.8,477.3 802.0,479.0C801.2,480.7 802.6,482.8 803.0,483.0C803.4,483.2 803.8,483.5 806.0,481.0C808.2,478.5 823.1,460.5 825.0,458.0C826.9,455.5 825.6,455.9 825.0,456.0Z M681.0,452.0C680.9,452.4 685.0,462.2 687.0,465.0C689.0,467.8 698.8,478.0 701.0,480.0C703.2,482.0 707.3,484.3 709.0,485.0C710.7,485.7 718.6,487.9 718.0,487.0C717.4,486.1 706.0,478.6 703.0,476.0C700.0,473.4 690.2,463.4 688.0,461.0C685.8,458.6 681.1,451.6 681.0,452.0Z M424.0,443.0C426.0,444.0 431.9,450.4 433.0,452.0C434.1,453.6 434.6,458.1 435.0,459.0C435.4,459.9 436.8,460.4 437.0,461.0C437.2,461.6 437.3,464.3 437.0,465.0C436.7,465.7 435.4,467.6 434.0,468.0C432.6,468.4 424.3,469.1 423.0,469.0C421.7,468.9 421.0,468.2 421.0,467.0C421.0,465.8 423.1,458.4 423.0,457.0C422.9,455.6 420.8,453.4 420.0,453.0C419.2,452.6 416.6,451.9 415.0,453.0C413.4,454.1 406.1,461.1 404.0,464.0C401.9,466.9 396.0,477.8 394.0,482.0C392.0,486.2 385.2,502.7 384.0,506.0C382.8,509.3 382.5,513.5 382.0,515.0C381.5,516.5 379.4,519.7 379.0,521.0C378.6,522.3 378.6,526.0 378.0,528.0C377.4,530.0 373.6,538.9 373.0,541.0C372.4,543.1 372.8,545.7 372.0,549.0C371.2,552.3 365.7,570.9 365.0,574.0C364.3,577.1 365.3,578.5 365.0,580.0C364.7,581.5 362.3,587.5 362.0,589.0C361.7,590.5 362.2,593.8 362.0,595.0C361.8,596.2 360.7,597.1 360.0,601.0C359.3,604.9 355.6,627.4 355.0,634.0C354.4,640.6 354.2,663.6 354.0,667.0C353.8,670.4 353.1,666.4 353.0,668.0C352.9,669.6 352.9,681.4 353.0,683.0C353.1,684.6 354.0,683.8 354.0,684.0C354.0,684.2 353.1,683.9 353.0,685.0C352.9,686.1 352.9,693.9 353.0,695.0C353.1,696.1 353.7,691.4 354.0,696.0C354.3,700.6 355.6,735.7 356.0,741.0C356.4,746.3 357.9,747.9 358.0,749.0C358.1,750.1 356.8,750.3 357.0,752.0C357.2,753.7 359.7,763.6 360.0,766.0C360.3,768.4 359.8,774.4 360.0,776.0C360.2,777.6 361.7,780.3 362.0,782.0C362.3,783.7 362.6,791.3 363.0,793.0C363.4,794.7 365.5,798.3 366.0,799.0C366.5,799.7 367.4,800.0 368.0,800.0C368.6,800.0 370.9,800.4 372.0,799.0C373.1,797.6 377.5,789.4 379.0,786.0C380.5,782.6 384.8,767.7 387.0,765.0C389.2,762.3 399.4,759.3 401.0,759.0C402.6,758.7 404.1,758.5 403.0,762.0C401.9,765.5 392.9,787.8 390.0,794.0C387.1,800.2 376.1,820.6 374.0,824.0C371.9,827.4 371.4,827.7 369.0,828.0C366.6,828.3 353.6,827.5 350.0,827.0C346.4,826.5 335.3,823.4 333.0,823.0C330.7,822.6 329.4,823.4 327.0,823.0C324.6,822.6 311.6,819.4 309.0,819.0C306.4,818.6 302.4,819.2 301.0,819.0C299.6,818.8 297.9,817.3 295.0,817.0C292.1,816.7 276.3,815.8 272.0,816.0C267.7,816.2 254.3,819.0 252.0,819.0C249.7,819.0 249.5,823.1 249.0,816.0C248.5,808.9 247.1,754.9 247.0,748.0C246.9,741.1 247.8,749.7 248.0,747.0C248.2,744.3 248.7,724.3 249.0,721.0C249.3,717.7 250.6,717.8 251.0,714.0C251.4,710.2 252.7,686.2 253.0,683.0C253.3,679.8 253.6,684.9 254.0,682.0C254.4,679.1 255.8,661.3 257.0,654.0C258.2,646.7 264.2,616.7 266.0,609.0C267.8,601.3 273.9,580.5 275.0,577.0C276.1,573.5 275.4,578.5 277.0,574.0C278.6,569.5 288.2,539.5 291.0,532.0C293.8,524.5 302.0,505.3 305.0,499.0C308.0,492.7 318.2,473.5 321.0,469.0C323.8,464.5 330.2,455.8 333.0,454.0C335.8,452.2 345.9,451.4 349.0,451.0C352.1,450.6 359.6,450.7 364.0,450.0C368.4,449.3 388.9,444.6 393.0,444.0C397.1,443.4 403.0,444.2 405.0,444.0C407.0,443.8 411.1,442.1 413.0,442.0C414.9,441.9 422.0,442.0 424.0,443.0Z M1004.0,389.0C1006.3,389.7 1011.8,393.4 1014.0,395.0C1016.2,396.6 1023.3,402.5 1026.0,405.0C1028.7,407.5 1038.3,417.0 1041.0,420.0C1043.7,423.0 1050.9,431.8 1053.0,435.0C1055.1,438.2 1060.9,449.5 1062.0,452.0C1063.1,454.5 1063.6,459.0 1064.0,460.0C1064.4,461.0 1065.6,460.6 1066.0,462.0C1066.4,463.4 1068.0,470.9 1068.0,474.0C1068.0,477.1 1066.5,490.3 1066.0,493.0C1065.5,495.7 1064.2,498.6 1063.0,501.0C1061.8,503.4 1056.8,513.5 1054.0,517.0C1051.2,520.5 1039.1,532.9 1035.0,536.0C1030.9,539.1 1016.7,546.2 1013.0,548.0C1009.3,549.8 1000.2,553.3 998.0,554.0C995.8,554.7 992.0,554.7 991.0,555.0C990.0,555.3 991.4,556.1 988.0,557.0C984.6,557.9 961.0,563.3 957.0,564.0C953.0,564.7 949.0,564.1 948.0,564.0C947.0,563.9 946.4,564.3 947.0,563.0C947.6,561.7 953.0,553.2 954.0,551.0C955.0,548.8 956.6,544.0 957.0,541.0C957.4,538.0 958.3,525.3 958.0,521.0C957.7,516.7 955.3,503.0 954.0,498.0C952.7,493.0 946.4,474.8 945.0,471.0C943.6,467.2 940.7,461.8 940.0,460.0C939.3,458.2 938.2,454.3 938.0,453.0C937.8,451.7 937.5,447.9 938.0,447.0C938.5,446.1 942.2,444.3 943.0,444.0C943.8,443.7 943.9,444.7 946.0,444.0C948.1,443.3 961.2,437.9 964.0,437.0C966.8,436.1 972.7,435.4 974.0,435.0C975.3,434.6 975.5,433.4 977.0,433.0C978.5,432.6 987.4,431.4 989.0,431.0C990.6,430.6 993.7,429.5 993.0,429.0C992.3,428.5 984.4,426.2 982.0,426.0C979.6,425.8 971.8,426.6 969.0,427.0C966.2,427.4 956.9,429.2 954.0,430.0C951.1,430.8 941.8,434.5 940.0,435.0C938.2,435.5 936.8,435.4 936.0,435.0C935.2,434.6 932.8,433.1 932.0,431.0C931.2,428.9 928.0,416.0 928.0,414.0C928.0,412.0 930.3,411.8 932.0,411.0C933.7,410.2 941.8,407.6 945.0,406.0C948.2,404.4 960.7,396.6 964.0,395.0C967.3,393.4 975.3,390.7 978.0,390.0C980.7,389.3 988.4,388.1 991.0,388.0C993.6,387.9 1001.7,388.3 1004.0,389.0Z M1146.0,276.0C1145.7,275.9 1144.0,276.8 1143.0,278.0C1142.0,279.2 1137.4,285.5 1136.0,288.0C1134.6,290.5 1130.1,300.1 1129.0,303.0C1127.9,305.9 1125.3,314.3 1125.0,317.0C1124.7,319.7 1125.6,329.0 1126.0,330.0C1126.4,331.0 1128.4,328.8 1129.0,327.0C1129.6,325.2 1130.8,315.9 1132.0,312.0C1133.2,308.1 1139.6,291.3 1141.0,288.0C1142.4,284.7 1145.5,280.2 1146.0,279.0C1146.5,277.8 1146.3,276.1 1146.0,276.0Z M1128.0,264.0C1127.3,264.4 1122.6,268.7 1121.0,271.0C1119.4,273.3 1113.3,284.2 1112.0,287.0C1110.7,289.8 1108.7,296.3 1108.0,299.0C1107.3,301.7 1105.2,311.3 1105.0,314.0C1104.8,316.7 1105.6,325.0 1106.0,326.0C1106.4,327.0 1108.5,325.6 1109.0,324.0C1109.5,322.4 1110.3,313.2 1111.0,310.0C1111.7,306.8 1114.3,296.3 1116.0,292.0C1117.7,287.7 1126.8,269.8 1128.0,267.0C1129.2,264.2 1128.7,263.6 1128.0,264.0Z M1371.0,264.0C1373.5,263.4 1371.5,263.0 1369.0,263.0C1366.5,263.0 1349.6,263.6 1346.0,264.0C1342.4,264.4 1336.1,266.0 1333.0,267.0C1329.9,268.0 1317.9,272.7 1315.0,274.0C1312.1,275.3 1306.6,278.3 1304.0,280.0C1301.4,281.7 1291.3,289.0 1289.0,291.0C1286.7,293.0 1282.2,298.4 1281.0,300.0C1279.8,301.6 1277.4,306.0 1277.0,307.0C1276.6,308.0 1275.9,310.9 1277.0,310.0C1278.1,309.1 1286.0,299.9 1288.0,298.0C1290.0,296.1 1293.6,293.1 1297.0,291.0C1300.4,288.9 1317.3,279.2 1322.0,277.0C1326.7,274.8 1339.1,270.3 1344.0,269.0C1348.9,267.7 1368.5,264.6 1371.0,264.0Z M1325.0,256.0C1324.4,255.9 1321.1,255.4 1319.0,256.0C1316.9,256.6 1306.1,261.0 1304.0,262.0C1301.9,263.0 1299.3,264.9 1298.0,266.0C1296.7,267.1 1291.8,272.0 1291.0,273.0C1290.2,274.0 1288.9,276.5 1290.0,276.0C1291.1,275.5 1298.5,269.9 1302.0,268.0C1305.5,266.1 1322.7,258.2 1325.0,257.0C1327.3,255.8 1325.6,256.1 1325.0,256.0Z M1432.0,274.0C1432.9,276.3 1434.7,283.1 1435.0,286.0C1435.3,288.9 1435.5,299.9 1435.0,303.0C1434.5,306.1 1431.1,314.6 1430.0,317.0C1428.9,319.4 1425.4,325.1 1424.0,327.0C1422.6,328.9 1417.9,334.3 1416.0,336.0C1414.1,337.7 1407.5,342.5 1405.0,344.0C1402.5,345.5 1393.8,349.9 1391.0,351.0C1388.2,352.1 1378.7,354.4 1377.0,355.0C1375.3,355.6 1374.7,356.8 1374.0,357.0C1373.3,357.2 1371.7,356.6 1370.0,357.0C1368.3,357.4 1361.1,360.2 1357.0,361.0C1352.9,361.8 1332.3,364.7 1329.0,365.0C1325.7,365.3 1324.8,364.0 1324.0,364.0C1323.2,364.0 1325.2,365.0 1321.0,365.0C1316.8,365.0 1286.0,364.2 1282.0,364.0C1278.0,363.8 1282.9,363.2 1281.0,363.0C1279.1,362.8 1265.6,362.3 1263.0,362.0C1260.4,361.7 1256.1,360.4 1255.0,360.0C1253.9,359.6 1253.5,358.2 1252.0,358.0C1250.5,357.8 1241.3,357.9 1240.0,358.0C1238.7,358.1 1243.4,358.8 1239.0,359.0C1234.6,359.2 1200.4,359.8 1196.0,360.0C1191.6,360.2 1195.2,361.0 1195.0,361.0C1194.8,361.0 1196.3,360.1 1194.0,360.0C1191.7,359.9 1174.3,359.9 1172.0,360.0C1169.7,360.1 1171.6,361.0 1171.0,361.0C1170.4,361.0 1166.6,360.0 1166.0,360.0C1165.4,360.0 1169.3,360.8 1165.0,361.0C1160.7,361.2 1127.3,361.8 1123.0,362.0C1118.7,362.2 1124.0,363.0 1122.0,363.0C1120.0,363.0 1105.0,362.0 1103.0,362.0C1101.0,362.0 1105.7,362.9 1102.0,363.0C1098.3,363.1 1069.7,362.9 1066.0,363.0C1062.3,363.1 1069.4,363.8 1065.0,364.0C1060.6,364.2 1026.4,364.8 1022.0,365.0C1017.6,365.2 1022.5,365.9 1021.0,366.0C1019.5,366.1 1011.2,365.5 1007.0,366.0C1002.8,366.5 981.9,370.7 979.0,371.0C976.1,371.3 977.6,370.3 978.0,369.0C978.4,367.7 982.5,359.8 983.0,358.0C983.5,356.2 983.8,350.4 983.0,351.0C982.2,351.6 977.2,361.0 975.0,364.0C972.8,367.0 964.5,377.7 961.0,381.0C957.5,384.3 943.5,394.7 940.0,397.0C936.5,399.3 927.7,403.4 926.0,404.0C924.3,404.6 923.7,404.0 923.0,403.0C922.3,402.0 920.4,396.2 919.0,394.0C917.6,391.8 909.0,383.8 909.0,381.0C909.0,378.2 917.4,368.7 919.0,366.0C920.6,363.3 923.7,357.1 925.0,354.0C926.3,350.9 930.8,339.3 932.0,335.0C933.2,330.7 936.5,315.2 937.0,311.0C937.5,306.8 937.2,295.0 937.0,293.0C936.8,291.0 935.4,291.2 935.0,291.0C934.6,290.8 933.3,290.8 933.0,291.0C932.7,291.2 932.4,290.8 932.0,293.0C931.6,295.2 930.2,308.2 929.0,313.0C927.8,317.8 921.8,336.6 920.0,341.0C918.2,345.4 913.1,354.0 911.0,357.0C908.9,360.0 900.7,369.7 899.0,371.0C897.3,372.3 894.8,370.4 894.0,370.0C893.2,369.6 893.3,368.4 891.0,367.0C888.7,365.6 874.2,357.6 871.0,356.0C867.8,354.4 863.1,352.4 859.0,351.0C854.9,349.6 833.7,343.4 830.0,342.0C826.3,340.6 822.9,339.0 822.0,337.0C821.1,335.0 820.9,324.0 821.0,322.0C821.1,320.0 822.8,318.3 823.0,317.0C823.2,315.7 822.5,311.5 823.0,309.0C823.5,306.5 827.1,294.5 828.0,292.0C828.9,289.5 831.7,285.0 832.0,284.0C832.3,283.0 831.4,282.1 831.0,282.0C830.6,281.9 828.8,282.4 828.0,283.0C827.2,283.6 824.1,286.5 823.0,288.0C821.9,289.5 818.1,295.5 817.0,298.0C815.9,300.5 812.7,310.0 812.0,313.0C811.3,316.0 810.4,326.3 810.0,328.0C809.6,329.7 808.5,329.8 808.0,330.0C807.5,330.2 807.8,331.4 805.0,330.0C802.2,328.6 784.4,318.0 780.0,316.0C775.6,314.0 764.9,310.7 761.0,310.0C757.1,309.3 744.2,308.9 741.0,309.0C737.8,309.1 731.3,310.4 729.0,311.0C726.7,311.6 720.1,313.9 718.0,315.0C715.9,316.1 708.3,321.4 708.0,322.0C707.7,322.6 713.9,321.3 715.0,321.0C716.1,320.7 716.0,319.2 719.0,319.0C722.0,318.8 741.2,318.8 745.0,319.0C748.8,319.2 754.4,320.2 757.0,321.0C759.6,321.8 769.3,326.4 771.0,327.0C772.7,327.6 772.5,326.4 774.0,327.0C775.5,327.6 782.1,330.7 786.0,333.0C789.9,335.3 804.8,346.4 813.0,350.0C821.2,353.6 860.8,366.2 868.0,369.0C875.2,371.8 882.1,376.1 885.0,378.0C887.9,379.9 895.0,385.9 897.0,388.0C899.0,390.1 903.7,396.5 905.0,399.0C906.3,401.5 909.3,411.4 910.0,413.0C910.7,414.6 910.4,409.6 912.0,415.0C913.6,420.4 924.8,461.6 926.0,467.0C927.2,472.4 924.7,468.8 924.0,469.0C923.3,469.2 920.4,468.7 919.0,469.0C917.6,469.3 912.0,471.1 910.0,472.0C908.0,472.9 901.7,475.9 899.0,478.0C896.3,480.1 885.2,490.4 883.0,493.0C880.8,495.6 877.7,502.4 877.0,504.0C876.3,505.6 876.1,507.6 876.0,509.0C875.9,510.4 875.8,516.0 876.0,518.0C876.2,520.0 877.0,526.1 878.0,529.0C879.0,531.9 884.7,544.6 886.0,547.0C887.3,549.4 889.9,552.2 891.0,553.0C892.1,553.8 897.0,555.7 897.0,555.0C897.0,554.3 892.1,548.1 891.0,546.0C889.9,543.9 886.8,536.5 886.0,534.0C885.2,531.5 883.3,523.7 883.0,521.0C882.7,518.3 882.4,509.3 883.0,507.0C883.6,504.7 886.9,500.2 889.0,498.0C891.1,495.8 901.3,486.9 904.0,485.0C906.7,483.1 913.6,479.7 916.0,479.0C918.4,478.3 926.4,477.8 928.0,478.0C929.6,478.2 930.8,478.8 932.0,481.0C933.2,483.2 938.7,496.4 940.0,500.0C941.3,503.6 944.5,514.6 945.0,517.0C945.5,519.4 944.9,523.2 945.0,524.0C945.1,524.8 946.0,523.3 946.0,525.0C946.0,526.7 945.7,538.1 945.0,541.0C944.3,543.9 941.1,551.3 939.0,554.0C936.9,556.7 927.6,565.8 924.0,568.0C920.4,570.2 907.8,575.1 903.0,576.0C898.2,576.9 880.7,577.4 876.0,577.0C871.3,576.6 859.3,573.1 856.0,572.0C852.7,570.9 845.8,567.6 843.0,566.0C840.2,564.4 831.0,558.5 828.0,556.0C825.0,553.5 815.5,544.1 813.0,541.0C810.5,537.9 804.4,527.7 803.0,525.0C801.6,522.3 799.6,516.2 799.0,514.0C798.4,511.8 797.2,504.8 797.0,503.0C796.8,501.2 796.8,497.5 797.0,496.0C797.2,494.5 798.8,490.0 799.0,488.0C799.2,486.0 798.7,478.1 799.0,476.0C799.3,473.9 800.5,470.0 802.0,467.0C803.5,464.0 812.8,448.4 814.0,446.0C815.2,443.6 814.8,442.8 814.0,443.0C813.2,443.2 807.6,446.5 806.0,448.0C804.4,449.5 800.0,454.5 798.0,458.0C796.0,461.5 787.7,480.3 786.0,483.0C784.3,485.7 783.2,484.9 781.0,485.0C778.8,485.1 767.0,484.5 764.0,484.0C761.0,483.5 753.4,481.0 751.0,480.0C748.6,479.0 741.9,475.2 740.0,474.0C738.1,472.8 733.9,469.7 732.0,468.0C730.1,466.3 723.7,460.6 721.0,457.0C718.3,453.4 707.1,435.6 705.0,432.0C702.9,428.4 700.6,422.7 700.0,421.0C699.4,419.3 699.1,414.6 699.0,415.0C698.9,415.4 698.8,423.0 699.0,425.0C699.2,427.0 700.4,432.8 701.0,435.0C701.6,437.2 703.9,444.4 705.0,447.0C706.1,449.6 710.4,458.3 712.0,461.0C713.6,463.7 718.0,470.7 721.0,474.0C724.0,477.3 740.4,490.4 742.0,494.0C743.6,497.6 738.3,506.8 737.0,510.0C735.7,513.2 730.9,522.8 729.0,526.0C727.1,529.2 720.4,539.0 718.0,542.0C715.6,545.0 708.1,553.1 705.0,556.0C701.9,558.9 690.8,568.2 687.0,571.0C683.2,573.8 670.9,581.7 667.0,584.0C663.1,586.3 650.2,593.0 648.0,594.0C645.8,595.0 646.9,593.2 645.0,594.0C643.1,594.8 634.1,600.0 629.0,602.0C623.9,604.0 597.8,612.8 594.0,614.0C590.2,615.2 591.6,613.8 591.0,614.0C590.4,614.2 588.7,615.8 588.0,616.0C587.3,616.2 584.9,615.8 584.0,616.0C583.1,616.2 580.3,617.8 579.0,618.0C577.7,618.2 571.8,617.9 571.0,618.0C570.2,618.1 569.6,618.6 571.0,619.0C572.4,619.4 582.1,621.7 585.0,622.0C587.9,622.3 598.4,622.1 600.0,622.0C601.6,621.9 600.6,621.0 601.0,621.0C601.4,621.0 601.6,622.4 604.0,622.0C606.4,621.6 619.6,618.8 625.0,617.0C630.4,615.2 654.5,605.2 658.0,604.0C661.5,602.8 661.0,603.8 660.0,605.0C659.0,606.2 651.9,613.3 648.0,616.0C644.1,618.7 623.7,630.3 621.0,632.0C618.3,633.7 619.4,633.2 621.0,633.0C622.6,632.8 633.5,631.1 637.0,630.0C640.5,628.9 650.2,625.2 656.0,622.0C661.8,618.8 690.4,600.4 695.0,598.0C699.6,595.6 701.1,597.8 702.0,598.0C702.9,598.2 704.7,598.7 704.0,600.0C703.3,601.3 696.9,608.1 695.0,611.0C693.1,613.9 686.5,625.0 685.0,629.0C683.5,633.0 680.5,647.5 680.0,651.0C679.5,654.5 679.8,662.1 680.0,664.0C680.2,665.9 681.7,668.4 682.0,670.0C682.3,671.6 682.4,677.7 683.0,680.0C683.6,682.3 685.9,689.1 688.0,693.0C690.1,696.9 700.7,714.7 704.0,719.0C707.3,723.3 719.2,733.9 721.0,736.0C722.8,738.1 722.2,739.3 722.0,740.0C721.8,740.7 721.1,741.7 719.0,743.0C716.9,744.3 705.7,751.1 701.0,753.0C696.3,754.9 676.8,760.8 672.0,762.0C667.2,763.2 658.2,764.7 653.0,765.0C647.8,765.3 623.4,765.1 620.0,765.0C616.6,764.9 620.5,764.2 619.0,764.0C617.5,763.8 608.8,763.8 605.0,763.0C601.2,762.2 585.1,757.5 581.0,756.0C576.9,754.5 568.2,750.7 564.0,748.0C559.8,745.3 543.0,732.3 539.0,729.0C535.0,725.7 531.0,715.8 524.0,715.0C517.0,714.2 477.6,719.7 469.0,721.0C460.4,722.3 443.9,726.9 438.0,728.0C432.1,729.1 413.9,731.3 410.0,732.0C406.1,732.7 400.8,734.7 399.0,735.0C397.2,735.3 394.0,734.6 392.0,735.0C390.0,735.4 380.9,738.6 379.0,739.0C377.1,739.4 373.8,739.2 373.0,739.0C372.2,738.8 371.4,740.7 371.0,737.0C370.6,733.3 369.3,705.6 369.0,702.0C368.7,698.4 368.1,703.0 368.0,701.0C367.9,699.0 367.7,684.2 368.0,682.0C368.3,679.8 364.8,680.8 371.0,679.0C377.2,677.2 423.8,665.7 430.0,664.0C436.2,662.3 431.3,662.6 433.0,662.0C434.7,661.4 445.4,658.6 447.0,658.0C448.6,657.4 450.1,656.2 449.0,656.0C447.9,655.8 439.8,655.6 436.0,656.0C432.2,656.4 417.4,658.7 411.0,660.0C404.6,661.3 376.3,668.4 372.0,669.0C367.7,669.6 368.3,668.7 368.0,666.0C367.7,663.3 368.8,644.5 369.0,642.0C369.2,639.5 369.6,644.1 370.0,641.0C370.4,637.9 371.0,621.4 373.0,611.0C375.0,600.6 386.9,548.7 390.0,537.0C393.1,525.3 402.1,498.6 404.0,494.0C405.9,489.4 407.9,491.3 409.0,491.0C410.1,490.7 413.0,491.4 415.0,491.0C417.0,490.6 426.7,487.5 429.0,487.0C431.3,486.5 433.3,487.1 438.0,486.0C442.7,484.9 471.7,476.9 476.0,476.0C480.3,475.1 480.6,476.4 481.0,477.0C481.4,477.6 480.0,481.4 480.0,482.0C480.0,482.6 480.5,483.0 481.0,483.0C481.5,483.0 483.1,483.7 485.0,482.0C486.9,480.3 495.5,471.8 500.0,466.0C504.5,460.2 521.9,433.4 530.0,424.0C538.1,414.6 573.0,379.8 581.0,372.0C589.0,364.2 603.3,351.5 610.0,346.0C616.7,340.5 641.5,321.7 648.0,317.0C654.5,312.3 667.3,303.6 675.0,299.0C682.7,294.4 718.2,274.5 725.0,271.0C731.8,267.5 741.0,264.9 743.0,264.0C745.0,263.1 744.5,262.2 745.0,262.0C745.5,261.8 745.3,263.0 748.0,262.0C750.7,261.0 768.9,253.1 772.0,252.0C775.1,250.9 776.9,251.6 779.0,251.0C781.1,250.4 788.1,247.1 793.0,246.0C797.9,244.9 821.8,240.7 828.0,240.0C834.2,239.3 852.2,239.2 855.0,239.0C857.8,238.8 853.5,238.0 856.0,238.0C858.5,238.0 874.3,238.3 880.0,239.0C885.7,239.7 908.7,244.4 913.0,245.0C917.3,245.6 921.9,245.1 923.0,245.0C924.1,244.9 923.8,244.0 924.0,244.0C924.2,244.0 923.1,244.9 925.0,245.0C926.9,245.1 941.1,244.9 943.0,245.0C944.9,245.1 941.8,245.9 944.0,246.0C946.2,246.1 962.8,245.9 965.0,246.0C967.2,246.1 962.1,246.8 966.0,247.0C969.9,247.2 1000.1,247.8 1004.0,248.0C1007.9,248.2 1001.4,248.9 1005.0,249.0C1008.6,249.1 1036.4,248.9 1040.0,249.0C1043.6,249.1 1040.5,250.0 1041.0,250.0C1041.5,250.0 1043.9,249.0 1045.0,249.0C1046.1,249.0 1051.2,250.0 1052.0,250.0C1052.8,250.0 1048.9,249.1 1053.0,249.0C1057.1,248.9 1088.9,249.1 1093.0,249.0C1097.1,248.9 1093.6,248.0 1094.0,248.0C1094.4,248.0 1096.6,249.0 1097.0,249.0C1097.4,249.0 1096.2,248.1 1098.0,248.0C1099.8,247.9 1113.2,248.1 1115.0,248.0C1116.8,247.9 1111.7,247.1 1116.0,247.0C1120.3,246.9 1153.7,247.1 1158.0,247.0C1162.3,246.9 1149.2,246.1 1159.0,246.0C1168.8,245.9 1246.2,245.9 1256.0,246.0C1265.8,246.1 1255.1,246.8 1257.0,247.0C1258.9,247.2 1272.1,248.2 1275.0,248.0C1277.9,247.8 1283.5,245.4 1286.0,245.0C1288.5,244.6 1297.0,244.4 1300.0,244.0C1303.0,243.6 1309.7,241.5 1316.0,241.0C1322.3,240.5 1355.5,238.8 1363.0,239.0C1370.5,239.2 1386.4,242.0 1391.0,243.0C1395.6,244.0 1406.5,248.0 1409.0,249.0C1411.5,250.0 1414.3,251.6 1416.0,253.0C1417.7,254.4 1424.4,260.9 1426.0,263.0C1427.6,265.1 1431.1,271.7 1432.0,274.0Z M1449.0,269.0C1447.8,265.8 1443.5,259.0 1442.0,257.0C1440.5,255.0 1436.7,251.0 1434.0,249.0C1431.3,247.0 1419.6,239.1 1415.0,237.0C1410.4,234.9 1391.7,229.1 1388.0,228.0C1384.3,226.9 1381.1,226.3 1378.0,226.0C1374.9,225.7 1359.2,225.2 1357.0,225.0C1354.8,224.8 1356.2,224.0 1356.0,224.0C1355.8,224.0 1355.2,225.0 1355.0,225.0C1354.8,225.0 1356.7,224.1 1354.0,224.0C1351.3,223.9 1330.7,223.9 1328.0,224.0C1325.3,224.1 1328.2,224.9 1327.0,225.0C1325.8,225.1 1317.2,224.9 1316.0,225.0C1314.8,225.1 1315.8,225.9 1315.0,226.0C1314.2,226.1 1308.8,225.9 1308.0,226.0C1307.2,226.1 1307.2,227.0 1307.0,227.0C1306.8,227.0 1306.2,226.0 1306.0,226.0C1305.8,226.0 1307.8,226.7 1305.0,227.0C1302.2,227.3 1280.8,228.7 1278.0,229.0C1275.2,229.3 1288.7,230.0 1277.0,230.0C1265.3,230.0 1172.7,229.0 1161.0,229.0C1149.3,229.0 1161.7,229.9 1160.0,230.0C1158.3,230.1 1145.7,229.9 1144.0,230.0C1142.3,230.1 1145.4,230.9 1143.0,231.0C1140.6,231.1 1123.7,230.8 1120.0,231.0C1116.3,231.2 1114.2,232.7 1106.0,233.0C1097.8,233.3 1044.9,234.0 1038.0,234.0C1031.1,234.0 1038.6,233.1 1037.0,233.0C1035.4,232.9 1023.6,233.1 1022.0,233.0C1020.4,232.9 1021.2,232.0 1021.0,232.0C1020.8,232.0 1020.2,233.0 1020.0,233.0C1019.8,233.0 1020.6,232.1 1019.0,232.0C1017.4,231.9 1006.7,232.2 1004.0,232.0C1001.3,231.8 996.0,230.3 992.0,230.0C988.0,229.7 967.7,229.3 964.0,229.0C960.3,228.7 958.2,227.2 955.0,227.0C951.8,226.8 934.4,227.1 932.0,227.0C929.6,226.9 932.7,226.2 931.0,226.0C929.3,225.8 917.2,225.3 915.0,225.0C912.8,224.7 911.4,223.3 909.0,223.0C906.6,222.7 892.9,222.2 891.0,222.0C889.1,221.8 891.7,221.1 890.0,221.0C888.3,220.9 875.7,221.1 874.0,221.0C872.3,220.9 875.4,220.1 873.0,220.0C870.6,219.9 852.4,219.9 850.0,220.0C847.6,220.1 850.5,220.9 849.0,221.0C847.5,221.1 837.2,220.8 835.0,221.0C832.8,221.2 827.9,222.9 827.0,223.0C826.1,223.1 831.4,221.1 826.0,222.0C820.6,222.9 781.0,230.1 773.0,232.0C765.0,233.9 751.1,239.1 746.0,241.0C740.9,242.9 727.7,248.4 722.0,251.0C716.3,253.6 696.7,262.8 689.0,267.0C681.3,271.2 652.7,288.0 645.0,293.0C637.3,298.0 619.7,310.7 612.0,317.0C604.3,323.3 576.2,348.3 568.0,356.0C559.8,363.7 535.9,387.7 530.0,394.0C524.1,400.3 513.2,413.4 509.0,419.0C504.8,424.6 491.0,446.3 488.0,450.0C485.0,453.7 482.5,454.8 479.0,456.0C475.5,457.2 455.8,461.6 453.0,462.0C450.2,462.4 451.2,460.6 451.0,460.0C450.8,459.4 451.3,457.3 451.0,456.0C450.7,454.7 448.8,448.9 448.0,447.0C447.2,445.1 444.0,438.6 443.0,437.0C442.0,435.4 439.2,432.0 438.0,431.0C436.8,430.0 432.9,427.5 431.0,427.0C429.1,426.5 420.3,426.0 419.0,426.0C417.7,426.0 420.6,426.8 418.0,427.0C415.4,427.2 397.9,427.5 393.0,428.0C388.1,428.5 372.4,431.6 369.0,432.0C365.6,432.4 360.5,432.9 359.0,432.0C357.5,431.1 355.0,424.4 354.0,423.0C353.0,421.6 350.1,418.7 349.0,418.0C347.9,417.3 345.9,416.0 343.0,416.0C340.1,416.0 326.3,417.0 320.0,418.0C313.7,419.0 285.5,425.1 280.0,426.0C274.5,426.9 268.2,426.6 265.0,427.0C261.8,427.4 255.5,429.6 248.0,430.0C240.5,430.4 195.9,431.0 190.0,431.0C184.1,431.0 190.5,430.1 189.0,430.0C187.5,429.9 176.5,430.1 175.0,430.0C173.5,429.9 176.2,429.1 174.0,429.0C171.8,428.9 156.6,427.0 153.0,429.0C149.4,431.0 139.6,446.7 138.0,449.0C136.4,451.3 137.6,451.2 137.0,452.0C136.4,452.8 134.1,454.0 132.0,457.0C129.9,460.0 118.4,477.9 116.0,482.0C113.6,486.1 109.2,495.9 108.0,498.0C106.8,500.1 104.8,501.6 104.0,503.0C103.2,504.4 100.4,510.8 100.0,512.0C99.6,513.2 100.4,514.1 100.0,515.0C99.6,515.9 96.4,520.1 96.0,521.0C95.6,521.9 96.6,522.5 96.0,524.0C95.4,525.5 90.7,534.2 90.0,536.0C89.3,537.8 89.3,541.2 89.0,542.0C88.7,542.8 87.9,541.4 87.0,544.0C86.1,546.6 81.0,564.0 80.0,568.0C79.0,572.0 77.2,582.2 77.0,584.0C76.8,585.8 78.1,585.4 78.0,586.0C77.9,586.6 76.2,588.9 76.0,590.0C75.8,591.1 76.2,595.5 76.0,597.0C75.8,598.5 74.2,603.5 74.0,605.0C73.8,606.5 73.8,611.0 74.0,612.0C74.2,613.0 75.2,615.3 76.0,615.0C76.8,614.7 80.3,614.1 82.0,609.0C83.7,603.9 91.7,568.7 93.0,564.0C94.3,559.3 94.6,563.2 95.0,562.0C95.4,560.8 96.4,553.8 97.0,552.0C97.6,550.2 100.5,545.4 101.0,544.0C101.5,542.6 101.3,539.7 102.0,538.0C102.7,536.3 107.2,528.9 108.0,527.0C108.8,525.1 108.1,523.1 110.0,519.0C111.9,514.9 123.2,492.4 127.0,486.0C130.8,479.6 141.9,458.0 148.0,455.0C154.1,452.0 182.1,456.2 188.0,456.0C193.9,455.8 203.1,453.4 207.0,453.0C210.9,452.6 223.9,452.4 227.0,452.0C230.1,451.6 236.7,449.2 238.0,449.0C239.3,448.8 238.6,450.1 240.0,450.0C241.4,449.9 250.3,448.1 252.0,448.0C253.7,447.9 255.8,449.1 257.0,449.0C258.2,448.9 262.3,447.2 264.0,447.0C265.7,446.8 272.5,447.2 274.0,447.0C275.5,446.8 276.5,445.4 279.0,445.0C281.5,444.6 295.2,443.6 299.0,443.0C302.8,442.4 314.9,439.3 317.0,439.0C319.1,438.7 319.6,439.7 320.0,440.0C320.4,440.3 322.3,439.8 321.0,442.0C319.7,444.2 310.3,456.3 307.0,462.0C303.7,467.7 292.0,489.9 288.0,499.0C284.0,508.1 270.4,543.4 267.0,553.0C263.6,562.6 256.0,588.0 254.0,595.0C252.0,602.0 247.9,618.7 247.0,623.0C246.1,627.3 245.5,635.4 245.0,638.0C244.5,640.6 242.4,646.5 242.0,649.0C241.6,651.5 241.3,661.0 241.0,663.0C240.7,665.0 239.3,666.9 239.0,669.0C238.7,671.1 238.4,681.0 238.0,684.0C237.6,687.0 235.3,696.5 235.0,699.0C234.7,701.5 235.1,707.9 235.0,709.0C234.9,710.1 234.2,707.5 234.0,710.0C233.8,712.5 233.3,730.6 233.0,734.0C232.7,737.4 231.1,742.8 231.0,744.0C230.9,745.2 232.0,745.7 232.0,746.0C232.0,746.3 231.1,745.7 231.0,747.0C230.9,748.3 233.0,755.5 231.0,759.0C229.0,762.5 214.7,777.4 211.0,782.0C207.3,786.6 195.7,802.5 194.0,805.0C192.3,807.5 193.8,806.8 194.0,807.0C194.2,807.2 193.6,809.5 196.0,807.0C198.4,804.5 215.4,785.2 218.0,782.0C220.6,778.8 220.9,776.4 222.0,775.0C223.1,773.6 228.2,768.6 229.0,768.0C229.8,767.4 229.9,765.8 230.0,769.0C230.1,772.2 229.9,796.8 230.0,800.0C230.1,803.2 230.9,799.4 231.0,801.0C231.1,802.6 231.1,814.4 231.0,816.0C230.9,817.6 230.0,814.8 230.0,817.0C230.0,819.2 231.2,835.4 231.0,838.0C230.8,840.6 230.1,843.2 228.0,843.0C225.9,842.8 212.2,837.0 210.0,836.0C207.8,835.0 207.9,833.8 206.0,833.0C204.1,832.2 193.7,828.7 191.0,828.0C188.3,827.3 182.2,826.2 179.0,826.0C175.8,825.8 161.1,826.1 159.0,826.0C156.9,825.9 158.3,824.9 158.0,825.0C157.7,825.1 157.3,826.7 156.0,827.0C154.7,827.3 146.4,827.7 145.0,828.0C143.6,828.3 142.7,829.8 142.0,830.0C141.3,830.2 140.1,829.5 138.0,830.0C135.9,830.5 123.3,834.5 121.0,835.0C118.7,835.5 116.3,834.7 115.0,835.0C113.7,835.3 109.2,837.6 108.0,838.0C106.8,838.4 104.1,839.0 103.0,839.0C101.9,839.0 97.9,837.8 97.0,838.0C96.1,838.2 94.3,840.4 94.0,841.0C93.7,841.6 93.2,841.9 94.0,844.0C94.8,846.1 101.0,859.5 102.0,862.0C103.0,864.5 103.3,868.2 104.0,869.0C104.7,869.8 105.6,870.5 109.0,870.0C112.4,869.5 133.3,864.7 138.0,864.0C142.7,863.3 153.5,863.3 156.0,863.0C158.5,862.7 160.2,861.2 163.0,861.0C165.8,860.8 179.0,860.5 184.0,861.0C189.0,861.5 206.4,864.4 213.0,866.0C219.6,867.6 245.4,875.9 250.0,877.0C254.6,878.1 257.4,877.4 259.0,877.0C260.6,876.6 264.3,874.8 266.0,873.0C267.7,871.2 274.1,861.9 276.0,859.0C277.9,856.1 284.1,845.7 285.0,844.0C285.9,842.3 284.6,842.5 285.0,842.0C285.4,841.5 286.3,839.2 289.0,839.0C291.7,838.8 307.8,839.5 312.0,840.0C316.2,840.5 328.9,843.7 331.0,844.0C333.1,844.3 331.3,842.8 333.0,843.0C334.7,843.2 343.7,845.7 348.0,846.0C352.3,846.3 373.1,846.1 376.0,846.0C378.9,845.9 376.7,845.0 377.0,845.0C377.3,845.0 378.0,846.5 379.0,846.0C380.0,845.5 385.2,842.2 387.0,840.0C388.8,837.8 394.6,828.5 397.0,824.0C399.4,819.5 408.9,800.0 411.0,795.0C413.1,790.0 416.6,777.6 418.0,774.0C419.4,770.4 424.1,761.3 425.0,759.0C425.9,756.7 426.4,752.3 427.0,751.0C427.6,749.7 427.1,747.2 431.0,746.0C434.9,744.8 459.7,740.0 466.0,739.0C472.3,738.0 491.1,736.4 494.0,736.0C496.9,735.6 493.6,735.2 495.0,735.0C496.4,734.8 506.3,733.9 508.0,734.0C509.7,734.1 511.5,735.6 512.0,736.0C512.5,736.4 509.8,735.4 513.0,738.0C516.2,740.6 539.4,758.7 544.0,762.0C548.6,765.3 555.5,769.4 559.0,771.0C562.5,772.6 573.9,776.6 579.0,778.0C584.1,779.4 602.1,784.4 610.0,785.0C617.9,785.6 652.6,784.3 658.0,784.0C663.4,783.7 662.7,782.2 664.0,782.0C665.3,781.8 667.2,782.8 671.0,782.0C674.8,781.2 698.3,774.8 702.0,774.0C705.7,773.2 706.8,773.8 708.0,774.0C709.2,774.2 711.1,775.8 714.0,776.0C716.9,776.2 733.2,776.3 737.0,776.0C740.8,775.7 749.0,773.9 752.0,773.0C755.0,772.1 765.0,767.6 767.0,767.0C769.0,766.4 769.3,766.2 772.0,767.0C774.7,767.8 790.1,773.9 794.0,775.0C797.9,776.1 808.9,777.5 811.0,778.0C813.1,778.5 813.7,779.8 815.0,780.0C816.3,780.2 823.0,779.9 824.0,780.0C825.0,780.1 821.5,781.0 825.0,781.0C828.5,781.0 854.9,780.2 859.0,780.0C863.1,779.8 863.5,779.7 866.0,779.0C868.5,778.3 880.4,774.8 884.0,773.0C887.6,771.2 899.3,763.2 902.0,761.0C904.7,758.8 908.8,754.1 911.0,751.0C913.2,747.9 922.2,733.4 924.0,730.0C925.8,726.6 928.3,719.5 929.0,717.0C929.7,714.5 930.6,706.6 931.0,705.0C931.4,703.4 932.8,702.2 933.0,701.0C933.2,699.8 932.7,694.1 933.0,693.0C933.3,691.9 933.9,690.6 936.0,690.0C938.1,689.4 949.7,688.3 954.0,687.0C958.3,685.7 975.9,678.4 979.0,677.0C982.1,675.6 983.3,674.5 985.0,673.0C986.7,671.5 994.3,663.9 996.0,662.0C997.7,660.1 1000.1,657.0 1002.0,654.0C1003.9,651.0 1013.1,635.9 1015.0,632.0C1016.9,628.1 1020.3,620.2 1021.0,615.0C1021.7,609.8 1022.2,584.5 1022.0,580.0C1021.8,575.5 1019.3,571.5 1019.0,570.0C1018.7,568.5 1016.9,566.6 1019.0,565.0C1021.1,563.4 1036.1,556.4 1040.0,554.0C1043.9,551.6 1054.5,544.2 1058.0,541.0C1061.5,537.8 1072.4,525.7 1075.0,522.0C1077.6,518.3 1082.8,507.2 1084.0,504.0C1085.2,500.8 1086.7,493.7 1087.0,490.0C1087.3,486.3 1087.5,471.3 1087.0,467.0C1086.5,462.7 1083.3,450.5 1082.0,447.0C1080.7,443.5 1075.8,434.9 1074.0,432.0C1072.2,429.1 1068.0,422.4 1064.0,418.0C1060.0,413.6 1036.6,391.3 1034.0,388.0C1031.4,384.7 1036.2,385.3 1038.0,385.0C1039.8,384.7 1050.5,385.1 1052.0,385.0C1053.5,384.9 1039.6,384.3 1053.0,384.0C1066.4,383.7 1172.6,382.3 1186.0,382.0C1199.4,381.7 1183.2,381.2 1187.0,381.0C1190.8,380.8 1220.2,380.2 1224.0,380.0C1227.8,379.8 1224.7,379.0 1225.0,379.0C1225.3,379.0 1225.2,380.0 1227.0,380.0C1228.8,380.0 1239.4,378.7 1243.0,379.0C1246.6,379.3 1258.2,382.4 1263.0,383.0C1267.8,383.6 1288.1,384.7 1291.0,385.0C1293.9,385.3 1287.4,385.9 1292.0,386.0C1296.6,386.1 1332.4,386.1 1337.0,386.0C1341.6,385.9 1336.0,385.2 1338.0,385.0C1340.0,384.8 1352.9,384.6 1357.0,384.0C1361.1,383.4 1375.2,380.1 1379.0,379.0C1382.8,377.9 1390.9,375.0 1395.0,373.0C1399.1,371.0 1415.7,362.1 1420.0,359.0C1424.3,355.9 1435.7,344.4 1438.0,342.0C1440.3,339.6 1441.7,337.3 1443.0,335.0C1444.3,332.7 1449.9,321.9 1451.0,319.0C1452.1,316.1 1453.7,309.0 1454.0,306.0C1454.3,303.0 1454.5,292.7 1454.0,289.0C1453.5,285.3 1450.2,272.2 1449.0,269.0Z"/></g>`;
      },
    },







    // OLED SSD1306 module, after the real part: black PCB, glass screen with
    // yellow top zone, header pins, mounting holes. props: lines
    oled: {
      size: [290, 230],
      draw(p) {
        const lines = p.lines || ['Bonjour !', '21.5°C'];
        const pinColors = ['#37474f', '#e53935', '#f2c14e', '#43a047'];
        let out = '';
        for (let i = 0; i < 4; i++) out += rect(-72 + i * 44, 78, 12, 62, pinColors[i], 4, `stroke="${INK}" stroke-width="3"`);
        out += rect(-140, -106, 280, 212, '#263238', 12, `stroke="${INK}" stroke-width="5"`);
        out += path('M96 -106 L140 -106 L140 106 L96 106 Z', '#37474f', 'none', 0);
        for (const [x, y] of [[-122, -88], [122, -88], [-122, 88], [122, 88]])
          out += circle(x, y, 9, '#eceff1', `stroke="${INK}" stroke-width="2.5"`);
        out += rect(-114, -84, 228, 136, '#0d2137', 6, `stroke="${INK}" stroke-width="3.5"`);
        out += rect(-114, -84, 228, 26, '#f9a825', 6, 'opacity="0.9"');
        out += text(0, -22, lines[0], 40, '#4fc3f7');
        if (lines[1]) out += text(0, 30, lines[1], 40, '#b9f27d');
        const names = ['GND', 'VCC', 'SCL', 'SDA'];
        for (let i = 0; i < 4; i++) {
          out += circle(-66 + i * 44, 76, 11, pinColors[i], `stroke="${INK}" stroke-width="2.5"`);
          out += text(-66 + i * 44, 100, names[i], 14, '#eceff1');
        }
        return out;
      },
    },





    // Simple robotic crane: lattice mast and jib, cab, counterweight,
    // trolley, hook and crate. props: lift 0..1
    robotcrane: {
      size: [330, 330],
      draw(p) {
        const lift = p.lift === undefined ? 0.5 : p.lift;
        const hookY = 84 - lift * 140;
        let out = rect(-122, 132, 244, 30, '#546e7a', 8, `stroke="${INK}" stroke-width="4.5"`);
        for (const x of [-88, 88]) out += circle(x, 147, 11, '#263238');
        out += rect(-100, -124, 42, 258, '#ffb300', 6, `stroke="${INK}" stroke-width="5"`);
        out += path('M-79 -124 V134', 'none', '#f59e0b', 10);
        for (let i = 0; i < 6; i++) out += path(`M-100 ${-92 + i * 42} L-58 ${-50 + i * 42} M-58 ${-92 + i * 42} L-100 ${-50 + i * 42}`, 'none', INK, 3);
        out += rect(-132, -160, 298, 38, '#ffb300', 8, `stroke="${INK}" stroke-width="5"`);
        for (let i = 0; i < 6; i++) out += path(`M${-114 + i * 47} -160 L${-67 + i * 47} -122`, 'none', INK, 3);
        out += rect(-156, -122, 46, 66, '#37474f', 6, `stroke="${INK}" stroke-width="4"`);
        out += path('M-79 -160 L84 -218 L152 -160', 'none', INK, 4);
        out += circle(-79, -196, 0, 'none');
        out += path('M-79 -160 V-196', 'none', INK, 5);
        out += rect(-52, -118, 52, 58, '#eceff1', 7, `stroke="${INK}" stroke-width="4"`);
        out += rect(-44, -108, 36, 32, '#b3e5fc', 4, `stroke="${INK}" stroke-width="3"`);
        out += rect(98, -122, 36, 26, '#37474f', 4, `stroke="${INK}" stroke-width="3.5"`);
        out += circle(107, -109, 7, '#90a4ae') + circle(125, -109, 7, '#90a4ae');
        out += path(`M116 -96 V${hookY}`, 'none', INK, 4);
        out += path(`M116 ${hookY} q-21 6 -15 25 q5 16 23 11`, 'none', INK, 7);
        out += path(`M116 ${hookY + 27} L86 ${hookY + 60} M116 ${hookY + 27} L146 ${hookY + 60}`, 'none', INK, 3.5);
        out += rect(80, hookY + 60, 72, 54, '#a1887f', 5, `stroke="${INK}" stroke-width="4.5"`);
        out += path(`M80 ${hookY + 87} H152 M116 ${hookY + 60} V${hookY + 114}`, 'none', INK, 3);
        return out;
      },
    },
  };

  // ---------- scene builder ----------
  // defineScene({width, height, duration, bg, title}, (s, t) => { ... })
  // bg: 'mat' (green cutting mat) | 'paper' | 'dark' | any CSS colour.
  function defineScene(config, draw) {
    const W = config.width || 1080, H = config.height || 1920;
    function scene(t) {
      STYLE = config.style || 'classic';
      const parts = [];
      // background
      if (config.bg === 'mat') {
        let bg = rect(0, 0, W, H, lc() ? '#8fc7ae' : '#0e7c66');
        const grid = lc() ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.16)';
        for (let x = 0; x <= W; x += 90) bg += path(`M${x} 0 V${H}`, 'none', grid, x % 450 === 0 ? 3 : 1.5);
        for (let y = 0; y <= H; y += 90) bg += path(`M0 ${y} H${W}`, 'none', grid, y % 450 === 0 ? 3 : 1.5);
        parts.push(bg);
      } else if (config.bg === 'dark') parts.push(rect(0, 0, W, H, '#142c36'));
      else if (config.bg && config.bg !== 'paper') parts.push(rect(0, 0, W, H, config.bg));
      else parts.push(rect(0, 0, W, H, lc() ? '#ffffff' : '#f8f6f0'));

      const s = {
        t, W, H, at: (start, dur, ease) => at(t, start, dur, ease),
        track: (keys, ease) => track(t, keys, ease),
        pulse: (period) => pulse(t, period),

        // background(stepsOrColour) — album panel: flat muted colour inside the
        // frame, darker floor band at the bottom, cream gutter outside. Pass the
        // steps list (each step may carry bg: '#...') and the colour cross-fades
        // at each step boundary, like moving to the next panel.
        background(src, opts = {}) {
          const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
          const css = (rgb) => `rgb(${rgb.map((v) => Math.round(v)).join(',')})`;
          const mix = (a, b, q) => a.map((v, i) => v + (b[i] - v) * q);
          let col = '#bcc7a8';
          if (typeof src === 'string') col = src;
          else if (Array.isArray(src)) {
            let prev = src[0].bg || col;
            for (const st of src) {
              const c = st.bg || prev;
              if (t < st.until - 0.3) { col = c; break; }
              if (t < st.until + 0.3) {
                const next = src[src.indexOf(st) + 1];
                col = next && next.bg ? css(mix(hex(c), hex(next.bg), (t - (st.until - 0.3)) / 0.6)) : c;
                break;
              }
              prev = c; col = c;
            }
          }
          const rgb = col.startsWith('#') ? hex(col) : col.match(/\d+/g).map(Number);
          const floor = css(rgb.map((v) => v * 0.88));
          const horizon = Math.round(H * 0.82);
          parts.push(rect(28, 28, W - 56, H - 56, col)
            + (opts.floor === false ? ''
              : rect(28, horizon, W - 56, H - 28 - horizon, floor)
                + path(`M28 ${horizon} H${W - 28}`, 'none', INK, 3)));
        },

        // steps([{until, caption, bg, ...}, ...]) -> current step + {i, local, p}
        steps(list) {
          let start = 0;
          for (let i = 0; i < list.length; i++) {
            if (t < list[i].until || i === list.length - 1) {
              return { ...list[i], i, local: t - start, p: clamp((t - start) / (list[i].until - start)) };
            }
            start = list[i].until;
          }
        },

        // add('esp32', {x, y, scale, rotate, opacity, enter, enterStyle, exit, idle, shadow, highlight, ...componentProps})
        // enter: start time (s). enterStyle: 'pop'|'drop'|'left'|'right'|'up'|'fade'. idle: 'bob'|'wiggle'.
        add(name, p = {}) {
          const comp = COMPONENTS[name];
          if (!comp) throw new Error('Unknown component: ' + name);
          let x = p.x || 0, y = p.y || 0;
          if (p.move) [x, y] = track(t, p.move);
          let scale = p.scale === undefined ? 1 : p.scale;
          let rotate = p.rotate || 0;
          let opacity = p.opacity === undefined ? 1 : p.opacity;
          let squash = 1;
          if (p.enter !== undefined) {
            const style = p.enterStyle || 'pop';
            const dur = p.enterDur || 0.5;
            const q = clamp((t - p.enter) / dur);
            if (q <= 0) return;
            if (style === 'pop') scale *= Math.max(0.001, EASE.back(q));
            else if (style === 'drop') { const e = EASE.out(q); y -= 260 * (1 - e); squash = 1 - 0.16 * Math.exp(-((q - 0.82) ** 2) / 0.004); opacity *= clamp(q * 3); }
            else if (style === 'left') { x -= 320 * (1 - EASE.out(q)); opacity *= q; }
            else if (style === 'right') { x += 320 * (1 - EASE.out(q)); opacity *= q; }
            else if (style === 'up') { y += 220 * (1 - EASE.out(q)); opacity *= q; }
            else opacity *= q; // fade
          }
          if (p.exit !== undefined) {
            const q = at(t, p.exit, 0.4);
            if (q >= 1) return;
            opacity *= 1 - q; scale *= 1 - 0.25 * q;
          }
          if (p.idle === 'bob') y += 7 * Math.sin(t * 2.2 + (p.phase || 0));
          if (p.idle === 'wiggle') rotate += 3.5 * Math.sin(t * 2.6 + (p.phase || 0));
          const [cw, ch] = comp.size;
          let out = '';
          if (p.shadow !== false) out += ellipse(x + (lc() ? 8 : 14) * scale, y + (ch / 2) * scale + 16, (cw / 2) * scale * 0.92, (lc() ? 13 : 20) * scale, lc() ? 'rgba(22,22,22,0.16)' : 'rgba(0,0,0,0.28)');
          out += group(comp.draw(p, t), `translate(${x} ${y}) rotate(${rotate}) scale(${scale * (2 - squash)} ${scale * squash})`, `opacity="${opacity}"`);
          if (p.highlight === true) {
            const a = 0.65 + 0.35 * Math.sin(t * 4) ** 2;
            out += rect(x - (cw / 2 + 16) * scale, y - (ch / 2 + 16) * scale, (cw + 32) * scale, (ch + 32) * scale, 'none', 26, `stroke="${lc() ? '#d84315' : '#ffd54b'}" stroke-width="7" opacity="${a}"`);
          }
          parts.push(out);
        },

        // label('ESP32', {x, y, show, size, color, bg})
        label(v, p = {}) {
          let opacity = p.opacity === undefined ? 1 : p.opacity;
          let scale = 1;
          if (p.show !== undefined) { const q = clamp((t - p.show) / 0.4); if (q <= 0) return; scale = Math.max(0.001, EASE.back(q)); opacity *= q; }
          const size = Math.min(p.size || 40, 312 / (v.length * 0.68));
          if (lc() && !p.bg) {
            parts.push(group(
              text(0, size * 0.36, caps(v), size, p.color || INK, 'middle', 'bold', FONT_DISPLAY,
),
              `translate(${p.x || 0} ${p.y || 0}) scale(${scale})`, `opacity="${opacity}"`));
            return;
          }
          const w = v.length * size * 0.62 + 44, h = size * 1.55;
          parts.push(group(
            rect(-w / 2, -h / 2, w, h, p.bg || (lc() ? '#fffdf5' : 'rgba(10,32,38,0.88)'), lc() ? 16 : h / 2,
              lc() ? `stroke="${INK}" stroke-width="4"` : 'stroke="rgba(255,255,255,0.35)" stroke-width="2"')
            + text(0, size * 0.36, v, size, p.color || (lc() ? INK : '#ffffff')),
            `translate(${p.x || 0} ${p.y || 0}) scale(${scale})`, `opacity="${opacity}"`));
        },

        // wire([x1,y1], [x2,y2], {color, width, progress, current, lane}) — elbow routing, animated draw + current dots
        wire(a, b, p = {}) {
          const progress = p.progress === undefined ? 1 : clamp(p.progress);
          if (progress <= 0) return;
          const lane = p.lane === undefined ? (a[1] + b[1]) / 2 : p.lane;
          const pts = [a, [a[0], lane], [b[0], lane], b];
          const d = 'M' + pts.map((q) => q.join(' ')).join(' L');
          // Real length, not pathLength: librsvg (offline render) mishandles pathLength dashes.
          let totalLen = 0;
          for (let i = 1; i < pts.length; i++) totalLen += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          let out = lc() ? path(d, 'none', INK, (p.width || 9) + 7,
            `stroke-dasharray="${totalLen}" stroke-dashoffset="${totalLen * (1 - progress)}"`) : '';
          out += path(d, 'none', p.color || '#e53935', p.width || 9,
            `stroke-dasharray="${totalLen}" stroke-dashoffset="${totalLen * (1 - progress)}"`);
          out += circle(a[0], a[1], 10, p.color || '#e53935', lc() ? `stroke="${INK}" stroke-width="3.5"` : 'stroke="#ffffff" stroke-width="3"');
          if (progress >= 1) out += circle(b[0], b[1], 10, p.color || '#e53935', lc() ? `stroke="${INK}" stroke-width="3.5"` : 'stroke="#ffffff" stroke-width="3"');
          if (p.current && progress >= 1) {
            const segs = [];
            let total = 0;
            for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(L); total += L; }
            const dots = Math.max(2, Math.round(total / 190));
            for (let j = 0; j < dots; j++) {
              let dist = ((t * 0.55 + j / dots) % 1) * total, k = 0;
              while (k < segs.length - 1 && dist > segs[k]) { dist -= segs[k]; k++; }
              const u = segs[k] ? dist / segs[k] : 0;
              out += circle(mix(pts[k][0], pts[k + 1][0], u), mix(pts[k][1], pts[k + 1][1], u), 8, '#ffffcc', lc() ? `stroke="${INK}" stroke-width="2.5"` : '');
            }
          }
          parts.push(out);
        },

        // pointer(x, y, {scale, flip, show}) — the glove, tip on (x,y), gentle bob
        pointer(x, y, p = {}) {
          if (p.show !== undefined && t < p.show) return;
          const scale = (p.scale || 1.4);
          parts.push(group(COMPONENTS.glove.draw(p, t), `translate(${x} ${y + 4 * Math.sin(t * 5)}) rotate(${p.rotate || 0}) scale(${scale})`));
        },

        // sparkles(x, y, start) — deterministic burst, 0.9 s
        sparkles(x, y, start) {
          const q = (t - start) / 0.9;
          if (q < 0 || q > 1) return;
          let out = '';
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2 + 0.4;
            const r = 40 + 130 * EASE.out(q);
            out += circle(x + Math.cos(ang) * r, y + Math.sin(ang) * r, 9 * (1 - q) + 2, ['#ffd54b', '#a3e635', '#4fc3f7', '#ff8a65'][i % 4], `opacity="${1 - q}"${lc() ? ` stroke="${INK}" stroke-width="2.5"` : ''}`);
          }
          parts.push(out);
        },

        // glow(x, y, r, {opacity}) — radial red glow from inside, for a lit LED
        glow(x, y, r, p = {}) {
          if (r <= 0) return;
          parts.push(circle(x, y, r, 'url(#glow)', `opacity="${p.opacity === undefined ? 0.95 : p.opacity}"`));
        },

        // disc(x, y, r, {color, show}) — flat colour backdrop disc, album-cover style
        disc(x, y, r, p = {}) {
          let scale = 1;
          if (p.show !== undefined) { const q = clamp((t - p.show) / 0.45); if (q <= 0) return; scale = Math.max(0.001, EASE.back(q)); }
          parts.push(circle(x, y, r * scale, p.color || '#f7dc8f', lc() ? `stroke="${INK}" stroke-width="4"` : ''));
        },

        // panel(x, y, w, h, {color, show}) — flat colour backdrop panel
        panel(x, y, w, h, p = {}) {
          let opacity = 1;
          if (p.show !== undefined) { const q = clamp((t - p.show) / 0.4); if (q <= 0) return; opacity = q; }
          parts.push(rect(x - w / 2, y - h / 2, w, h, p.color || '#bcd9ea', p.radius === undefined ? 36 : p.radius,
            `${lc() ? `stroke="${INK}" stroke-width="4"` : ''} opacity="${opacity}"`));
        },

        // bubble('text / line2', x, y, {show, size, tail:[x,y], seed}) — Franco-Belgian
        // phylactere: rectangular, thin ink, subtle seeded edge deviations,
        // integrated lightning tail only when a tail point is given.
        bubble(v, x, y, p = {}) {
          let scale = 1;
          if (p.show !== undefined) { const q = clamp((t - p.show) / 0.4); if (q <= 0) return; scale = Math.max(0.001, EASE.back(q)); }
          const size = p.size || 52;
          const k = size / 18; // spec defaults are at fontSize 18
          const lines = String(v).split('\n');
          const w = Math.max(...lines.map((l) => l.length)) * size * 0.46 + 30 * k;
          const h = lines.length * size * 1.3 + 21 * k;
          const o = Object.assign({}, PHYLACTERE, {
            cx: x, cy: y, width: w, height: h,
            cornerRadius: 5 * k, roughness: 0.8,
            strokeWidth: 1.7 * k,
            tailWidth: 13 * k, tailLength: 42 * k, tailLean: -18 * k,
            seed: p.seed === undefined ? 42 : p.seed,
            tail: p.tail ? undefined : false,
            tailTo: p.tail || undefined,
          });
          const pts = phylactereCentreline(o);
          let out = `<path d="${phylactereSmooth(pts)}" fill="#FFFFFF" stroke="none"/>`
            + `<path d="${phylactereInk(pts, o)}" fill="#181818" fill-rule="evenodd" stroke="none"/>`;
          lines.forEach((l, i) => {
            out += text(x, y + (i - (lines.length - 1) / 2) * size * 1.3 + size * 0.36, l, size, '#181818', 'middle', 'bold', FONT_DIALOGUE);
          });
          parts.push(group(out, `translate(${x} ${y}) scale(${scale}) translate(${-x} ${-y})`));
        },

        // sfx('CLIC !', x, y, {show, until, rotate, color, size}) — comic sound-effect burst
        sfx(v, x, y, p = {}) {
          if (p.show !== undefined && t < p.show) return;
          if (p.until !== undefined && t > p.until) return;
          const q = p.show === undefined ? 1 : clamp((t - p.show) / 0.3);
          const scale = Math.max(0.001, EASE.back(q));
          const size = p.size || 84;
          const rx = v.length * size * 0.4 + 52, ry = size * 0.78;
          let pts = '';
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            const r = i % 2 ? 0.78 : 1;
            pts += `${(Math.cos(a) * rx * r).toFixed(1)},${(Math.sin(a) * ry * r).toFixed(1)} `;
          }
          const wiggle = 2.5 * Math.sin(t * 18);
          parts.push(group(
            `<polygon points="${pts}" fill="${p.color || '#ffd54b'}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>`
            + text(0, size * 0.36, v, size, INK, 'middle', 'bold', lc() ? FONT_DISPLAY : null),
            `translate(${x} ${y}) rotate(${(p.rotate || 0) + wiggle}) scale(${scale})`));
        },

        // caption('text') — bottom pill, auto-fades between steps if you pass show
        caption(v, p = {}) {
          if (!v) return;
          const size = p.size || 46;
          const y = p.y || (H - 150);
          if (lc()) {
            const w = W - 170, h = size * 1.6;
            parts.push(group(
              rect(-w / 2, -h / 2, w, h, '#fffdf5', 3, `stroke="${INK}" stroke-width="3.5"`)
              + text(0, size * 0.36, v, size, INK, 'middle', 'bold', FONT_DIALOGUE),
              `translate(${W / 2} ${y})`));
            return;
          }
          const w = Math.min(W - 90, v.length * size * 0.58 + 70), h = size * 1.7;
          parts.push(group(
            rect(-w / 2, -h / 2, w, h, 'rgba(10,32,38,0.9)', h / 2)
            + text(0, size * 0.36, v, size, '#ffffff'),
            `translate(${W / 2} ${y})`));
        },

        // title('text', {show}) — top title; bare hand lettering in ligne claire
        title(v, p = {}) {
          let opacity = 1, scale = 1;
          if (p.show !== undefined) { const q = clamp((t - p.show) / 0.45); if (q <= 0) return; scale = Math.max(0.001, EASE.back(q)); opacity = q; }
          const y = p.y || 150;
          if (lc()) {
            const size = Math.min(p.size || 57, (W - 170) / (v.length * 0.58));
            const ruleW = Math.min(W - 200, v.length * size * 0.55);
            parts.push(group(
              text(0, 0, caps(v), size, INK, 'middle', 'bold', FONT_DISPLAY)
              + path(`M${-ruleW / 2} 26 H${ruleW / 2}`, 'none', '#c62828', 7),
              `translate(${W / 2} ${y}) scale(${scale})`, `opacity="${opacity}"`));
            return;
          }
          const size = p.size || 58;
          const w = Math.min(W - 70, v.length * size * 0.6 + 80), h = size * 1.65;
          parts.push(group(
            rect(-w / 2, -h / 2, w, h, 'rgba(10,32,38,0.92)', h / 2, 'stroke="#22d3ee" stroke-width="4"')
            + text(0, size * 0.36, v, size, '#ffffff'),
            `translate(${W / 2} ${y}) scale(${scale})`, `opacity="${opacity}"`));
        },
      };

      draw(s, t);
      if (lc() && config.frame !== false) {
        parts.push(rect(28, 28, W - 56, H - 56, 'none', 2, `stroke="${INK}" stroke-width="5"`));
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}${parts.join('')}</svg>`;
    }
    return { ...config, width: W, height: H, duration: config.duration || 10, scene };
  }

  return { defineScene, COMPONENTS, at, track, pulse, blink, clamp, mix, EASE };
});
