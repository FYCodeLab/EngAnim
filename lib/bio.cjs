// EngAnim bio section: ligne claire biology components.
// Registers into the basis engine: require('./engine.cjs'); require('./bio.cjs');
// Components: bio_eppendorf, bio_falcon, bio_cell, bio_dna, bio_flowcytometer,
// bio_pipette, bio_petri, bio_microscope, bio_flask, bio_centrifuge,
// bio_bacteria, bio_antibody. Whole-object transforms plus simple props.
(function (root, factory) {
  const E = (typeof module !== 'undefined' && module.exports)
    ? require('./engine.cjs') : root.EngAnim;
  const api = factory(E);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EngAnimBio = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  const C = E.COMPONENTS;
  const INK = '#171717';
  const g = (inner) => `<g stroke="${INK}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
  const txt = (x, y, s, size, fill) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="${size}" font-weight="bold" fill="${fill || INK}" stroke="none">${s}</text>`;

  // Eppendorf microtube, props: level 0..1, color
  C.bio_eppendorf = { size: [180, 300], draw(p) {
    const level = p.level === undefined ? 0.55 : p.level;
    const color = p.color || '#4fc3f7';
    const top = 150 - level * 110;
    return g(`
      <path d="M-62 -128 L62 -128 L58 -104 L-58 -104 Z" fill="#eceff1"/>
      <rect x="-30" y="-150" width="60" height="24" rx="8" fill="#cfd8dc"/>
      <path d="M-58 -104 L58 -104 L34 92 Q30 128 0 142 Q-30 128 -34 92 Z" fill="#f7fbfc"/>
      <path d="M${-58 + (1 - level) * 8} ${top - 60} L${58 - (1 - level) * 8} ${top - 60} L34 92 Q30 128 0 142 Q-30 128 -34 92 Z" fill="${color}" stroke="none" opacity="0.85"/>
      <path d="M-58 -104 L58 -104 L34 92 Q30 128 0 142 Q-30 128 -34 92 Z" fill="none"/>
      <path d="M-44 -70 L44 -70 M-40 -30 L40 -30 M-36 10 L36 10" stroke="#90a4ae" stroke-width="3" fill="none"/>
      <path d="M-46 -92 Q-50 -20 -34 70" stroke="#ffffff" stroke-width="9" fill="none"/>`);
  } };

  // Falcon conical tube 50 mL, props: level, color
  C.bio_falcon = { size: [170, 340], draw(p) {
    const level = p.level === undefined ? 0.5 : p.level;
    const color = p.color || '#ffb74d';
    const top = 40 - level * 150;
    return g(`
      <rect x="-58" y="-162" width="116" height="42" rx="8" fill="#fb8c00"/>
      <path d="M-44 -162 V-120 M-22 -162 V-120 M0 -162 V-120 M22 -162 V-120 M44 -162 V-120" stroke="#e65100" stroke-width="4"/>
      <path d="M-50 -120 L50 -120 L50 60 L0 158 L-50 60 Z" fill="#f7fbfc"/>
      <path d="M-50 ${top} L50 ${top} L50 60 L0 158 L-50 60 Z" fill="${color}" stroke="none" opacity="0.85"/>
      <path d="M-50 -120 L50 -120 L50 60 L0 158 L-50 60 Z" fill="none"/>
      <path d="M-50 -80 H-28 M-50 -40 H-28 M-50 0 H-28 M-50 40 H-28" stroke="#90a4ae" stroke-width="3.5"/>
      ${txt(18, -72, '50', 24, '#607d8b')}${txt(18, -32, '30', 24, '#607d8b')}${txt(18, 8, '10', 24, '#607d8b')}
      <path d="M-38 -104 V50" stroke="#ffffff" stroke-width="9" fill="none"/>`);
  } };

  // Animal cell, props: mood happy|talk|sleep
  C.bio_cell = { size: [320, 300], draw(p, t) {
    const blink = (t % 3.4) > 3.25;
    const eyes = p.mood === 'sleep' || blink
      ? '<path d="M-58 -18 Q-42 -8 -26 -18 M26 -18 Q42 -8 58 -18" fill="none"/>'
      : '<circle cx="-42" cy="-16" r="10" fill="#171717" stroke="none"/><circle cx="42" cy="-16" r="10" fill="#171717" stroke="none"/>';
    const mouth = p.mood === 'talk'
      ? '<ellipse cx="0" cy="26" rx="16" ry="20" fill="#7b1f2a"/>'
      : '<path d="M-24 18 Q0 40 24 18" fill="none"/>';
    return g(`
      <path d="M-130 -40 Q-150 -120 -60 -132 Q-10 -156 55 -138 Q140 -128 138 -45 Q162 30 105 78 Q60 138 -25 128 Q-115 140 -138 55 Q-160 5 -130 -40 Z" fill="#ffe0ec"/>
      <circle cx="0" cy="-4" r="76" fill="#ce93d8"/>
      <circle cx="-24" cy="-28" r="17" fill="#ab47bc" stroke="none"/>
      <circle cx="30" cy="22" r="12" fill="#ab47bc" stroke="none"/>
      <ellipse cx="-102" cy="52" rx="26" ry="14" fill="#ffb74d" transform="rotate(-24 -102 52)"/>
      <ellipse cx="104" cy="-64" rx="26" ry="14" fill="#ffb74d" transform="rotate(20 104 -64)"/>
      <path d="M-112 44 Q-102 52 -92 60 M94 -70 Q104 -64 114 -58" stroke="#e65100" stroke-width="3.5" fill="none"/>
      <circle cx="-96" cy="-78" r="13" fill="#81d4fa"/><circle cx="112" cy="58" r="11" fill="#81d4fa"/>
      <circle cx="86" cy="102" r="9" fill="#a5d6a7"/><circle cx="-70" cy="104" r="8" fill="#a5d6a7"/>
      ${eyes}${mouth}
      <circle cx="-72" cy="16" r="11" fill="#f48fb1" stroke="none" opacity="0.8"/>
      <circle cx="72" cy="16" r="11" fill="#f48fb1" stroke="none" opacity="0.8"/>`);
  } };

  // DNA double helix, props: phase
  C.bio_dna = { size: [200, 340], draw(p) {
    const phase = p.phase || 0;
    let rungs = '', left = '', right = '';
    const cols = ['#e53935', '#1e88e5', '#43a047', '#f2c14e'];
    for (let i = 0; i <= 24; i++) {
      const y = -150 + i * 12.5;
      const a = phase + i * 0.52;
      const xl = Math.sin(a) * 62, xr = Math.sin(a + Math.PI) * 62;
      left += `${i ? 'L' : 'M'}${xl.toFixed(1)} ${y} `;
      right += `${i ? 'L' : 'M'}${xr.toFixed(1)} ${y} `;
      if (i % 2 === 0) rungs += `<path d="M${xl.toFixed(1)} ${y} L0 ${y}" stroke="${cols[(i / 2) % 4]}" stroke-width="9"/><path d="M0 ${y} L${xr.toFixed(1)} ${y}" stroke="${cols[((i / 2) + 2) % 4]}" stroke-width="9"/>`;
    }
    return g(`${rungs}
      <path d="${left}" fill="none" stroke="#5e35b1" stroke-width="10"/>
      <path d="${right}" fill="none" stroke="#00897b" stroke-width="10"/>`);
  } };

  // Flow cytometer, props: dots 0..1
  C.bio_flowcytometer = { size: [360, 320], draw(p) {
    const dots = p.dots === undefined ? 0.7 : p.dots;
    let scatter = '';
    const pts = [[-96,52],[-78,38],[-64,58],[-52,30],[-40,48],[-88,20],[-58,66],[-30,36],[-72,70],[-44,62]];
    pts.forEach(([x, y], i) => { if (i / pts.length < dots) scatter += `<circle cx="${x}" cy="${y}" r="5" fill="${i % 3 ? '#1e88e5' : '#e53935'}" stroke="none"/>`; });
    return g(`
      <rect x="-170" y="-140" width="340" height="272" rx="18" fill="#eceff1"/>
      <rect x="-170" y="-140" width="340" height="52" rx="18" fill="#00897b"/>
      ${txt(0, -104, 'CYTOMETRE', 30, '#ffffff')}
      <rect x="-138" y="-64" width="150" height="150" rx="10" fill="#10222e"/>
      <path d="M-122 70 V-48 M-122 70 H-4" stroke="#90a4ae" stroke-width="3" fill="none"/>
      ${scatter}
      <path d="M70 -64 L128 -64 L112 6 L86 6 Z" fill="#b3e5fc"/>
      <path d="M99 6 V34" stroke="#00897b" stroke-width="6"/>
      <circle cx="99" cy="52" r="9" fill="#4fc3f7"/>
      <path d="M52 34 H146" stroke="#90a4ae" stroke-width="4"/>
      <circle cx="66" cy="104" r="12" fill="#43a047"/>
      <rect x="96" y="92" width="52" height="24" rx="6" fill="#37474f"/>
      ${txt(122, 110, 'RUN', 17, '#ffffff')}
      <rect x="-138" y="104" width="86" height="14" rx="7" fill="#cfd8dc"/>`);
  } };

  // Micropipette, props: level
  C.bio_pipette = { size: [160, 360], draw(p) {
    return g(`
      <rect x="-20" y="-168" width="40" height="30" rx="9" fill="#37474f"/>
      <path d="M-34 -138 L34 -138 L26 -30 L-26 -30 Z" fill="#eceff1"/>
      <rect x="-34" y="-104" width="68" height="34" rx="6" fill="#10222e"/>
      ${txt(0, -79, '100', 26, '#7df9d4')}
      <path d="M34 -120 Q74 -110 70 -72 Q66 -44 30 -48" fill="#cfd8dc"/>
      <path d="M-26 -30 L26 -30 L10 66 L-10 66 Z" fill="#90caf9"/>
      <path d="M-10 66 L10 66 L3 158 Q0 168 -3 158 Z" fill="#fff9c4"/>
      <path d="M-6 96 H6 M-5 122 H5" stroke="#c0a062" stroke-width="3.5"/>
      <circle cx="0" cy="176" r="7" fill="#4fc3f7" stroke="none"/>`);
  } };

  // Petri dish with colonies, props: colonies 0..1
  C.bio_petri = { size: [340, 220], draw(p) {
    const n = p.colonies === undefined ? 0.8 : p.colonies;
    const spots = [[-96,-6,17],[-52,18,13],[-18,-24,20],[28,8,15],[70,-18,18],[104,16,12],[-70,-34,11],[48,34,11],[-30,38,10],[92,-40,10]];
    let cols = '';
    spots.forEach(([x, y, r], i) => { if (i / spots.length < n) cols += `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? '#fff3c4' : '#f8bbd0'}"/><circle cx="${x - r / 3}" cy="${y - r / 3}" r="${r / 3}" fill="#ffffff" stroke="none" opacity="0.8"/>`; });
    return g(`
      <ellipse cx="0" cy="34" rx="162" ry="58" fill="#b0bec5"/>
      <ellipse cx="0" cy="14" rx="162" ry="58" fill="#f3e5c8"/>
      ${cols}
      <ellipse cx="0" cy="14" rx="162" ry="58" fill="none"/>
      <path d="M-162 14 V34 Q0 92 162 34 V14" fill="none"/>
      <path d="M-120 -18 Q-60 -42 30 -40" stroke="#ffffff" stroke-width="10" fill="none"/>`);
  } };

  // Microscope
  C.bio_microscope = { size: [300, 360], draw() {
    return g(`
      <path d="M-108 158 L108 158 L92 122 L-70 122 Z" fill="#37474f"/>
      <path d="M-58 122 Q-88 20 -30 -58 L14 -34 Q-30 40 -6 122 Z" fill="#546e7a"/>
      <rect x="-118" y="58" width="196" height="20" rx="6" fill="#263238"/>
      <rect x="-58" y="48" width="76" height="12" rx="4" fill="#b3e5fc"/>
      <circle cx="-20" cy="92" r="17" fill="#f2c14e"/>
      <path d="M28 -150 L84 -126 L30 8 L-22 -16 Z" fill="#eceff1"/>
      <path d="M28 -150 L84 -126 L72 -96 L16 -120 Z" fill="#263238"/>
      <circle cx="-2" cy="18" r="26" fill="#90a4ae"/>
      <path d="M-22 30 L-34 56 L-12 62 L-2 38 Z M8 38 L16 64 L36 56 L24 30 Z" fill="#37474f"/>
      <circle cx="58" cy="42" r="24" fill="#78909c"/><circle cx="58" cy="42" r="10" fill="#37474f"/>`);
  } };

  // Erlenmeyer flask, props: level, color, bubbles
  C.bio_flask = { size: [260, 320], draw(p) {
    const level = p.level === undefined ? 0.45 : p.level;
    const color = p.color || '#66bb6a';
    const top = 96 - level * 120;
    const half = 44 + (96 - top) * 0.55;
    return g(`
      <rect x="-40" y="-152" width="80" height="22" rx="8" fill="#b0bec5"/>
      <path d="M-32 -130 L32 -130 L32 -58 L112 104 Q120 128 92 128 L-92 128 Q-120 128 -112 104 L-32 -58 Z" fill="#f7fbfc"/>
      <path d="M${-half} ${top} L${half} ${top} L112 104 Q120 128 92 128 L-92 128 Q-120 128 -112 104 Z" fill="${color}" stroke="none" opacity="0.85"/>
      <circle cx="-40" cy="86" r="10" fill="#ffffff" stroke="none" opacity="0.75"/>
      <circle cx="22" cy="58" r="8" fill="#ffffff" stroke="none" opacity="0.75"/>
      <circle cx="58" cy="96" r="7" fill="#ffffff" stroke="none" opacity="0.75"/>
      <path d="M-32 -130 L32 -130 L32 -58 L112 104 Q120 128 92 128 L-92 128 Q-120 128 -112 104 L-32 -58 Z" fill="none"/>
      <path d="M-58 -20 L-92 92" stroke="#ffffff" stroke-width="10" fill="none"/>`);
  } };

  // Centrifuge, props: angle (rotor), open
  C.bio_centrifuge = { size: [360, 300], draw(p) {
    const a = (p.angle || 0) * Math.PI / 180;
    let tubes = '';
    for (let i = 0; i < 6; i++) {
      const t = a + i * Math.PI / 3;
      const x = Math.cos(t) * 62, y = Math.sin(t) * 40;
      tubes += `<g transform="translate(${x.toFixed(1)} ${(-36 + y).toFixed(1)}) rotate(${(t * 180 / Math.PI + 90).toFixed(0)})"><rect x="-13" y="-30" width="26" height="52" rx="9" fill="#b3e5fc"/><rect x="-13" y="-38" width="26" height="12" rx="5" fill="#fb8c00"/></g>`;
    }
    return g(`
      <path d="M-168 128 L168 128 L150 -96 Q148 -128 112 -128 L-112 -128 Q-148 -128 -150 -96 Z" fill="#eceff1"/>
      <ellipse cx="0" cy="-36" rx="112" ry="76" fill="#37474f"/>
      <ellipse cx="0" cy="-36" rx="92" ry="60" fill="#546e7a"/>
      ${tubes}
      <circle cx="0" cy="-36" r="20" fill="#263238"/>
      <rect x="-120" y="66" width="96" height="40" rx="8" fill="#10222e"/>
      ${txt(-72, 94, '12000', 25, '#7df9d4')}
      <circle cx="66" cy="86" r="21" fill="#cfd8dc"/><path d="M66 86 L80 72" stroke-width="5"/>
      <circle cx="126" cy="86" r="14" fill="#43a047"/>`);
  } };

  // Bacteria (bacillus with flagella)
  C.bio_bacteria = { size: [340, 220], draw(p, t) {
    const w = Math.sin(t * 6) * 8;
    return g(`
      <path d="M118 -30 Q168 ${-52 + w} 158 -6 Q150 30 196 ${18 - w}" fill="none" stroke="#7e57c2" stroke-width="7"/>
      <path d="M112 26 Q164 ${52 - w} 150 84" fill="none" stroke="#7e57c2" stroke-width="7"/>
      <rect x="-140" y="-62" width="262" height="124" rx="62" fill="#a5d6a7" transform="rotate(-8)"/>
      <path d="M-104 -30 Q-40 22 30 -22 Q78 -48 96 -16" fill="none" stroke="#558b2f" stroke-width="7" transform="rotate(-8)"/>
      <circle cx="-76" cy="18" r="10" fill="#81c784" stroke="none"/>
      <circle cx="34" cy="30" r="8" fill="#81c784" stroke="none"/>
      <circle cx="-34" cy="-16" r="9" fill="#171717" stroke="none"/>
      <circle cx="22" cy="-24" r="9" fill="#171717" stroke="none"/>
      <path d="M-22 16 Q-4 32 14 14" fill="none"/>
      <path d="M-128 -52 L-152 -78 M-96 -66 L-106 -98 M-52 -72 L-48 -104 M6 -74 L18 -102" stroke="#7e57c2" stroke-width="6"/>`);
  } };

  // Antibody (Y shape)
  C.bio_antibody = { size: [240, 320], draw() {
    return g(`
      <path d="M-88 -128 L-34 -104 L0 -34 L34 -104 L88 -128 L104 -84 L30 6 L30 138 Q30 154 14 154 L-14 154 Q-30 154 -30 138 L-30 6 L-104 -84 Z" fill="#4fc3f7"/>
      <path d="M-88 -128 L-34 -104 L-46 -66 L-104 -84 Z" fill="#f48fb1"/>
      <path d="M88 -128 L34 -104 L46 -66 L104 -84 Z" fill="#f48fb1"/>
      <path d="M-30 62 H30" stroke="#0277bd" stroke-width="6"/>
      <circle cx="-70" cy="-140" r="17" fill="#e53935"/>
      <circle cx="70" cy="-140" r="17" fill="#e53935"/>
      <path d="M-70 -156 V-124 M-86 -140 H-54 M70 -156 V-124 M54 -140 H86" stroke="#b71c1c" stroke-width="5"/>`);
  } };

  return { COMPONENTS: C };
});
