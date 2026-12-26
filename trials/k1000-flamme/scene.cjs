const clamp=x=>Math.max(0,Math.min(1,x)); const ease=x=>{x=clamp(x);return x*x*(3-2*x)}; const mix=(a,b,p)=>a+(b-a)*p;
function rainbow(h){const a=h/60,k=n=>(n+a)%6,f=n=>Math.round(255*(1-.85*Math.max(0,Math.min(k(n),4-k(n),1))));return `rgb(${f(5)},${f(3)},${f(1)})`;}
function scene(t){
const rect=(x,y,w,h,fill,r=0,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const circle=(x,y,r,fill,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const path=(d,fill,stroke='none',sw=1,extra='')=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const group=(s,transform='',extra='')=>`<g transform="${transform}" ${extra}>${s}</g>`;
let out=rect(0,0,720,540,'#f8f6f0');
const phase=t<28?-1:4;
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
const active=t>=21&&t<28, fire=t>=16&&t<28;
function pulse(pts,tt){let lens=pts.slice(1).map((q,i)=>Math.hypot(q[0]-pts[i][0],q[1]-pts[i][1])),sum=lens.reduce((a,b)=>a+b,0);for(let j=0;j<4;j++){let d=((tt*.8+j/4)%1)*sum,k=0;while(k<lens.length-1&&d>lens[k])d-=lens[k++];let u=d/(lens[k]||1);out+=circle(mix(pts[k][0],pts[k+1][0],u),mix(pts[k][1],pts[k+1][1],u),4,'#fff3a0');}}
// Sensor and buzzer modules, with separate wiring corridors.
out+=rect(120,115,125,94,'#237aa4',7,'stroke="#18475e" stroke-width="3"')+rect(135,133,37,48,'#18232b',4)+circle(135,157,12,'#25333e')+rect(185,135,37,24,'#18232b',3)+circle(211,180,9,'#2761bb')+path('M205 180 h12 M211 174 v12','none','#eee',2)+text(181,104,'KY-026',16);
out+=rect(120,337,125,88,'#237aa4',7,'stroke="#18475e" stroke-width="3"')+circle(166,381,34,'#202830','stroke="#0c1217" stroke-width="3"')+circle(166,381,7,'#090d10')+text(182,452,'Buzzer',17);
const pins=[{y:102,n:'GND',c:colors[0]},{y:48,n:'3V3',c:colors[1]},{y:-6,n:'GPIO4',c:colors[2]},{y:-33,n:'GPIO3',c:'#9864cf'}];
const px=y=>bx+sc*(-60+dx(y)), yy=y=>by+sc*y;
for(const p of pins){out+=circle(px(p.y),yy(p.y),8,p.c,'stroke="#fff" stroke-width="2"')+rect(505,yy(p.y)-10,58,20,'#f8f6f0',4)+text(534,yy(p.y)+4,p.n,12,p.c);}
function cable(sx,sy,lane,pin,start,c,flow,reverse=false){let p=ease((t-start)/1.8), ex=px(pin),ey=yy(pin), x=mix(sx+25,lane,p), y=mix(sy,ey,p);let pts=[[sx,sy],[x,sy],[x,y],[mix(x,ex,p),y]];out+=path('M'+pts.map(q=>q.join(' ')).join(' L'),'none',c,4.5);if(flow&&p>.99)pulse(reverse?pts.slice().reverse():pts,t);}
for(let i=0;i<3;i++){let y=140+i*24;out+=circle(245,y,4,colors[i]);cable(245,y,310+i*30,[102,48,-6][i],4+i*2,colors[i],i===2&&t>=20&&t<28);}
for(let i=0;i<3;i++){let y=355+i*24,c=i===2?'#9864cf':colors[i];out+=circle(245,y,4,c);cable(245,y,400+i*23,[102,48,-33][i],10+i*2,c,i===2&&active,true);}
if(fire){let a=ease((t-16)/.5),f=3*Math.sin(t*9);out+=group(path(`M0 42 C-32 29 -30 5 -12 -13 Q-15 8 -4 5 Q15 -15 ${f} -47 C34 -12 40 23 14 42Z`,'#f36a30')+path('M0 38 Q-18 25 0 2 Q20 25 8 38Z','#ffd35a'), 'translate(57 160)',`opacity="${a}"`);for(let i=0;i<3;i++){let x=83+((t*35+i*14)%37);out+=path(`M${x} ${145+i*12} h9`,'none','#ed8b48',2);}}
if(active){for(let i=0;i<3;i++){let r=38+((t*55+i*18)%55);out+=path(`M${166-r*.85} ${381-r*.53} A${r} ${r} 0 0 0 ${166-r*.85} ${381+r*.53}`,'none','#e2a53c',3,`opacity="${1-(r-38)/60}"`);}out+=circle(211,180,5,'#ffec70');}
let target=t<4?[250,115]:t<10?[365,185]:t<16?[260,345]:t<20?[110,85]:t<24?[430,210]:t<28?[260,330]:null;if(target)out+=group(glove,`translate(${target[0]} ${target[1]}) scale(.85)`);
return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="540" viewBox="0 0 720 540"><defs><linearGradient id="wood" x2="1" y2="1"><stop stop-color="#edcda0"/><stop offset="1" stop-color="#b48350"/></linearGradient><linearGradient id="pcb" x2="1" y2="1"><stop stop-color="#35414b"/><stop offset="1" stop-color="#111820"/></linearGradient><linearGradient id="metal"><stop stop-color="#8996a3"/><stop offset=".5" stop-color="#eef1f3"/><stop offset="1" stop-color="#a1acb7"/></linearGradient><radialGradient id="glow"><stop stop-color="#ffebac"/><stop offset=".3" stop-color="#ff3434"/><stop offset="1" stop-color="#ff3030" stop-opacity="0"/></radialGradient></defs>${out}</svg>`;
}
module.exports={scene};
