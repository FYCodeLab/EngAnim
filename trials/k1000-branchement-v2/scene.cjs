const clamp=x=>Math.max(0,Math.min(1,x)); const ease=x=>{x=clamp(x);return x*x*(3-2*x)}; const mix=(a,b,p)=>a+(b-a)*p;
function rainbow(h){const a=h/60,k=n=>(n+a)%6,f=n=>Math.round(255*(1-.85*Math.max(0,Math.min(k(n),4-k(n),1))));return `rgb(${f(5)},${f(3)},${f(1)})`;}
function scene(t){
const rect=(x,y,w,h,fill,r=0,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const circle=(x,y,r,fill,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const path=(d,fill,stroke='none',sw=1,extra='')=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const group=(s,transform='',extra='')=>`<g transform="${transform}" ${extra}>${s}</g>`;
let out=rect(0,0,720,540,'#f8f6f0');
const phase=t<29?-1:4;
const bend=5*Math.sin(t*2.6), bob=3*Math.sin(t*2.6), dx=y=>bend*(1-(y/130)**2);
const sc=1.35, bx=590, by=265+bob;
let board=path(`M-72 -130 Q0 ${-136+bend} 72 -130 Q${78+bend} 0 72 130 Q0 136 -72 130 Q${-78+bend} 0 -72 -130Z`,'url(#pcb)','#101820',3);
for(let i=0;i<9;i++){let y=-114+i*27;for(let x of [-60,60])board+=circle(x+dx(y),y,8,'#e3bd75')+circle(x+dx(y),y,4,'#14202a');}
for(let i=0;i<6;i++){let y=-85+i*26;board+=group(path(`M-49 ${y} h9 l8 8 h8 M49 ${y} h-9 l-8 8 h-8`,'none','#607b70',1.2),`translate(${dx(y)} 0)`);}
board+=group(rect(-33,-12,66,24,'#d75b48',3)+path('M-26 -6 h10 v12 h10 v-12 h10 v12 h10 v-12 h10','none','#f8dca4',2.5),`translate(${dx(-112)} -112)`);
for(let i=0;i<9;i++)for(let x of [-49,43])board+=rect(x+dx(-54+i*10),-54+i*10,6,4,'#aeb8bf',1);
board+=group(rect(-43,-45,86,94,'#080f17',6,'stroke="#71808b"')+rect(-36,-37,72,65,'#182632',5),`translate(${dx(-15)} -15)`);
let blink=1-.96*Math.pow(Math.max(0,Math.cos((t+.7)*1.7)),180), gaze=-3, gy=phase===2?-5:phase===3?5:0;
board+=group(rect(-30,-20*blink,24,40*blink,'#c5ff9b',Math.min(9,20*blink))+rect(5,-23*blink*(t>24&&t<24.6?.12:1),24,46*blink*(t>24&&t<24.6?.12:1),'#c5ff9b',Math.min(9,23*blink)),`translate(${dx(-15)+gaze} ${-15+gy})`);
board+=group(phase===4?path('M-10 28 Q0 40 10 28','none','#c5ff9b',3):`<ellipse cx="0" cy="29" rx="${5+2*Math.sin(t*11)}" ry="${1.5+3*Math.abs(Math.sin(t*14)*Math.sin(t*5))}" fill="#c5ff9b"/>`,`translate(${dx(-15)} -15)`);
for(let x of [-27,27])board+=rect(x-12+dx(63),51,24,24,'url(#metal)',3)+circle(x+dx(63),63,7,'#202a33');board+=circle(dx(63),63,3,'#a3e635');board+=rect(-29+dx(111),94,58,38,'url(#metal)',5)+rect(-23+dx(111),120,46,9,'#111820',4);
const targets=[[47,-15],[71,0],[37,-112],[33,112]];
const local=phase>=0&&phase<4?t-(3+4*phase):0;
const arrive=ease(local/.55), alpha=arrive*(.65+.35*Math.sin(t*4)**2);
const ring=(x,y,w,h,r)=>rect(x,y,w,h,'none',r,`stroke="#a3e635" stroke-width="3" opacity="${alpha}"`);
if(phase===0)board+=ring(-47+dx(-15),-64,94,102,9);
if(phase===1){for(let x of [-60,60])for(let i=0;i<9;i++){let y=-114+i*27;board+=circle(x+dx(y),y,10.5,'none',`stroke="#a3e635" stroke-width="2.5" opacity="${alpha}"`);}}
if(phase===2)board+=ring(-37+dx(-112),-128,74,32,5);
if(phase===3)board+=ring(-33+dx(111),90,66,46,7);
out+=group(board,`translate(${bx} ${by}) scale(${sc})`);
const glove=path('M57 12 L70 12 Q76 25 68 42 L54 40Z','#d9dde1','#20252c',2.5)+path('M60 13 Q53 0 42 -2 L10 -8 Q-1 -9 -2 -1 Q-2 5 9 8 L30 13 Q18 14 20 24 Q21 30 30 31 Q25 40 35 44 Q43 49 51 42 Q60 44 64 34 L68 23Z','#fffdf5','#20252c',2.8)+path('M31 13 Q41 14 44 20 M30 31 Q37 32 43 29 M35 43 Q42 43 47 37 M48 5 l5 10 M54 5 l5 10 M60 9 l4 8','none','#20252c',2);

const text=(x,y,v,size=18,color='#25343b')=>`<text x="${x}" y="${y}" font-family="DejaVu Sans" font-size="${size}" font-weight="bold" text-anchor="middle" fill="${color}">${v}</text>`;
const cx=195,cy=195; let panel=rect(-156,-156,312,312,'#18262c',8,'stroke="#52656a" stroke-width="3"');
for(let i=0;i<256;i++){let col=i%16,row=Math.floor(i/16),x=-149+col*18.6,y=-149+row*18.6;let on=t>29 && col<16*ease((t-29)/2);let color=on?rainbow((col*24+row*5+(t-29)*24)%360):'#777d78';panel+=rect(x,y,15,15,'#c7c4b5',2)+circle(x+7.5,y+7.5,on?7:5,color);}
out+=group(panel,`translate(${cx} ${cy})`);
const colors=['#34383e','#ed4545','#39a76a']; const labels=['GND','5V','DIN']; const pins=['GND','5V','GPIO3'];
const starts=[3,9,15]; const ends=[8,14,19]; const ys=[403,439,294]; const xs=[510,510,510];
let target=[350,190];
for(let i=0;i<3;i++){let p=ease((t-starts[i])/(ends[i]-starts[i])), sx=120+i*75, sy=351, ex=mix(sx+15,xs[i],p), ey=mix(395+i*20,ys[i],p); let d=`M${sx} ${sy} C${sx} ${395+i*20},${ex-70} ${ey},${ex} ${ey}`; if(i===2 && p>.99)d=`M${sx} ${sy} C${sx} 410,340 294,385 294 L510 294`; out+=path(d,'none',colors[i],5);out+=circle(ex,ey,4,colors[i]);if(t>=starts[i]&&t<ends[i]+1){target=[ex-4,ey];out+=circle(ex,ey,11,'none','stroke="#85bb35" stroke-width="3"');}}
if(t>=19){out+=rect(392,284,54,20,'#d7b78a',8,'stroke="#8d7355"');['#ef8b27','#ef8b27','#795032','#bba34a'].forEach((c,i)=>out+=rect(400+i*11,284,5,20,c));out+=text(419,277,'330 Ω',15);}
if(t>=14&&t<17){let a=ease((t-14)/.3)*(1-ease((t-16.5)/.5));out+=group(circle(195,195,40,'url(#glow)')+circle(195,195,8,'#fff')+path('M195 72 L228 130 H162 Z','#ffd54b','#303030',3)+path('M195 90 V110','none','#303030',5)+circle(195,120,3,'#303030'),'','opacity="'+a+'"');}
if(t>=25){for(let j=0;j<5;j++){let p=((t-25)*.65+j*.2)%1;let x,y;if(p<.43){x=510-125*p/.43;y=294;}else{let u=1-(p-.43)/.57,v=1-u;x=v*v*v*270+3*v*v*u*270+3*v*u*u*340+u*u*u*385;y=v*v*v*351+3*v*v*u*410+3*v*u*u*294+u*u*u*294;}out+=circle(x,y,7,'#e6ff99','opacity=".35"')+circle(x,y,3.5,'#ffffcc');}}
for(let i=0;i<3;i++){let sx=120+i*75;out+=rect(sx-26,319,52,24,'#f8f6f0',5)+text(sx,336,labels[i],14,colors[i]);let yy=ys[i];out+=rect(449,yy-28,57,20,'#f8f6f0',4)+text(477,yy-13,pins[i],12,colors[i]);}
if(t>=29)target=[350,195];
out+=group(glove,`translate(${target[0]} ${target[1]}) scale(.7)`);
if(t>=19&&t<25){let z=ease((t-19)/.7)*(1-ease((t-24)/.7));out+=group(rect(250,105,250,120,'#fffdf5',14,'stroke="#b9aa90" stroke-width="2"')+path('M270 160 H480','none','#777',4)+rect(305,140,140,40,'#d7b78a',15)+['#ef8b27','#ef8b27','#795032','#bba34a'].map((c,i)=>rect(320+i*32,140,12,40,c)).join('')+text(375,205,'330 Ω',24),'','opacity="'+z+'"');}
return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="540" viewBox="0 0 720 540"><defs><linearGradient id="wood" x2="1" y2="1"><stop stop-color="#edcda0"/><stop offset="1" stop-color="#b48350"/></linearGradient><linearGradient id="pcb" x2="1" y2="1"><stop stop-color="#35414b"/><stop offset="1" stop-color="#111820"/></linearGradient><linearGradient id="metal"><stop stop-color="#8996a3"/><stop offset=".5" stop-color="#eef1f3"/><stop offset="1" stop-color="#a1acb7"/></linearGradient><radialGradient id="glow"><stop stop-color="#ffebac"/><stop offset=".3" stop-color="#ff3434"/><stop offset="1" stop-color="#ff3030" stop-opacity="0"/></radialGradient></defs>${out}</svg>`;
}
module.exports={scene};
