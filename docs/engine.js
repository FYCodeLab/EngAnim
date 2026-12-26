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
  // Phylactere generator (see lib/bubble.cjs for the standalone version).
  const PHYLACTERE = { fill:'#FFFFFF', stroke:'#181818', strokeWidth:1.7, cornerRadius:5, roughness:0.8, tailStyle:'lightning', tailPosition:0.75, tailLength:42, tailWidth:12, tailLean:-18, seed:42 };
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const f = (n) => Math.round(n * 10) / 10;

  // One edge from (x1,y1) to (x2,y2): 2-3 smooth quadratic segments whose
  // control points deviate perpendicular by 0.3-1.2 px * roughness (seeded).
  function edge(rand, x1, y1, x2, y2, roughness) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const segs = len > 220 ? 3 : 2;
    const px = -(y2 - y1) / (len || 1), py = (x2 - x1) / (len || 1);
    let d = '';
    for (let i = 1; i <= segs; i++) {
      const t0 = (i - 0.5) / segs, t1 = i / segs;
      const dev = (0.3 + rand() * 0.9) * roughness * (rand() < 0.5 ? -1 : 1);
      const cx = x1 + (x2 - x1) * t0 + px * dev;
      const cy = y1 + (y2 - y1) * t0 + py * dev;
      const ex = x1 + (x2 - x1) * t1, ey = y1 + (y2 - y1) * t1;
      d += ` Q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)}`;
    }
    return d;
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
        ? Math.max(x0 + rBL + o.tailWidth, Math.min(x1 - rBR - o.tailWidth, o.tailTo[0]))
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
      size: [210, 130],
      draw(p) {
        const flip = p.flip ? -1 : 1;
        const w = lc() ? 4.5 : 3;
        let g = '';
        // Mickey Mouse glove: big white hand, four digits, three lines on the back
        g += path('M72 -38 L106 -32 Q118 -30 117 -16 L113 36 Q112 50 98 49 L70 44 Q58 42 60 28 L64 -24 Q65 -37 72 -38 Z', '#ffffff', INK, w);
        g += path('M68 -30 Q54 -46 36 -38 Q26 -54 8 -46 Q-4 -58 -18 -46 L-72 -34 Q-92 -30 -90 -16 Q-88 -2 -66 0 L-30 4 Q-40 16 -30 28 Q-34 44 -16 46 Q-8 58 8 50 Q20 62 38 52 Q58 44 64 22 L68 -14 Q69 -24 68 -30 Z', '#ffffff', INK, w);
        // curled finger separations
        g += path('M36 -38 Q30 -22 38 -8 M8 -46 Q2 -28 10 -12 M-18 -46 Q-22 -28 -14 -14', 'none', INK, 3.4);
        g += path('M-30 4 Q-16 8 -8 20 M-16 46 Q-2 44 6 34 M38 52 Q46 40 44 24', 'none', INK, 3.4);
        // three lines on the back of the hand, Mickey style
        g += path('M22 -2 Q26 12 22 26 M36 -4 Q40 10 36 24 M50 -6 Q54 8 50 20', 'none', INK, 3.6);
        // knuckle creases on pointing finger
        g += path('M-58 -30 Q-55 -18 -58 -6 M-40 -26 Q-37 -14 -40 -3', 'none', INK, 3);
        return group(g, `scale(${flip} 1)`);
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
          parts.push(group(COMPONENTS.glove.draw(p, t), `translate(${x} ${y + 4 * Math.sin(t * 5)}) scale(${scale})`));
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
          const d = phylacterePath({
            cx: x, cy: y, width: w, height: h,
            cornerRadius: 5 * k, roughness: 0.8 * k,
            tailWidth: 12 * k, tailLength: 42 * k, tailLean: -18 * k,
            seed: p.seed === undefined ? 42 : p.seed,
            tail: p.tail ? undefined : false,
            tailTo: p.tail || undefined,
          });
          let out = `<path d="${d}" fill="#FFFFFF" stroke="#181818" stroke-width="${(1.7 * k).toFixed(2)}" stroke-linejoin="round" stroke-linecap="round"/>`;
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
