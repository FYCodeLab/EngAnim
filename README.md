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

## Category: RG style (10)

Traced BD-style components, as opposed to the flat 2D style of the other categories. Native pack in `lib/rg.cjs`: `require('./lib/engine.cjs'); require('./lib/rg.cjs');` then `s.add('rg_led', {...})`. The ESP32-C3 SuperMini (`esp32c3`, `lib/esp32c3.cjs`) belongs to this style too. Example scene: `scenes/rg.cjs`. Sources in `assets/rg/`.

![RG sheet](docs/rg-sheet.png)

| Code | Image | Id | Name |
|---|---|---|---|
| RG-01 | ![esp32](docs/rg/01-esp32.png) | `rg_esp32` | ESP32 |
| RG-02 | ![led](docs/rg/02-led.png) | `rg_led` | LED |
| RG-03 | ![capacitor](docs/rg/03-capacitor.png) | `rg_capacitor` | Condensateur |
| RG-04 | ![resistor](docs/rg/04-resistor.png) | `rg_resistor` | Résistance |
| RG-05 | ![diode](docs/rg/05-diode.png) | `rg_diode` | Diode |
| RG-06 | ![photoresistor](docs/rg/06-photoresistor.png) | `rg_photoresistor` | Photorésistance |
| RG-07 | ![npn_transistor](docs/rg/07-npn_transistor.png) | `rg_npn_transistor` | Transistor NPN |
| RG-08 | ![potentiometer](docs/rg/08-potentiometer.png) | `rg_potentiometer` | Potentiomètre |
| RG-09 | ![pushbutton](docs/rg/09-pushbutton.png) | `rg_pushbutton` | Bouton poussoir |
| RG-10 | ![esp32c3](docs/esp32c3.png) | `esp32c3` | ESP32-C3 SuperMini |

## Category: RGfine (45)

Forty-five components separated from four pictures and traced fine with vtracer
(3x upscale, colour_precision 7), so ink outlines, shading and shadow
hatching survive. Native pack in `lib/rgfine.cjs`:
`require('./lib/engine.cjs'); require('./lib/rgfine.cjs');` then
`s.add('rgfine_matrix16', {...})`. Whole-object transforms only.
Example scene: `scenes/rgfine.cjs`. Sources in `assets/rgfine/`: each component as traced `.svg` plus its original cropped `.png` (native resolution, white background removed),
regenerated with `node tools/pack-rgfine.cjs`. The pack is heavy
(6.4 MB, the 16x16 matrix alone is 877 KB of LED dots), so load it
only in scenes that use it.

![RGfine sheet](docs/rgfine-sheet.png)

