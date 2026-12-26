// biorgfine example: the ten fine-traced lab items on an album page.
const E = require('../lib/engine.cjs'); require('../lib/biorgfine.cjs');
const items = [['biorgfine_compound_microscope', 'MICROSCOPE'],
  ['biorgfine_petri_dish', 'BOITE DE PETRI'], ['biorgfine_micropipette', 'MICROPIPETTE'],
  ['biorgfine_microcentrifuge', 'CENTRIFUGEUSE'],
  ['biorgfine_gel_electrophoresis', 'ELECTROPHORESE'],
  ['biorgfine_inoculating_loop', 'ANSE'], ['biorgfine_dissecting_kit', 'KIT DISSECTION'],
  ['biorgfine_test_tube_rack', 'TUBES A ESSAI'], ['biorgfine_vortex_mixer', 'VORTEX'],
  ['biorgfine_incubator', 'INCUBATEUR']];
module.exports = E.defineScene({ width: 1080, height: 1920, duration: 6, style: 'ligne-claire' }, (s, t) => {
  s.background('#ffffff', { floor: false }); s.title('Style biorgfine', { y: 100, size: 80 });
  const cols = ['#e8f6f3', '#fdeef4', '#eef4fd', '#fff6e0'];
  items.forEach(([id, label], i) => {
    const x = 270 + (i % 2) * 540, y = 330 + Math.floor(i / 2) * 300;
    s.panel(x, y, 500, 285, { color: cols[i % 4] });
    s.add(id, { x, y: y - 18, scale: 0.85, enter: 0.05 + i * 0.08, idle: 'bob', shadow: false });
    s.label(label, { x, y: y + 118, size: 34 });
  });
  s.caption('Le labo style biorgfine', { size: 52 });
});
