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
  const FONT_DIALOGUE = "'tintin', 'Neucha', 'Comic Sans MS', sans-serif";
  const FONT_DISPLAY = "'Tintin Majuscules', 'Just Another Hand', 'Comic Sans MS', sans-serif";
  const FONT_TECH = "'DejaVu Sans', Arial, Helvetica, sans-serif";
  const text = (x, y, v, size = 28, color = '#142c36', anchor = 'middle', weight = 'bold', font = null, extra = '') =>
    `<text x="${x}" y="${y}" font-family="${font || FONT_TECH}" font-size="${size}" font-weight="${font ? 'normal' : weight}" text-anchor="${anchor}" fill="${color}" ${extra}>${esc(v)}</text>`;
  const DEFS = `<defs>
    <linearGradient id="pcb" x2="1" y2="1"><stop stop-color="#35414b"/><stop offset="1" stop-color="#111820"/></linearGradient>
    <linearGradient id="metal"><stop stop-color="#8996a3"/><stop offset=".5" stop-color="#eef1f3"/><stop offset="1" stop-color="#a1acb7"/></linearGradient>
    <linearGradient id="wood" x2="1" y2="1"><stop stop-color="#edcda0"/><stop offset="1" stop-color="#b48350"/></linearGradient>
    <radialGradient id="glow"><stop stop-color="#ffebac"/><stop offset=".3" stop-color="#ff3434"/><stop offset="1" stop-color="#ff3030" stop-opacity="0"/></radialGradient>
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
          if (pattern === 'heart') { const a = (col - 7.5) / 6.1, z = (7.5 - row) / 6.1; on = (a * a + z * z - 1) ** 3 - a * a * z * z * z < 0; }
          else if (pattern === 'smile') { const d = Math.hypot(col - 7.5, row - 7.5); on = (d > 6 && d < 7.4) || (Math.hypot(col - 5, row - 6) < 1.2) || (Math.hypot(col - 10, row - 6) < 1.2) || (row === 10 && col > 4 && col < 11); }
          else if (pattern === 'rainbow') on = true;
          on = on && col < 16 * progress;
          const color = !on ? (lc() ? '#eceff1' : '#777d78') : pattern === 'rainbow' ? rainbow((col * 24 + row * 5 + t * 40) % 360) : (p.color || '#ff2929');
          out += rect(x, y, 15, 15, lc() ? '#fff8e1' : '#c7c4b5', 2) + circle(x + 7.5, y + 7.5, on ? 7 : 5, color, lc() && on ? `stroke="${INK}" stroke-width="1.5"` : '');
          if (on && pattern !== 'rainbow' && !lc()) out += circle(x + 7.5, y + 7.5, 12, 'url(#glow)', 'opacity="0.5"');
        }
        return out;
      },
    },

    // LED. props: color, on 0..1
    led: {
      size: [100, 170],
      draw(p) {
        const on = p.on === undefined ? 1 : p.on;
        const color = p.color || '#e53935';
        let out = '';
        if (on > 0 && lc()) {
          out += circle(0, -35, 78, '#fff59d', `stroke="${INK}" stroke-width="3" opacity="${on}"`);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + 0.4;
            out += path(`M${Math.cos(a) * 92} ${-35 + Math.sin(a) * 92} L${Math.cos(a) * 112} ${-35 + Math.sin(a) * 112}`, 'none', INK, 5, `opacity="${on}"`);
          }
        } else if (on > 0) out += circle(0, -35, 85, 'url(#glowWarm)', `opacity="${0.85 * on}"`);
        out += path('M-14 55 V-5 M16 55 V12', 'none', lc() ? INK : '#9aa5ad', lc() ? 5 : 6);
        out += path('M-32 18 L-32 -28 A32 32 0 0 1 32 -28 L32 18 Z', color, lc() ? INK : '#7f1d1d', lc() ? 4.5 : 3, `opacity="${lc() ? 1 : 0.55 + 0.45 * on}"`);
        out += rect(-36, 14, 72, 12, color, 3, lc() ? `stroke="${INK}" stroke-width="4"` : 'stroke="#7f1d1d" stroke-width="3"');
        out += ellipse(-12, -38, 9, 20, '#ffffff', `opacity="${0.35 + 0.4 * on}" transform="rotate(-18 -12 -38)"`);
        if (on > 0) out += circle(0, -25, 10, '#fff8e1', `opacity="${on}"`);
        return out;
      },
    },

    // Resistor, horizontal. props: bands [colors], label e.g. '330 Ω'
    resistor: {
      size: [280, 80],
      draw(p) {
        const bands = p.bands || ['#ef8b27', '#ef8b27', '#795032', '#bba34a'];
        let out = path('M-140 0 H-70 M70 0 H140', 'none', lc() ? INK : '#9aa5ad', lc() ? 5 : 6);
        out += rect(-72, -27, 144, 54, lc() ? '#f2c894' : '#d7b78a', 24, lc() ? `stroke="${INK}" stroke-width="4.5"` : 'stroke="#8d7355" stroke-width="3"');
        bands.forEach((c, i) => { out += rect(-48 + i * 28, -27, 13, 54, c, 0, lc() ? `stroke="${INK}" stroke-width="2"` : ''); });
        if (p.label) out += text(0, 58, p.label, 26, '#5d4a33');
        return out;
      },
    },

    // Push button. props: color, pressed 0..1
    button: {
      size: [130, 130],
      draw(p) {
        const pressed = p.pressed || 0;
        const color = p.color || '#e53935';
        let out = rect(-62, -62, 124, 124, '#37474f', 14, lc() ? `stroke="${INK}" stroke-width="5"` : 'stroke="#101820" stroke-width="3"');
        for (const [x, y] of [[-48, -48], [48, -48], [-48, 48], [48, 48]]) out += circle(x, y, 7, '#90a4ae');
        out += circle(0, 4, 40, lc() ? INK : 'rgba(0,0,0,0.35)');
        out += circle(0, -6 * (1 - pressed), 40 - 3 * pressed, color, lc() ? `stroke="${INK}" stroke-width="4.5"` : 'stroke="#7f1d1d" stroke-width="3"');
        out += ellipse(-13, -20 * (1 - pressed) - 4, 12, 8, '#ffffff', 'opacity="0.45"');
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
        out += text(0, 46, p.label || 'HC-SR04', 20, '#e3f2fd');
        const ping = p.ping === undefined ? 0 : p.ping;
        if (ping > 0) for (let i = 1; i <= 3; i++) {
          const r = 30 + i * 34 * ping;
          out += path(`M${-r * 0.7} ${-70 - r * 0.7} A${r} ${r} 0 0 1 ${r * 0.7} ${-70 - r * 0.7}`, 'none', lc() ? '#1565c0' : '#4fc3f7', lc() ? 7 : 6, `opacity="${ping * (1 - i / 4)}"`);
        }
        return out;
      },
    },

    // Arduino-style board. props: label
    arduino: {
      size: [280, 210],
      draw(p) {
        let out = rect(-138, -103, 276, 206, lc() ? '#0097a7' : '#008184', 12, lc() ? `stroke="${INK}" stroke-width="5"` : 'stroke="#00565a" stroke-width="3"');
        out += rect(-138, -78, 62, 56, metal(), 4, lc() ? `stroke="${INK}" stroke-width="3.5"` : 'stroke="#546e7a" stroke-width="2"');
        out += rect(-128, -64, 42, 28, '#263238', 3);
        for (let i = 0; i < 8; i++) { out += rect(-40 + i * 22, -96, 14, 14, '#263238', 2); out += rect(-40 + i * 22, 82, 14, 14, '#263238', 2); }
        out += rect(-20, -28, 130, 34, '#1a1a1a', 4, lc() ? `stroke="${INK}" stroke-width="3"` : '');
        for (let i = 0; i < 10; i++) { out += rect(-14 + i * 13, -36, 5, 8, '#b0bec5'); out += rect(-14 + i * 13, 6, 5, 8, '#b0bec5'); }
        out += circle(95, 55, 17, '#263238') + circle(95, 55, 8, '#eceff1');
        out += circle(-95, 62, 6, '#a3e635');
        out += text(10, 62, p.label || 'ARDUINO', 26, '#e0f2f1');
        return out;
      },
    },

    // Breadboard. props: holes on/off pattern not needed; rails + grid
    breadboard: {
      size: [320, 200],
      draw() {
        let out = rect(-158, -98, 316, 196, lc() ? '#fffdf5' : '#fafafa', 10, lc() ? `stroke="${INK}" stroke-width="5"` : 'stroke="#b0bec5" stroke-width="3"');
        out += path('M-140 -78 H140', 'none', '#e53935', 4) + path('M-140 -58 H140', 'none', '#1e88e5', 4);
        out += path('M-140 62 H140', 'none', '#e53935', 4) + path('M-140 82 H140', 'none', '#1e88e5', 4);
        for (let r = 0; r < 5; r++) for (let c = 0; c < 20; c++) {
          out += circle(-133 + c * 14, -34 + r * 14, 3.2, '#90a4ae');
          out += circle(-133 + c * 14, 8 + r * 14, 3.2, '#90a4ae');
        }
        return out;
      },
    },

    // Laptop with code being typed. props: typed 0..1
    laptop: {
      size: [320, 230],
      draw(p) {
        const typed = p.typed === undefined ? 1 : p.typed;
        let out = rect(-140, -112, 280, 190, '#455a64', 10, lc() ? `stroke="${INK}" stroke-width="5"` : 'stroke="#102027" stroke-width="3"');
        out += rect(-126, -98, 252, 162, '#102027', 4);
        const lines = [[70, '#a3e635'], [150, '#4fc3f7'], [110, '#ffd54b'], [170, '#ce93d8'], [90, '#a3e635'], [140, '#4fc3f7']];
        let budget = typed * lines.reduce((a, l) => a + l[0], 0);
        lines.forEach(([w, c], i) => {
          const shown = Math.max(0, Math.min(w, budget)); budget -= w;
          if (shown > 0) out += rect(-108 + (i % 2) * 22, -78 + i * 24, shown, 11, c, 5);
        });
        out += path('M-160 78 H160 L182 108 H-182 Z', '#b0bec5', lc() ? INK : '#546e7a', lc() ? 4 : 3);
        out += rect(-42, 84, 84, 9, '#607d8b', 4);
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
      size: [150, 110],
      draw(p) {
        const flip = p.flip ? -1 : 1;
        const g = path('M57 12 L70 12 Q76 25 68 42 L54 40Z', '#d9dde1', INK, lc() ? 3.5 : 2.5)
          + path('M60 13 Q53 0 42 -2 L10 -8 Q-1 -9 -2 -1 Q-2 5 9 8 L30 13 Q18 14 20 24 Q21 30 30 31 Q25 40 35 44 Q43 49 51 42 Q60 44 64 34 L68 23Z', '#fffdf5', INK, lc() ? 4 : 2.8)
          + path('M31 13 Q41 14 44 20 M30 31 Q37 32 43 29 M35 43 Q42 43 47 37 M48 5 l5 10 M54 5 l5 10 M60 9 l4 8', 'none', INK, lc() ? 3 : 2);
        return group(g, `scale(${flip} 1)`);
      },
    },

    // Electrolytic capacitor, after the Grab3D model: chunky can, aluminium
    // lid with scored ring, groove near the top, white minus stripe.
    // props: charge 0..1, label
    capacitor: {
      size: [150, 250],
      draw(p) {
        const charge = p.charge === undefined ? 0.7 : p.charge;
        let out = path('M-30 92 V132 M30 92 V118', 'none', '#90a4ae', 7)
          + path('M-30 92 V132 M30 92 V118', 'none', INK, 2);
        out += path('M-64 -78 L-64 78 Q-64 96 -44 96 L44 96 Q64 96 64 78 L64 -78 Z', '#2f6fb2', INK, 5);
        out += path('M28 -78 L28 96 L44 96 Q64 96 64 78 L64 -78 Z', '#ffffff', INK, 3);
        out += path('M-64 96 L-44 96 Q-64 96 -64 78 Z M-64 -52 H64', 'none', INK, 3);
        out += rect(-64, 96 - 140 * charge, 92, 140 * charge, '#7db8e8', 0, 'opacity="0.5"');
        out += ellipse(0, -78, 64, 20, '#d7dee3', `stroke="${INK}" stroke-width="4.5"`);
        out += ellipse(0, -78, 42, 12, 'none', `stroke="${INK}" stroke-width="2.5"`);
        out += path('M-18 -82 L18 -74 M-18 -74 L18 -82', 'none', INK, 2.5);
        out += text(46, -34, '−', 34, INK) + text(46, 14, '−', 34, INK) + text(46, 62, '−', 34, INK);
        out += text(-18, 2, p.label || '100µF', 27, '#ffffff');
        out += text(-18, 38, '16V', 23, '#cfe6f7');
        out += ellipse(-38, -10, 10, 52, '#ffffff', 'opacity="0.28"');
        return out;
      },
    },

    // Transistor TO-220, after the Grab3D model: black body, metal tab with
    // mounting hole on top, three flat legs. props: on 0..1
    transistor: {
      size: [190, 270],
      draw(p) {
        const on = p.on || 0;
        let out = '';
        for (const x of [-46, 0, 46]) out += rect(x - 9, 58, 18, 74, '#c3ccd2', 3, `stroke="${INK}" stroke-width="3.5"`);
        out += rect(-58, -128, 116, 62, '#c3ccd2', 8, `stroke="${INK}" stroke-width="4.5"`);
        out += circle(0, -98, 17, '#5b6a72', `stroke="${INK}" stroke-width="3.5"`);
        out += circle(0, -98, 9, '#eceff1');
        out += path('M-72 -66 L72 -66 L66 44 Q64 62 46 62 L-46 62 Q-64 62 -66 44 Z', '#2b343a', INK, 5);
        out += path('M40 -66 L72 -66 L66 44 Q64 62 46 62 L40 62 Z', '#454f56', 'none', 0);
        out += text(-6, -24, '2N2222', 27, '#e8edf0');
        out += text(-6, 12, 'NPN', 21, '#9fb2bd');
        if (on > 0) out += circle(-6, 36, 15, '#ffd54b', `opacity="${0.85 * on}" stroke="${INK}" stroke-width="2.5"`);
        out += text(-46, 158, 'E', 26, INK) + text(0, 158, 'B', 26, INK) + text(46, 158, 'C', 26, INK);
        return out;
      },
    },

    // Relay module, after a real Songle SRD module: blue relay with printed
    // label on a PCB, screw terminals, header pins, LED. props: on 0..1
    relay: {
      size: [300, 230],
      draw(p) {
        const on = p.on || 0;
        let out = path('M-132 74 L-104 46 L132 46 L104 74 Z', '#43a047', INK, 4);
        out += rect(-132, 74, 236, 34, '#2e7d32', 6, `stroke="${INK}" stroke-width="4.5"`);
        for (let i = 0; i < 3; i++) out += rect(-116 + i * 34, 108, 8, 26, '#f2c14e', 2, `stroke="${INK}" stroke-width="2"`);
        out += rect(-118, -92, 196, 140, '#1565c0', 9, `stroke="${INK}" stroke-width="5"`);
        out += path('M78 -92 L104 -66 L104 48 L78 48 Z', '#0d47a1', INK, 4);
        out += rect(-102, -76, 164, 92, '#eef4f8', 4, `stroke="${INK}" stroke-width="3"`);
        out += text(-20, -44, 'SRD-05VDC', 25, '#263238');
        out += text(-20, -12, '10A 250VAC', 22, '#546e7a');
        out += path(`M-84 30 L${-84 + 120 * on} ${30 - 14 * on}`, 'none', '#fb8c00', 8);
        out += circle(-84, 30, 8, '#eceff1', `stroke="${INK}" stroke-width="3"`);
        out += circle(36, 16, 8, '#eceff1', `stroke="${INK}" stroke-width="3"`);
        out += rect(84, 6, 52, 68, '#1e88e5', 6, `stroke="${INK}" stroke-width="4"`);
        for (const y of [24, 52]) out += circle(110, y, 11, '#c3ccd2', `stroke="${INK}" stroke-width="3"`) + path(`M102 ${y} H118`, 'none', INK, 3);
        out += circle(66, 90, 10, on > 0.5 ? '#e53935' : '#7f1d1d', `stroke="${INK}" stroke-width="3"`);
        out += text(66, 128, 'IN', 18, '#ffffff');
        return out;
      },
    },

    // Servo SG90, after the real TowerPro: blue case, gearbox bump, mounting
    // ears, white horn, brown/red/orange cable. props: angle (degrees)
    servo: {
      size: [250, 250],
      draw(p) {
        const angle = p.angle === undefined ? -30 : p.angle;
        let out = path('M34 92 Q96 118 132 96', 'none', '#6d4c41', 8)
          + path('M34 104 Q92 132 128 112', 'none', '#e53935', 8)
          + path('M34 116 Q88 146 124 128', 'none', '#fb8c00', 8);
        out += rect(-118, -30, 236, 32, '#1e88e5', 8, `stroke="${INK}" stroke-width="4.5"`);
        for (const x of [-96, 96]) out += circle(x, -14, 10, '#eceff1', `stroke="${INK}" stroke-width="3"`);
        out += path('M-82 -30 L82 -30 L76 92 Q74 110 56 110 L-56 110 Q-74 110 -76 92 Z', '#1e88e5', INK, 5);
        out += path('M44 -30 L82 -30 L76 92 Q74 110 56 110 L44 110 Z', '#1565c0', 'none', 0);
        out += rect(-58, 18, 104, 52, '#eef4f8', 5, `stroke="${INK}" stroke-width="3"`);
        out += text(-6, 44, 'SG90', 30, '#263238');
        out += text(-8, 66, 'MICRO SERVO', 13, '#546e7a');
        out += circle(0, -56, 34, '#42a5f5', `stroke="${INK}" stroke-width="4.5"`);
        out += group(path('M-15 -70 L-116 -70 A14 14 0 1 0 -116 -42 L-15 -42 Z M15 -68 L64 -68 A12 12 0 1 1 64 -44 L15 -44 Z', '#fffdf5', INK, 4)
          + circle(-96, -56, 6, INK) + circle(-74, -56, 6, INK) + circle(-52, -56, 6, INK), `rotate(${angle} 0 -56)`);
        out += circle(0, -56, 12, '#90a4ae', `stroke="${INK}" stroke-width="3"`);
        return out;
      },
    },

    // Panel potentiometer, after the real part: metal bushing and nut,
    // knurled black knob with pointer, body and lugs behind. props: value 0..1
    potentiometer: {
      size: [230, 270],
      draw(p) {
        const value = p.value === undefined ? 0.65 : p.value;
        const angle = -135 + 270 * value;
        let out = path('M-54 78 V134 M0 86 V142 M54 78 V134', 'none', '#90a4ae', 9)
          + path('M-54 78 V134 M0 86 V142 M54 78 V134', 'none', INK, 2);
        out += rect(-88, 30, 176, 56, '#b0bec5', 12, `stroke="${INK}" stroke-width="4.5"`);
        out += text(0, 66, 'B10K', 25, '#37474f');
        for (let i = 0; i <= 10; i++) {
          const a = (-135 + i * 27 - 90) * Math.PI / 180;
          out += path(`M${Math.cos(a) * 100} ${-22 + Math.sin(a) * 100} L${Math.cos(a) * 112} ${-22 + Math.sin(a) * 112}`, 'none', INK, 4);
        }
        out += circle(0, -22, 88, '#37474f', `stroke="${INK}" stroke-width="5"`);
        for (let i = 0; i < 24; i++) {
          const a = i / 24 * Math.PI * 2;
          out += path(`M${Math.cos(a) * 80} ${-22 + Math.sin(a) * 80} L${Math.cos(a) * 88} ${-22 + Math.sin(a) * 88}`, 'none', '#546e7a', 5);
        }
        out += circle(0, -22, 68, '#455a64', `stroke="${INK}" stroke-width="3"`);
        out += group(path('M0 -22 L0 -80', 'none', '#ffd54b', 13) + circle(0, -80, 10, '#ffd54b', `stroke="${INK}" stroke-width="3"`), `rotate(${angle} 0 -22)`);
        out += circle(0, -22, 17, '#c3ccd2', `stroke="${INK}" stroke-width="3.5"`);
        out += path('M-10 -22 H10', 'none', INK, 4);
        return out;
      },
    },

    // Piezo buzzer, after the real part: black cylinder, top face with sound
    // hole, seam ring, + mark. props: on 0..1
    buzzer: {
      size: [230, 230],
      draw(p) {
        const on = p.on === undefined ? 1 : p.on;
        let out = path('M-36 72 V124 M36 72 V124', 'none', '#90a4ae', 8)
          + path('M-36 72 V124 M36 72 V124', 'none', INK, 2);
        out += path('M-82 -30 L-82 56 Q-82 76 -60 76 L60 76 Q82 76 82 56 L82 -30 Z', '#2b343a', INK, 5);
        out += path('M42 -30 L82 -30 L82 56 Q82 76 60 76 L42 76 Z', '#454f56', 'none', 0);
        out += ellipse(0, -30, 82, 30, '#37474f', `stroke="${INK}" stroke-width="4.5"`);
        out += ellipse(0, -30, 58, 20, 'none', `stroke="#546e7a" stroke-width="3"`);
        out += ellipse(14, -32, 15, 7, '#101820', `stroke="${INK}" stroke-width="2.5"`);
        out += path('M-82 34 H82', 'none', '#546e7a', 3);
        out += text(-52, 22, '+', 38, '#eceff1');
        out += ellipse(-52, 2, 11, 34, '#ffffff', 'opacity="0.18"');
        if (on > 0) for (let i = 1; i <= 3; i++) {
          const r = 38 + i * 32;
          out += path(`M${-r} ${-72 - i * 9} A${r} ${r * 0.62} 0 0 1 ${r} ${-72 - i * 9}`, 'none', '#d84315', 7, `opacity="${on * (1.05 - i / 4)}"`);
        }
        return out;
      },
    },

    // OLED SSD1306 module, after the real part: black PCB, glass screen with
    // yellow top zone, header pins, mounting holes. props: lines
    oled: {
      size: [290, 230],
      draw(p) {
        const lines = p.lines || ['Bonjour !', '21.5°C'];
        let out = rect(-140, -106, 280, 212, '#263238', 12, `stroke="${INK}" stroke-width="5"`);
        out += path('M96 -106 L140 -106 L140 106 L96 106 Z', '#37474f', 'none', 0);
        for (const [x, y] of [[-122, -88], [122, -88], [-122, 88], [122, 88]])
          out += circle(x, y, 9, '#eceff1', `stroke="${INK}" stroke-width="2.5"`);
        out += rect(-114, -84, 228, 136, '#0d2137', 6, `stroke="${INK}" stroke-width="3.5"`);
        out += rect(-114, -84, 228, 26, '#f9a825', 6, 'opacity="0.9"');
        out += text(0, -22, lines[0], 40, '#4fc3f7');
        if (lines[1]) out += text(0, 30, lines[1], 40, '#b9f27d');
        const names = ['GND', 'VCC', 'SCL', 'SDA'];
        for (let i = 0; i < 4; i++) {
          out += circle(-66 + i * 44, 76, 11, '#f2c14e', `stroke="${INK}" stroke-width="2.5"`);
          out += rect(-69 + i * 44, 106, 6, 26, '#90a4ae', 2);
          out += text(-66 + i * 44, 100, names[i], 14, '#eceff1');
        }
        return out;
      },
    },

    // DHT11 sensor, after the real part: blue body, slot grid, label, pins.
    dht: {
      size: [210, 270],
      draw(p) {
        let out = path('M-48 88 V140 M-16 88 V140 M16 88 V140 M48 88 V140', 'none', '#90a4ae', 8)
          + path('M-48 88 V140 M-16 88 V140 M16 88 V140 M48 88 V140', 'none', INK, 2);
        out += path('M-80 -118 L80 -118 L74 72 Q72 90 54 90 L-54 90 Q-72 90 -74 72 Z', '#1e88e5', INK, 5);
        out += path('M42 -118 L80 -118 L74 72 Q72 90 54 90 L42 90 Z', '#1565c0', 'none', 0);
        for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++)
          out += rect(-58 + c * 30, -94 + r * 25, 19, 14, '#0d47a1', 5);
        out += rect(-58, 58, 100, 26, '#eef4f8', 4, `stroke="${INK}" stroke-width="2.5"`);
        out += text(-8, 77, p.label || 'DHT11', 21, '#263238');
        return out;
      },
    },

    // RC car, after the Grab3D compact car: chunky rounded body, cream roof,
    // round headlights, mint paint. props: speed 0..1, color
    rccar: {
      size: [330, 200],
      draw(p, t) {
        const speed = p.speed || 0;
        const color = p.color || '#7fd1ae';
        let out = '';
        if (speed > 0) for (let i = 0; i < 3; i++)
          out += path(`M${-204 - i * 16} ${-2 + i * 30} h${44 + speed * 40}`, 'none', INK, 5, `opacity="${0.55 * speed}"`);
        out += path('M104 -44 L140 -118', 'none', INK, 4) + circle(142, -122, 8, '#e53935', `stroke="${INK}" stroke-width="3"`);
        out += path('M-150 40 Q-162 -22 -106 -30 L-64 -34 Q-46 -92 26 -96 L72 -94 Q106 -90 126 -38 L148 -30 Q164 -24 158 40 L128 40 A40 40 0 0 0 52 40 L-52 40 A40 40 0 0 0 -128 40 Z', color, INK, 5);
        out += path('M-52 -40 Q-38 -84 24 -87 L66 -85 Q92 -82 108 -42 Z', '#dff3f7', INK, 4);
        out += path('M16 -87 V-40', 'none', INK, 4);
        out += path('M-58 -92 Q-44 -104 24 -106 L70 -104 Q96 -100 104 -88 L-46 -84 Z', '#fff8e1', INK, 4);
        out += circle(140, -8, 15, '#ffd54b', `stroke="${INK}" stroke-width="3.5"`);
        out += circle(-146, -6, 12, '#e53935', `stroke="${INK}" stroke-width="3.5"`);
        out += rect(118, 22, 42, 14, '#eceff1', 6, `stroke="${INK}" stroke-width="3"`);
        out += rect(-162, 22, 34, 14, '#eceff1', 6, `stroke="${INK}" stroke-width="3"`);
        out += circle(84, 2, 7, INK);
        for (const x of [-90, 90]) {
          out += circle(x, 46, 44, '#263238', `stroke="${INK}" stroke-width="5"`);
          out += circle(x, 46, 24, '#eceff1', `stroke="${INK}" stroke-width="3.5"`);
          const a = t * (2 + speed * 14);
          for (let i = 0; i < 3; i++) {
            const aa = a + i * Math.PI * 2 / 3;
            out += path(`M${x} 46 L${x + Math.cos(aa) * 21} ${46 + Math.sin(aa) * 21}`, 'none', INK, 5);
          }
          out += circle(x, 46, 7, INK);
        }
        return out;
      },
    },

    // RC plane, after the Grab3D biplane: sky-blue fuselage, butter-yellow
    // wings with coral tips, wooden propeller, tail-dragger wheels.
    // props: speed 0..1
    rcplane: {
      size: [350, 230],
      draw(p, t) {
        const speed = p.speed === undefined ? 0.7 : p.speed;
        let out = path('M-148 -58 L-104 -14 L-150 -4 Z', '#fb8c00', INK, 4.5);
        out += path('M-156 8 Q-70 -36 78 -34 Q148 -30 156 0 Q148 32 64 38 Q-84 42 -156 8 Z', '#7ec3e8', INK, 5);
        out += path('M-156 8 Q-70 -36 78 -34 L78 38 Q-84 42 -156 8 Z', '#a8d8f0', 'none', 0, 'opacity="0.55"');
        out += path('M-44 -30 Q-30 -62 8 -60 Q24 -44 6 -28 Z', '#dff3f7', INK, 4);
        out += path('M-58 -66 L74 -84 Q92 -82 88 -66 L-40 -48 Z', '#ffd54b', INK, 4.5);
        out += path('M58 -82 L74 -84 Q92 -82 88 -66 L56 -62 Z', '#ff7043', INK, 3.5);
        out += path('M-34 -50 L-18 -26 M52 -64 L40 -28', 'none', INK, 4);
        out += path('M-30 32 L44 96 Q58 104 66 90 L22 24 Z', '#ffd54b', INK, 4.5);
        out += path('M38 84 L44 96 Q58 104 66 90 L52 72 Z', '#ff7043', INK, 3.5);
        out += path('M30 36 L18 74 M74 34 L58 74', 'none', INK, 5);
        for (const x of [8, 68]) out += circle(x, 84, 17, '#263238', `stroke="${INK}" stroke-width="4"`) + circle(x, 84, 7, '#eceff1');
        out += circle(-138, 44, 10, '#263238', `stroke="${INK}" stroke-width="3.5"`);
        const blur = 0.22 + 0.5 * speed;
        out += ellipse(170, 0, 13, 78, '#b0bec5', `opacity="${blur}" stroke="${INK}" stroke-width="3"`);
        const a = t * (4 + speed * 26);
        out += path(`M170 0 L${170 + Math.sin(a) * 10} ${-Math.cos(a) * 74} M170 0 L${170 - Math.sin(a) * 10} ${Math.cos(a) * 74}`, 'none', '#8d6e63', 11);
        out += circle(160, 0, 16, '#e53935', `stroke="${INK}" stroke-width="3.5"`);
        return out;
      },
    },

    // Simple robotic hand: plated palm with screws, linked finger segments
    // with joint discs. props: grip 0..1
    robothand: {
      size: [270, 310],
      draw(p) {
        const grip = p.grip || 0;
        let out = rect(-56, 102, 112, 46, '#546e7a', 10, `stroke="${INK}" stroke-width="4.5"`);
        out += circle(0, 102, 27, '#90a4ae', `stroke="${INK}" stroke-width="4"`);
        out += path('M-70 104 L-62 4 Q-60 -26 -32 -28 L44 -28 Q70 -26 70 8 L64 104 Z', '#dfe6ea', INK, 5);
        out += path('M34 -28 L44 -28 Q70 -26 70 8 L64 104 L34 104 Z', '#b9c6cd', 'none', 0);
        out += rect(-44, 24, 84, 48, '#aebfc7', 8, `stroke="${INK}" stroke-width="3.5"`);
        out += circle(-2, 48, 14, '#e53935', `stroke="${INK}" stroke-width="3"`);
        for (const [x, y] of [[-50, -8], [52, -8], [-50, 88], [52, 88]])
          out += circle(x, y, 6, '#90a4ae', `stroke="${INK}" stroke-width="2.5"`);
        const finger = (x, len, curl) => {
          const a1 = -90 + curl * 36, a2 = a1 + curl * 60, a3 = a2 + curl * 56;
          const seg = (x0, y0, ang, l, w) => {
            const r = ang * Math.PI / 180;
            const x1 = x0 + Math.cos(r) * l, y1 = y0 + Math.sin(r) * l;
            return [path(`M${x0} ${y0} L${x1} ${y1}`, 'none', INK, w + 7)
              + path(`M${x0} ${y0} L${x1} ${y1}`, 'none', '#eef3f5', w)
              + circle(x0, y0, w / 2 - 2, '#90a4ae', `stroke="${INK}" stroke-width="2.5"`), x1, y1];
          };
          let [s1, x1, y1] = seg(x, -28, a1, len * 0.42, 25);
          let [s2, x2, y2] = seg(x1, y1, a2, len * 0.34, 22);
          let [s3, x3, y3] = seg(x2, y2, a3, len * 0.28, 19);
          return s1 + s2 + s3 + circle(x3, y3, 10, '#eef3f5', `stroke="${INK}" stroke-width="3"`);
        };
        out += finger(-48, 120, grip) + finger(-17, 140, grip) + finger(15, 132, grip) + finger(46, 106, grip);
        const ta = -162 + grip * 48, tr = ta * Math.PI / 180;
        const tx = -64 + Math.cos(tr) * 66, ty = 46 + Math.sin(tr) * 66;
        out += path(`M-64 46 L${tx} ${ty}`, 'none', INK, 34)
          + path(`M-64 46 L${tx} ${ty}`, 'none', '#eef3f5', 27)
          + circle(-64, 46, 12, '#90a4ae', `stroke="${INK}" stroke-width="2.5"`)
          + circle(tx, ty, 13, '#eef3f5', `stroke="${INK}" stroke-width="3"`);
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

        // bubble('text\nline2', x, y, {show, size, tail:[x,y]}) — hand-drawn speech bubble
        bubble(v, x, y, p = {}) {
          let scale = 1;
          if (p.show !== undefined) { const q = clamp((t - p.show) / 0.4); if (q <= 0) return; scale = Math.max(0.001, EASE.back(q)); }
          const size = p.size || 52;
          const lines = String(v).split('\n');
          const w = Math.max(...lines.map((l) => l.length)) * size * 0.44 + 76;
          const h = lines.length * size * 1.22 + 46;
          // Squarish bubble, as in the albums: superellipse with a low exponent
          // gives straight sides and small rounded corners; a slight deterministic
          // wobble keeps the outline hand-inked rather than plotted.
          const pts = [];
          for (let i = 0; i < 40; i++) {
            const a = (i / 40) * Math.PI * 2;
            const c = Math.cos(a), sn = Math.sin(a), e = lc() ? 0.26 : 0.62;
            const wob = 1 + 0.006 * Math.sin(a * 3 + 1.7) + 0.004 * Math.sin(a * 7);
            pts.push([
              x + Math.sign(c) * Math.pow(Math.abs(c), e) * (w / 2) * wob,
              y + Math.sign(sn) * Math.pow(Math.abs(sn), e) * (h / 2) * wob,
            ]);
          }
          const oval = 'M' + pts.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join(' L') + ' Z';
          let out = '';
          if (p.tail) {
            const [tx, ty] = p.tail;
            const bx = x - w * 0.18, by = y + h / 2 - 10;
            out += path(`M${bx - 20} ${by} L${tx} ${ty} L${bx + 24} ${by - 2} Z`,
              '#fffdf5', INK, 3.5);
          }
          out += path(oval, '#fffdf5', INK, 3.5);
          lines.forEach((l, i) => {
            out += text(x, y + (i - (lines.length - 1) / 2) * size * 1.22 + size * 0.36, l, size, INK, 'middle', 'bold', FONT_DIALOGUE);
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
