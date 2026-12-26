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
        ? Math.max(x0 + rBL + o.tailWidth * 2.4, Math.min(x1 - rBR - o.tailWidth * 1.2, tipX + o.tailWidth * 1.6))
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
      size: [230, 186],
      draw(p) {
        const flip = p.flip ? -1 : 1;
        return `<g transform="scale(${flip} 1) scale(0.7492) translate(-153.5 -124)"><path fill="white" d="M170.19,5.31C169.13,5.40 168.08,5.58 167.04,5.81C166.01,6.05 164.98,6.36 163.97,6.73C162.97,7.09 161.97,7.53 161.00,8.01C160.03,8.50 159.07,9.04 158.15,9.63C157.22,10.22 156.31,10.86 155.44,11.53C154.57,12.21 153.72,12.94 152.91,13.69C152.09,14.44 151.31,15.24 150.57,16.06C149.83,16.88 149.12,17.73 148.45,18.60C147.79,19.46 147.16,20.36 146.58,21.27C146.00,22.17 145.46,23.10 144.97,24.04C144.48,24.97 144.03,25.93 143.63,26.90C143.23,27.86 142.87,28.84 142.55,29.84C142.24,30.83 141.97,31.84 141.74,32.86C141.51,33.88 141.33,34.91 141.19,35.95C141.05,36.99 140.95,38.05 140.90,39.11C140.85,40.18 140.84,41.25 140.87,42.33C140.90,43.41 140.98,44.51 141.10,45.61C141.22,46.70 141.39,47.81 141.58,48.92C141.77,50.03 142.01,51.15 142.25,52.25C142.49,53.36 142.77,54.46 143.04,55.55C143.31,56.64 143.61,57.73 143.88,58.79C144.15,59.85 144.46,60.90 144.68,61.90C144.89,62.90 145.12,63.89 145.19,64.79C145.27,65.68 145.29,66.54 145.12,67.29C144.96,68.03 144.68,68.71 144.18,69.25C143.67,69.80 142.95,70.22 142.11,70.57C141.26,70.92 140.19,71.14 139.10,71.34C138.01,71.55 136.76,71.66 135.55,71.80C134.35,71.93 133.08,72.02 131.88,72.15C130.69,72.28 129.52,72.42 128.38,72.57C127.24,72.72 126.14,72.89 125.05,73.05C123.95,73.21 122.88,73.39 121.80,73.55C120.72,73.71 119.65,73.87 118.57,74.02C117.49,74.16 116.41,74.30 115.31,74.43C114.22,74.56 113.13,74.68 112.03,74.79C110.93,74.90 109.82,75.00 108.71,75.09C107.60,75.19 106.49,75.27 105.38,75.35C104.26,75.42 103.14,75.49 102.02,75.55C100.90,75.61 99.77,75.66 98.64,75.71C97.51,75.75 96.38,75.79 95.25,75.82C94.12,75.85 92.98,75.87 91.84,75.89C90.71,75.90 89.57,75.91 88.43,75.91C87.29,75.91 86.15,75.90 85.00,75.89C83.86,75.88 82.72,75.86 81.58,75.84C80.43,75.81 79.29,75.78 78.14,75.74C77.00,75.71 75.86,75.66 74.71,75.61C73.57,75.56 72.43,75.51 71.28,75.45C70.14,75.39 69.00,75.32 67.86,75.25C66.72,75.19 65.58,75.11 64.44,75.04C63.31,74.97 62.17,74.90 61.04,74.83C59.91,74.76 58.78,74.69 57.65,74.63C56.52,74.57 55.40,74.52 54.27,74.47C53.15,74.43 52.03,74.39 50.92,74.37C49.81,74.34 48.69,74.33 47.59,74.33C46.48,74.34 45.38,74.36 44.28,74.39C43.18,74.43 42.09,74.49 41.00,74.57C39.91,74.64 38.83,74.74 37.75,74.86C36.67,74.99 35.60,75.13 34.53,75.31C33.47,75.49 32.41,75.69 31.35,75.92C30.30,76.16 29.25,76.42 28.21,76.72C27.17,77.02 26.14,77.35 25.11,77.72C24.09,78.09 23.07,78.49 22.06,78.94C21.05,79.38 20.04,79.87 19.05,80.39C18.07,80.92 17.09,81.49 16.15,82.10C15.22,82.71 14.31,83.36 13.45,84.06C12.60,84.76 11.78,85.49 11.05,86.28C10.31,87.06 9.62,87.89 9.02,88.76C8.42,89.63 7.90,90.55 7.46,91.50C7.02,92.44 6.66,93.44 6.37,94.45C6.08,95.45 5.86,96.50 5.72,97.55C5.57,98.59 5.50,99.67 5.49,100.73C5.47,101.80 5.53,102.88 5.65,103.95C5.77,105.02 5.95,106.10 6.18,107.16C6.41,108.22 6.71,109.28 7.04,110.32C7.38,111.35 7.77,112.38 8.21,113.38C8.64,114.38 9.12,115.36 9.64,116.32C10.16,117.27 10.72,118.20 11.31,119.12C11.90,120.03 12.53,120.91 13.19,121.78C13.85,122.65 14.54,123.49 15.25,124.31C15.96,125.13 16.70,125.94 17.46,126.72C18.22,127.50 19.00,128.26 19.80,128.99C20.60,129.73 21.42,130.45 22.26,131.14C23.10,131.84 23.95,132.51 24.82,133.16C25.69,133.81 26.58,134.44 27.49,135.04C28.39,135.65 29.31,136.23 30.24,136.80C31.17,137.36 32.11,137.90 33.06,138.41C34.02,138.93 34.98,139.42 35.96,139.89C36.93,140.36 37.92,140.80 38.91,141.23C39.90,141.65 40.91,142.05 41.91,142.42C42.92,142.80 43.93,143.15 44.95,143.48C45.97,143.81 47.00,144.12 48.03,144.42C49.06,144.71 50.10,144.98 51.14,145.24C52.19,145.50 53.23,145.75 54.28,145.98C55.34,146.21 56.39,146.43 57.45,146.64C58.51,146.85 59.57,147.04 60.64,147.23C61.71,147.42 62.78,147.61 63.85,147.78C64.92,147.96 65.99,148.14 67.08,148.30C68.16,148.46 69.24,148.62 70.35,148.73C71.46,148.85 72.58,148.95 73.72,149.00C74.87,149.04 76.04,149.05 77.24,149.00C78.44,148.96 79.71,148.81 80.93,148.71C82.14,148.61 83.41,148.44 84.55,148.40C85.70,148.37 86.83,148.33 87.79,148.51C88.75,148.69 89.62,148.97 90.31,149.47C91.00,149.96 91.52,150.68 91.93,151.49C92.34,152.29 92.60,153.29 92.79,154.31C92.99,155.33 93.06,156.48 93.10,157.61C93.14,158.73 93.08,159.92 93.03,161.06C92.98,162.21 92.87,163.35 92.78,164.48C92.70,165.61 92.58,166.73 92.52,167.84C92.46,168.96 92.39,170.06 92.41,171.16C92.43,172.26 92.49,173.35 92.62,174.43C92.75,175.51 92.94,176.58 93.19,177.64C93.43,178.70 93.74,179.74 94.09,180.77C94.45,181.80 94.86,182.82 95.31,183.81C95.76,184.81 96.27,185.78 96.81,186.74C97.36,187.69 97.95,188.63 98.57,189.54C99.20,190.44 99.87,191.33 100.57,192.18C101.27,193.04 102.00,193.87 102.77,194.66C103.53,195.46 104.33,196.22 105.15,196.96C105.97,197.69 106.83,198.38 107.67,199.08C108.51,199.77 109.38,200.44 110.20,201.13C111.02,201.83 111.85,202.52 112.61,203.26C113.37,204.00 114.10,204.76 114.76,205.59C115.41,206.42 115.99,207.31 116.52,208.25C117.05,209.19 117.49,210.20 117.94,211.21C118.38,212.23 118.77,213.30 119.18,214.34C119.59,215.39 119.97,216.46 120.41,217.49C120.85,218.53 121.30,219.55 121.81,220.53C122.32,221.51 122.87,222.46 123.46,223.38C124.04,224.29 124.67,225.18 125.34,226.03C126.00,226.88 126.70,227.69 127.43,228.48C128.17,229.26 128.93,230.01 129.73,230.73C130.53,231.44 131.36,232.13 132.21,232.77C133.06,233.42 133.95,234.04 134.85,234.62C135.76,235.20 136.69,235.75 137.64,236.26C138.59,236.77 139.57,237.25 140.56,237.70C141.55,238.14 142.56,238.55 143.58,238.93C144.61,239.30 145.65,239.64 146.70,239.95C147.75,240.26 148.82,240.53 149.89,240.76C150.97,241.00 152.05,241.20 153.14,241.37C154.23,241.53 155.33,241.66 156.43,241.76C157.53,241.86 158.63,241.92 159.73,241.94C160.84,241.96 161.94,241.95 163.04,241.91C164.14,241.86 165.24,241.78 166.34,241.66C167.43,241.54 168.52,241.38 169.59,241.19C170.67,241.00 171.74,240.78 172.80,240.51C173.86,240.25 174.92,239.95 175.95,239.62C176.99,239.29 178.02,238.92 179.03,238.52C180.05,238.12 181.05,237.69 182.03,237.22C183.02,236.75 183.99,236.25 184.94,235.71C185.89,235.17 186.82,234.61 187.74,234.00C188.65,233.40 189.55,232.77 190.42,232.10C191.30,231.44 192.15,230.74 192.98,230.01C193.81,229.29 194.61,228.51 195.41,227.75C196.22,226.99 196.99,226.19 197.79,225.44C198.58,224.68 199.37,223.91 200.18,223.20C200.99,222.49 201.81,221.80 202.67,221.18C203.53,220.57 204.41,220.01 205.34,219.52C206.26,219.04 207.23,218.63 208.21,218.26C209.19,217.88 210.21,217.57 211.23,217.26C212.25,216.96 213.29,216.69 214.33,216.41C215.37,216.12 216.41,215.85 217.45,215.55C218.48,215.26 219.51,214.95 220.54,214.63C221.57,214.31 222.59,213.98 223.61,213.63C224.63,213.28 225.64,212.92 226.64,212.53C227.64,212.14 228.64,211.74 229.62,211.31C230.61,210.88 231.58,210.44 232.55,209.96C233.51,209.49 234.47,208.99 235.41,208.46C236.35,207.93 237.27,207.38 238.19,206.80C239.10,206.21 240.00,205.60 240.88,204.95C241.76,204.30 242.63,203.61 243.48,202.90C244.34,202.20 245.17,201.45 246.00,200.70C246.83,199.94 247.65,199.16 248.46,198.37C249.28,197.58 250.08,196.77 250.88,195.96C251.69,195.15 252.48,194.33 253.28,193.52C254.08,192.71 254.88,191.89 255.68,191.09C256.48,190.29 257.29,189.49 258.10,188.71C258.91,187.94 259.73,187.17 260.56,186.43C261.39,185.70 262.22,184.98 263.07,184.30C263.93,183.62 264.79,182.97 265.67,182.35C266.55,181.74 267.45,181.17 268.36,180.60C269.26,180.04 270.18,179.52 271.10,178.99C272.02,178.46 272.95,177.95 273.88,177.41C274.80,176.88 275.73,176.36 276.64,175.80C277.56,175.24 278.47,174.66 279.37,174.05C280.27,173.44 281.16,172.81 282.02,172.15C282.88,171.49 283.73,170.80 284.54,170.09C285.35,169.38 286.14,168.64 286.89,167.87C287.63,167.11 288.35,166.31 289.02,165.50C289.69,164.68 290.32,163.84 290.91,162.97C291.50,162.11 292.04,161.22 292.56,160.31C293.07,159.40 293.55,158.47 294.00,157.52C294.45,156.57 294.87,155.60 295.26,154.62C295.65,153.63 296.01,152.63 296.35,151.61C296.69,150.60 297.00,149.56 297.30,148.52C297.59,147.48 297.86,146.42 298.12,145.36C298.38,144.29 298.62,143.21 298.85,142.13C299.08,141.04 299.30,139.95 299.50,138.85C299.71,137.75 299.90,136.65 300.08,135.54C300.25,134.43 300.41,133.31 300.56,132.19C300.71,131.07 300.84,129.94 300.95,128.81C301.07,127.69 301.17,126.55 301.25,125.42C301.33,124.29 301.40,123.15 301.45,122.02C301.50,120.88 301.53,119.75 301.54,118.61C301.55,117.48 301.54,116.34 301.51,115.21C301.49,114.08 301.44,112.95 301.37,111.82C301.30,110.70 301.22,109.57 301.11,108.45C301.00,107.33 300.87,106.22 300.71,105.11C300.56,104.00 300.38,102.90 300.19,101.80C299.99,100.71 299.76,99.62 299.52,98.54C299.27,97.46 299.00,96.38 298.70,95.32C298.41,94.26 298.09,93.20 297.74,92.16C297.39,91.12 297.02,90.08 296.62,89.07C296.22,88.05 295.79,87.04 295.34,86.05C294.88,85.07 294.40,84.09 293.88,83.14C293.37,82.19 292.83,81.25 292.25,80.34C291.67,79.43 291.07,78.54 290.43,77.68C289.79,76.82 289.12,75.98 288.42,75.17C287.72,74.36 286.98,73.58 286.21,72.83C285.44,72.08 284.63,71.36 283.79,70.68C282.94,70.00 282.07,69.35 281.15,68.73C280.24,68.12 279.28,67.55 278.30,67.01C277.32,66.48 276.29,65.98 275.27,65.53C274.24,65.08 273.18,64.67 272.13,64.31C271.07,63.95 270.00,63.63 268.95,63.37C267.89,63.10 266.83,62.90 265.79,62.72C264.75,62.53 263.71,62.41 262.69,62.27C261.66,62.12 260.65,62.00 259.65,61.84C258.64,61.67 257.65,61.51 256.67,61.27C255.69,61.03 254.72,60.74 253.76,60.41C252.79,60.08 251.84,59.69 250.89,59.29C249.94,58.88 249.00,58.44 248.05,57.99C247.09,57.54 246.14,57.06 245.18,56.59C244.22,56.13 243.26,55.65 242.28,55.20C241.30,54.75 240.31,54.31 239.31,53.90C238.30,53.50 237.28,53.11 236.23,52.78C235.18,52.45 234.11,52.15 233.02,51.92C231.92,51.69 230.79,51.54 229.65,51.42C228.51,51.29 227.33,51.26 226.18,51.19C225.03,51.11 223.86,51.09 222.76,50.96C221.66,50.84 220.56,50.72 219.56,50.46C218.56,50.19 217.61,49.85 216.74,49.38C215.88,48.91 215.10,48.30 214.38,47.62C213.65,46.94 213.00,46.14 212.38,45.31C211.75,44.48 211.19,43.56 210.64,42.63C210.09,41.71 209.58,40.72 209.07,39.75C208.56,38.78 208.08,37.79 207.59,36.80C207.10,35.82 206.62,34.82 206.14,33.83C205.65,32.84 205.18,31.85 204.69,30.86C204.20,29.88 203.71,28.89 203.20,27.92C202.69,26.96 202.18,25.99 201.64,25.05C201.10,24.10 200.55,23.16 199.96,22.25C199.38,21.34 198.78,20.44 198.14,19.57C197.50,18.70 196.84,17.85 196.13,17.03C195.43,16.21 194.68,15.41 193.90,14.65C193.11,13.89 192.28,13.16 191.42,12.47C190.56,11.78 189.66,11.12 188.73,10.51C187.81,9.90 186.85,9.33 185.87,8.81C184.89,8.30 183.88,7.82 182.86,7.41C181.84,6.99 180.80,6.62 179.75,6.32C178.70,6.02 177.64,5.77 176.58,5.59C175.52,5.40 174.44,5.28 173.38,5.24C172.31,5.19 171.24,5.21 170.19,5.31Z"/><path fill="#202020" fill-rule="evenodd" d="M170.19,5.31C169.13,5.40 168.08,5.58 167.04,5.81C166.01,6.05 164.98,6.36 163.97,6.73C162.97,7.09 161.97,7.53 161.00,8.01C160.03,8.50 159.07,9.04 158.15,9.63C157.22,10.22 156.31,10.86 155.44,11.53C154.57,12.21 153.72,12.94 152.91,13.69C152.09,14.44 151.31,15.24 150.57,16.06C149.83,16.88 149.12,17.73 148.45,18.60C147.79,19.46 147.16,20.36 146.58,21.27C146.00,22.17 145.46,23.10 144.97,24.04C144.48,24.97 144.03,25.93 143.63,26.90C143.23,27.86 142.87,28.84 142.55,29.84C142.24,30.83 141.97,31.84 141.74,32.86C141.51,33.88 141.33,34.91 141.19,35.95C141.05,36.99 140.95,38.05 140.90,39.11C140.85,40.18 140.84,41.25 140.87,42.33C140.90,43.41 140.98,44.51 141.10,45.61C141.22,46.70 141.39,47.81 141.58,48.92C141.77,50.03 142.01,51.15 142.25,52.25C142.49,53.36 142.77,54.46 143.04,55.55C143.31,56.64 143.61,57.73 143.88,58.79C144.15,59.85 144.46,60.90 144.68,61.90C144.89,62.90 145.12,63.89 145.19,64.79C145.27,65.68 145.29,66.54 145.12,67.29C144.96,68.03 144.68,68.71 144.18,69.25C143.67,69.80 142.95,70.22 142.11,70.57C141.26,70.92 140.19,71.14 139.10,71.34C138.01,71.55 136.76,71.66 135.55,71.80C134.35,71.93 133.08,72.02 131.88,72.15C130.69,72.28 129.52,72.42 128.38,72.57C127.24,72.72 126.14,72.89 125.05,73.05C123.95,73.21 122.88,73.39 121.80,73.55C120.72,73.71 119.65,73.87 118.57,74.02C117.49,74.16 116.41,74.30 115.31,74.43C114.22,74.56 113.13,74.68 112.03,74.79C110.93,74.90 109.82,75.00 108.71,75.09C107.60,75.19 106.49,75.27 105.38,75.35C104.26,75.42 103.14,75.49 102.02,75.55C100.90,75.61 99.77,75.66 98.64,75.71C97.51,75.75 96.38,75.79 95.25,75.82C94.12,75.85 92.98,75.87 91.84,75.89C90.71,75.90 89.57,75.91 88.43,75.91C87.29,75.91 86.15,75.90 85.00,75.89C83.86,75.88 82.72,75.86 81.58,75.84C80.43,75.81 79.29,75.78 78.14,75.74C77.00,75.71 75.86,75.66 74.71,75.61C73.57,75.56 72.43,75.51 71.28,75.45C70.14,75.39 69.00,75.32 67.86,75.25C66.72,75.19 65.58,75.11 64.44,75.04C63.31,74.97 62.17,74.90 61.04,74.83C59.91,74.76 58.78,74.69 57.65,74.63C56.52,74.57 55.40,74.52 54.27,74.47C53.15,74.43 52.03,74.39 50.92,74.37C49.81,74.34 48.69,74.33 47.59,74.33C46.48,74.34 45.38,74.36 44.28,74.39C43.18,74.43 42.09,74.49 41.00,74.57C39.91,74.64 38.83,74.74 37.75,74.86C36.67,74.99 35.60,75.13 34.53,75.31C33.47,75.49 32.41,75.69 31.35,75.92C30.30,76.16 29.25,76.42 28.21,76.72C27.17,77.02 26.14,77.35 25.11,77.72C24.09,78.09 23.07,78.49 22.06,78.94C21.05,79.38 20.04,79.87 19.05,80.39C18.07,80.92 17.09,81.49 16.15,82.10C15.22,82.71 14.31,83.36 13.45,84.06C12.60,84.76 11.78,85.49 11.05,86.28C10.31,87.06 9.62,87.89 9.02,88.76C8.42,89.63 7.90,90.55 7.46,91.50C7.02,92.44 6.66,93.44 6.37,94.45C6.08,95.45 5.86,96.50 5.72,97.55C5.57,98.59 5.50,99.67 5.49,100.73C5.47,101.80 5.53,102.88 5.65,103.95C5.77,105.02 5.95,106.10 6.18,107.16C6.41,108.22 6.71,109.28 7.04,110.32C7.38,111.35 7.77,112.38 8.21,113.38C8.64,114.38 9.12,115.36 9.64,116.32C10.16,117.27 10.72,118.20 11.31,119.12C11.90,120.03 12.53,120.91 13.19,121.78C13.85,122.65 14.54,123.49 15.25,124.31C15.96,125.13 16.70,125.94 17.46,126.72C18.22,127.50 19.00,128.26 19.80,128.99C20.60,129.73 21.42,130.45 22.26,131.14C23.10,131.84 23.95,132.51 24.82,133.16C25.69,133.81 26.58,134.44 27.49,135.04C28.39,135.65 29.31,136.23 30.24,136.80C31.17,137.36 32.11,137.90 33.06,138.41C34.02,138.93 34.98,139.42 35.96,139.89C36.93,140.36 37.92,140.80 38.91,141.23C39.90,141.65 40.91,142.05 41.91,142.42C42.92,142.80 43.93,143.15 44.95,143.48C45.97,143.81 47.00,144.12 48.03,144.42C49.06,144.71 50.10,144.98 51.14,145.24C52.19,145.50 53.23,145.75 54.28,145.98C55.34,146.21 56.39,146.43 57.45,146.64C58.51,146.85 59.57,147.04 60.64,147.23C61.71,147.42 62.78,147.61 63.85,147.78C64.92,147.96 65.99,148.14 67.08,148.30C68.16,148.46 69.24,148.62 70.35,148.73C71.46,148.85 72.58,148.95 73.72,149.00C74.87,149.04 76.04,149.05 77.24,149.00C78.44,148.96 79.71,148.81 80.93,148.71C82.14,148.61 83.41,148.44 84.55,148.40C85.70,148.37 86.83,148.33 87.79,148.51C88.75,148.69 89.62,148.97 90.31,149.47C91.00,149.96 91.52,150.68 91.93,151.49C92.34,152.29 92.60,153.29 92.79,154.31C92.99,155.33 93.06,156.48 93.10,157.61C93.14,158.73 93.08,159.92 93.03,161.06C92.98,162.21 92.87,163.35 92.78,164.48C92.70,165.61 92.58,166.73 92.52,167.84C92.46,168.96 92.39,170.06 92.41,171.16C92.43,172.26 92.49,173.35 92.62,174.43C92.75,175.51 92.94,176.58 93.19,177.64C93.43,178.70 93.74,179.74 94.09,180.77C94.45,181.80 94.86,182.82 95.31,183.81C95.76,184.81 96.27,185.78 96.81,186.74C97.36,187.69 97.95,188.63 98.57,189.54C99.20,190.44 99.87,191.33 100.57,192.18C101.27,193.04 102.00,193.87 102.77,194.66C103.53,195.46 104.33,196.22 105.15,196.96C105.97,197.69 106.83,198.38 107.67,199.08C108.51,199.77 109.38,200.44 110.20,201.13C111.02,201.83 111.85,202.52 112.61,203.26C113.37,204.00 114.10,204.76 114.76,205.59C115.41,206.42 115.99,207.31 116.52,208.25C117.05,209.19 117.49,210.20 117.94,211.21C118.38,212.23 118.77,213.30 119.18,214.34C119.59,215.39 119.97,216.46 120.41,217.49C120.85,218.53 121.30,219.55 121.81,220.53C122.32,221.51 122.87,222.46 123.46,223.38C124.04,224.29 124.67,225.18 125.34,226.03C126.00,226.88 126.70,227.69 127.43,228.48C128.17,229.26 128.93,230.01 129.73,230.73C130.53,231.44 131.36,232.13 132.21,232.77C133.06,233.42 133.95,234.04 134.85,234.62C135.76,235.20 136.69,235.75 137.64,236.26C138.59,236.77 139.57,237.25 140.56,237.70C141.55,238.14 142.56,238.55 143.58,238.93C144.61,239.30 145.65,239.64 146.70,239.95C147.75,240.26 148.82,240.53 149.89,240.76C150.97,241.00 152.05,241.20 153.14,241.37C154.23,241.53 155.33,241.66 156.43,241.76C157.53,241.86 158.63,241.92 159.73,241.94C160.84,241.96 161.94,241.95 163.04,241.91C164.14,241.86 165.24,241.78 166.34,241.66C167.43,241.54 168.52,241.38 169.59,241.19C170.67,241.00 171.74,240.78 172.80,240.51C173.86,240.25 174.92,239.95 175.95,239.62C176.99,239.29 178.02,238.92 179.03,238.52C180.05,238.12 181.05,237.69 182.03,237.22C183.02,236.75 183.99,236.25 184.94,235.71C185.89,235.17 186.82,234.61 187.74,234.00C188.65,233.40 189.55,232.77 190.42,232.10C191.30,231.44 192.15,230.74 192.98,230.01C193.81,229.29 194.61,228.51 195.41,227.75C196.22,226.99 196.99,226.19 197.79,225.44C198.58,224.68 199.37,223.91 200.18,223.20C200.99,222.49 201.81,221.80 202.67,221.18C203.53,220.57 204.41,220.01 205.34,219.52C206.26,219.04 207.23,218.63 208.21,218.26C209.19,217.88 210.21,217.57 211.23,217.26C212.25,216.96 213.29,216.69 214.33,216.41C215.37,216.12 216.41,215.85 217.45,215.55C218.48,215.26 219.51,214.95 220.54,214.63C221.57,214.31 222.59,213.98 223.61,213.63C224.63,213.28 225.64,212.92 226.64,212.53C227.64,212.14 228.64,211.74 229.62,211.31C230.61,210.88 231.58,210.44 232.55,209.96C233.51,209.49 234.47,208.99 235.41,208.46C236.35,207.93 237.27,207.38 238.19,206.80C239.10,206.21 240.00,205.60 240.88,204.95C241.76,204.30 242.63,203.61 243.48,202.90C244.34,202.20 245.17,201.45 246.00,200.70C246.83,199.94 247.65,199.16 248.46,198.37C249.28,197.58 250.08,196.77 250.88,195.96C251.69,195.15 252.48,194.33 253.28,193.52C254.08,192.71 254.88,191.89 255.68,191.09C256.48,190.29 257.29,189.49 258.10,188.71C258.91,187.94 259.73,187.17 260.56,186.43C261.39,185.70 262.22,184.98 263.07,184.30C263.93,183.62 264.79,182.97 265.67,182.35C266.55,181.74 267.45,181.17 268.36,180.60C269.26,180.04 270.18,179.52 271.10,178.99C272.02,178.46 272.95,177.95 273.88,177.41C274.80,176.88 275.73,176.36 276.64,175.80C277.56,175.24 278.47,174.66 279.37,174.05C280.27,173.44 281.16,172.81 282.02,172.15C282.88,171.49 283.73,170.80 284.54,170.09C285.35,169.38 286.14,168.64 286.89,167.87C287.63,167.11 288.35,166.31 289.02,165.50C289.69,164.68 290.32,163.84 290.91,162.97C291.50,162.11 292.04,161.22 292.56,160.31C293.07,159.40 293.55,158.47 294.00,157.52C294.45,156.57 294.87,155.60 295.26,154.62C295.65,153.63 296.01,152.63 296.35,151.61C296.69,150.60 297.00,149.56 297.30,148.52C297.59,147.48 297.86,146.42 298.12,145.36C298.38,144.29 298.62,143.21 298.85,142.13C299.08,141.04 299.30,139.95 299.50,138.85C299.71,137.75 299.90,136.65 300.08,135.54C300.25,134.43 300.41,133.31 300.56,132.19C300.71,131.07 300.84,129.94 300.95,128.81C301.07,127.69 301.17,126.55 301.25,125.42C301.33,124.29 301.40,123.15 301.45,122.02C301.50,120.88 301.53,119.75 301.54,118.61C301.55,117.48 301.54,116.34 301.51,115.21C301.49,114.08 301.44,112.95 301.37,111.82C301.30,110.70 301.22,109.57 301.11,108.45C301.00,107.33 300.87,106.22 300.71,105.11C300.56,104.00 300.38,102.90 300.19,101.80C299.99,100.71 299.76,99.62 299.52,98.54C299.27,97.46 299.00,96.38 298.70,95.32C298.41,94.26 298.09,93.20 297.74,92.16C297.39,91.12 297.02,90.08 296.62,89.07C296.22,88.05 295.79,87.04 295.34,86.05C294.88,85.07 294.40,84.09 293.88,83.14C293.37,82.19 292.83,81.25 292.25,80.34C291.67,79.43 291.07,78.54 290.43,77.68C289.79,76.82 289.12,75.98 288.42,75.17C287.72,74.36 286.98,73.58 286.21,72.83C285.44,72.08 284.63,71.36 283.79,70.68C282.94,70.00 282.07,69.35 281.15,68.73C280.24,68.12 279.28,67.55 278.30,67.01C277.32,66.48 276.29,65.98 275.27,65.53C274.24,65.08 273.18,64.67 272.13,64.31C271.07,63.95 270.00,63.63 268.95,63.37C267.89,63.10 266.83,62.90 265.79,62.72C264.75,62.53 263.71,62.41 262.69,62.27C261.66,62.12 260.65,62.00 259.65,61.84C258.64,61.67 257.65,61.51 256.67,61.27C255.69,61.03 254.72,60.74 253.76,60.41C252.79,60.08 251.84,59.69 250.89,59.29C249.94,58.88 249.00,58.44 248.05,57.99C247.09,57.54 246.14,57.06 245.18,56.59C244.22,56.13 243.26,55.65 242.28,55.20C241.30,54.75 240.31,54.31 239.31,53.90C238.30,53.50 237.28,53.11 236.23,52.78C235.18,52.45 234.11,52.15 233.02,51.92C231.92,51.69 230.79,51.54 229.65,51.42C228.51,51.29 227.33,51.26 226.18,51.19C225.03,51.11 223.86,51.09 222.76,50.96C221.66,50.84 220.56,50.72 219.56,50.46C218.56,50.19 217.61,49.85 216.74,49.38C215.88,48.91 215.10,48.30 214.38,47.62C213.65,46.94 213.00,46.14 212.38,45.31C211.75,44.48 211.19,43.56 210.64,42.63C210.09,41.71 209.58,40.72 209.07,39.75C208.56,38.78 208.08,37.79 207.59,36.80C207.10,35.82 206.62,34.82 206.14,33.83C205.65,32.84 205.18,31.85 204.69,30.86C204.20,29.88 203.71,28.89 203.20,27.92C202.69,26.96 202.18,25.99 201.64,25.05C201.10,24.10 200.55,23.16 199.96,22.25C199.38,21.34 198.78,20.44 198.14,19.57C197.50,18.70 196.84,17.85 196.13,17.03C195.43,16.21 194.68,15.41 193.90,14.65C193.11,13.89 192.28,13.16 191.42,12.47C190.56,11.78 189.66,11.12 188.73,10.51C187.81,9.90 186.85,9.33 185.87,8.81C184.89,8.30 183.88,7.82 182.86,7.41C181.84,6.99 180.80,6.62 179.75,6.32C178.70,6.02 177.64,5.77 176.58,5.59C175.52,5.40 174.44,5.28 173.38,5.24C172.31,5.19 171.24,5.21 170.19,5.31Z M185.74,178.42C186.47,178.02 187.28,177.86 188.13,177.87C188.97,177.88 189.89,178.13 190.81,178.49C191.72,178.84 192.69,179.40 193.63,180.01C194.57,180.63 195.53,181.39 196.44,182.18C197.36,182.96 198.27,183.83 199.11,184.71C199.95,185.59 200.76,186.52 201.50,187.46C202.23,188.40 202.92,189.38 203.52,190.37C204.12,191.36 204.65,192.37 205.09,193.40C205.52,194.43 205.87,195.48 206.11,196.53C206.36,197.58 206.50,198.65 206.54,199.71C206.58,200.77 206.53,201.84 206.38,202.89C206.23,203.94 205.98,204.99 205.65,206.01C205.32,207.03 204.89,208.04 204.39,209.01C203.89,209.98 203.29,210.93 202.64,211.85C201.98,212.77 201.25,213.66 200.48,214.52C199.71,215.38 198.87,216.22 198.02,217.02C197.18,217.83 196.28,218.61 195.39,219.36C194.49,220.11 193.58,220.83 192.66,221.53C191.75,222.23 190.83,222.90 189.91,223.55C188.98,224.19 188.05,224.81 187.11,225.39C186.17,225.98 185.22,226.55 184.26,227.08C183.30,227.61 182.33,228.12 181.35,228.60C180.36,229.07 179.37,229.52 178.37,229.94C177.36,230.36 176.35,230.76 175.31,231.12C174.28,231.48 173.24,231.82 172.17,232.12C171.11,232.43 170.03,232.71 168.94,232.95C167.85,233.20 166.73,233.42 165.61,233.60C164.49,233.78 163.36,233.94 162.22,234.05C161.08,234.16 159.93,234.23 158.79,234.26C157.64,234.29 156.49,234.28 155.36,234.21C154.22,234.15 153.08,234.04 151.95,233.88C150.83,233.72 149.71,233.51 148.62,233.23C147.52,232.96 146.44,232.64 145.38,232.25C144.32,231.86 143.29,231.40 142.27,230.89C141.26,230.38 140.28,229.81 139.32,229.19C138.36,228.57 137.42,227.90 136.52,227.19C135.61,226.48 134.73,225.72 133.89,224.94C133.04,224.15 132.22,223.32 131.43,222.48C130.64,221.63 129.88,220.75 129.16,219.87C128.43,218.98 127.74,218.06 127.08,217.15C126.42,216.23 125.79,215.30 125.20,214.37C124.61,213.44 124.05,212.51 123.54,211.59C123.02,210.66 122.47,209.70 122.10,208.85C121.74,207.99 121.31,207.09 121.34,206.47C121.38,205.86 121.62,205.36 122.33,205.16C123.04,204.95 124.36,205.13 125.60,205.27C126.83,205.40 128.41,205.76 129.73,205.97C131.05,206.17 132.30,206.35 133.51,206.48C134.71,206.61 135.83,206.69 136.94,206.73C138.06,206.77 139.12,206.77 140.20,206.73C141.28,206.69 142.35,206.60 143.43,206.48C144.50,206.36 145.59,206.20 146.67,206.00C147.75,205.81 148.83,205.57 149.90,205.31C150.98,205.06 152.06,204.76 153.13,204.45C154.20,204.13 155.27,203.78 156.33,203.42C157.39,203.05 158.44,202.66 159.49,202.26C160.53,201.85 161.57,201.43 162.59,200.99C163.62,200.55 164.63,200.10 165.63,199.64C166.63,199.17 167.62,198.71 168.58,198.21C169.55,197.70 170.50,197.19 171.41,196.61C172.32,196.04 173.20,195.43 174.04,194.74C174.88,194.05 175.69,193.31 176.43,192.46C177.18,191.62 177.87,190.68 178.52,189.67C179.17,188.66 179.74,187.50 180.32,186.41C180.90,185.32 181.43,184.14 182.00,183.12C182.57,182.10 183.12,181.08 183.74,180.30C184.37,179.51 185.01,178.83 185.74,178.42Z M265.96,70.10C266.12,69.62 266.82,69.43 267.60,69.41C268.38,69.40 269.62,69.67 270.66,70.01C271.71,70.36 272.86,70.90 273.86,71.49C274.87,72.07 275.79,72.79 276.69,73.52C277.58,74.25 278.40,75.07 279.21,75.87C280.01,76.68 280.77,77.51 281.50,78.35C282.24,79.19 282.93,80.04 283.59,80.91C284.25,81.78 284.88,82.66 285.47,83.56C286.06,84.46 286.62,85.37 287.14,86.30C287.66,87.23 288.15,88.18 288.60,89.14C289.05,90.11 289.47,91.09 289.85,92.08C290.24,93.07 290.59,94.08 290.91,95.10C291.23,96.13 291.52,97.16 291.79,98.21C292.05,99.25 292.29,100.31 292.50,101.38C292.71,102.45 292.90,103.53 293.06,104.61C293.22,105.69 293.36,106.79 293.48,107.89C293.60,108.99 293.70,110.09 293.78,111.20C293.86,112.31 293.92,113.43 293.96,114.55C294.01,115.67 294.04,116.79 294.05,117.91C294.07,119.03 294.07,120.16 294.05,121.28C294.03,122.40 294.00,123.53 293.95,124.65C293.89,125.77 293.83,126.89 293.74,128.01C293.65,129.12 293.54,130.24 293.42,131.35C293.29,132.45 293.15,133.56 292.98,134.66C292.81,135.75 292.63,136.84 292.42,137.93C292.21,139.01 291.98,140.09 291.73,141.15C291.48,142.22 291.21,143.28 290.91,144.32C290.61,145.37 290.29,146.40 289.94,147.42C289.60,148.45 289.23,149.46 288.83,150.45C288.44,151.45 288.02,152.43 287.57,153.39C287.12,154.36 286.65,155.31 286.14,156.25C285.64,157.18 285.11,158.10 284.56,158.99C284.00,159.89 283.41,160.77 282.80,161.63C282.18,162.49 281.54,163.33 280.86,164.15C280.19,164.96 279.48,165.76 278.75,166.53C278.01,167.30 277.21,168.09 276.44,168.78C275.67,169.46 274.79,170.23 274.13,170.63C273.48,171.03 272.83,171.37 272.53,171.18C272.24,170.99 272.23,170.33 272.38,169.50C272.54,168.66 273.05,167.27 273.47,166.15C273.88,165.03 274.39,163.86 274.87,162.77C275.35,161.68 275.86,160.63 276.34,159.60C276.82,158.57 277.32,157.57 277.77,156.58C278.22,155.58 278.66,154.60 279.04,153.61C279.42,152.62 279.77,151.63 280.04,150.62C280.32,149.61 280.53,148.58 280.68,147.53C280.83,146.48 280.92,145.40 280.96,144.32C281.01,143.24 281.00,142.13 280.96,141.03C280.93,139.92 280.85,138.80 280.75,137.69C280.66,136.57 280.53,135.44 280.41,134.32C280.28,133.19 280.13,132.07 279.99,130.95C279.86,129.83 279.71,128.72 279.58,127.62C279.46,126.51 279.34,125.42 279.25,124.34C279.17,123.27 279.10,122.21 279.07,121.16C279.03,120.11 279.03,119.08 279.03,118.05C279.04,117.01 279.07,115.99 279.10,114.96C279.14,113.92 279.19,112.89 279.23,111.84C279.27,110.79 279.33,109.73 279.36,108.64C279.40,107.56 279.44,106.45 279.44,105.34C279.44,104.24 279.44,103.11 279.38,102.00C279.33,100.88 279.25,99.76 279.11,98.67C278.97,97.57 278.78,96.49 278.53,95.43C278.28,94.37 277.96,93.34 277.61,92.33C277.25,91.32 276.84,90.33 276.41,89.36C275.98,88.38 275.50,87.43 275.03,86.49C274.55,85.55 274.05,84.62 273.56,83.70C273.07,82.78 272.60,81.89 272.08,80.97C271.57,80.05 271.07,79.15 270.48,78.19C269.89,77.24 269.20,76.22 268.56,75.23C267.91,74.24 267.04,73.12 266.61,72.26C266.17,71.41 265.79,70.57 265.96,70.10Z M167.81,11.63C168.80,11.47 169.82,11.43 170.83,11.48C171.84,11.54 172.86,11.70 173.87,11.94C174.88,12.18 175.90,12.53 176.90,12.93C177.91,13.34 178.91,13.83 179.88,14.38C180.86,14.93 181.83,15.55 182.77,16.22C183.71,16.88 184.63,17.61 185.52,18.36C186.40,19.12 187.26,19.93 188.08,20.75C188.91,21.58 189.69,22.44 190.44,23.31C191.19,24.19 191.89,25.08 192.58,25.99C193.26,26.90 193.91,27.82 194.54,28.75C195.17,29.68 195.77,30.62 196.37,31.56C196.96,32.50 197.53,33.45 198.10,34.39C198.66,35.33 199.21,36.27 199.77,37.20C200.32,38.13 200.87,39.05 201.42,39.95C201.98,40.86 202.53,41.75 203.10,42.62C203.67,43.50 204.24,44.34 204.84,45.18C205.44,46.03 206.06,46.85 206.72,47.70C207.39,48.56 208.08,49.40 208.84,50.30C209.60,51.19 210.41,52.10 211.29,53.07C212.17,54.04 213.18,55.12 214.13,56.09C215.07,57.07 216.12,58.13 216.97,58.92C217.81,59.71 218.65,60.46 219.18,60.81C219.71,61.17 220.08,61.30 220.13,61.03C220.19,60.76 219.71,59.86 219.52,59.18C219.34,58.50 218.88,57.45 219.03,56.97C219.18,56.48 219.76,56.33 220.41,56.28C221.07,56.22 222.07,56.47 222.97,56.65C223.86,56.84 224.82,57.10 225.78,57.38C226.75,57.66 227.74,57.98 228.74,58.32C229.74,58.65 230.76,59.02 231.78,59.39C232.80,59.75 233.84,60.13 234.87,60.52C235.90,60.91 236.94,61.30 237.98,61.71C239.02,62.12 240.05,62.53 241.09,62.97C242.12,63.40 243.15,63.84 244.17,64.30C245.19,64.76 246.21,65.24 247.22,65.73C248.22,66.22 249.22,66.72 250.20,67.25C251.18,67.78 252.15,68.32 253.10,68.88C254.04,69.45 254.98,70.03 255.89,70.64C256.80,71.24 257.69,71.87 258.56,72.52C259.42,73.17 260.27,73.84 261.08,74.54C261.90,75.24 262.69,75.97 263.44,76.72C264.20,77.47 264.93,78.25 265.62,79.05C266.31,79.86 266.96,80.69 267.58,81.56C268.20,82.43 268.78,83.32 269.32,84.25C269.86,85.18 270.36,86.14 270.81,87.13C271.27,88.13 271.68,89.15 272.05,90.20C272.42,91.25 272.74,92.33 273.03,93.42C273.31,94.51 273.55,95.63 273.76,96.76C273.96,97.88 274.12,99.03 274.24,100.18C274.36,101.33 274.44,102.49 274.48,103.65C274.52,104.81 274.52,105.98 274.48,107.14C274.44,108.31 274.36,109.47 274.25,110.62C274.13,111.77 273.97,112.92 273.78,114.05C273.59,115.18 273.36,116.30 273.09,117.39C272.82,118.49 272.52,119.57 272.18,120.62C271.84,121.68 271.46,122.71 271.04,123.71C270.63,124.70 270.18,125.67 269.70,126.60C269.21,127.54 268.68,128.42 268.15,129.31C267.63,130.21 267.06,131.08 266.56,131.98C266.06,132.88 265.46,133.96 265.14,134.74C264.82,135.51 264.51,136.37 264.63,136.62C264.76,136.88 265.25,136.69 265.90,136.26C266.55,135.83 267.57,134.92 268.51,134.04C269.46,133.16 270.63,131.98 271.57,131.00C272.51,130.02 273.47,128.91 274.17,128.18C274.87,127.44 275.36,126.75 275.76,126.57C276.16,126.38 276.39,126.49 276.60,127.07C276.80,127.66 276.92,128.93 277.00,130.06C277.08,131.19 277.10,132.62 277.07,133.84C277.05,135.06 276.98,136.23 276.87,137.39C276.76,138.54 276.61,139.65 276.42,140.75C276.24,141.85 276.03,142.93 275.79,144.00C275.54,145.07 275.27,146.13 274.97,147.17C274.67,148.21 274.35,149.25 274.00,150.27C273.64,151.29 273.26,152.29 272.86,153.29C272.46,154.29 272.03,155.27 271.57,156.25C271.12,157.22 270.64,158.19 270.15,159.14C269.65,160.09 269.12,161.04 268.58,161.97C268.04,162.91 267.47,163.83 266.89,164.74C266.31,165.66 265.70,166.56 265.08,167.46C264.45,168.36 263.81,169.25 263.15,170.13C262.49,171.01 261.81,171.88 261.12,172.75C260.42,173.61 259.71,174.47 258.99,175.32C258.26,176.17 257.52,177.01 256.76,177.85C256.01,178.69 255.24,179.52 254.46,180.34C253.68,181.17 252.88,181.99 252.08,182.80C251.27,183.61 250.45,184.42 249.62,185.22C248.79,186.02 247.96,186.82 247.11,187.60C246.26,188.39 245.40,189.17 244.54,189.94C243.67,190.70 242.79,191.46 241.91,192.21C241.03,192.95 240.14,193.69 239.25,194.41C238.35,195.13 237.45,195.84 236.54,196.53C235.63,197.23 234.72,197.91 233.81,198.57C232.89,199.23 231.97,199.88 231.04,200.51C230.12,201.14 229.19,201.75 228.26,202.34C227.33,202.93 226.40,203.51 225.47,204.06C224.54,204.61 223.60,205.14 222.67,205.65C221.74,206.16 220.80,206.64 219.87,207.11C218.94,207.57 218.00,208.01 217.08,208.42C216.15,208.83 215.22,209.22 214.29,209.58C213.37,209.94 212.43,210.30 211.53,210.57C210.63,210.85 209.61,211.27 208.92,211.24C208.23,211.21 207.58,211.11 207.40,210.41C207.23,209.70 207.60,208.28 207.87,207.00C208.13,205.72 208.72,204.05 209.01,202.74C209.30,201.43 209.50,200.28 209.60,199.16C209.71,198.05 209.70,197.08 209.64,196.07C209.58,195.05 209.43,194.10 209.23,193.09C209.03,192.08 208.77,191.05 208.45,190.03C208.13,189.01 207.75,187.96 207.30,186.95C206.86,185.94 206.36,184.93 205.80,183.96C205.24,183.00 204.62,182.05 203.94,181.17C203.26,180.29 202.52,179.44 201.72,178.68C200.93,177.92 200.07,177.21 199.16,176.60C198.24,175.99 197.25,175.47 196.24,175.02C195.23,174.57 194.11,174.27 193.09,173.90C192.07,173.53 191.00,173.25 190.09,172.82C189.18,172.39 188.31,171.96 187.65,171.33C186.99,170.70 186.50,169.91 186.13,169.01C185.75,168.11 185.59,167.01 185.38,165.93C185.16,164.85 185.07,163.65 184.84,162.54C184.60,161.43 184.34,160.30 183.96,159.26C183.58,158.22 183.10,157.23 182.55,156.29C182.01,155.35 181.37,154.46 180.68,153.62C179.99,152.78 179.21,152.00 178.40,151.27C177.59,150.53 176.71,149.85 175.79,149.22C174.88,148.59 173.91,148.01 172.93,147.48C171.94,146.95 170.91,146.48 169.86,146.05C168.82,145.63 167.75,145.25 166.68,144.93C165.61,144.61 164.52,144.34 163.43,144.11C162.34,143.88 161.24,143.71 160.14,143.56C159.03,143.42 157.92,143.32 156.82,143.25C155.71,143.17 154.60,143.14 153.49,143.13C152.39,143.11 151.28,143.13 150.18,143.17C149.08,143.20 147.98,143.26 146.89,143.33C145.80,143.40 144.72,143.50 143.64,143.59C142.56,143.68 141.49,143.78 140.40,143.88C139.32,143.97 138.23,144.07 137.13,144.15C136.02,144.23 134.91,144.30 133.77,144.35C132.62,144.39 131.47,144.43 130.28,144.42C129.08,144.41 127.84,144.38 126.61,144.31C125.38,144.24 123.88,144.06 122.89,144.02C121.90,143.98 120.92,143.91 120.68,144.07C120.44,144.24 120.96,144.59 121.47,145.02C121.97,145.44 123.07,146.06 123.73,146.62C124.40,147.18 125.25,147.85 125.46,148.37C125.66,148.89 125.50,149.30 124.98,149.75C124.45,150.20 123.35,150.50 122.33,151.09C121.32,151.68 120.02,152.46 118.89,153.31C117.77,154.15 116.54,155.23 115.57,156.15C114.59,157.07 113.64,158.10 113.04,158.84C112.45,159.58 112.04,160.24 112.01,160.59C111.98,160.94 112.35,160.99 112.86,160.92C113.38,160.86 114.23,160.53 115.10,160.21C115.97,159.89 117.06,159.40 118.07,158.99C119.09,158.58 120.15,158.14 121.18,157.75C122.21,157.36 123.23,157.00 124.24,156.64C125.26,156.29 126.27,155.96 127.28,155.64C128.30,155.32 129.30,155.02 130.32,154.73C131.34,154.43 132.35,154.15 133.38,153.87C134.41,153.60 135.45,153.33 136.49,153.06C137.54,152.79 138.60,152.52 139.68,152.26C140.75,151.99 141.84,151.72 142.95,151.46C144.05,151.21 145.17,150.95 146.30,150.72C147.42,150.49 148.56,150.27 149.70,150.09C150.84,149.91 151.98,149.76 153.13,149.65C154.27,149.54 155.42,149.47 156.56,149.45C157.71,149.44 158.85,149.47 159.98,149.57C161.11,149.67 162.25,149.83 163.35,150.06C164.46,150.28 165.55,150.57 166.60,150.92C167.66,151.27 168.69,151.68 169.66,152.16C170.63,152.63 171.57,153.17 172.44,153.77C173.31,154.37 174.13,155.03 174.87,155.75C175.61,156.47 176.29,157.25 176.87,158.09C177.45,158.93 177.95,159.84 178.35,160.80C178.75,161.76 179.05,162.79 179.26,163.85C179.48,164.91 179.59,166.04 179.63,167.17C179.67,168.30 179.61,169.47 179.50,170.64C179.38,171.80 179.18,172.99 178.92,174.15C178.67,175.31 178.34,176.48 177.97,177.60C177.59,178.72 177.15,179.83 176.68,180.88C176.20,181.92 175.67,182.93 175.10,183.89C174.54,184.85 173.92,185.76 173.27,186.62C172.62,187.49 171.93,188.31 171.20,189.09C170.48,189.87 169.72,190.61 168.92,191.30C168.13,192.00 167.30,192.65 166.44,193.27C165.58,193.88 164.70,194.46 163.78,195.00C162.87,195.53 161.93,196.03 160.97,196.50C160.01,196.96 159.02,197.39 158.02,197.78C157.02,198.18 155.99,198.53 154.96,198.86C153.92,199.19 152.86,199.48 151.79,199.74C150.73,200.01 149.65,200.24 148.56,200.44C147.47,200.64 146.37,200.81 145.26,200.96C144.16,201.11 143.05,201.22 141.93,201.32C140.82,201.41 139.70,201.48 138.59,201.52C137.47,201.56 136.36,201.58 135.25,201.56C134.13,201.55 133.03,201.51 131.93,201.43C130.83,201.35 129.73,201.24 128.65,201.09C127.56,200.93 126.49,200.74 125.42,200.50C124.36,200.26 123.31,199.98 122.28,199.64C121.25,199.30 120.23,198.92 119.23,198.48C118.23,198.03 117.25,197.53 116.30,196.98C115.34,196.42 114.40,195.81 113.50,195.15C112.60,194.49 111.73,193.78 110.89,193.03C110.06,192.28 109.26,191.48 108.50,190.65C107.75,189.82 107.03,188.94 106.37,188.04C105.71,187.14 105.09,186.20 104.53,185.24C103.98,184.28 103.47,183.28 103.03,182.27C102.59,181.27 102.21,180.23 101.90,179.18C101.58,178.14 101.34,177.07 101.13,176.00C100.93,174.92 100.78,173.83 100.65,172.74C100.51,171.64 100.42,170.54 100.33,169.43C100.23,168.32 100.17,167.21 100.08,166.10C99.99,164.98 99.91,163.87 99.79,162.76C99.67,161.65 99.54,160.54 99.36,159.44C99.17,158.34 98.97,157.26 98.68,156.15C98.39,155.05 97.96,153.90 97.64,152.82C97.32,151.73 96.79,150.57 96.76,149.65C96.73,148.73 96.95,147.95 97.44,147.32C97.93,146.69 98.81,146.25 99.72,145.85C100.62,145.45 101.79,145.18 102.86,144.90C103.94,144.61 105.11,144.39 106.18,144.13C107.26,143.88 108.29,143.62 109.32,143.35C110.35,143.08 111.34,142.80 112.36,142.49C113.37,142.19 114.37,141.87 115.41,141.53C116.44,141.18 117.50,140.80 118.55,140.42C119.60,140.03 120.69,139.61 121.73,139.21C122.77,138.80 123.82,138.38 124.81,137.99C125.80,137.59 126.75,137.21 127.67,136.82C128.60,136.43 129.46,136.06 130.36,135.65C131.26,135.23 132.13,134.81 133.06,134.31C134.00,133.80 134.95,133.27 135.97,132.63C136.99,132.00 138.14,131.24 139.21,130.50C140.28,129.76 141.45,128.91 142.38,128.20C143.30,127.49 144.22,126.74 144.78,126.23C145.34,125.71 145.72,125.28 145.72,125.11C145.72,124.93 145.32,125.00 144.76,125.16C144.19,125.33 143.28,125.72 142.35,126.11C141.42,126.50 140.25,127.04 139.17,127.51C138.08,127.99 136.92,128.51 135.85,128.96C134.78,129.41 133.76,129.83 132.74,130.22C131.73,130.62 130.75,130.99 129.76,131.34C128.77,131.70 127.79,132.04 126.80,132.37C125.80,132.70 124.80,133.02 123.79,133.34C122.77,133.65 121.75,133.96 120.72,134.25C119.68,134.55 118.64,134.83 117.59,135.11C116.54,135.38 115.48,135.64 114.42,135.90C113.35,136.15 112.28,136.39 111.20,136.62C110.12,136.85 109.03,137.07 107.94,137.27C106.84,137.48 105.74,137.67 104.64,137.85C103.54,138.03 102.43,138.20 101.31,138.35C100.20,138.50 99.08,138.64 97.96,138.77C96.84,138.90 95.72,139.01 94.59,139.11C93.47,139.21 92.34,139.30 91.21,139.37C90.08,139.45 88.95,139.51 87.82,139.55C86.68,139.60 85.55,139.63 84.42,139.65C83.29,139.67 82.16,139.67 81.03,139.66C79.90,139.65 78.77,139.63 77.64,139.59C76.52,139.55 75.39,139.50 74.27,139.43C73.15,139.37 72.03,139.28 70.92,139.19C69.80,139.09 68.69,138.98 67.59,138.86C66.48,138.73 65.38,138.59 64.29,138.44C63.19,138.28 62.10,138.11 61.02,137.92C59.94,137.74 58.86,137.53 57.79,137.31C56.72,137.09 55.65,136.86 54.60,136.60C53.54,136.35 52.49,136.07 51.44,135.78C50.40,135.49 49.36,135.18 48.33,134.85C47.30,134.52 46.28,134.17 45.26,133.80C44.25,133.43 43.24,133.04 42.24,132.63C41.24,132.22 40.25,131.79 39.27,131.33C38.29,130.88 37.31,130.40 36.35,129.90C35.38,129.40 34.43,128.88 33.48,128.33C32.53,127.78 31.59,127.22 30.67,126.62C29.74,126.03 28.82,125.41 27.91,124.76C27.00,124.12 26.10,123.45 25.21,122.75C24.32,122.05 23.44,121.33 22.58,120.58C21.73,119.83 20.88,119.06 20.08,118.25C19.28,117.45 18.49,116.62 17.76,115.77C17.03,114.91 16.33,114.03 15.70,113.12C15.06,112.22 14.47,111.28 13.95,110.32C13.42,109.36 12.96,108.37 12.57,107.36C12.19,106.34 11.87,105.30 11.65,104.23C11.43,103.16 11.28,102.06 11.23,100.95C11.19,99.84 11.23,98.68 11.38,97.59C11.54,96.49 11.79,95.38 12.15,94.37C12.52,93.36 13.00,92.38 13.60,91.53C14.19,90.69 14.93,89.95 15.74,89.29C16.55,88.64 17.49,88.11 18.45,87.62C19.42,87.14 20.48,86.75 21.53,86.39C22.59,86.02 23.69,85.73 24.78,85.45C25.87,85.17 26.96,84.92 28.06,84.71C29.15,84.49 30.25,84.31 31.36,84.15C32.46,83.99 33.57,83.86 34.68,83.75C35.79,83.64 36.90,83.56 38.02,83.50C39.14,83.44 40.25,83.40 41.38,83.37C42.50,83.35 43.62,83.34 44.75,83.35C45.87,83.36 47.00,83.39 48.13,83.42C49.26,83.46 50.39,83.51 51.53,83.56C52.66,83.62 53.79,83.69 54.93,83.76C56.07,83.83 57.20,83.91 58.34,83.99C59.48,84.07 60.62,84.16 61.76,84.24C62.90,84.33 64.04,84.41 65.19,84.50C66.33,84.58 67.47,84.66 68.61,84.73C69.75,84.81 70.90,84.88 72.04,84.95C73.18,85.01 74.32,85.07 75.47,85.13C76.61,85.19 77.75,85.24 78.89,85.28C80.03,85.33 81.17,85.37 82.31,85.40C83.45,85.43 84.59,85.45 85.73,85.47C86.87,85.48 88.01,85.49 89.14,85.49C90.28,85.48 91.41,85.47 92.54,85.45C93.68,85.43 94.81,85.40 95.94,85.36C97.06,85.31 98.19,85.26 99.32,85.20C100.44,85.13 101.56,85.06 102.69,84.97C103.81,84.88 104.92,84.77 106.04,84.66C107.15,84.54 108.27,84.41 109.38,84.27C110.49,84.13 111.59,83.97 112.69,83.81C113.80,83.64 114.89,83.46 115.99,83.26C117.08,83.07 118.17,82.86 119.25,82.65C120.33,82.43 121.41,82.20 122.48,81.96C123.55,81.72 124.61,81.46 125.67,81.20C126.73,80.93 127.78,80.66 128.82,80.37C129.86,80.09 130.89,79.79 131.92,79.48C132.94,79.17 133.96,78.85 134.97,78.52C135.98,78.20 136.97,77.86 137.96,77.51C138.95,77.16 139.93,76.80 140.89,76.43C141.86,76.06 142.82,75.69 143.76,75.30C144.70,74.91 145.64,74.49 146.56,74.12C147.47,73.74 148.40,73.19 149.25,73.05C150.10,72.91 150.93,72.79 151.64,73.28C152.36,73.77 152.95,74.87 153.54,75.98C154.13,77.08 154.62,78.69 155.18,79.91C155.75,81.13 156.32,82.27 156.94,83.27C157.56,84.28 158.21,85.12 158.91,85.92C159.62,86.73 160.36,87.41 161.16,88.10C161.96,88.79 162.83,89.40 163.73,90.05C164.62,90.69 165.62,91.31 166.55,91.97C167.49,92.62 168.47,93.27 169.34,93.97C170.21,94.68 171.07,95.39 171.76,96.18C172.45,96.96 173.05,97.78 173.49,98.68C173.92,99.57 174.16,100.54 174.37,101.52C174.57,102.51 174.62,103.56 174.73,104.61C174.83,105.65 174.86,106.73 174.98,107.79C175.11,108.84 175.27,109.90 175.49,110.94C175.71,111.98 176.00,113.01 176.32,114.03C176.65,115.05 177.03,116.05 177.45,117.05C177.88,118.04 178.35,119.02 178.86,119.99C179.37,120.95 179.92,121.91 180.51,122.84C181.10,123.78 181.73,124.71 182.39,125.61C183.05,126.52 183.75,127.41 184.47,128.28C185.20,129.15 185.95,130.01 186.73,130.85C187.51,131.68 188.31,132.50 189.14,133.30C189.96,134.10 190.81,134.88 191.67,135.64C192.53,136.40 193.42,137.13 194.31,137.85C195.20,138.57 196.11,139.26 197.03,139.93C197.94,140.60 198.87,141.25 199.79,141.87C200.72,142.50 201.66,143.10 202.59,143.67C203.52,144.25 204.46,144.79 205.39,145.32C206.33,145.84 207.25,146.34 208.19,146.81C209.12,147.28 210.05,147.73 211.00,148.16C211.95,148.59 212.90,148.99 213.87,149.38C214.84,149.77 215.81,150.13 216.82,150.49C217.82,150.84 218.84,151.17 219.89,151.49C220.94,151.81 222.01,152.12 223.11,152.41C224.22,152.71 225.37,152.99 226.52,153.26C227.68,153.53 228.91,153.80 230.05,154.01C231.20,154.23 232.37,154.43 233.38,154.55C234.40,154.68 235.43,154.76 236.15,154.75C236.86,154.73 237.63,154.65 237.69,154.48C237.75,154.32 237.23,154.04 236.49,153.75C235.75,153.45 234.34,153.07 233.24,152.71C232.14,152.36 230.97,151.99 229.88,151.62C228.79,151.25 227.74,150.87 226.71,150.48C225.68,150.10 224.68,149.70 223.69,149.30C222.69,148.89 221.72,148.48 220.76,148.05C219.79,147.61 218.84,147.17 217.89,146.71C216.94,146.25 216.00,145.77 215.06,145.27C214.12,144.78 213.19,144.26 212.25,143.72C211.32,143.18 210.38,142.62 209.44,142.04C208.51,141.46 207.57,140.86 206.64,140.24C205.71,139.61 204.78,138.97 203.87,138.31C202.95,137.65 202.04,136.97 201.14,136.27C200.24,135.57 199.35,134.85 198.48,134.12C197.61,133.39 196.74,132.64 195.90,131.88C195.06,131.11 194.24,130.33 193.43,129.54C192.63,128.74 191.85,127.94 191.09,127.12C190.33,126.29 189.59,125.46 188.88,124.61C188.16,123.76 187.47,122.89 186.81,122.01C186.14,121.13 185.50,120.23 184.88,119.32C184.26,118.40 183.66,117.47 183.09,116.52C182.53,115.57 181.98,114.60 181.46,113.61C180.94,112.62 180.45,111.61 179.98,110.58C179.51,109.55 179.04,108.49 178.65,107.43C178.25,106.37 177.75,105.19 177.58,104.23C177.41,103.27 177.28,102.28 177.63,101.65C177.97,101.03 178.79,100.65 179.63,100.46C180.47,100.28 181.66,100.38 182.68,100.54C183.71,100.70 184.72,101.08 185.76,101.40C186.81,101.73 187.83,102.18 188.95,102.48C190.07,102.77 191.26,103.07 192.48,103.18C193.71,103.28 195.12,103.23 196.31,103.13C197.50,103.03 198.75,102.78 199.59,102.57C200.43,102.35 201.15,102.06 201.35,101.84C201.55,101.62 201.29,101.43 200.79,101.25C200.29,101.07 199.33,100.93 198.37,100.74C197.41,100.55 196.15,100.37 195.03,100.12C193.90,99.87 192.73,99.58 191.62,99.24C190.51,98.90 189.43,98.50 188.36,98.07C187.30,97.64 186.27,97.16 185.26,96.64C184.24,96.13 183.25,95.58 182.29,94.99C181.32,94.41 180.38,93.79 179.45,93.15C178.53,92.50 177.63,91.83 176.74,91.14C175.86,90.45 175.00,89.73 174.15,89.00C173.31,88.26 172.48,87.51 171.67,86.75C170.87,85.99 170.08,85.21 169.31,84.41C168.54,83.62 167.79,82.80 167.06,81.98C166.33,81.15 165.62,80.31 164.93,79.46C164.24,78.61 163.57,77.74 162.92,76.86C162.28,75.97 161.65,75.08 161.04,74.17C160.43,73.26 159.85,72.34 159.29,71.40C158.72,70.47 158.18,69.52 157.66,68.56C157.14,67.60 156.65,66.63 156.17,65.64C155.70,64.66 155.25,63.66 154.82,62.65C154.39,61.65 153.99,60.63 153.60,59.60C153.22,58.57 152.87,57.53 152.53,56.48C152.20,55.43 151.89,54.37 151.61,53.30C151.32,52.23 151.06,51.15 150.83,50.06C150.59,48.97 150.38,47.86 150.20,46.76C150.02,45.65 149.86,44.53 149.74,43.41C149.63,42.30 149.54,41.17 149.50,40.05C149.46,38.92 149.45,37.80 149.50,36.68C149.56,35.56 149.65,34.44 149.81,33.33C149.97,32.22 150.18,31.12 150.47,30.03C150.75,28.94 151.10,27.85 151.52,26.79C151.93,25.73 152.43,24.68 152.98,23.67C153.53,22.66 154.15,21.66 154.81,20.72C155.48,19.79 156.20,18.88 156.97,18.05C157.73,17.21 158.55,16.42 159.40,15.72C160.24,15.01 161.13,14.36 162.05,13.81C162.96,13.27 163.91,12.79 164.87,12.43C165.83,12.06 166.82,11.79 167.81,11.63Z"/></g>`;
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
            tailWidth: 20 * k, tailLength: 42 * k, tailLean: -18 * k,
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
