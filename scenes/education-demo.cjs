const {defineScene}=require('../lib/education.cjs');
module.exports=defineScene({width:1080,height:1920,duration:6,bg:'paper',style:'ligne-claire'},(s,t)=>{
 s.title('Components in motion',{y:100});
 const items=[['fan',{speed:90}],['servo',{angle:60*Math.sin(t*2)}],['trafficlight',{state:['red','yellow','green'][Math.floor(t)%3]}],['robotarm',{angles:[30*Math.sin(t),50],grip:s.pulse(2)}],['oscilloscope',{frequency:3,wave:'sine'}],['watertank',{level:s.pulse(4),flow:true}],['lcd',{lines:['TEMPERATURE',(20+5*Math.sin(t)).toFixed(1)+' C']}],['drone',{speed:300}],['gears',{angle:t*90}],['barrier',{open:s.pulse(3)}]];
 items.forEach(([id,p],i)=>{let x=280+i%2*520,y=330+Math.floor(i/2)*315;s.add(id,{x,y,scale:.88,shadow:false,...p});s.label(id,{x,y:y+137,size:32});});
});
