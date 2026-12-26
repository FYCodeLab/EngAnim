const {defineScene}=require('../lib/education.cjs');
module.exports=defineScene({width:1080,height:1920,duration:6,bg:'paper',style:'ligne-claire'},(s,t)=>{
 s.title('Components in motion',{y:100});
 const items=[['fan',{speed:90}],['diode',{on:(t%2)/2}],['joystick',{dx:Math.sin(t*2),dy:Math.cos(t*2)}],['robotarm',{angles:[30*Math.sin(t),50],grip:s.pulse(2)}],['oscilloscope',{frequency:3,wave:'sine'}],['sevenseg',{digit:Math.floor(t*2)%10,dot:t%1>.5}],['lcd',{lines:['TEMPERATURE',(20+5*Math.sin(t)).toFixed(1)+' C']}],['drone',{speed:300}],['dcmotor',{speed:0.65}],['thermometer',{value:20+10*Math.sin(t)}]];
 items.forEach(([id,p],i)=>{let x=280+i%2*520,y=330+Math.floor(i/2)*315;s.add(id,{x,y,scale:.88,shadow:false,...p});s.label(id,{x,y:y+137,size:32});});
});
