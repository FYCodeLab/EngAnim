FRANCO-BELGIAN HAND-DRAWN SPEECH BUBBLES — IMPLEMENTATION SPECIFICATION

Refactor the existing module while preserving its public API. The canonical SVG examples below are the visual source of truth. First reproduce them, then parameterize them. Do not redesign the silhouette.

STYLE
White interior, transparent exterior, thin black ink (#181818). Nearly rectangular, slightly asymmetric small rounded corners, almost straight edges with restrained freehand imperfections. Slender asymmetric lightning tail integrated into a single closed outline.

GEOMETRY
Use seeded low-frequency deviations of both endpoints and control points, with smooth tangent transitions. Typical deviation 0.3–1.2 px, occasional maximum 1.8 px at 350 px width. Irregularly spaced knots about 25–70 px apart. Avoid periodic waves, high-frequency jitter and repeated profiles. Preserve corners when resizing. The canonical tail is transformed as a whole; do not generate its sides independently. For a bottom tail, clamp the base away from corners and reject self-intersections. Other sides require a rotated local coordinate system.

INK
Nominal thickness 1.7 px; gradual variation approximately 1.3–2.1 px. For variable thickness, sample the centreline and construct a filled ink outline from local normals, with suitable corner joins and a sharp tail tip. Keep the white interior as a separate closed fill. Constant-width SVG stroke is an acceptable first milestone, but not the final variable-ink implementation. No filters, textures, shadows or Rough.js.

TEXT AND ANIMATION
Use measured text widths, wrapping and padding. Use Kalam or an installed equivalent. Keep seed and normalized irregularity profile stable during animation. Support React, Remotion and CairoSVG. Compare rendered defaults with the examples before adding options.

EXAMPLE 1 — CANONICAL WIDE BUBBLE (exact previously accepted path)
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 135">
<path fill="white" stroke="#181818" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M17 15 Q14 16 14 21 L15 36 14.4 52 15.1 69 Q14 74 20 75 L48 74.6 76 75.4 105 74.8 139 75.2 170 74.5 202 75.1 235 74.7 269 75.5 288 75 L280 89 Q279 92 284 96 L270 119 292 97 Q294 94 288 90 L299 75 330 75.4 361 74.8 382 75 Q387 75 387 69 L386.5 46 387.2 22 Q387 16 381 16 L350 15.4 320 16.1 288 15.5 254 16 220 15.4 185 16 150 15.6 116 16.2 82 15.5 50 16 17 15 Z"/>
<g font-family="Kalam, cursive" font-size="16" text-anchor="middle" fill="#181818"><text x="200" y="39">Bonjour ! Je suis le petit cerveau</text><text x="200" y="60">électronique de Kamille.</text></g>
</svg>

EXAMPLE 2 — COMPACT BUBBLE, MIRRORED TAIL (new derivative)
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120">
<path fill="white" stroke="#181818" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M20 15 Q14 15 14 21 C14.7 34 13.8 48 15 62 Q14 68 20 68 L48 67.6 59 68 L70 83 Q64 87 66 90 L88 112 74 89 Q79 85 78 82 L70 68 L105 68.5 139 67.7 175 68.2 219 68 Q225 68 225 62 C224.4 48 225.8 34 225 21 Q225 15 219 15 C180 15.8 145 14.4 110 15.3 S48 14.4 20 15 Z"/>
<text x="120" y="46" font-family="Kalam, cursive" font-size="17" text-anchor="middle" fill="#181818">Et maintenant ?</text>
</svg>

EXAMPLE 3 — TALLER BUBBLE WITH SMOOTH FREEHAND EDGES (new derivative)
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160">
<path fill="white" stroke="#181818" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M20 15 C52 14 85 15.9 120 15.1 S190 14.3 230 15.5 S280 14.4 300 15 Q306 15 306 21 C305.1 45 306.7 68 305.5 94 Q306 100 300 100 C282 99.3 260 100.6 239 100 L228 115 Q234 119 232 122 L210 144 224 121 Q219 117 220 114 L228 100 C190 99.1 155 100.9 120 100 S50 99.2 20 100 Q14 100 14.5 94 C15.4 69 13.8 45 14.5 21 Q14.5 15 20 15 Z"/>
<g font-family="Kalam, cursive" font-size="17" text-anchor="middle" fill="#181818"><text x="160" y="39">Je peux commander</text><text x="160" y="61">les LED, lire les capteurs</text><text x="160" y="83">et communiquer !</text></g>
</svg>

VALIDATION
Examples use constant-width ink to isolate silhouette. Example 1 is the canonical reference; examples 2 and 3 are illustrative derivatives, not tracings of additional comics. Add variable ink only after the silhouette matches. Render each example and compare at actual animation size. Test narrow and wide text, mirrored tails, stable animation frames, and absence of self-intersections.
