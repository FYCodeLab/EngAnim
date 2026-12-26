# EngAnim

Animated electronics components for education videos, in ligne claire / Herge album style.

**Live examples: https://fycodelab.github.io/EngAnim/**

## The basis: the original engine

EngAnim is built on the original Component Engine (`lib/engine.cjs`, 53 KB, no dependencies):
a scene is a small declarative script, and the engine draws it as SVG, frame by frame,
deterministically. The same scene runs in the browser preview, in Remotion, and in the
offline MP4 renderer. It contains 7 hand-drawn native components kept after review (esp32, matrix16, hcsr04, battery, glove, oled, robotcrane),
album furniture (title, labels, squarish speech bubble, caption strip, panels, SFX bursts,
animated wires), and two styles: `ligne-claire` (default) and `classic`.

### Example: the ESP32

`scenes/esp32.cjs` is the reference example: a 14-second vertical story. The ESP32 talks,
an ultrasonic sensor pings, a button is pressed, current flows through the wires, the LED
lights, and a 16x16 LED matrix draws a heart.

<img src="docs/esp32-example.png" width="360">

```bash
node tools/build-preview.cjs scenes/esp32.cjs   # single-file preview.html, scrub + play
node tools/render.cjs scenes/esp32.cjs --mp4    # offline MP4 (needs ffmpeg with SVG support)
npm install && npm run studio                   # Remotion studio
```

A scene is one `s.add(...)` line per component, timing in seconds:

```js
const { defineScene } = require('../lib/engine.cjs');

module.exports = defineScene(
  { width: 1080, height: 1920, duration: 14, bg: 'paper', style: 'ligne-claire' },
  (s, t) => {
    const STEPS = [
      { until: 2,  caption: "Voici l'ESP32, le cerveau", bg: '#ffffff' },
      { until: 4,  caption: 'Un capteur qui mesure les distances', bg: '#ffffff' },
      // ...
    ];
    const step = s.steps(STEPS);
    s.background(STEPS);
    s.title("L'electronique, c'est tres simple", { show: 0.1 });
    s.add('esp32', { x: 280, y: 560, scale: 1.3, enter: 0.3, idle: 'bob', mood: 'talk' });
    s.label('ESP32', { x: 280, y: 800, show: 0.7, size: 48 });
    if (t < 2) s.bubble("Salut ! Moi,\nc'est l'ESP32 !", 690, 320, { show: 0.9, tail: [375, 490] });
    s.caption(step.caption, { size: 58 });
  },
);
```

Other original-engine scenes: `scenes/catalogue.cjs` (the 7 original-good components),
`scenes/demo.cjs` (same as the ESP32 example). The ESP32 example also uses the editorial
resistor and LED (`lib/editorial.cjs`).

## Trials

Real trial folders, each with its script, MP4 and files, plus a playable demo page.

