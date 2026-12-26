// Catalogue: every component in the library, labelled. Copy a line into your scene.
const { defineScene } = require('../lib/engine.cjs');

module.exports = defineScene(
  { width: 1080, height: 1920, duration: 6, bg: 'paper', style: 'ligne-claire' },
  (s, t) => {
    s.background('#ffffff', { floor: false });
    s.title('Bibliothèque de composants', {});
    const panelColors = ['#bcc7a8', '#d9c49a', '#d8b8a6', '#b7c4c0', '#cbb27f', '#aebfae'];
    let cellIndex = 0;
    const cell = (name, label, x, y, scale, props = {}) => {
      s.panel(x, y + 12, 330, 380, { color: panelColors[cellIndex++ % panelColors.length], radius: 4 });
      s.add(name, { x, y, scale, ...props });
      s.label(label, { x, y: y + 178, size: 42 });
    };
    cell('esp32', 'esp32', 190, 425, 1.05, { mood: 'happy' });
    cell('arduino', 'arduino', 540, 425, 1.05);
    cell('hcsr04', 'hcsr04', 890, 425, 1.2, { ping: s.pulse(0.9) });
    cell('matrix16', 'matrix16', 190, 835, 0.92, { pattern: 'rainbow' });
    cell('breadboard', 'breadboard', 540, 835, 1.0);
    cell('laptop', 'laptop', 890, 835, 1.0, { typed: (t % 3) / 3 });
    cell('led', 'led', 190, 1245, 1.35, { on: s.pulse(1.4) });
    cell('resistor', 'resistor', 540, 1245, 1.05, {});
    cell('button', 'button', 890, 1245, 1.25, { pressed: s.pulse(1.4) });
    cell('battery', 'battery', 360, 1655, 0.95);
    cell('glove', 'glove / pointer', 720, 1655, 1.7);
  },
);
