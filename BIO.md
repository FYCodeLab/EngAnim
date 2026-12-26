# biorgfine catalogue (95)

The full biorgfine catalogue: ninety-five lab items separated from
twelve pictures and traced fine with vtracer (3x upscale,
colour_precision 7), same treatment as RGfine. Back to the
[README](README.md). Live gallery:
https://fycodelab.github.io/EngAnim/biorgfine.html

Native pack in `lib/biorgfine.cjs`: `require('./lib/engine.cjs');
require('./lib/biorgfine.cjs');` then
`s.add('biorgfine_compound_microscope', {...})`. Whole-object
transforms only. Example scene: `scenes/biorgfine.cjs`. Sources in
`assets/biorgfine/`: each item as traced `.svg` plus its original
cropped `.png` (native resolution, white background removed),
regenerated with `node tools/pack-biorgfine.cjs`. The pack is
16.6 MB, so load it only in scenes that use it.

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
| BRGF-51 | ![malassez_chamber](docs/biorgfine/51-malassez_chamber.png) | `biorgfine_malassez_chamber` | Cellule de Malassez |
| BRGF-52 | ![microscope_slide](docs/biorgfine/52-microscope_slide.png) | `biorgfine_microscope_slide` | Lame de microscope |
| BRGF-53 | ![cover_slip](docs/biorgfine/53-cover_slip.png) | `biorgfine_cover_slip` | Lamelle couvre-objet |
| BRGF-54 | ![micropipette_yellow_tip](docs/biorgfine/54-micropipette_yellow_tip.png) | `biorgfine_micropipette_yellow_tip` | Micropipette (cône jaune) |
| BRGF-55 | ![freezing_tube](docs/biorgfine/55-freezing_tube.png) | `biorgfine_freezing_tube` | Tube de congélation |
| BRGF-56 | ![freezer_minus80](docs/biorgfine/56-freezer_minus80.png) | `biorgfine_freezer_minus80` | Congélateur -80 °C |
| BRGF-57 | ![fridge_freezer](docs/biorgfine/57-fridge_freezer.png) | `biorgfine_fridge_freezer` | Réfrigérateur-congélateur |
| BRGF-58 | ![microfluidic_chip](docs/biorgfine/58-microfluidic_chip.png) | `biorgfine_microfluidic_chip` | Puce microfluidique |
| BRGF-59 | ![reagent_reservoir](docs/biorgfine/59-reagent_reservoir.png) | `biorgfine_reagent_reservoir` | Réservoir à réactif |
| BRGF-60 | ![cryobox_freezer_rack](docs/biorgfine/60-cryobox_freezer_rack.png) | `biorgfine_cryobox_freezer_rack` | Cryoboîte et rack de congélateur |
| BRGF-61 | ![mr_frosty_container](docs/biorgfine/61-mr_frosty_container.png) | `biorgfine_mr_frosty_container` | Conteneur Mr. Frosty |
| BRGF-62 | ![parafilm_roll](docs/biorgfine/62-parafilm_roll.png) | `biorgfine_parafilm_roll` | Rouleau de Parafilm |
| BRGF-63 | ![kimwipes](docs/biorgfine/63-kimwipes.png) | `biorgfine_kimwipes` | Kimwipes |
| BRGF-64 | ![cerebral_organoid](docs/biorgfine/64-cerebral_organoid.png) | `biorgfine_cerebral_organoid` | Organoïde cérébral |
| BRGF-65 | ![liver_organoid](docs/biorgfine/65-liver_organoid.png) | `biorgfine_liver_organoid` | Organoïde de foie |
| BRGF-66 | ![gut_organoid](docs/biorgfine/66-gut_organoid.png) | `biorgfine_gut_organoid` | Organoïde intestinal |
| BRGF-67 | ![bacteria](docs/biorgfine/67-bacteria.png) | `biorgfine_bacteria` | Bactéries |
| BRGF-68 | ![cell](docs/biorgfine/68-cell.png) | `biorgfine_cell` | Cellule |
| BRGF-69 | ![erythrocyte](docs/biorgfine/69-erythrocyte.png) | `biorgfine_erythrocyte` | Érythrocyte |
| BRGF-70 | ![graduated_cylinder](docs/biorgfine/70-graduated_cylinder.png) | `biorgfine_graduated_cylinder` | Éprouvette graduée |
| BRGF-71 | ![volumetric_flask](docs/biorgfine/71-volumetric_flask.png) | `biorgfine_volumetric_flask` | Fiole jaugée |
| BRGF-72 | ![erlenmeyer_flask](docs/biorgfine/72-erlenmeyer_flask.png) | `biorgfine_erlenmeyer_flask` | Fiole Erlenmeyer |
| BRGF-73 | ![glass_beaker](docs/biorgfine/73-glass_beaker.png) | `biorgfine_glass_beaker` | Bécher en verre |
| BRGF-74 | ![lab_bottle](docs/biorgfine/74-lab_bottle.png) | `biorgfine_lab_bottle` | Flacon de laboratoire |
| BRGF-75 | ![nitrile_gloves](docs/biorgfine/75-nitrile_gloves.png) | `biorgfine_nitrile_gloves` | Gants en nitrile |
| BRGF-76 | ![lab_coat](docs/biorgfine/76-lab_coat.png) | `biorgfine_lab_coat` | Blouse de laboratoire |
| BRGF-77 | ![safety_goggles](docs/biorgfine/77-safety_goggles.png) | `biorgfine_safety_goggles` | Lunettes de sécurité |
| BRGF-78 | ![arrow_transfer](docs/biorgfine/78-arrow_transfer.png) | `biorgfine_arrow_transfer` | Flèche transfert (tube à tube) |
| BRGF-79 | ![arrow_add](docs/biorgfine/79-arrow_add.png) | `biorgfine_arrow_add` | Flèche ajouter / pipeter |
| BRGF-80 | ![arrow_aspirate](docs/biorgfine/80-arrow_aspirate.png) | `biorgfine_arrow_aspirate` | Flèche aspirer / retirer |
| BRGF-81 | ![arrow_pipette_up_down](docs/biorgfine/81-arrow_pipette_up_down.png) | `biorgfine_arrow_pipette_up_down` | Flèche pipeter haut-bas |
| BRGF-82 | ![arrow_centrifuge](docs/biorgfine/82-arrow_centrifuge.png) | `biorgfine_arrow_centrifuge` | Flèche centrifuger |
| BRGF-83 | ![arrow_vortex](docs/biorgfine/83-arrow_vortex.png) | `biorgfine_arrow_vortex` | Flèche vortexer / mélanger |
| BRGF-84 | ![arrow_incubate](docs/biorgfine/84-arrow_incubate.png) | `biorgfine_arrow_incubate` | Flèche incuber (temps) |
| BRGF-85 | ![arrow_aliquot](docs/biorgfine/85-arrow_aliquot.png) | `biorgfine_arrow_aliquot` | Flèche aliquoter / diviser |
| BRGF-86 | ![arrow_decant](docs/biorgfine/86-arrow_decant.png) | `biorgfine_arrow_decant` | Flèche décanter / verser |
| BRGF-87 | ![arrow_next_step](docs/biorgfine/87-arrow_next_step.png) | `biorgfine_arrow_next_step` | Flèche étape suivante |
| BRGF-88 | ![arrow_discard](docs/biorgfine/88-arrow_discard.png) | `biorgfine_arrow_discard` | Flèche jeter / déchets |
| BRGF-89 | ![arrow_loop](docs/biorgfine/89-arrow_loop.png) | `biorgfine_arrow_loop` | Flèche boucle / répéter |
| BRGF-90 | ![neuron](docs/biorgfine/90-neuron.png) | `biorgfine_neuron` | Neurone |
| BRGF-91 | ![fibroblast](docs/biorgfine/91-fibroblast.png) | `biorgfine_fibroblast` | Fibroblaste |
| BRGF-92 | ![epithelial_cell](docs/biorgfine/92-epithelial_cell.png) | `biorgfine_epithelial_cell` | Cellule épithéliale |
| BRGF-93 | ![macrophage](docs/biorgfine/93-macrophage.png) | `biorgfine_macrophage` | Macrophage |
| BRGF-94 | ![cardiomyocyte](docs/biorgfine/94-cardiomyocyte.png) | `biorgfine_cardiomyocyte` | Cardiomyocyte |
| BRGF-95 | ![adipocyte](docs/biorgfine/95-adipocyte.png) | `biorgfine_adipocyte` | Adipocyte |
