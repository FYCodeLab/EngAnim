// RGfine example: the eighteen fine-traced components on an album page.
const E = require('../lib/engine.cjs'); require('../lib/rgfine.cjs');
const items = [['rgfine_matrix16', 'MATRICE 16x16'], ['rgfine_resistor', 'RESISTANCE'],
  ['rgfine_capacitor_electrolytic', 'CONDENSATEUR'], ['rgfine_transistor', 'TRANSISTOR'],
  ['rgfine_integrated_circuit', 'CIRCUIT INTEGRE'], ['rgfine_potentiometer', 'POTENTIOMETRE'],
  ['rgfine_led', 'LED'], ['rgfine_ceramic_capacitor', 'CERAMIQUE'],
  ['rgfine_zener_diode', 'ZENER'], ['rgfine_mosfet', 'MOSFET'],
  ['rgfine_ne555', 'NE555'], ['rgfine_voltage_regulator', 'REGULATEUR'],
  ['rgfine_dip_switch', 'DIP SWITCH'], ['rgfine_rotary_encoder', 'ENCODEUR'],
  ['rgfine_toggle_switch', 'BASCULE'], ['rgfine_slide_switch', 'GLISSIERE'],
  ['rgfine_joystick', 'JOYSTICK'], ['rgfine_keypad', 'CLAVIER']];
module.exports = E.defineScene({ width: 1080, height: 1920, duration: 6, style: 'ligne-claire' }, (s, t) => {
  s.background('#ffffff', { floor: false }); s.title('Style RGfine', { y: 100, size: 80 });
  const cols = ['#e8f6f3', '#fdeef4', '#eef4fd', '#fff6e0'];
  items.forEach(([id, label], i) => {
    const x = 195 + (i % 3) * 345, y = 320 + Math.floor(i / 3) * 255;
    s.panel(x, y, 330, 255, { color: cols[i % 4] });
    s.add(id, { x, y: y - 22, scale: 0.78, enter: 0.05 + i * 0.04, idle: 'bob', shadow: false });
    s.label(label, { x, y: y + 105, size: 27 });
  });
  s.caption('Les composants style RGfine', { size: 52 });
});
