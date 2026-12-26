# Speech bubble (phylactère) generator — specification

Reusable procedural SVG speech bubble generator matching traditional
hand-drawn Franco-Belgian comic books. Implemented in `lib/bubble.cjs`
(`speechBubble(text, opts)`, `bubblePath(opts)`) and built into the engine
as `s.bubble(text, x, y, {show, size, tail:[x,y], seed})`.

## Style

- Pure white background and bubble interior (#FFFFFF).
- Thin black ink outline (#181818).
- Nearly rectangular shape with small, slightly asymmetric rounded corners.
- Almost straight edges with subtle, smooth irregularities.
- Slight variations in ink thickness to simulate natural pen pressure.
- Slender, elongated, asymmetrical lightning-shaped tail.
- Tail integrated into the closed outline, ending in a sharp point.
- No shadows, gradients, textures or decorative effects.

## Default parameters

```json
{
  "width": 350,
  "height": 80,
  "fill": "#FFFFFF",
  "stroke": "#181818",
  "strokeWidth": 1.7,
  "strokeVariation": 0.15,
  "cornerRadius": 5,
  "roughness": 0.8,
  "tailStyle": "lightning",
  "tailPosition": 0.75,
  "tailLength": 42,
  "tailWidth": 12,
  "tailLean": -18,
  "padding": 15,
  "fontFamily": "Kalam",
  "fontSize": 18,
  "lineHeight": 1.3,
  "seed": 42
}
```

## Implementation

- Construct a single closed SVG path using cubic and quadratic Bézier curves.
- Divide long edges into 2–3 smooth Bézier segments.
- Apply seeded coordinate deviations of approximately 0.3–1.2 pixels
  perpendicular to each edge.
- Maintain smooth transitions between segments.
- Construct the lightning-shaped tail using asymmetric straight segments.
- Optionally generate a variable-width stroke polygon to simulate ink pressure.
- Automatically calculate bubble dimensions from text measurements.
- Allow the tail to point towards arbitrary speaker coordinates.
- Keep the random seed constant throughout animations.

## Avoid

- High-frequency random jitter.
- Wavy or jagged outlines.
- Excessively rounded corners.
- Thick cartoon outlines.
- Rough.js default sketch effects.
- SVG turbulence and displacement filters.
- Multiple overlapping sketch strokes.

## Compatibility

Use standard SVG geometry compatible with React, Remotion and CairoSVG.

The essential aesthetic principle is disciplined geometry with imperfect
ink. The result should look like a skilled comic artist carefully drawing
straight lines by hand, not deliberately drawing irregular lines.

## Reference example

```svg
<svg xmlns="http://www.w3.org/2000/svg"
     viewBox="0 0 380 145">

  <rect width="380" height="145" fill="#FFFFFF"/>

  <path
    d="M17 15
       Q14 16 14 21
       L15 36 14.4 52 15.1 69
       Q14 74 20 75
       L48 74.6 76 75.4 105 74.8
       139 75.2 170 74.5 202 75.1
       235 74.7 269 75.5 288 75

       L280 89
       Q279 92 284 96
       L270 119
       L292 97
       Q294 94 288 90
       L299 75

       L330 75.4 361 74.8
       Q366 75 366 69
       L365.5 46 366.2 22
       Q366 16 360 16
       L320 16.1 288 15.5 254 16
       220 15.4 185 16 150 15.6
       116 16.2 82 15.5 50 16
       L17 15 Z"

    fill="#FFFFFF"
    stroke="#181818"
    stroke-width="1.7"
    stroke-linejoin="round"
    stroke-linecap="round"
  />

  <g font-family="Kalam, cursive"
     font-size="16"
     text-anchor="middle"
     fill="#181818">

    <text x="190" y="39">
      Pourquoi cette petite LED
    </text>

    <text x="190" y="60">
      se met-elle à clignoter ?
    </text>

  </g>
</svg>
```
