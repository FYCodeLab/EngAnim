// RGfine example: the six fine-traced components on an album page.
const E = require('../lib/engine.cjs'); require('../lib/rgfine.cjs');
const items = [['rgfine_matrix16', 'MATRICE 16x16'], ['rgfine_resistor', 'RESISTANCE'],
  ['rgfine_capacitor_electrolytic', 'CONDENSATEUR'], ['rgfine_transistor', 'TRANSISTOR'],
  ['rgfine_integrated_circuit', 'CIRCUIT INTEGRE'], ['rgfine_potentiometer', 'POTENTIOMETRE']];
module.exports = E.defineScene({ width: 1080, height: 1920, duration: 6, style: 'ligne-claire' }, (s, t) => {
  s.background('#ffffff', { floor: false }); s.title('Style RGfine', { y: 110, size: 84 });
  const cols = ['#e8f6f3', '#fdeef4', '#eef4fd', '#fff6e0'];
  items.forEach(([id, label], i) => {
    const x = 285 + (i % 2) * 510, y = 420 + Math.floor(i / 2) * 440;
    s.panel(x, y, 470, 400, { color: cols[i % 4] });
    s.add(id, { x, y: y - 35, scale: 1.3, enter: 0.1 + i * 0.08, idle: 'bob', shadow: false });
    s.label(label, { x, y: y + 168, size: 36 });
  });
  s.caption('Les composants style RGfine', { size: 52 });
});
