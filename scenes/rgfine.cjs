// RGfine example: the thirty fine-traced components on an album page.
const E = require('../lib/engine.cjs'); require('../lib/rgfine.cjs');
const items = [['rgfine_matrix16', 'MATRICE 16x16'], ['rgfine_resistor', 'RESISTANCE'],
  ['rgfine_capacitor_electrolytic', 'CONDENSATEUR'], ['rgfine_transistor', 'TRANSISTOR'],
  ['rgfine_integrated_circuit', 'CIRCUIT INT.'], ['rgfine_potentiometer', 'POTENTIO.'],
  ['rgfine_led', 'LED'], ['rgfine_ceramic_capacitor', 'CERAMIQUE'],
  ['rgfine_zener_diode', 'ZENER'], ['rgfine_mosfet', 'MOSFET'],
  ['rgfine_ne555', 'NE555'], ['rgfine_voltage_regulator', 'REGULATEUR'],
  ['rgfine_dip_switch', 'DIP SWITCH'], ['rgfine_rotary_encoder', 'ENCODEUR'],
  ['rgfine_toggle_switch', 'BASCULE'], ['rgfine_slide_switch', 'GLISSIERE'],
  ['rgfine_joystick', 'JOYSTICK'], ['rgfine_keypad', 'CLAVIER'],
  ['rgfine_battery_1v5', 'PILE 1,5V'], ['rgfine_battery_9v', 'PILE 9V'],
  ['rgfine_battery_holder', 'PORTE-PILES'], ['rgfine_battery_liion', 'LI-ION'],
  ['rgfine_bench_power_supply', 'ALIM. LABO'], ['rgfine_breadboard', 'PLAQUE ESSAI'],
  ['rgfine_jumper_wires', 'FILS JUMPER'], ['rgfine_crocodile_clips', 'PINCES CROCO'],
  ['rgfine_soldering_iron', 'FER A SOUDER'], ['rgfine_wire_cutters', 'COUPANTE'],
  ['rgfine_multimeter', 'MULTIMETRE'], ['rgfine_oscilloscope', 'OSCILLOSCOPE']];
module.exports = E.defineScene({ width: 1080, height: 1920, duration: 6, style: 'ligne-claire' }, (s, t) => {
  s.background('#ffffff', { floor: false }); s.title('Style RGfine', { y: 100, size: 80 });
  const cols = ['#e8f6f3', '#fdeef4', '#eef4fd', '#fff6e0'];
  items.forEach(([id, label], i) => {
    const x = 118 + (i % 5) * 211, y = 320 + Math.floor(i / 5) * 255;
    s.panel(x, y, 200, 245, { color: cols[i % 4] });
    s.add(id, { x, y: y - 20, scale: 0.62, enter: 0.05 + i * 0.03, idle: 'bob', shadow: false });
    s.label(label, { x, y: y + 102, size: 21 });
  });
  s.caption('Les composants style RGfine', { size: 52 });
});
