// Procedural Franco-Belgian speech bubble (phylactere).
// Disciplined geometry with imperfect ink: nearly rectangular, small asymmetric
// rounded corners, almost straight edges with subtle seeded deviations, thin
// ink outline, slender asymmetrical lightning tail integrated in the outline.
// Standard SVG geometry only (React / Remotion / CairoSVG / librsvg compatible).
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EngAnimBubble = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const DEFAULTS = {
    width: 350, height: 80, fill: '#FFFFFF', stroke: '#181818',
    strokeWidth: 1.7, strokeVariation: 0.15, cornerRadius: 5,
    roughness: 0.8, tailStyle: 'lightning', tailPosition: 0.75,
    tailLength: 42, tailWidth: 12, tailLean: -18, padding: 15,
    fontFamily: 'Kalam', fontSize: 18, lineHeight: 1.3, seed: 42,
  };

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
  function bubblePath(opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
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

  // Full bubble group with text. Dimensions auto-sized from text unless
  // width/height given. measure(text, fontSize) optional; default estimate.
  function speechBubble(text, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    const lines = String(text).split('\n');
    const measure = o.measure || ((s) => s.length * o.fontSize * 0.46);
    if (!opts || !opts.width) o.width = Math.max(...lines.map(measure)) + o.padding * 2;
    if (!opts || !opts.height) o.height = lines.length * o.fontSize * o.lineHeight + o.padding * 1.4;
    const cx = o.cx || 0, cy = o.cy || 0;
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    let out = `<path d="${bubblePath(o)}" fill="${o.fill}" stroke="${o.stroke}" stroke-width="${o.strokeWidth}" stroke-linejoin="round" stroke-linecap="round"/>`;
    lines.forEach((l, i) => {
      const y = cy + (i - (lines.length - 1) / 2) * o.fontSize * o.lineHeight + o.fontSize * 0.36;
      out += `<text x="${f(cx)}" y="${f(y)}" text-anchor="middle" font-family="${o.fontFamily}, cursive" font-size="${o.fontSize}" fill="${o.stroke}">${esc(l)}</text>`;
    });
    return out;
  }

  return { DEFAULTS, bubblePath, speechBubble };
});
