// Showcase: 12 new components, album page. Animated props use s.pulse / t.
const { defineScene } = require('../lib/engine.cjs');

module.exports = defineScene(
  { width: 1080, height: 1920, duration: 6, bg: 'paper', style: 'ligne-claire' },
  (s, t) => {
    s.background('#ffffff', { floor: false });
    s.title('Nouveaux composants', {});
    const panelColors = ['#bcc7a8', '#d9c49a', '#d8b8a6', '#b7c4c0', '#cbb27f', '#aebfae'];
    let i = 0;
    const cell = (name, label, x, y, scale, props = {}) => {
      s.panel(x, y + 6, 330, 392, { color: panelColors[i++ % panelColors.length], radius: 4 });
      s.add(name, { x, y: y - 18, scale, enter: 0.15 * i, ...props });
      s.label(label, { x, y: y + 172, size: 40 });
    };
    const wave = (period, phase = 0) => 0.5 + 0.5 * Math.sin((t / period + phase) * Math.PI * 2);

    cell('capacitor', 'condensateur', 190, 428, 1.0, { charge: wave(3) });
    cell('transistor', 'transistor', 540, 428, 1.0, { on: wave(1.6) });
    cell('relay', 'relais', 890, 428, 1.02, { on: t % 2 < 1 ? 1 : 0 });

    cell('servo', 'servomoteur', 190, 848, 1.0, { angle: -55 + 110 * wave(3.2) });
    cell('potentiometer', 'potentiometre', 540, 848, 0.98, { value: wave(4) });
    cell('buzzer', 'buzzer', 890, 848, 1.0, { on: wave(1.2) });

    cell('oled', 'ecran oled', 190, 1268, 1.02, {});
    cell('dht', 'capteur dht11', 540, 1268, 0.98, {});
    cell('rccar', 'voiture rc', 890, 1268, 0.92, { speed: 0.45 + 0.55 * wave(2.6) });

    cell('rcplane', 'avion rc', 190, 1688, 0.88, { speed: 0.8, idle: 'bob' });
    cell('robothand', 'main robot', 540, 1688, 0.92, { grip: wave(3.6) });
    cell('robotcrane', 'grue robot', 890, 1700, 0.8, { lift: wave(4.4) });
  },
);
