const E=require('../lib/engine.cjs'); require('../lib/rg.cjs'); require('../lib/esp32c3.cjs');
const items=[['rg_esp32','ESP32'],['esp32c3','ESP32-C3'],['rg_led','LED'],['rg_capacitor','CONDENSATEUR'],
['rg_resistor','RESISTANCE'],['rg_diode','DIODE'],['rg_photoresistor','PHOTORESISTANCE'],
['rg_npn_transistor','TRANSISTOR'],['rg_potentiometer','POTENTIOMETRE'],['rg_pushbutton','BOUTON']];
module.exports=E.defineScene({width:1080,height:1920,duration:6,style:'ligne-claire'},(s,t)=>{
  s.background('#ffffff',{floor:false}); s.title('Style RG',{y:110,size:84});
  const cols=['#e8f6f3','#fdeef4','#eef4fd','#fff6e0'];
  items.forEach(([id,label],i)=>{
    const x=285+(i%2)*510,y=320+Math.floor(i/2)*310;
    s.panel(x,y,470,285,{color:cols[i%4]});
    s.add(id,{x,y:y-22,scale:0.92,enter:0.1+i*0.08,idle:'bob',shadow:false});
    s.label(label,{x,y:y+118,size:36});
  });
  s.caption('Les composants style RG',{size:52});
});
