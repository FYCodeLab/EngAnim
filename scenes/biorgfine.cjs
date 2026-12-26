// biorgfine example: the ninety-five fine-traced lab items on an album page.
const E = require('../lib/engine.cjs'); require('../lib/biorgfine.cjs');
const items = [
  ['biorgfine_compound_microscope', 'MICROSCOPE'], ['biorgfine_petri_dish', 'BOITE DE PETRI'], ['biorgfine_micropipette', 'MICROPIPETTE'],
  ['biorgfine_microcentrifuge', 'CENTRIFUGEUSE'], ['biorgfine_gel_electrophoresis', 'ELECTROPHO.'], ['biorgfine_inoculating_loop', 'ANSE'],
  ['biorgfine_dissecting_kit', 'KIT DISSECTION'], ['biorgfine_test_tube_rack', 'TUBES A ESSAI'], ['biorgfine_vortex_mixer', 'VORTEX'],
  ['biorgfine_incubator', 'INCUBATEUR'], ['biorgfine_eppendorf_02ml', 'EPPENDORF'], ['biorgfine_falcon_5ml', 'FALCON 5 ML'],
  ['biorgfine_falcon_50ml', 'FALCON 50 ML'], ['biorgfine_stripette_5ml', 'STRIPETTE 5'], ['biorgfine_stripette_10ml', 'STRIPETTE 10'],
  ['biorgfine_falcon_15ml', 'FALCON 15 ML'], ['biorgfine_falcon_50ml_capped', 'FALCON 50 ML'], ['biorgfine_eppendorf_15ml', 'EPPENDORF 1,5'],
  ['biorgfine_eppendorf_05ml', 'EPPENDORF 0,5'], ['biorgfine_eppendorf_02ml_closed', 'EPPENDORF 0,2'], ['biorgfine_plastic_pipettes', 'PIPETTES'],
  ['biorgfine_pipetboy', 'PIPETBOY'], ['biorgfine_tip_100ul', 'CONE 100 UL'], ['biorgfine_tip_1000ul', 'CONE 1000 UL'],
  ['biorgfine_dmem_bottle', 'DMEM'], ['biorgfine_spectrophotometer', 'SPECTRO'], ['biorgfine_autoclave', 'AUTOCLAVE'],
  ['biorgfine_analytical_balance', 'BALANCE'], ['biorgfine_thermocycler', 'PCR'], ['biorgfine_ph_meter', 'PH-METRE'],
  ['biorgfine_orbital_shaker', 'AGITATEUR'], ['biorgfine_hotplate_stirrer', 'PLAQUE'], ['biorgfine_fume_hood', 'HOTTE'],
  ['biorgfine_water_bath', 'BAIN-MARIE'], ['biorgfine_refractometer', 'REFRACTO.'], ['biorgfine_refrigerated_centrifuge', 'CENTRI. FROIDE'],
  ['biorgfine_microplate_reader', 'LECTEUR'], ['biorgfine_class_ii_hood', 'HOTTE II'], ['biorgfine_flask_t25', 'FLASQUE T25'],
  ['biorgfine_flask_t65', 'FLASQUE T65'], ['biorgfine_plate_6_well', 'PLAQUE 6'], ['biorgfine_plate_12_well', 'PLAQUE 12'],
  ['biorgfine_plate_24_well', 'PLAQUE 24'], ['biorgfine_plate_48_well', 'PLAQUE 48'], ['biorgfine_plate_96_well', 'PLAQUE 96'],
  ['biorgfine_inverted_microscope', 'INVERSE'], ['biorgfine_regular_microscope', 'MICROSCOPE'], ['biorgfine_confocal_microscope', 'CONFOCAL'],
  ['biorgfine_electron_microscope', 'ELECTRON'], ['biorgfine_zoe_biorad_microscope', 'ZOE BIO-RAD'], ['biorgfine_malassez_chamber', 'MALASSEZ'],
  ['biorgfine_microscope_slide', 'LAME'], ['biorgfine_cover_slip', 'LAMELLE'], ['biorgfine_micropipette_yellow_tip', 'MICROPIPETTE'],
  ['biorgfine_freezing_tube', 'TUBE CONGEL.'], ['biorgfine_freezer_minus80', '-80C'], ['biorgfine_fridge_freezer', 'FRIGO'],
  ['biorgfine_microfluidic_chip', 'PUCE MICROFL.'], ['biorgfine_reagent_reservoir', 'RESERVOIR'], ['biorgfine_cryobox_freezer_rack', 'CRYOBOITE'],
  ['biorgfine_mr_frosty_container', 'MR FROSTY'], ['biorgfine_parafilm_roll', 'PARAFILM'], ['biorgfine_kimwipes', 'KIMWIPES'],
  ['biorgfine_cerebral_organoid', 'ORG. CEREBRAL'], ['biorgfine_liver_organoid', 'ORGANOIDE FOIE'], ['biorgfine_gut_organoid', 'ORG. INTESTIN'],
  ['biorgfine_bacteria', 'BACTERIES'], ['biorgfine_cell', 'CELLULE'], ['biorgfine_erythrocyte', 'ERYTHROCYTE'],
  ['biorgfine_graduated_cylinder', 'EPROUVETTE'], ['biorgfine_volumetric_flask', 'FIOLE JAUGE'], ['biorgfine_erlenmeyer_flask', 'ERLENMEYER'],
  ['biorgfine_glass_beaker', 'BECHER'], ['biorgfine_lab_bottle', 'FLACON'], ['biorgfine_nitrile_gloves', 'GANTS'],
  ['biorgfine_lab_coat', 'BLOUSE'], ['biorgfine_safety_goggles', 'LUNETTES'], ['biorgfine_arrow_transfer', 'TRANSFERT'],
  ['biorgfine_arrow_add', 'AJOUT'], ['biorgfine_arrow_aspirate', 'ASPIRER'], ['biorgfine_arrow_pipette_up_down', 'PIPETER'],
  ['biorgfine_arrow_centrifuge', 'CENTRIFUGER'], ['biorgfine_arrow_vortex', 'VORTEXER'], ['biorgfine_arrow_incubate', 'INCUBER'],
  ['biorgfine_arrow_aliquot', 'ALIQUOTER'], ['biorgfine_arrow_decant', 'VERSER'], ['biorgfine_arrow_next_step', 'SUIVANT'],
  ['biorgfine_arrow_discard', 'JETER'], ['biorgfine_arrow_loop', 'REPETER'], ['biorgfine_neuron', 'NEURONE'],
  ['biorgfine_fibroblast', 'FIBROBLASTE'], ['biorgfine_epithelial_cell', 'CELL. EPITHELIALE'], ['biorgfine_macrophage', 'MACROPHAGE'],
  ['biorgfine_cardiomyocyte', 'CARDIOMYOCYTE'], ['biorgfine_adipocyte', 'ADIPOCYTE'],
];
module.exports = E.defineScene({ width: 1080, height: 1920, duration: 6, style: 'ligne-claire' }, (s, t) => {
  s.background('#ffffff', { floor: false }); s.title('Style biorgfine', { y: 100, size: 80 });
  const cols = ['#e8f6f3', '#fdeef4', '#eef4fd', '#fff6e0'];
  items.forEach(([id, label], i) => {
    const x = 84 + (i % 7) * 152, y = 245 + Math.floor(i / 7) * 108;
    s.panel(x, y, 144, 98, { color: cols[i % 4] });
    s.add(id, { x, y: y - 10, scale: 0.215, enter: 0.05 + i * 0.02, idle: 'bob', shadow: false });
    s.label(label, { x, y: y + 39, size: 11 });
  });
  s.caption('Le labo style biorgfine', { size: 52 });
});