| Code | Image | Id | Name |
|---|---|---|---|
| RGF-01 | ![matrix16](docs/rgfine/01-matrix16.png) | `rgfine_matrix16` | Matrice LED 16x16 |
| RGF-02 | ![resistor](docs/rgfine/02-resistor.png) | `rgfine_resistor` | Résistance |
| RGF-03 | ![capacitor_electrolytic](docs/rgfine/03-capacitor_electrolytic.png) | `rgfine_capacitor_electrolytic` | Condensateur électrolytique |
| RGF-04 | ![transistor](docs/rgfine/04-transistor.png) | `rgfine_transistor` | Transistor |
| RGF-05 | ![integrated_circuit](docs/rgfine/05-integrated_circuit.png) | `rgfine_integrated_circuit` | Circuit intégré |
| RGF-06 | ![potentiometer](docs/rgfine/06-potentiometer.png) | `rgfine_potentiometer` | Potentiomètre |
| RGF-07 | ![led](docs/rgfine/07-led.png) | `rgfine_led` | LED |
| RGF-08 | ![ceramic_capacitor](docs/rgfine/08-ceramic_capacitor.png) | `rgfine_ceramic_capacitor` | Condensateur céramique |
| RGF-09 | ![zener_diode](docs/rgfine/09-zener_diode.png) | `rgfine_zener_diode` | Diode Zener |
| RGF-10 | ![mosfet](docs/rgfine/10-mosfet.png) | `rgfine_mosfet` | MOSFET |
| RGF-11 | ![ne555](docs/rgfine/11-ne555.png) | `rgfine_ne555` | NE555 |
| RGF-12 | ![voltage_regulator](docs/rgfine/12-voltage_regulator.png) | `rgfine_voltage_regulator` | Régulateur de tension |
| RGF-13 | ![dip_switch](docs/rgfine/13-dip_switch.png) | `rgfine_dip_switch` | DIP switch |
| RGF-14 | ![rotary_encoder](docs/rgfine/14-rotary_encoder.png) | `rgfine_rotary_encoder` | Encodeur rotatif |
| RGF-15 | ![toggle_switch](docs/rgfine/15-toggle_switch.png) | `rgfine_toggle_switch` | Interrupteur à bascule |
| RGF-16 | ![slide_switch](docs/rgfine/16-slide_switch.png) | `rgfine_slide_switch` | Interrupteur à glissière |
| RGF-17 | ![joystick](docs/rgfine/17-joystick.png) | `rgfine_joystick` | Joystick |
| RGF-18 | ![keypad](docs/rgfine/18-keypad.png) | `rgfine_keypad` | Clavier matriciel |
| RGF-19 | ![battery_1v5](docs/rgfine/19-battery_1v5.png) | `rgfine_battery_1v5` | Pile 1,5 V |
| RGF-20 | ![battery_9v](docs/rgfine/20-battery_9v.png) | `rgfine_battery_9v` | Pile 9 V |
| RGF-21 | ![battery_holder](docs/rgfine/21-battery_holder.png) | `rgfine_battery_holder` | Porte-piles |
| RGF-22 | ![battery_liion](docs/rgfine/22-battery_liion.png) | `rgfine_battery_liion` | Batterie Li-ion |
| RGF-23 | ![bench_power_supply](docs/rgfine/23-bench_power_supply.png) | `rgfine_bench_power_supply` | Alimentation de laboratoire |
| RGF-24 | ![breadboard](docs/rgfine/24-breadboard.png) | `rgfine_breadboard` | Plaque d'essai |
| RGF-25 | ![jumper_wires](docs/rgfine/25-jumper_wires.png) | `rgfine_jumper_wires` | Fils jumper |
| RGF-26 | ![crocodile_clips](docs/rgfine/26-crocodile_clips.png) | `rgfine_crocodile_clips` | Pinces crocodile |
| RGF-27 | ![soldering_iron](docs/rgfine/27-soldering_iron.png) | `rgfine_soldering_iron` | Fer à souder |
| RGF-28 | ![wire_cutters](docs/rgfine/28-wire_cutters.png) | `rgfine_wire_cutters` | Pince coupante |
| RGF-29 | ![multimeter](docs/rgfine/29-multimeter.png) | `rgfine_multimeter` | Multimètre |
| RGF-30 | ![oscilloscope](docs/rgfine/30-oscilloscope.png) | `rgfine_oscilloscope` | Oscilloscope |
| RGF-31 | ![hc_sr04](docs/rgfine/31-hc_sr04.png) | `rgfine_hc_sr04` | Capteur ultrason HC-SR04 |
| RGF-32 | ![dht_sensor](docs/rgfine/32-dht_sensor.png) | `rgfine_dht_sensor` | Capteur DHT |
| RGF-33 | ![flame_sensor](docs/rgfine/33-flame_sensor.png) | `rgfine_flame_sensor` | Capteur de flamme |
| RGF-34 | ![gas_sensor](docs/rgfine/34-gas_sensor.png) | `rgfine_gas_sensor` | Capteur de gaz |
| RGF-35 | ![fingerprint_sensor](docs/rgfine/35-fingerprint_sensor.png) | `rgfine_fingerprint_sensor` | Capteur d'empreinte |
| RGF-36 | ![ir_sensor](docs/rgfine/36-ir_sensor.png) | `rgfine_ir_sensor` | Capteur infrarouge |
| RGF-37 | ![ldr_module](docs/rgfine/37-ldr_module.png) | `rgfine_ldr_module` | Module LDR |
| RGF-38 | ![rain_sensor](docs/rgfine/38-rain_sensor.png) | `rgfine_rain_sensor` | Capteur de pluie |
| RGF-39 | ![soil_moisture](docs/rgfine/39-soil_moisture.png) | `rgfine_soil_moisture` | Humidité du sol |
| RGF-40 | ![compass](docs/rgfine/40-compass.png) | `rgfine_compass` | Boussole |
| RGF-41 | ![microphone](docs/rgfine/41-microphone.png) | `rgfine_microphone` | Microphone |
| RGF-42 | ![camera](docs/rgfine/42-camera.png) | `rgfine_camera` | Caméra |
| RGF-43 | ![weather_sensor](docs/rgfine/43-weather_sensor.png) | `rgfine_weather_sensor` | Capteur météo |
| RGF-44 | ![weather_station](docs/rgfine/44-weather_station.png) | `rgfine_weather_station` | Station météo |
| RGF-45 | ![thermometer](docs/rgfine/45-thermometer.png) | `rgfine_thermometer` | Thermomètre |

