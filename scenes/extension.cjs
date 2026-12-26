const { defineScene } = require('../lib/education.cjs');
module.exports = defineScene({width:1080,height:1920,duration:8,bg:'paper',style:'ligne-claire'},(s,t)=>{
  s.background('#ffffff',{floor:false}); s.title('Dix nouveaux composants',{y:115});
  const wave=(period)=>s.pulse(period);
  const items=[
    ['diode','Diode', {on:(t%2)/2}, '#e7c7a6'],
    ['ldr','Photoresistance',{light:wave(3)},'#d9dbad'],
    ['neopixel','Ruban RGB',{hue:t*65},'#b9d1c5'],
    ['dcmotor','Moteur CC',{speed:0.65},'#d8b8a6'],
    ['pir','Capteur PIR',{detected:t%3>1.5},'#c5d6d9'],
    ['joystick','Joystick',{dx:Math.sin(t*2),dy:Math.cos(t*2)},'#e4cba0'],
    ['sevenseg','Afficheur 7 segments',{digit:Math.floor(t*2)%10,dot:t%1>.5},'#d8c4cc'],
    ['solarcell','Cellule solaire',{light:wave(4)},'#c0d0b1'],
    ['ne555','Circuit NE555',{on:t%1>.5},'#c5c6db'],
    ['stepper','Moteur pas a pas',{angle:Math.floor(t*4)*45},'#e2c4a9']
  ];
  items.forEach(([name,label,props,color],i)=>{const x=292+(i%2)*496,y=332+Math.floor(i/2)*340; s.panel(x,y,470,318,{color,radius:5});s.add(name,{x,y:y-25,scale:.91,enter:i*.08,shadow:false,...props});s.label(label,{x,y:y+132,size:35});});
});
