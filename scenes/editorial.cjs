// Editorial pack example: the 12 ed_* illustrations on an album page.
const { defineScene } = require('../lib/editorial.cjs');
const IDS = ['ed_resistor','ed_led','ed_inductor','ed_rgb_led','ed_zener_diode','ed_photoresistor',
             'ed_crystal','ed_ne555','ed_dc_motor','ed_npn_transistor','ed_mosfet','ed_relay'];
module.exports = defineScene(
  { width: 1080, height: 1920, duration: 6, bg: 'paper', style: 'ligne-claire' },
  (s, t) => {
    s.background('#ffffff', { floor: false });
    s.title('Editorial');
    IDS.forEach((id, i) => {
      const x = 195 + (i % 3) * 360, y = 420 + Math.floor(i / 3) * 380;
      s.panel(x, y, 330, 350, { color: ['#dfe8d8','#f3e2c7','#d8e4ee','#eee3d8'][i % 4], radius: 4 });
      s.add(id, { x, y, scale: 0.72, enter: 0.15 * i, idle: i % 2 ? 'wiggle' : 'bob', shadow: false });
    });
    s.caption('Douze illustrations editoriales', { size: 54 });
  },
);