## Category: biorgfine (50)

Fifty lab items separated from six pictures and traced fine with vtracer
(3x upscale, colour_precision 7), same treatment as RGfine. Native pack
in `lib/biorgfine.cjs`: `require('./lib/engine.cjs');
require('./lib/biorgfine.cjs');` then
`s.add('biorgfine_compound_microscope', {...})`. Whole-object transforms
only. Example scene: `scenes/biorgfine.cjs`. Sources in
`assets/biorgfine/`: each item as traced `.svg` plus its original
cropped `.png` (native resolution, white background removed),
regenerated with `node tools/pack-biorgfine.cjs`. The pack is 9.2 MB,
so load it only in scenes that use it.

![biorgfine sheet](docs/biorgfine-sheet.png)

| Code | Image | Id | Nom |
|---|---|---|---|
| BRGF-01 | ![compound_microscope](docs/biorgfine/01-compound_microscope.png) | `biorgfine_compound_microscope` | Microscope composé |
| BRGF-02 | ![petri_dish](docs/biorgfine/02-petri_dish.png) | `biorgfine_petri_dish` | Boîte de Petri |
| BRGF-03 | ![micropipette](docs/biorgfine/03-micropipette.png) | `biorgfine_micropipette` | Micropipette |
| BRGF-04 | ![microcentrifuge](docs/biorgfine/04-microcentrifuge.png) | `biorgfine_microcentrifuge` | Microcentrifugeuse |
| BRGF-05 | ![gel_electrophoresis](docs/biorgfine/05-gel_electrophoresis.png) | `biorgfine_gel_electrophoresis` | Électrophorèse sur gel |
| BRGF-06 | ![inoculating_loop](docs/biorgfine/06-inoculating_loop.png) | `biorgfine_inoculating_loop` | Anse d'inoculation |
| BRGF-07 | ![dissecting_kit](docs/biorgfine/07-dissecting_kit.png) | `biorgfine_dissecting_kit` | Kit de dissection |
| BRGF-08 | ![test_tube_rack](docs/biorgfine/08-test_tube_rack.png) | `biorgfine_test_tube_rack` | Portoir de tubes à essai |
| BRGF-09 | ![vortex_mixer](docs/biorgfine/09-vortex_mixer.png) | `biorgfine_vortex_mixer` | Vortex |
| BRGF-10 | ![incubator](docs/biorgfine/10-incubator.png) | `biorgfine_incubator` | Incubateur |
| BRGF-11 | ![eppendorf_02ml](docs/biorgfine/11-eppendorf_02ml.png) | `biorgfine_eppendorf_02ml` | Eppendorf 0,2 ml ouvert |
| BRGF-12 | ![falcon_5ml](docs/biorgfine/12-falcon_5ml.png) | `biorgfine_falcon_5ml` | Falcon 5 ml sans bouchon |
| BRGF-13 | ![falcon_50ml](docs/biorgfine/13-falcon_50ml.png) | `biorgfine_falcon_50ml` | Falcon 50 ml sans bouchon |
| BRGF-14 | ![stripette_5ml](docs/biorgfine/14-stripette_5ml.png) | `biorgfine_stripette_5ml` | Stripette 5 ml |
| BRGF-15 | ![stripette_10ml](docs/biorgfine/15-stripette_10ml.png) | `biorgfine_stripette_10ml` | Stripette 10 ml |
| BRGF-16 | ![falcon_15ml](docs/biorgfine/16-falcon_15ml.png) | `biorgfine_falcon_15ml` | Falcon 15 ml |
| BRGF-17 | ![falcon_50ml_capped](docs/biorgfine/17-falcon_50ml_capped.png) | `biorgfine_falcon_50ml_capped` | Falcon 50 ml avec bouchon |
| BRGF-18 | ![eppendorf_15ml](docs/biorgfine/18-eppendorf_15ml.png) | `biorgfine_eppendorf_15ml` | Eppendorf 1,5 ml |
| BRGF-19 | ![eppendorf_05ml](docs/biorgfine/19-eppendorf_05ml.png) | `biorgfine_eppendorf_05ml` | Eppendorf 0,5 ml |
| BRGF-20 | ![eppendorf_02ml_closed](docs/biorgfine/20-eppendorf_02ml_closed.png) | `biorgfine_eppendorf_02ml_closed` | Eppendorf 0,2 ml fermé |
| BRGF-21 | ![plastic_pipettes](docs/biorgfine/21-plastic_pipettes.png) | `biorgfine_plastic_pipettes` | Pipettes en plastique |
| BRGF-22 | ![pipetboy](docs/biorgfine/22-pipetboy.png) | `biorgfine_pipetboy` | Pipetboy |
| BRGF-23 | ![tip_100ul](docs/biorgfine/23-tip_100ul.png) | `biorgfine_tip_100ul` | Cône 100 µl |
| BRGF-24 | ![tip_1000ul](docs/biorgfine/24-tip_1000ul.png) | `biorgfine_tip_1000ul` | Cône 1000 µl |
| BRGF-25 | ![dmem_bottle](docs/biorgfine/25-dmem_bottle.png) | `biorgfine_dmem_bottle` | Bouteille de DMEM |
| BRGF-26 | ![spectrophotometer](docs/biorgfine/26-spectrophotometer.png) | `biorgfine_spectrophotometer` | Spectrophotomètre |
| BRGF-27 | ![autoclave](docs/biorgfine/27-autoclave.png) | `biorgfine_autoclave` | Autoclave |
| BRGF-28 | ![analytical_balance](docs/biorgfine/28-analytical_balance.png) | `biorgfine_analytical_balance` | Balance analytique |
| BRGF-29 | ![thermocycler](docs/biorgfine/29-thermocycler.png) | `biorgfine_thermocycler` | Thermocycleur (PCR) |
| BRGF-30 | ![ph_meter](docs/biorgfine/30-ph_meter.png) | `biorgfine_ph_meter` | pH-mètre |
| BRGF-31 | ![orbital_shaker](docs/biorgfine/31-orbital_shaker.png) | `biorgfine_orbital_shaker` | Agitateur orbital |
| BRGF-32 | ![hotplate_stirrer](docs/biorgfine/32-hotplate_stirrer.png) | `biorgfine_hotplate_stirrer` | Plaque chauffante agitatrice |
| BRGF-33 | ![fume_hood](docs/biorgfine/33-fume_hood.png) | `biorgfine_fume_hood` | Hotte |
| BRGF-34 | ![water_bath](docs/biorgfine/34-water_bath.png) | `biorgfine_water_bath` | Bain-marie |
| BRGF-35 | ![refractometer](docs/biorgfine/35-refractometer.png) | `biorgfine_refractometer` | Réfractomètre |
| BRGF-36 | ![refrigerated_centrifuge](docs/biorgfine/36-refrigerated_centrifuge.png) | `biorgfine_refrigerated_centrifuge` | Centrifugeuse réfrigérée |
| BRGF-37 | ![microplate_reader](docs/biorgfine/37-microplate_reader.png) | `biorgfine_microplate_reader` | Lecteur de microplaques |
| BRGF-38 | ![class_ii_hood](docs/biorgfine/38-class_ii_hood.png) | `biorgfine_class_ii_hood` | Hotte classe II |
| BRGF-39 | ![flask_t25](docs/biorgfine/39-flask_t25.png) | `biorgfine_flask_t25` | Flasque T25 |
| BRGF-40 | ![flask_t65](docs/biorgfine/40-flask_t65.png) | `biorgfine_flask_t65` | Flasque T65 |
| BRGF-41 | ![plate_6_well](docs/biorgfine/41-plate_6_well.png) | `biorgfine_plate_6_well` | Plaque 6 puits |
| BRGF-42 | ![plate_12_well](docs/biorgfine/42-plate_12_well.png) | `biorgfine_plate_12_well` | Plaque 12 puits |
| BRGF-43 | ![plate_24_well](docs/biorgfine/43-plate_24_well.png) | `biorgfine_plate_24_well` | Plaque 24 puits |
| BRGF-44 | ![plate_48_well](docs/biorgfine/44-plate_48_well.png) | `biorgfine_plate_48_well` | Plaque 48 puits |
| BRGF-45 | ![plate_96_well](docs/biorgfine/45-plate_96_well.png) | `biorgfine_plate_96_well` | Plaque 96 puits |
| BRGF-46 | ![inverted_microscope](docs/biorgfine/46-inverted_microscope.png) | `biorgfine_inverted_microscope` | Microscope inversé |
| BRGF-47 | ![regular_microscope](docs/biorgfine/47-regular_microscope.png) | `biorgfine_regular_microscope` | Microscope droit |
| BRGF-48 | ![confocal_microscope](docs/biorgfine/48-confocal_microscope.png) | `biorgfine_confocal_microscope` | Microscope confocal |
| BRGF-49 | ![electron_microscope](docs/biorgfine/49-electron_microscope.png) | `biorgfine_electron_microscope` | Microscope électronique |
| BRGF-50 | ![zoe_biorad_microscope](docs/biorgfine/50-zoe_biorad_microscope.png) | `biorgfine_zoe_biorad_microscope` | Microscope ZOE Bio-Rad |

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

