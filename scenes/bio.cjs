const E = require('../lib/engine.cjs'); require('../lib/bio.cjs');
const items = [
  ['bio_eppendorf','EPPENDORF'],['bio_falcon','FALCON'],['bio_cell','CELLULE'],
  ['bio_dna','ADN'],['bio_flowcytometer','CYTOMETRE'],['bio_pipette','PIPETTE'],
  ['bio_petri','BOITE DE PETRI'],['bio_microscope','MICROSCOPE'],['bio_flask','ERLENMEYER'],
  ['bio_centrifuge','CENTRIFUGEUSE'],['bio_bacteria','BACTERIE'],['bio_antibody','ANTICORPS'],
];
module.exports = E.defineScene({width:1080,height:1920,duration:6,style:'ligne-claire'},(s,t)=>{
  s.background('#ffffff');
  s.title('Bio', {y:140, size:92});
  const cols=['#e8f6f3','#fdeef4','#eef4fd','#fff6e0'];
  items.forEach(([id,label],i)=>{
    const x=285+(i%2)*510, y=330+Math.floor(i/2)*262;
    s.panel(x,y,470,240,{color:cols[i%4]});
    s.add(id,{x,y:y-18,scale:0.52,enter:0.1+i*0.08,idle:i%3?'bob':'wiggle',shadow:false});
    s.label(label,x,y+96,{size:34});
  });
  s.caption('La section bio, en ligne claire', {size:52});
});
