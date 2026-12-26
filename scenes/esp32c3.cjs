// ESP32-C3 SuperMini example: the traced board on an album page.
const { defineScene } = require('../lib/esp32c3.cjs');

module.exports = defineScene(
  { width: 1080, height: 1920, duration: 6, bg: 'paper', style: 'ligne-claire' },
  (s, t) => {
    s.background('#ffffff', { floor: false });
    s.title('La carte ESP32-C3');
    s.panel(500, 900, 700, 940, { color: '#d8e4ee', radius: 4 });
    s.add('esp32c3', { x: 500, y: 900, scale: 3.0, enter: 0.2, enterStyle: 'drop', idle: 'bob', shadow: false });
    s.label('ESP32-C3 SuperMini', { x: 500, y: 1440, show: 0.7, size: 52 });
    s.sfx('WIFI !', 790, 400, { show: 1.2, rotate: 6, size: 66 });
    // Glove beside the board, pointing at it, never overlapping it.
    s.pointer(885, 900, { show: 1.0, scale: 0.7 });
    s.caption('Toute petite, mais très connectée', { size: 54 });
  },
);