## ESP32-C3 SuperMini (traced)

The ESP32-C3 SuperMini board, traced to SVG paths with vtracer from a cartoon
picture (transparent background, pin labels as drawn: 5V, GND, 3V3, 1–16, TX, RX,
BOOT, RESET). It lives in its own pack, `lib/esp32c3.cjs`, registering `esp32c3`
into the basis engine, so scenes that do not use it do not carry its 670 paths.
Whole-object transforms only (enter, idle, move, exit); source SVG in
`assets/esp32c3-supermini.svg`, regenerated with `node tools/pack-esp32c3.cjs`,
example scene `scenes/esp32c3.cjs`.

```js
const { defineScene } = require('../lib/esp32c3.cjs');
// s.add('esp32c3', { x: 500, y: 900, scale: 3, enter: 0.2, idle: 'bob' })
```

<img src="docs/esp32c3.png" width="220">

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
| 2 | <img src="docs/images/002-arduino.png" width="90"> | `arduino` | Boards and electronics | original native |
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
| 16 | <img src="docs/images/016-ceramiccapacitor.png" width="90"> | `ceramiccapacitor` | Boards and electronics | traced vector |
| 17 | <img src="docs/images/017-compass.png" width="90"> | `compass` | Sensors and actuators | traced vector |
| 19 | <img src="docs/images/019-crocodile.png" width="90"> | `crocodile` | Power and tools | traced vector |
| 21 | <img src="docs/images/021-cutters.png" width="90"> | `cutters` | Power and tools | traced vector |
| 22 | <img src="docs/images/022-dcmotor.png" width="90"> | `dcmotor` | Sensors and actuators | original native |
| 23 | <img src="docs/images/023-dht.png" width="90"> | `dht` | Inputs and sensors | original native |
| 24 | <img src="docs/images/024-diode.png" width="90"> | `diode` | Boards and electronics | original native |
| 25 | <img src="docs/images/025-dip.png" width="90"> | `dip` | Boards and electronics | traced vector |
| 27 | <img src="docs/images/027-drone.png" width="90"> | `drone` | Robots and vehicles | native functional |
| 28 | <img src="docs/images/028-electromagnet.png" width="90"> | `electromagnet` | Concept objects | traced vector |
| 29 | <img src="docs/images/029-encoder.png" width="90"> | `encoder` | Inputs and sensors | native functional |
| 30 | <img src="docs/images/030-esp32.png" width="90"> | `esp32` | Boards and electronics | original native |
| 31 | <img src="docs/images/031-fan.png" width="90"> | `fan` | Sensors and actuators | native functional |
| 32 | <img src="docs/images/032-fingerprint.png" width="90"> | `fingerprint` | Sensors and actuators | traced vector |
| 33 | <img src="docs/images/033-flame.png" width="90"> | `flame` | Sensors and actuators | traced vector |
| 34 | <img src="docs/images/034-fuse.png" width="90"> | `fuse` | Boards and electronics | traced vector |
| 35 | <img src="docs/images/035-gas.png" width="90"> | `gas` | Sensors and actuators | traced vector |
| 41 | <img src="docs/images/041-hcsr04.png" width="90"> | `hcsr04` | Inputs and sensors | original native |
| 42 | <img src="docs/images/042-house.png" width="90"> | `house` | Concept objects | traced vector |
| 43 | <img src="docs/images/043-humanoid.png" width="90"> | `humanoid` | Robots and vehicles | traced vector |
| 47 | <img src="docs/images/047-irsensor.png" width="90"> | `irsensor` | Inputs and sensors | traced vector |
| 48 | <img src="docs/images/048-joystick.png" width="90"> | `joystick` | Inputs and sensors | original native |
| 49 | <img src="docs/images/049-jumper.png" width="90"> | `jumper` | Power and tools | traced vector |
| 50 | <img src="docs/images/050-keypad.png" width="90"> | `keypad` | Inputs and sensors | native functional |
| 51 | <img src="docs/images/051-laptop.png" width="90"> | `laptop` | Power and tools | original native |
| 52 | <img src="docs/images/052-lcd.png" width="90"> | `lcd` | Sensors and actuators | native functional |
| 53 | <img src="docs/images/053-ldr.png" width="90"> | `ldr` | Inputs and sensors | original native |
| 56 | <img src="docs/images/056-liion.png" width="90"> | `liion` | Power and tools | traced vector |
| 57 | <img src="docs/images/057-linebot.png" width="90"> | `linebot` | Robots and vehicles | traced vector |
| 61 | <img src="docs/images/061-microbit.png" width="90"> | `microbit` | Boards and electronics | traced vector |
| 62 | <img src="docs/images/062-microphone.png" width="90"> | `microphone` | Inputs and sensors | traced vector |
| 65 | <img src="docs/images/065-multimeter.png" width="90"> | `multimeter` | Power and tools | native functional |
| 66 | <img src="docs/images/066-ne555.png" width="90"> | `ne555` | Boards and electronics | original native |
| 73 | <img src="docs/images/073-oscilloscope.png" width="90"> | `oscilloscope` | Power and tools | native functional |
| 74 | <img src="docs/images/074-pico.png" width="90"> | `pico` | Boards and electronics | traced vector |
| 72 | <img src="docs/images/076-plant.png" width="90"> | `plant` | Concept objects | traced vector |
| 80 | <img src="docs/images/080-pump.png" width="90"> | `pump` | Sensors and actuators | traced vector |
| 81 | <img src="docs/images/081-rainsensor.png" width="90"> | `rainsensor` | Inputs and sensors | traced vector |
| 83 | <img src="docs/images/083-rcplane.png" width="90"> | `rcplane` | Robots and vehicles | original native |
| 84 | <img src="docs/images/084-regulator.png" width="90"> | `regulator` | Boards and electronics | traced vector |
| 89 | <img src="docs/images/089-robotarm.png" width="90"> | `robotarm` | Robots and vehicles | native functional |
| 90 | <img src="docs/images/090-robotdog.png" width="90"> | `robotdog` | Robots and vehicles | traced vector |
| 91 | <img src="docs/images/091-robothand.png" width="90"> | `robothand` | Robots and vehicles | original native |
| 94 | <img src="docs/images/094-servo.png" width="90"> | `servo` | Sensors and actuators | original native |
| 95 | <img src="docs/images/095-sevenseg.png" width="90"> | `sevenseg` | Boards and electronics | original native |
| 96 | <img src="docs/images/096-slide.png" width="90"> | `slide` | Inputs and sensors | native functional |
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