| Trial | Demo | Files |
|---|---|---|
| K1000 assemblage V4 | [demo](https://fycodelab.github.io/EngAnim/trials/k1000-v4/) | [trials/k1000-v4](trials/k1000-v4) |
| Branchement K1000 V2 | [demo](https://fycodelab.github.io/EngAnim/trials/k1000-branchement-v2/) | [trials/k1000-branchement-v2](trials/k1000-branchement-v2) |
| DHT11 K1000 | [demo](https://fycodelab.github.io/EngAnim/trials/k1000-dht11/) | [trials/k1000-dht11](trials/k1000-dht11) |
| LED intégrée | [demo](https://fycodelab.github.io/EngAnim/trials/led-integree/) | [trials/led-integree](trials/led-integree) |
| Flamme K1000 | [demo](https://fycodelab.github.io/EngAnim/trials/k1000-flamme/) | [trials/k1000-flamme](trials/k1000-flamme) |
| K1000 Remotion | [demo](https://fycodelab.github.io/EngAnim/trials/k1000-remotion/) | [trials/k1000-remotion](trials/k1000-remotion) |

## Category: original good (7 kept)

The original hand-drawn components of the basis engine. These are native code, not
traced artwork: every part animates internally (ESP32 mood and gaze, servo horn,
robot hand grip, crane lift, LED matrix patterns...). Use them with
`require('../lib/engine.cjs')`.

![Original good sheet](docs/original-good-sheet.png)

| # | Image | id | Category |
|---|---|---|---|
| OG-01 | <img src="docs/original/01-esp32.png" width="90"> | `esp32` | original good |
| OG-02 | <img src="docs/original/02-matrix16.png" width="90"> | `matrix16` | original good |
| OG-06 | <img src="docs/original/06-hcsr04.png" width="90"> | `hcsr04` | original good |
| OG-10 | <img src="docs/original/10-battery.png" width="90"> | `battery` | original good |
| OG-11 | <img src="docs/original/11-glove.png" width="90"> | `glove` | original good |
| OG-18 | <img src="docs/original/18-oled.png" width="90"> | `oled` | original good |
| OG-23 | <img src="docs/original/23-robotcrane.png" width="90"> | `robotcrane` | original good |

## Category: bio (12)

Biology components in ligne claire, native code in `lib/bio.cjs`. Load after the basis engine: `require('./lib/engine.cjs'); require('./lib/bio.cjs');` then `s.add('bio_eppendorf', {...})`. Example scene: `scenes/bio.cjs`.

![Bio sheet](docs/bio-sheet.png)

| Code | Image | Id | Name |
|---|---|---|---|
| BIO-01 | ![eppendorf](docs/bio/01-eppendorf.png) | `bio_eppendorf` | Eppendorf |
| BIO-02 | ![falcon](docs/bio/02-falcon.png) | `bio_falcon` | Falcon |
| BIO-03 | ![cell](docs/bio/03-cell.png) | `bio_cell` | Cellule |
| BIO-04 | ![dna](docs/bio/04-dna.png) | `bio_dna` | ADN |
| BIO-05 | ![flowcytometer](docs/bio/05-flowcytometer.png) | `bio_flowcytometer` | Cytomètre |
| BIO-06 | ![pipette](docs/bio/06-pipette.png) | `bio_pipette` | Pipette |
| BIO-07 | ![petri](docs/bio/07-petri.png) | `bio_petri` | Boîte de Petri |
| BIO-08 | ![microscope](docs/bio/08-microscope.png) | `bio_microscope` | Microscope |
| BIO-09 | ![flask](docs/bio/09-flask.png) | `bio_flask` | Erlenmeyer |
| BIO-10 | ![centrifuge](docs/bio/10-centrifuge.png) | `bio_centrifuge` | Centrifugeuse |
| BIO-11 | ![bacteria](docs/bio/11-bacteria.png) | `bio_bacteria` | Bactérie |
| BIO-12 | ![antibody](docs/bio/12-antibody.png) | `bio_antibody` | Anticorps |

## Category: editorial (8 kept)

Eight native SVG illustrations (transparent background, viewBox 0 0 240 420),
registered into the basis engine as `ed_*` components by `lib/editorial.cjs`.
Whole-object transforms only (enter, idle, move, exit); source files in
`assets/editorial/`, example scene `scenes/editorial.cjs`.
Illustrative geometry; consult datasheets for exact pinouts.

```js
const { defineScene } = require('../lib/editorial.cjs');
// s.add('ed_resistor', { x: 280, y: 700, scale: 1.1, enter: 0.2, idle: 'bob' })
```

![Editorial sheet](docs/editorial-sheet.png)

| # | Image | id | Title |
|---|---|---|---|
| ED-01 | <img src="docs/editorial/01-resistor.png" width="60"> | `ed_resistor` | Axial 1 kΩ resistor |
| ED-02 | <img src="docs/editorial/02-led.png" width="60"> | `ed_led` | Red through-hole LED |
| ED-04 | <img src="docs/editorial/04-rgb-led.png" width="60"> | `ed_rgb_led` | RGB LED |
| ED-05 | <img src="docs/editorial/05-zener-diode.png" width="60"> | `ed_zener_diode` | Zener diode |
| ED-06 | <img src="docs/editorial/06-photoresistor.png" width="60"> | `ed_photoresistor` | Photoresistor |
| ED-08 | <img src="docs/editorial/08-ne555.png" width="60"> | `ed_ne555` | NE555 timer |
| ED-11 | <img src="docs/editorial/11-mosfet.png" width="60"> | `ed_mosfet` | MOSFET |
| ED-12 | <img src="docs/editorial/12-relay.png" width="60"> | `ed_relay` | Relay |

## Extension: the education library

On top of the original engine sits an extension (`lib/education.cjs`, same API):
72 traced illustrations kept after review (`art_<id>`, whole-object transforms only, sources in
`assets/png` and `assets/svg`) plus extra native functional components
(fan, robotarm, drone, oscilloscope, lcd, multimeter, thermometer...). Use it by requiring the extension instead:

```js
const { defineScene } = require('../lib/education.cjs');
```

Examples: `scenes/education-demo.cjs`, `scenes/extension.cjs`, and the live
[catalogue](https://fycodelab.github.io/EngAnim/catalogue.html).

## Components (72 kept)

Use the id in `s.add(id, {...})`, or `art_<id>` for the traced artwork version.

| # | Image | id | Category | Kind |
|---|---|---|---|---|
| 1 | <img src="docs/images/001-alarm.png" width="90"> | `alarm` | Robots and vehicles | traced vector |
| 2 | <img src="docs/images/002-arduino.png" width="90"> | `arduino` | Boards and electronics | original native |
| 3 | <img src="docs/images/003-barrier.png" width="90"> | `barrier` | Robots and vehicles | native functional |
| 4 | <img src="docs/images/004-battery.png" width="90"> | `battery` | Power and tools | original native |
| 5 | <img src="docs/images/005-battery9v.png" width="90"> | `battery9v` | Power and tools | traced vector |
| 6 | <img src="docs/images/006-batteryholder.png" width="90"> | `batteryholder` | Power and tools | traced vector |
| 7 | <img src="docs/images/007-bell.png" width="90"> | `bell` | Concept objects | traced vector |
| 8 | <img src="docs/images/008-benchsupply.png" width="90"> | `benchsupply` | Power and tools | traced vector |
| 9 | <img src="docs/images/009-boat.png" width="90"> | `boat` | Robots and vehicles | traced vector |
| 10 | <img src="docs/images/010-breadboard.png" width="90"> | `breadboard` | Power and tools | original native |
| 11 | <img src="docs/images/011-bulb.png" width="90"> | `bulb` | Concept objects | native functional |
| 12 | <img src="docs/images/012-button.png" width="90"> | `button` | Inputs and sensors | original native |
| 13 | <img src="docs/images/013-buzzer.png" width="90"> | `buzzer` | Sensors and actuators | original native |
| 14 | <img src="docs/images/014-camera.png" width="90"> | `camera` | Sensors and actuators | traced vector |
| 15 | <img src="docs/images/015-capacitor.png" width="90"> | `capacitor` | Boards and electronics | original native |
| 16 | <img src="docs/images/016-ceramiccapacitor.png" width="90"> | `ceramiccapacitor` | Boards and electronics | traced vector |
| 17 | <img src="docs/images/017-compass.png" width="90"> | `compass` | Sensors and actuators | traced vector |
| 18 | <img src="docs/images/018-conveyor.png" width="90"> | `conveyor` | Robots and vehicles | traced vector |
| 19 | <img src="docs/images/019-crocodile.png" width="90"> | `crocodile` | Power and tools | traced vector |
| 20 | <img src="docs/images/020-crystal.png" width="90"> | `crystal` | Boards and electronics | traced vector |
| 21 | <img src="docs/images/021-cutters.png" width="90"> | `cutters` | Power and tools | traced vector |
| 22 | <img src="docs/images/022-dcmotor.png" width="90"> | `dcmotor` | Sensors and actuators | original native |
| 23 | <img src="docs/images/023-dht.png" width="90"> | `dht` | Inputs and sensors | original native |
| 24 | <img src="docs/images/024-diode.png" width="90"> | `diode` | Boards and electronics | original native |
| 25 | <img src="docs/images/025-dip.png" width="90"> | `dip` | Boards and electronics | traced vector |
| 26 | <img src="docs/images/026-doorlock.png" width="90"> | `doorlock` | Robots and vehicles | traced vector |
| 27 | <img src="docs/images/027-drone.png" width="90"> | `drone` | Robots and vehicles | native functional |
| 28 | <img src="docs/images/028-electromagnet.png" width="90"> | `electromagnet` | Concept objects | traced vector |
| 29 | <img src="docs/images/029-encoder.png" width="90"> | `encoder` | Inputs and sensors | native functional |
| 30 | <img src="docs/images/030-esp32.png" width="90"> | `esp32` | Boards and electronics | original native |
| 31 | <img src="docs/images/031-fan.png" width="90"> | `fan` | Sensors and actuators | native functional |
| 32 | <img src="docs/images/032-fingerprint.png" width="90"> | `fingerprint` | Sensors and actuators | traced vector |
| 33 | <img src="docs/images/033-flame.png" width="90"> | `flame` | Sensors and actuators | traced vector |
| 34 | <img src="docs/images/034-fuse.png" width="90"> | `fuse` | Boards and electronics | traced vector |
| 35 | <img src="docs/images/035-gas.png" width="90"> | `gas` | Sensors and actuators | traced vector |
| 36 | <img src="docs/images/036-gears.png" width="90"> | `gears` | Concept objects | native functional |
| 37 | <img src="docs/images/037-glove.png" width="90"> | `glove` | Power and tools | original native |
| 38 | <img src="docs/images/038-gps.png" width="90"> | `gps` | Sensors and actuators | traced vector |
| 39 | <img src="docs/images/039-gripper.png" width="90"> | `gripper` | Robots and vehicles | native functional |
| 40 | <img src="docs/images/040-hall.png" width="90"> | `hall` | Inputs and sensors | traced vector |
| 41 | <img src="docs/images/041-hcsr04.png" width="90"> | `hcsr04` | Inputs and sensors | original native |
| 42 | <img src="docs/images/042-house.png" width="90"> | `house` | Concept objects | traced vector |
| 43 | <img src="docs/images/043-humanoid.png" width="90"> | `humanoid` | Robots and vehicles | traced vector |
| 44 | <img src="docs/images/044-imu.png" width="90"> | `imu` | Sensors and actuators | traced vector |
| 45 | <img src="docs/images/045-inductor.png" width="90"> | `inductor` | Boards and electronics | traced vector |
| 46 | <img src="docs/images/046-irremote.png" width="90"> | `irremote` | Inputs and sensors | traced vector |
| 47 | <img src="docs/images/047-irsensor.png" width="90"> | `irsensor` | Inputs and sensors | traced vector |
| 48 | <img src="docs/images/048-joystick.png" width="90"> | `joystick` | Inputs and sensors | original native |
| 49 | <img src="docs/images/049-jumper.png" width="90"> | `jumper` | Power and tools | traced vector |
| 50 | <img src="docs/images/050-keypad.png" width="90"> | `keypad` | Inputs and sensors | native functional |
| 51 | <img src="docs/images/051-laptop.png" width="90"> | `laptop` | Power and tools | original native |
| 52 | <img src="docs/images/052-lcd.png" width="90"> | `lcd` | Sensors and actuators | native functional |
| 53 | <img src="docs/images/053-ldr.png" width="90"> | `ldr` | Inputs and sensors | original native |
| 54 | <img src="docs/images/054-led.png" width="90"> | `led` | Boards and electronics | original native |
| 55 | <img src="docs/images/055-lever.png" width="90"> | `lever` | Concept objects | native functional |
| 56 | <img src="docs/images/056-liion.png" width="90"> | `liion` | Power and tools | traced vector |
| 57 | <img src="docs/images/057-linebot.png" width="90"> | `linebot` | Robots and vehicles | traced vector |
| 58 | <img src="docs/images/058-linesensor.png" width="90"> | `linesensor` | Inputs and sensors | traced vector |
| 59 | <img src="docs/images/059-magnet.png" width="90"> | `magnet` | Concept objects | traced vector |
| 60 | <img src="docs/images/060-matrix16.png" width="90"> | `matrix16` | Boards and electronics | original native |
| 61 | <img src="docs/images/061-microbit.png" width="90"> | `microbit` | Boards and electronics | traced vector |
| 62 | <img src="docs/images/062-microphone.png" width="90"> | `microphone` | Inputs and sensors | traced vector |
| 63 | <img src="docs/images/063-mosfet.png" width="90"> | `mosfet` | Boards and electronics | traced vector |
| 64 | <img src="docs/images/064-motordriver.png" width="90"> | `motordriver` | Boards and electronics | traced vector |
| 65 | <img src="docs/images/065-multimeter.png" width="90"> | `multimeter` | Power and tools | native functional |
| 66 | <img src="docs/images/066-ne555.png" width="90"> | `ne555` | Boards and electronics | original native |
| 67 | <img src="docs/images/067-neopixel.png" width="90"> | `neopixel` | Boards and electronics | original native |
| 68 | <img src="docs/images/068-obstacle.png" width="90"> | `obstacle` | Concept objects | traced vector |
| 69 | <img src="docs/images/069-obstaclebot.png" width="90"> | `obstaclebot` | Robots and vehicles | traced vector |
| 70 | <img src="docs/images/070-oled.png" width="90"> | `oled` | Sensors and actuators | original native |
| 71 | <img src="docs/images/071-opamp.png" width="90"> | `opamp` | Boards and electronics | traced vector |
| 72 | <img src="docs/images/072-optocoupler.png" width="90"> | `optocoupler` | Boards and electronics | traced vector |
| 73 | <img src="docs/images/073-oscilloscope.png" width="90"> | `oscilloscope` | Power and tools | native functional |
| 74 | <img src="docs/images/074-pico.png" width="90"> | `pico` | Boards and electronics | traced vector |
| 72 | <img src="docs/images/076-plant.png" width="90"> | `plant` | Concept objects | traced vector |
| 78 | <img src="docs/images/078-powerbank.png" width="90"> | `powerbank` | Power and tools | traced vector |
| 79 | <img src="docs/images/079-pulley.png" width="90"> | `pulley` | Concept objects | traced vector |
| 80 | <img src="docs/images/080-pump.png" width="90"> | `pump` | Sensors and actuators | traced vector |
| 81 | <img src="docs/images/081-rainsensor.png" width="90"> | `rainsensor` | Inputs and sensors | traced vector |
| 82 | <img src="docs/images/082-rccar.png" width="90"> | `rccar` | Robots and vehicles | original native |
| 83 | <img src="docs/images/083-rcplane.png" width="90"> | `rcplane` | Robots and vehicles | original native |
| 84 | <img src="docs/images/084-regulator.png" width="90"> | `regulator` | Boards and electronics | traced vector |
| 86 | <img src="docs/images/086-resistor.png" width="90"> | `resistor` | Boards and electronics | original native |
| 87 | <img src="docs/images/087-rfid.png" width="90"> | `rfid` | Sensors and actuators | traced vector |
| 88 | <img src="docs/images/088-rgbled.png" width="90"> | `rgbled` | Boards and electronics | native functional |
| 89 | <img src="docs/images/089-robotarm.png" width="90"> | `robotarm` | Robots and vehicles | native functional |
| 90 | <img src="docs/images/090-robotdog.png" width="90"> | `robotdog` | Robots and vehicles | traced vector |
| 91 | <img src="docs/images/091-robothand.png" width="90"> | `robothand` | Robots and vehicles | original native |
| 92 | <img src="docs/images/092-rocket.png" width="90"> | `rocket` | Robots and vehicles | traced vector |
| 93 | <img src="docs/images/093-screwdriver.png" width="90"> | `screwdriver` | Power and tools | traced vector |
| 94 | <img src="docs/images/094-servo.png" width="90"> | `servo` | Sensors and actuators | original native |
| 95 | <img src="docs/images/095-sevenseg.png" width="90"> | `sevenseg` | Boards and electronics | original native |
| 96 | <img src="docs/images/096-slide.png" width="90"> | `slide` | Inputs and sensors | native functional |
| 97 | <img src="docs/images/097-smartlamp.png" width="90"> | `smartlamp` | Robots and vehicles | traced vector |
| 98 | <img src="docs/images/098-smartphone.png" width="90"> | `smartphone` | Power and tools | traced vector |
| 99 | <img src="docs/images/099-soilmoisture.png" width="90"> | `soilmoisture` | Inputs and sensors | traced vector |
| 101 | <img src="docs/images/101-solderingiron.png" width="90"> | `solderingiron` | Power and tools | traced vector |
| 103 | <img src="docs/images/103-speaker.png" width="90"> | `speaker` | Sensors and actuators | native functional |
| 106 | <img src="docs/images/106-tft.png" width="90"> | `tft` | Sensors and actuators | traced vector |
| 107 | <img src="docs/images/107-thermometer.png" width="90"> | `thermometer` | Concept objects | native functional |
| 109 | <img src="docs/images/109-toggle.png" width="90"> | `toggle` | Inputs and sensors | native functional |
| 110 | <img src="docs/images/110-touch.png" width="90"> | `touch` | Inputs and sensors | traced vector |
| 112 | <img src="docs/images/112-train.png" width="90"> | `train` | Robots and vehicles | traced vector |
| 114 | <img src="docs/images/114-usb.png" width="90"> | `usb` | Power and tools | traced vector |
| 116 | <img src="docs/images/116-vibrationmotor.png" width="90"> | `vibrationmotor` | Sensors and actuators | traced vector |
| 117 | <img src="docs/images/117-watering.png" width="90"> | `watering` | Robots and vehicles | traced vector |
| 120 | <img src="docs/images/120-weather.png" width="90"> | `weather` | Concept objects | traced vector |
| 121 | <img src="docs/images/121-weatherstation.png" width="90"> | `weatherstation` | Robots and vehicles | traced vector |
| 123 | <img src="docs/images/123-zener.png" width="90"> | `zener` | Boards and electronics | traced vector |

## Notes

- Style: ligne claire / Herge album page (ink outlines, flat colours, white page, coloured panels). Text printed inside components uses a regular sans font; dialogue/captions use Kalam and titles/labels use Bangers, both SIL Open Font License 1.1, distributed in lib/fonts/ and docs/fonts/ with their licences.

- Artwork: generated icon sheets, traced to SVG paths (`assets/svg`), with transparent PNG crops (`assets/png`). Some traces have rough edges or minor cropping; not wiring-grade.

- Validation: 250 ids, 750 frames, no failures (`validation.json`).
