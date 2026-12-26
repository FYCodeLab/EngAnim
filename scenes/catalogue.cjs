// Catalogue: the kept original-good components, labelled.
const { defineScene } = require('../lib/engine.cjs');
module.exports = defineScene(
  { width: 1080, height: 1920, duration: 6, bg: 'paper', style: 'ligne-claire' },
  (s, t) => {
    s.background('#ffffff', { floor: false });
    s.title('Original good', {});
    const colors = ['#bcc7a8', '#d9c49a', '#d8b8a6', '#b7c4c0', '#cbb27f', '#aebfae', '#d9c49a'];
    const items = [
      ['esp32', { mood: 'happy' }], ['matrix16', { pattern: 'heart' }],
      ['hcsr04', { ping: s.pulse(0.9) }], ['battery', {}],
      ['glove', {}], ['oled', {}], ['robotcrane', { lift: s.pulse(4) }],
    ];
    items.forEach(([name, props], i) => {
      const x = i === 6 ? 540 : 270 + (i % 2) * 540, y = 430 + Math.floor(i / 2) * 400;
      s.panel(x, y, 480, 360, { color: colors[i], radius: 4 });
      s.add(name, { x, y: y - 20, scale: name === 'glove' ? 1.5 : 1.0, ...props });
      s.label(name, { x, y: y + 150, size: 40 });
    });
    s.caption('Sept composants originaux', { size: 54 });
  },
);