- Speech bubbles (phylacteres): procedural generator in `lib/bubble.cjs` (`speechBubble(text, opts)`, `bubblePath(opts)`), also built into `s.bubble(...)`. Nearly rectangular, thin ink (#181818), subtle seeded edge deviations, integrated lightning tail only when a speaker point is given, constant seed during animation. Full specification: [docs/PHYLACTERE.md](docs/PHYLACTERE.md).
- Style: ligne claire / Herge album page (ink outlines, flat colours, white page, coloured panels). Text printed inside components uses a regular sans font; dialogue/captions use Kalam and titles/labels use Bangers, both SIL Open Font License 1.1, distributed in lib/fonts/ and docs/fonts/ with their licences.

- Artwork: generated icon sheets, traced to SVG paths (`assets/svg`), with transparent PNG crops (`assets/png`). Some traces have rough edges or minor cropping; not wiring-grade.

- Validation: 141 extension ids after review rounds 1-2 (`validation.json`).

## Category: bio (12, experimental)

Experimental biology components in ligne claire, still being evaluated, native code in `lib/bio.cjs`. Load after the basis engine: `require('./lib/engine.cjs'); require('./lib/bio.cjs');` then `s.add('bio_eppendorf', {...})`. Example scene: `scenes/bio.cjs`.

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
