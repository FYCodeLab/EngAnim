// biorgfine example: the twenty-five fine-traced lab items on an album page.
const E = require('../lib/engine.cjs'); require('../lib/biorgfine.cjs');
const items = [['biorgfine_compound_microscope', 'MICROSCOPE'],
  ['biorgfine_petri_dish', 'BOITE DE PETRI'], ['biorgfine_micropipette', 'MICROPIPETTE'],
  ['biorgfine_microcentrifuge', 'CENTRIFUGEUSE'],
  ['biorgfine_gel_electrophoresis', 'ELECTROPHO.'],
  ['biorgfine_inoculating_loop', 'ANSE'], ['biorgfine_dissecting_kit', 'KIT DISSECTION'],
  ['biorgfine_test_tube_rack', 'TUBES A ESSAI'], ['biorgfine_vortex_mixer', 'VORTEX'],
  ['biorgfine_incubator', 'INCUBATEUR'], ['biorgfine_eppendorf_02ml', 'EPPENDORF'],
  ['biorgfine_falcon_5ml', 'FALCON 5 ML'], ['biorgfine_falcon_50ml', 'FALCON 50 ML'],
  ['biorgfine_stripette_5ml', 'STRIPETTE 5 ML'],
  ['biorgfine_stripette_10ml', 'STRIPETTE 10 ML'], ['biorgfine_falcon_15ml', 'FALCON 15 ML'],
  ['biorgfine_falcon_50ml_capped', 'FALCON 50 ML'],
  ['biorgfine_eppendorf_15ml', 'EPPENDORF 1,5'],
  ['biorgfine_eppendorf_05ml', 'EPPENDORF 0,5'],
  ['biorgfine_eppendorf_02ml_closed', 'EPPENDORF 0,2'],
  ['biorgfine_plastic_pipettes', 'PIPETTES'], ['biorgfine_pipetboy', 'PIPETBOY'],
  ['biorgfine_tip_100ul', 'CONE 100 UL'], ['biorgfine_tip_1000ul', 'CONE 1000 UL'],
  ['biorgfine_dmem_bottle', 'DMEM']];
module.exports = E.defineScene({ width: 1080, height: 1920, duration: 6, style: 'ligne-claire' }, (s, t) => {
  s.background('#ffffff', { floor: false }); s.title('Style biorgfine', { y: 100, size: 80 });
  const cols = ['#e8f6f3', '#fdeef4', '#eef4fd', '#fff6e0'];
  items.forEach(([id, label], i) => {
    const x = 118 + (i % 5) * 211, y = 330 + Math.floor(i / 5) * 300;
    s.panel(x, y, 200, 285, { color: cols[i % 4] });
    s.add(id, { x, y: y - 18, scale: 0.68, enter: 0.05 + i * 0.04, idle: 'bob', shadow: false });
    s.label(label, { x, y: y + 118, size: 21 });
  });
  s.caption('Le labo style biorgfine', { size: 52 });
});
