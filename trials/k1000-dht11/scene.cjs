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
const sc=1.35, bx=570, by=265+bob;
let board=path(`M-72 -130 Q0 ${-136+bend} 72 -130 Q${78+bend} 0 72 130 Q0 136 -72 130 Q${-78+bend} 0 -72 -130Z`,'url(#pcb)','#101820',3);
for(let i=0;i<9;i++){let y=-114+i*27;for(let x of [-60,60])board+=circle(x+dx(y),y,8,'#e3bd75')+circle(x+dx(y),y,4,'#14202a');}
for(let i=0;i<6;i++){let y=-85+i*26;board+=group(path(`M-49 ${y} h9 l8 8 h8 M49 ${y} h-9 l-8 8 h-8`,'none','#607b70',1.2),`translate(${dx(y)} 0)`);}
board+=group(rect(-33,-12,66,24,'#d75b48',3)+path('M-26 -6 h10 v12 h10 v-12 h10 v12 h10 v-12 h10','none','#f8dca4',2.5),`translate(${dx(-112)} -112)`);
for(let i=0;i<9;i++)for(let x of [-49,43])board+=rect(x+dx(-54+i*10),-54+i*10,6,4,'#aeb8bf',1);
board+=group(rect(-43,-45,86,94,'#080f17',6,'stroke="#71808b"')+rect(-36,-37,72,65,'#182632',5),`translate(${dx(-15)} -15)`);
let blink=1-.94*Math.max(...[2.1,6.8,11.4,17.2,23.7,28.1,34.4].map(a=>bump(a,.10))), gaze=-3, gy=5*bump(7,2)+4*bump(12,2)-5*bump(14.8,.6);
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
const colors=['#34383e','#ed4545','#39a76a'];
let sensor=rect(95,150,160,190,'#168ac5',12,'stroke="#125a85" stroke-width="3"');
for(let r=0;r<6;r++)for(let c=0;c<5;c++)sensor+=rect(110+c*28,165+r*23,17,13,'#174b67',3);
sensor+=text(175,322,'DHT11',20,'#ffffff');out+=sensor;
const sy=[325,350,375], py=[411,375,266], names=['GND','3.3V','DATA'], pn=['GND','3.3V','GPIO4'];
function wire(i,p){let x=120+i*55, lane=445-i*35, end=mix(x+25,489,p);return [[x,340],[x,lane],[mix(x+20,440-i*20,p),lane],[mix(x+20,440-i*20,p),mix(lane,py[i],p)],[end,mix(lane,py[i],p)]];}
function pulse(pts,tt){let lens=pts.slice(1).map((q,i)=>Math.hypot(q[0]-pts[i][0],q[1]-pts[i][1])),sum=lens.reduce((a,b)=>a+b,0);for(let j=0;j<4;j++){let d=((tt*.7+j/4)%1)*sum,k=0;while(k<lens.length-1&&d>lens[k])d-=lens[k++];let u=d/(lens[k]||1);out+=circle(mix(pts[k][0],pts[k+1][0],u),mix(pts[k][1],pts[k+1][1],u),5,'#fff9a0');}}
for(let i=0;i<3;i++){let p=ease((t-2-i*2.6)/2.3),pts=wire(i,p);out+=path('M'+pts.map(q=>q.join(' ')).join(' L'),'none',colors[i],5);out+=text(120+i*55,357,names[i],12,colors[i]);out+=circle(489,py[i],8,colors[i],'stroke="#fff" stroke-width="2"')+rect(501,py[i]-10,60,20,'#f8f6f0',4)+text(531,py[i]+4,pn[i],12,colors[i]);if(i===2&&t>21)pulse(pts,t-21);}
if(t>=10&&t<22){let hot=t<16, a=ease((t-10)/.5)*(1-ease((t-21.5)/.5));let y=80+3*Math.sin(t*5);let v=hot?ease((t-10)/3):ease((t-16)/3);let face=rect(35,25,390,110,'#fffdf5',14,'stroke="#d9d4c8"');if(hot){face+=rect(74,39,23,65,'#fff',12,'stroke="#b94338" stroke-width="3"')+rect(81,99-48*v,9,48*v,'#ef5945',4)+circle(85,104,17,'#ef5945')+circle(81,102,2,'#242a30')+circle(90,102,2,'#242a30')+path('M81 110 Q85 114 90 110','none','#242a30',2)+text(180,88,Math.round(18+10*v)+' °C',30,'#b94338');for(let j=0;j<3;j++)face+=path(`M${112+j*12} ${52+(t*22+j*11)%40} q-8 12 0 15 q8 -3 0 -15`,'#53bde7');}else{face+=group(path('M0 -37 C-8 -20 -34 4 -29 20 C-20 45 20 45 29 20 C34 4 8 -20 0 -37Z','#52bde9','#2583b2',2)+circle(-10,10,3,'#16354a')+circle(10,10,3,'#16354a')+path('M-9 20 Q0 30 9 20','none','#16354a',2),`translate(88 ${y}) scale(${.65+.35*v})`)+text(185,88,Math.round(40+25*v)+' %',30,'#2583b2');}out+=group(face,'',`opacity="${a}"`);}
if(t>=26){let pts=[[489,230],[420,230],[420,110],[340,110]];out+=path('M'+pts.map(q=>q.join(' ')).join(' L'),'none','#a16bd5',5)+circle(489,230,8,'#a16bd5')+rect(500,220,60,20,'#f8f6f0',4)+text(530,234,'GPIO3',12,'#8051b0');out+=rect(280,85,60,50,'#344550',6)+rect(289,94,42,30,'#a8e8ad',3);pulse(pts,t-26);}
if(t>=31){for(let j=0;j<4;j++){let r=15+((t-31)*65+j*22)%100;out+=path(`M${570-r*.7} ${112-r*.7} A${r} ${r} 0 0 1 ${570+r*.7} ${112-r*.7}`,'none','#29a8d7',4,`opacity="${1-r/120}"`);}out+=rect(290,35,110,65,'#344550',6)+rect(298,43,94,48,'#d7f3ff',3)+text(345,62,'28 °C',15)+text(345,82,'65 %',15)+path('M280 103 H410 L400 110 H290Z','#8996a3');}
let target=t<10?[260,210]:t<22?[260,90]:t<26?[440,300]:t<31?[350,110]:[405,55];out+=group(glove,`translate(${target[0]} ${target[1]}) scale(.65)`);
return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="540" viewBox="0 0 720 540"><defs><linearGradient id="wood" x2="1" y2="1"><stop stop-color="#edcda0"/><stop offset="1" stop-color="#b48350"/></linearGradient><linearGradient id="pcb" x2="1" y2="1"><stop stop-color="#35414b"/><stop offset="1" stop-color="#111820"/></linearGradient><linearGradient id="metal"><stop stop-color="#8996a3"/><stop offset=".5" stop-color="#eef1f3"/><stop offset="1" stop-color="#a1acb7"/></linearGradient><radialGradient id="glow"><stop stop-color="#ffebac"/><stop offset=".3" stop-color="#ff3434"/><stop offset="1" stop-color="#ff3030" stop-opacity="0"/></radialGradient></defs>${out}</svg>`;
}
module.exports={scene};
