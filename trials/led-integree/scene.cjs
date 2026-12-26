const clamp=x=>Math.max(0,Math.min(1,x)); const ease=x=>{x=clamp(x);return x*x*(3-2*x)}; const mix=(a,b,p)=>a+(b-a)*p;
function rainbow(h){const a=h/60,k=n=>(n+a)%6,f=n=>Math.round(255*(1-.85*Math.max(0,Math.min(k(n),4-k(n),1))));return `rgb(${f(5)},${f(3)},${f(1)})`;}
function scene(t){
const rect=(x,y,w,h,fill,r=0,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const circle=(x,y,r,fill,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const path=(d,fill,stroke='none',sw=1,extra='')=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const group=(s,transform='',extra='')=>`<g transform="${transform}" ${extra}>${s}</g>`;
let out=rect(0,0,720,540,'#f8f6f0');
const phase=t<29?-1:4;
const bump=(a,b)=>Math.exp(-Math.pow((t-a)/b,2)); const bend=2*bump(5,1.3)-3*bump(14.8,.65)+2*bump(20,1.4)+3*bump(31,.8), bob=0, dx=y=>bend*(1-(y/130)**2);
const sc=1.25, bx=603, by=265+bob;
let board=path(`M-72 -130 Q0 ${-136+bend} 72 -130 Q${78+bend} 0 72 130 Q0 136 -72 130 Q${-78+bend} 0 -72 -130Z`,'url(#pcb)','#101820',3);
for(let i=0;i<9;i++){let y=-114+i*27;for(let x of [-60,60])board+=circle(x+dx(y),y,8,'#e3bd75')+circle(x+dx(y),y,4,'#14202a');}
for(let i=0;i<6;i++){let y=-85+i*26;board+=group(path(`M-49 ${y} h9 l8 8 h8 M49 ${y} h-9 l-8 8 h-8`,'none','#607b70',1.2),`translate(${dx(y)} 0)`);}
board+=group(rect(-33,-12,66,24,'#d75b48',3)+path('M-26 -6 h10 v12 h10 v-12 h10 v12 h10 v-12 h10','none','#f8dca4',2.5),`translate(${dx(-112)} -112)`);
for(let i=0;i<9;i++)for(let x of [-49,43])board+=rect(x+dx(-54+i*10),-54+i*10,6,4,'#aeb8bf',1);
board+=group(rect(-43,-45,86,94,'#080f17',6,'stroke="#71808b"')+rect(-36,-37,72,65,'#182632',5),`translate(${dx(-15)} -15)`);
let blink=1-.94*Math.max(...[2.1,6.8,11.4,17.2,23.7,28.1,34.4].map(a=>bump(a,.10))), gaze=-3, gy=5*bump(7,2)+4*bump(12,2)-5*bump(14.8,.6);
board+=group(rect(-30,-20*blink,24,40*blink,'#c5ff9b',Math.min(9,20*blink))+rect(5,-23*blink*(t>24&&t<24.6?.12:1),24,46*blink*(t>24&&t<24.6?.12:1),'#c5ff9b',Math.min(9,23*blink)),`translate(${dx(-15)+gaze} ${-15+gy})`);
board+=group(phase===4?path('M-10 28 Q0 40 10 28','none','#c5ff9b',3):`<ellipse cx="0" cy="29" rx="${5+2*Math.sin(t*11)}" ry="${1.5+3*Math.abs(Math.sin(t*14)*Math.sin(t*5))}" fill="#c5ff9b"/>`,`translate(${dx(-15)} -15)`);
for(let x of [-27,27])board+=rect(x-12+dx(63),51,24,24,'url(#metal)',3)+circle(x+dx(63),63,7,'#202a33');board+=circle(dx(63),63,4,'#243d65');board+=rect(-29+dx(111),94,58,38,'url(#metal)',5)+rect(-23+dx(111),120,46,9,'#111820',4);
const targets=[[47,-15],[71,0],[37,-112],[33,112]];
const local=phase>=0&&phase<4?t-(3+4*phase):0;
const arrive=ease(local/.55), alpha=arrive*(.65+.35*Math.sin(t*4)**2);
const ring=(x,y,w,h,r)=>rect(x,y,w,h,'none',r,`stroke="#a3e635" stroke-width="3" opacity="${alpha}"`);
if(phase===0)board+=ring(-47+dx(-15),-64,94,102,9);
if(phase===1){for(let x of [-60,60])for(let i=0;i<9;i++){let y=-114+i*27;board+=circle(x+dx(y),y,10.5,'none',`stroke="#a3e635" stroke-width="2.5" opacity="${alpha}"`);}}
if(phase===2)board+=ring(-37+dx(-112),-128,74,32,5);
if(phase===3)board+=ring(-33+dx(111),90,66,46,7);
if(t>=22&&Math.floor((t-22)*2)%2===0)board+=circle(dx(63),63,24,'#369cff','opacity=".22"')+circle(dx(63),63,13,'#369cff','opacity=".5"')+circle(dx(63),63,5,'#c6f5ff');
out+=group(board,`translate(${bx} ${by}) scale(${sc})`);
const glove=path('M57 12 L70 12 Q76 25 68 42 L54 40Z','#d9dde1','#20252c',2.5)+path('M60 13 Q53 0 42 -2 L10 -8 Q-1 -9 -2 -1 Q-2 5 9 8 L30 13 Q18 14 20 24 Q21 30 30 31 Q25 40 35 44 Q43 49 51 42 Q60 44 64 34 L68 23Z','#fffdf5','#20252c',2.8)+path('M31 13 Q41 14 44 20 M30 31 Q37 32 43 29 M35 43 Q42 43 47 37 M48 5 l5 10 M54 5 l5 10 M60 9 l4 8','none','#20252c',2);


const txt=(x,y,v,size=15,color='#dce8f1')=>`<text x="${x}" y="${y}" font-family="DejaVu Sans Mono" font-size="${size}" fill="${color}" xml:space="preserve">${v}</text>`;
const p=ease((t-4)/3), end=mix(455,603,p), ey=mix(485,430,p);out+=path(`M218 390 V485 H${end} V${ey}`,'none','#303c49',7)+rect(end-10,ey-5,20,17,'#82909a',3);
if(t>=19&&t<22)for(let j=0;j<5;j++){let d=((t-19)*.8+j/5)%1*535;out+=circle(d<95?218:d<480?218+d-95:603,d<95?390+d:d<480?485:485-(d-480),4,'#72dfff');}
out+=rect(15,35,464,350,'#34414e',13)+rect(26,46,442,326,'#14212e',7)+rect(200,385,36,32,'#77838d',4)+rect(151,414,134,10,'#34414e',5)+rect(35,55,424,32,'#263746',4)+txt(45,76,'code.py')+rect(371,59,80,24,t>=18.5&&t<19.3?'#a1ca74':'#438b61',5)+txt(387,76,'▶ Run');
const lines=['import board','import digitalio','import time','','led = digitalio.DigitalInOut(board.IO8)','led.direction = digitalio.Direction.OUTPUT','','while True:','    led.value = False','    time.sleep(0.5)','    led.value = True','    time.sleep(0.5)'];
for(let i=0;i<lines.length;i++){let y=110+i*21,n=Math.floor(Math.max(0,t-7-i*.78)*45);if(t>=22&&i===(Math.floor((t-22)*2)%2===0?8:10))out+=rect(36,y-15,421,20,'#355b50',3);out+=txt(40,y,lines[i].slice(0,n),15,i<3||i===7?'#b8a5ff':'#e0eaf0');}
let target=t<4?[603,344]:t<8?[470,476]:t<17?[458,160]:t<20?[413,72]:[603,344];out+=group(glove,`translate(${target[0]} ${target[1]}) rotate(${t>=17&&t<20?90:0}) scale(.65)`);
return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="540" viewBox="0 0 720 540"><defs><linearGradient id="wood" x2="1" y2="1"><stop stop-color="#edcda0"/><stop offset="1" stop-color="#b48350"/></linearGradient><linearGradient id="pcb" x2="1" y2="1"><stop stop-color="#35414b"/><stop offset="1" stop-color="#111820"/></linearGradient><linearGradient id="metal"><stop stop-color="#8996a3"/><stop offset=".5" stop-color="#eef1f3"/><stop offset="1" stop-color="#a1acb7"/></linearGradient><radialGradient id="glow"><stop stop-color="#ffebac"/><stop offset=".3" stop-color="#ff3434"/><stop offset="1" stop-color="#ff3030" stop-opacity="0"/></radialGradient></defs>${out}</svg>`;
}
module.exports={scene};
