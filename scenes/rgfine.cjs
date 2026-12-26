// RGfine example: the forty-five fine-traced components on an album page.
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
  ['rgfine_multimeter', 'MULTIMETRE'], ['rgfine_oscilloscope', 'OSCILLOSCOPE'],
  ['rgfine_hc_sr04', 'HC-SR04'], ['rgfine_dht_sensor', 'DHT'],
  ['rgfine_flame_sensor', 'FLAMME'], ['rgfine_gas_sensor', 'GAZ'],
  ['rgfine_fingerprint_sensor', 'EMPREINTE'], ['rgfine_ir_sensor', 'INFRAROUGE'],
  ['rgfine_ldr_module', 'LDR'], ['rgfine_rain_sensor', 'PLUIE'],
  ['rgfine_soil_moisture', 'HUMIDITE SOL'], ['rgfine_compass', 'BOUSSOLE'],
  ['rgfine_microphone', 'MICRO'], ['rgfine_camera', 'CAMERA'],
  ['rgfine_weather_sensor', 'METEO'], ['rgfine_weather_station', 'STATION METEO'],
  ['rgfine_thermometer', 'THERMOMETRE']];
module.exports = E.defineScene({ width: 1080, height: 1920, duration: 6, style: 'ligne-claire' }, (s, t) => {
  s.background('#ffffff', { floor: false }); s.title('Style RGfine', { y: 100, size: 80 });
  const cols = ['#e8f6f3', '#fdeef4', '#eef4fd', '#fff6e0'];
  items.forEach(([id, label], i) => {
    const x = 118 + (i % 5) * 211, y = 285 + Math.floor(i / 5) * 165;
    s.panel(x, y, 200, 155, { color: cols[i % 4] });
    s.add(id, { x, y: y - 12, scale: 0.43, enter: 0.05 + i * 0.02, idle: 'bob', shadow: false });
    s.label(label, { x, y: y + 62, size: 19 });
  });
  s.caption('Les composants style RGfine', { size: 52 });
});
