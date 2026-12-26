// Procedural Franco-Belgian speech bubble (phylactere).
// Canonical silhouette first, then parameterized: nearly rectangular, small
// asymmetric rounded corners, almost straight edges with restrained seeded
// freehand imperfections, slender asymmetric lightning tail (canonical tail
// transformed as a whole) integrated into a single closed outline, variable
// ink thickness from a filled outline built on centreline normals.
// Spec: docs/PHYLACTERE.md. Standard SVG geometry only.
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
  // Canonical tail (example 1), local coords: base from (0,0) to (11,0),
  // tip at (-18,44). Transformed as a whole, never generated side by side.
  const TAIL = [
    [0, 0], [-8, 14], [-4, 21], [-18, 44], [4, 22], [0, 15], [11, 0],
  ];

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
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Centreline points of the closed outline, clockwise from top-left.
  function centreline(o) {
    const rand = rng(o.seed);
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
        ? clamp(tipX + o.tailWidth * 1.9, x0 + rBL + o.tailWidth * 0.9, x1 - rBR - o.tailWidth * 1.2)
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
  function smoothPath(pts) {
    const n = pts.length;
    let d = `M${f((pts[0][0] + pts[n - 1][0]) / 2)} ${f((pts[0][1] + pts[n - 1][1]) / 2)}`;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      if (pts.sharp && (pts.sharp.has(i) || pts.sharp.has((i + 1) % n))) {
        d += ` L${f(p[0])} ${f(p[1])} L${f((p[0] + q[0]) / 2)} ${f((p[1] + q[1]) / 2)}`;
      } else {
        d += ` Q${f(p[0])} ${f(p[1])} ${f((p[0] + q[0]) / 2)} ${f((p[1] + q[1]) / 2)}`;
      }
    }
    return d + ' Z';
  }

  // Variable-ink outline: offset centreline by local normals, width varying
  // gradually (seeded, low frequency) around the nominal thickness.
  function inkPath(pts, o) {
    const rand = rng(o.seed + 7);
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
    const poly = (arr) => arr.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join(' ') + ' Z';
    return poly(outer) + ' ' + poly(inner.reverse());
  }

  function bubblePath(opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    return smoothPath(centreline(o));
  }

  // Full bubble: white interior fill + variable ink outline + text.
  // strokeVariation:0 falls back to constant-width stroke.
  function speechBubble(text, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    const lines = String(text).split('\n');
    const measure = o.measure || ((s) => s.length * o.fontSize * 0.46);
    if (!opts || !opts.width) o.width = Math.max(...lines.map(measure)) + o.padding * 2;
    if (!opts || !opts.height) o.height = lines.length * o.fontSize * o.lineHeight + o.padding * 1.4;
    const cx = o.cx || 0, cy = o.cy || 0;
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const pts = centreline(o);
    let out = `<path d="${smoothPath(pts)}" fill="${o.fill}" stroke="none"/>`;
    if (o.strokeVariation > 0) {
      out += `<path d="${inkPath(pts, o)}" fill="${o.stroke}" fill-rule="evenodd" stroke="none"/>`;
    } else {
      out += `<path d="${smoothPath(pts)}" fill="none" stroke="${o.stroke}" stroke-width="${o.strokeWidth}" stroke-linejoin="round" stroke-linecap="round"/>`;
    }
    lines.forEach((l, i) => {
      const y = cy + (i - (lines.length - 1) / 2) * o.fontSize * o.lineHeight + o.fontSize * 0.36;
      out += `<text x="${f(cx)}" y="${f(y)}" text-anchor="middle" font-family="${o.fontFamily}, cursive" font-size="${o.fontSize}" fill="${o.stroke}">${esc(l)}</text>`;
    });
    return out;
  }

  return { DEFAULTS, TAIL, centreline, bubblePath, speechBubble };
});
