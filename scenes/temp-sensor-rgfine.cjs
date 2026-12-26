// Temp sensor (DHT11) video, RGfine style version of trials/k1000-dht11.
const E = require('../lib/engine.cjs');
require('../lib/rgfine.cjs');
require('../lib/esp32c3.cjs');

module.exports = E.defineScene(
  { width: 1080, height: 1920, duration: 16, style: 'ligne-claire' },
  (s, t) => {
    const STEPS = [
      { until: 3, caption: 'Un capteur de température et d’humidité' },
      { until: 7, caption: 'On le branche : GND, 3.3V et DATA' },
      { until: 10, caption: 'Il mesure la température…' },
      { until: 13, caption: '…et l’humidité de l’air' },
      { until: 16, caption: '28 °C, 65 % : à vous de jouer !' },
    ];
    const step = s.steps(STEPS);
    s.background('#ffffff', { floor: false });
    s.title('Le capteur DHT11', { y: 120, size: 84 });

    // Sensor left, board right, no overlap
    s.add('rgfine_dht_sensor', { x: 290, y: 620, scale: 1.9, enter: 0.3, idle: 'bob', shadow: false });
    s.add('esp32c3', { x: 800, y: 620, scale: 1.9, enter: 0.6, enterStyle: 'right', idle: 'bob', shadow: false });
    s.label('ESP32-C3', { x: 800, y: 930, show: 1.1, size: 44 });

    if (t < 3) s.bubble('Moi, je sens\nla chaleur !', 290, 330, { show: 1.0, size: 50, tail: [290, 455] });

    // Wires, drawn in step 2, current dots after
    const wires = [
      { from: [215, 880], to: [660, 880], color: '#34383e', label: 'GND', lane: 1120, at: 3.2 },
      { from: [290, 900], to: [660, 800], color: '#ed4545', label: '3.3V', lane: 1040, at: 4.2 },
      { from: [365, 880], to: [660, 700], color: '#39a76a', label: 'DATA', lane: 960, at: 5.2 },
    ];
    wires.forEach((w) => {
      s.wire(w.from, w.to, { color: w.color, progress: s.at(w.at, 0.9), lane: w.lane, current: t > 7 });
      s.label(w.label, { x: (w.from[0] + w.to[0]) / 2, y: w.lane + 52, show: w.at + 0.6, size: 40 });
    });

    // Temperature, then humidity
    if (step.i === 2) {
      s.add('rgfine_thermometer', { x: 290, y: 1420, scale: 1.5, enter: 7.2, shadow: false });
      s.sfx('28 °C', 640, 1400, { show: 8.0, rotate: -4, size: 110, color: '#ffcdd2' });
    }
    if (step.i === 3) {
      s.add('rgfine_weather_sensor', { x: 290, y: 1420, scale: 1.5, enter: 10.2, shadow: false });
      s.sfx('65 %', 640, 1400, { show: 11.0, rotate: -4, size: 110, color: '#bbdefb' });
    }
    if (step.i === 4) {
      s.panel(540, 1420, 760, 300, { color: '#e8f6f3', radius: 24, show: 13.2 });
      s.sfx('28 °C   65 %', 540, 1430, { show: 13.5, rotate: -3, size: 88, color: '#ffffff' });
      s.sparkles(290, 620, 13.6);
      s.sparkles(800, 620, 13.9);
    }

    // Hand shows each part in turn, beside it
    const GLOVE = [
      [620, 620, 0, false],
      [540, 1250, -30, false],
      [620, 1420, 0, false],
      [620, 1420, 0, false],
      [905, 1420, 0, false],
    ];
    const [gx, gy, grot, gflip] = GLOVE[step.i];
    if (step.i !== 2 && step.i !== 3) s.pointer(gx, gy, { show: 1.2, scale: 1.0, rotate: grot, flip: gflip });

    s.caption(step.caption, { size: 50 });
  },
);
