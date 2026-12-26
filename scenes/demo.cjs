// Demo scene — this is the whole authoring surface.
// One component = one s.add(...) line. Timing = enter / show / steps, in seconds.
const { defineScene } = require('../lib/editorial.cjs');

module.exports = defineScene(
  { width: 1080, height: 1920, duration: 14, bg: 'paper', style: 'ligne-claire' },
  (s, t) => {
    const STEPS = [
      { until: 2,  caption: "Voici l'ESP32, le cerveau", bg: '#ffffff' },
      { until: 4,  caption: 'Un capteur qui mesure les distances', bg: '#ffffff' },
      { until: 6,  caption: 'Une LED, protégée par une résistance', bg: '#ffffff' },
      { until: 8,  caption: 'Un bouton pour déclencher', bg: '#ffffff' },
      { until: 10, caption: "On appuie… et ça s'allume !", bg: '#ffffff' },
      { until: 12, caption: 'Et une matrice LED pour afficher', bg: '#ffffff' },
      { until: 14, caption: 'À vous de jouer !', bg: '#ffffff' },
    ];
    const step = s.steps(STEPS);
    s.background(STEPS);

    s.title("L’électronique, c’est très simple", { show: 0.1 });

    // Row 1
    s.add('esp32', {
      x: 280, y: 560, scale: 1.3, enter: 0.3, idle: 'bob',
      mood: step.i >= 4 ? 'happy' : 'talk',
      gaze: step.i === 1 ? [4, -3] : step.i >= 2 ? [3, 4] : [0, 0],
      highlight: step.i === 0 ? 'chip' : null,
    });
    s.label('ESP32', { x: 280, y: 800, show: 0.7, size: 48 });

    s.add('hcsr04', {
      x: 800, y: 500, scale: 1.2, enter: 2.1, enterStyle: 'drop',
      ping: step.i === 1 ? s.pulse(0.9) : 0,
      highlight: step.i === 1,
    });
    s.label('Capteur ultrasons', { x: 800, y: 670, show: 2.5, size: 38 });

    // Row 2 — the circuit: button, resistor, LED
    const pressed = s.at(8.5, 0.25) - s.at(9.3, 0.35);
    const ledOn = s.at(8.8, 0.3);

    s.panel(250, 1080, 150, 150, { color: '#263238', radius: 18, show: 6.1 });
    s.disc(250, 1080, 52 - 10 * pressed, { color: '#e53935', show: 6.1 });
    s.label('Bouton', { x: 250, y: 1225, show: 6.5, size: 44 });

    s.add('ed_resistor', { x: 580, y: 1080, scale: 0.62, rotate: 90, enter: 4.6, enterStyle: 'left', shadow: false });
    s.label('1 kΩ', { x: 580, y: 1225, show: 5.0, size: 44 });

    s.add('ed_led', { x: 910, y: 1070, scale: 0.62, enter: 4.1, shadow: false });
    if (ledOn > 0.35) s.glow(910, 995, 85 * (ledOn - 0.35) / 0.65);
    s.label('LED', { x: 910, y: 1225, show: 4.5, size: 44 });

    // Wires appear in step 4, current flows once the button is pressed
    s.wire([382, 640], [419, 1080], { color: '#e53935', progress: s.at(8.0, 0.7), lane: 880, current: t > 8.8 });
    s.wire([741, 1080], [889, 1080], { color: '#fdd835', progress: s.at(8.2, 0.5), lane: 1080, current: t > 8.8 });
    s.sparkles(910, 1010, 8.85);

    // Row 3
    s.add('matrix16', {
      x: 540, y: 1500, scale: 0.95, enter: 10.1,
      pattern: 'heart', progress: s.at(10.5, 1.2),
    });
    s.sparkles(540, 1500, 12.1);
    s.sparkles(280, 560, 12.35);

    if (t < 2) s.bubble("Salut ! Moi,\nc'est l'ESP32 !", 690, 320, { show: 0.9, size: 56, tail: [430, 510] });
    s.sfx('BIP !', 800, 290, { show: 2.7, until: 3.6, rotate: -7 });
    s.sfx('CLIC !', 255, 925, { show: 8.5, until: 9.4, rotate: 6, color: '#ffab91', size: 72 });
    s.sfx('SUPER !', 745, 1380, { show: 12.2, rotate: -6, size: 70 });
    // Glove shows each component in turn, beside it, never overlapping it.
    const GLOVE = [
      [655, 575, 0, false],    // ESP32, from the right
      [550, 500, 0, true],     // HC-SR04, from the left (flipped)
      [905, 855, -55, false],  // LED, from above-right
      [455, 905, -35, false],  // button, from above-right
      [455, 905, -35, false],  // button pressed
      [885, 1500, 0, false],   // matrix, from the right
      [885, 1500, 0, false],
    ];
    const [gx, gy, grot, gflip] = GLOVE[step.i];
    s.pointer(gx, gy, { show: 0.9, scale: 1.05, rotate: grot, flip: gflip });
    s.caption(step.caption, { size: 58 });
  },
);
