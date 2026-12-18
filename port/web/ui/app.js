'use strict';
const $=q=>document.querySelector(q),el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
const bin=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),clamp=(v,a,b)=>v<a?a:v>b?b:v,mod=(a,n)=>((a%n)+n)%n;
const bild=s=>new Promise(r=>{const i=new Image;i.onload=()=>r(i);i.src='data:image/png;base64,'+s});
let E,F={},FELD=[],tiles,arrows,B={},W=1200,H=752,SK=1,DPR=1;
const G={name:tr('Gaia Eins'),tempo:3,werk:0,item:0,hoch:1,biom:4,ereig:2,richt:2,ueber:0,an:{ereig:1,ozean:1,biome:1,leben:1,ziv:1},marken:[],blatt:null,start:{t:0,m:0,j:0},platz:null,laeuft:0,titel:1,stumm:0};
const V={x:64,y:32,z:9.375,vx:0,vy:0,globus:0,ziel:0};
const RO={},RS={};

/* ===== Simulation ===== */
async function laden(){
 [tiles,arrows]=await Promise.all([bild(DATA.tiles),bild(DATA.arrows)]);
 await Promise.all(Object.entries(DATA.img).map(async([k,v])=>{B[k]=await bild(v.d)}));
 const {instance}=await WebAssembly.instantiate(bin(DATA.wasm),{js:{msg:meldung,res:(t,i)=>RO[t+'/'+i]||0,ressize:(t,i)=>RS[t+'/'+i]||0,sin:Math.sin,pow:Math.pow}});
 E=instance.exports;
 const buf=E.memory.buffer,u8=new Uint8Array(buf),dv=new DataView(buf);
 let o=0;
 for(const k in DATA.res){const b=bin(DATA.res[k]);u8.set(b,E.heap()+o);RO[k]=o;RS[k]=b.length;o+=b.length}
 const f=E.fields(),n=E.field_count();
 for(let i=0;i<n;i++){
  const a=f+i*16;let p=dv.getUint32(a,true),s='';
  while(u8[p])s+=String.fromCharCode(u8[p++]);
  const w=dv.getUint8(a+8),art=String.fromCharCode(dv.getUint8(a+9)),c=dv.getUint16(a+10,true),pos=dv.getUint32(a+12,true)+(art==='T'?E.tables():E.planet());
  F[s]=w===1?new Uint8Array(buf,pos,c):w===4?new Int32Array(buf,pos,c):/^(tileMap|history|rngState)$/.test(s)?new Uint16Array(buf,pos,c):new Int16Array(buf,pos,c);
  FELD.push({n:s,w,c,pos,art});
  if(DATA.tab[s])new Uint8Array(buf,pos,w*c).set(bin(DATA.tab[s]));
 }
 E.init();
}
let stumm=0;
const epocheStart=()=>{G.start={t:F.timeScale[0],m:F.millionYears[0],j:F.years[0]}};
function neuesSpiel(sz,alter,stufe){
 for(let i=0;i<5;i++)F.rngState[i]=1+Math.random()*65534|0;
 G.marken=[];$('#toast').hidden=true;stumm=1;E.new_game(sz,alter,stufe);stumm=0;V.ziel=0;G.laeuft=1;G.platz=null;G.schmutz=1;luftAlt=null;GA.wach=0;GA.z={1:0,2:0,3:0,4:0};epocheStart();
 info(null);zeigeGeschichte(sz===4?alter:null);kachelNeu();hud();musik(LIED.szenario[sz]);
}
let letzteArt=0;
function meldung(k,a,b,c){
 if(stumm)return;
 const laut=EIN.meldungen;
 if(k===5){musik(LIED.geschichte);if(a===13005)GA.wach=0;zeigeGeschichte(a===13000?{0:1,42:'mars',48:'venus'}[b]:{13005:'leben',13001:2,13002:3,13003:4,13006:'ende',13004:'auszug'}[a]??null)}
 else if(k===4){const t=TX.alarm[a];if(t){musik(LIED.alarm);toast('<span class="gelb">'+t[0]+'</span><br>'+t[1],5000)}}
 else if(k===8)epocheStart();
 else if(k===9)gaiaLaune(a,b);
 else if(k===12){if(laut)toast(`<span class="rot">${TX.krieg[a][b]}</span>`,4000)}
 else if(k===7){if(laut&&DATA.hinweise[a])toast(DATA.hinweise[a],3500)}
 else if(k===3){if(laut){musik(LIED.technik,1);toast('<span class="gelb">'+tr('Die Technik macht Fortschritte:')+'</span> '+TX.technik[a>>2||a],4000)}}
 else if(k===2){if(laut){const t=performance.now();if(t-letzteArt>1500)musik(LIED.klasse,1);letzteArt=t;toast((b?tr('Vernunftbegabt geworden: '):tr('Neu entstanden: '))+'<span class="gelb">'+TX.klassen[a]+'</span>',3000)}}
 else if(k===13&&a<13){
  G.marken=G.marken.filter(m=>m.t!==a);G.marken.unshift({t:a,x:b,y:c,bis:performance.now()+12000});G.marken.length=Math.min(5,G.marken.length);marken();
  if(EIN.springen&&!P.size&&performance.now()-(G.sprung||0)>3000){G.sprung=performance.now();hin(b,c)}
 }
}

/* ===== Karte zeichnen ===== */
const leinwand=(w,h,o)=>{const k=document.createElement('canvas');k.width=w;k.height=h;return[k,k.getContext('2d',o)]};
const[Z,zx]=leinwand(2048,1024,{willReadFrequently:true});
const idx=new Int16Array(8192).fill(-1);
/* Auswahl der Kachel wie im Editierfenster des Originals */
function kachel(x,y){
 const i=x*64+y,t=F.tileMap[i],h=t>>8&63,b=t>>5&7,e=F.eventMap[(x>>1)*32+(y>>1)],tick=F.simTick[0],an=G.an;
 if(an.ereig&&e){
  const a=e>>4,q=(y&1)*2+(x&1);
  if(a===15)return(e&3)*4+q+0x140;
  if(a===1||a===14)return((-tick-1)&3)*4+q+0xa0;
  if(a===13)return(e&3)*4+q+0x90;
  return((e-1)&3)*4+q+(e&0xf0)+0x90;
 }
 if(an.ziv&&h){
  if(h&32)return(h&7)+0x72;
  if(!(h&3)){if(t&0x8000)return(h>>2)+0x5f;if(h<5)return F.sapientIcon[0]||0x44}
  return h+0x40;
 }
 const l=F.lifeMap[i];
 if(an.leben&&l)return an.biome&&b===1?0x31:l+0x160;
 if(an.biome&&b)return(F.timeScale[0]===5?0x78:0x30)+b;
 if(an.ozean&&t&0x8000){const d=F.seaLevel[0]-(t&31);return d<3?0x42:d<6?0x41:0x40}
 return t&31;
}
/* Die ganze Karte liegt als Pixel im Speicher; neu gesetzt werden nur Klimazellen (2x2 Kacheln), in denen sich etwas geändert hat */
const KLIMA=[];let KP,PP,BILD,PIXEL;const ueberAlt=new Int16Array(2048).fill(-1);
function pixelHolen(){
 const hol=b=>{const[k,x]=leinwand(b.width,b.height,{willReadFrequently:true});x.drawImage(b,0,0);return new Uint32Array(x.getImageData(0,0,b.width,b.height).data.buffer)};
 KP=hol(tiles);
 /* Klimafarben: Mittelwert der gerasterten Originalkachel, sonst flimmert es auf der Kugel */
 for(let k=1;k<8;k++){let r=0,g=0,b=0;for(let i=0;i<256;i++){const f=KP[16*512+k*16+(i>>4)*512+(i&15)];r+=f&255;g+=f>>8&255;b+=f>>16&255}KLIMA[k]=[r>>8,g>>8,b>>8]}
PP=hol(arrows);BILD=zx.createImageData(2048,1024);PIXEL=new Uint32Array(BILD.data.buffer);
}
function zelle(cx,cy,o,u){
 for(let q=0;q<4;q++){
  const x=cx*2+(q&1),y=cy*2+(q>>1),k=idx[x*64+y];let a=(k>>5)*16*512+(k&31)*16,z=y*16*2048+x*16;
  for(let i=0;i<16;i++,a+=512,z+=2048)for(let p=0;p<16;p++)PIXEL[z+p]=KP[a+p];
 }
 if(o<1)return;
 const z0=cy*32*2048+cx*32;
 if(u===4||u===6||u===7){                                  /* Farbfläche, 75 % deckend */
  const[r,g,b]=KLIMA[o].map(v=>v*192);
  for(let y=0;y<32;y++)for(let x=0,z=z0+y*2048;x<32;x++,z++){const p=PIXEL[z];
   PIXEL[z]=0xff000000|(b+(p>>>16&255)*64>>8)<<16|(g+(p>>>8&255)*64>>8)<<8|(r+(p&255)*64>>8)}
 }else for(let y=0;y<16;y++)for(let x=0;x<16;x++){const f=PP[y*384+(o-1)*16+x];if(f>>>24)PIXEL[z0+(y+8)*2048+x+8]=f}
}
function kachelNeu(){
 const u=G.ueber,A={2:F.magmaMap,4:F.seaTemp,5:F.seaCurrent,6:F.airTemp,7:F.rainMap,8:F.windMap}[u],neu=[];
 for(let cx=0;cx<64;cx++)for(let cy=0;cy<32;cy++){
  let n=0;for(let q=0;q<4;q++){const x=cx*2+(q&1),y=cy*2+(q>>1),k=kachel(x,y),i=x*64+y;if(idx[i]!==k){idx[i]=k;n=1}}
  let o=0;const c=cx*32+cy;
  if(u){const v=A[c];o=u===4||u===6||u===7?(u===4&&!(F.tileMap[cx*128+cy*2]&0x8000)?0:v>>5):(d=>d?(u===8?0:u===5?8:16)+d:0)(u===2?(v&0xf0?(v&7)+1:0):v)}
  o+=u*64;if(ueberAlt[c]!==o){ueberAlt[c]=o;n=1}
  if(n){zelle(cx,cy,o&63,u);neu.push(c)}
 }
 if(neu.length>250)zx.putImageData(BILD,0,0);else for(const c of neu)zx.putImageData(BILD,0,0,(c>>5)*32,(c&31)*32,32,32);
}
const c=$('#c'),cx=c.getContext('2d');
const sterne=[];for(let i=0;i<260;i++)sterne.push([Math.random(),Math.random(),['#fff','#fff','#c0c0c0','#808080','#ff0','#0ff'][Math.random()*6|0]]);
const zmin=()=>W/128;
function zeichnen(){
 const s=SK*DPR;
 cx.setTransform(1,0,0,1,0,0);cx.fillStyle='#000';cx.fillRect(0,0,c.width,c.height);
 for(const[a,b,f]of sterne){cx.fillStyle=f;cx.fillRect(a*c.width|0,b*c.height|0,Math.ceil(s),Math.ceil(s))}
 if(V.globus<1){
  cx.globalAlpha=1-V.globus;cx.setTransform(s,0,0,s,0,0);
  const z=V.z*(1-.25*V.globus),w=128*z,h=64*z;
  cx.imageSmoothingEnabled=z*s<30;cx.imageSmoothingQuality='high';
  let x0=W/2-mod(V.x,128)*z;const y0=H/2-V.y*z;
  while(x0>0)x0-=w;
  for(let x=x0;x<W;x+=w)cx.drawImage(Z,x,y0,w+.4,h);
  cx.globalAlpha=1;
 }
 if(V.globus>0)globus(s);
 if(KERN.offen||KERN.auf)kernZeichnen(s,G.dt);
 ortsnamen(s);
 if(zeig&&zeig.lupe&&V.globus<.5)lupe(s);
}
/* Kugel: für jeden Bildpunkt stehen Zeile, Längenversatz und Licht einmal fest; Drehen ist nur ein Versatz */
let kugel=null;
const radius=()=>Math.min(318,H/2-58);
function globus(s){
 const R=Math.round(radius()*s),q=Math.max(1,Math.round(R/300)),r=R/q|0;
 if(!kugel||kugel.r!==r){
  const d=2*r,ty=new Int32Array(d*d).fill(-1),tx=new Int16Array(d*d),li=new Uint8Array(d*d);
  for(let y=0;y<d;y++)for(let x=0;x<d;x++){
   const u=(x-r+.5)/r,v=(y-r+.5)/r,m=u*u+v*v;if(m>=1)continue;
   const w=Math.sqrt(1-m),i=y*d+x;
   ty[i]=clamp((Math.asin(v)/Math.PI+.5)*1024|0,0,1023)*2048;
   tx[i]=Math.round(Math.atan2(u,w)/Math.PI*1024);
   li[i]=clamp(70+260*(w*.62-u*.62-v*.2),38,255);
  }
  const[k,x]=leinwand(d,d);kugel={r,d,ty,tx,li,k,x,b:new ImageData(d,d)};
 }
 const{ty,tx,li}=kugel,o=new Uint32Array(kugel.b.data.buffer),m=mod(V.x,128)*16|0;
 for(let i=0;i<o.length;i++){
  const a=ty[i];if(a<0)continue;
  const p=PIXEL[a+((tx[i]+m)&2047)],l=li[i];
  o[i]=0xff000000|((p>>16&255)*l>>8)<<16|((p>>8&255)*l>>8)<<8|((p&255)*l>>8);
 }
 kugel.x.putImageData(kugel.b,0,0);
 cx.setTransform(1,0,0,1,0,0);cx.globalAlpha=V.globus;cx.imageSmoothingEnabled=true;
 const D=2*R*(.8+.2*V.globus);cx.drawImage(kugel.k,c.width/2-D/2,c.height/2-D/2,D,D);cx.globalAlpha=1;
}
/* Höhe an der Stelle, über Finger oder Lupe */
const stufe=()=>F.scenario[0]===9?900:500;                       /* Meter je Höhenstufe; Temperaturversatz: Mars -50, Venus +200 */
const waerme=v=>Math.trunc((v-70)/4)+(F.scenario[0]===9?-50:F.scenario[0]===10?200:0);
function hoehe(t,x,y){
 const m=F.tileMap[t.x*64+t.y],h=((m&31)-F.seaLevel[0])*stufe(),a=(m&0x8000?tr('Tiefe')+' '+zahl(-h):tr('Höhe')+' '+zahl(h))+' m';
 cx.font='21px Gaia';cx.textAlign='center';cx.lineWidth=6;cx.lineJoin='round';cx.strokeStyle='#000';cx.strokeText(a,x,y);cx.fillStyle='#ff0';cx.fillText(a,x,y);
}
function lupe(s){
 const{x,y,t}=zeig,land=G.werk===5,r=92;
 if(land&&V.z>20){                                         /* nah dran: der Pinselkreis liegt direkt auf der Karte, eine Lupe würde verkleinern */
  const q=feld(t),mx=q.x+V.z/2,my=q.y+V.z/2,R=3.2*V.z;cx.save();cx.setTransform(s,0,0,s,0,0);
  for(const[b,f]of[[5,'#000'],[2,'#ff0']]){cx.lineWidth=b;cx.strokeStyle=f;cx.beginPath();cx.arc(mx,my,R,0,7);cx.stroke()}
  hoehe(t,mx,my-R-12<90?my+R+28:my-R-12);cx.restore();return;
 }
 const z=land?28:Math.max(46,V.z*1.6),lx=clamp(x,r+8,W-r-8),ly=y>r*2+70?y-r-58:y+r+58;
 cx.save();cx.setTransform(s,0,0,s,0,0);
 cx.beginPath();cx.arc(lx,ly,r,0,7);cx.fillStyle='#000';cx.fill();cx.clip();cx.imageSmoothingEnabled=false;
 const w=128*z;let x0=lx-(t.x+.5)*z;while(x0>lx-r)x0-=w;
 for(let a=x0;a<lx+r;a+=w)cx.drawImage(Z,a,ly-(t.y+.5)*z,w,64*z);
 const k=vorschau();
 if(k>=0){cx.globalAlpha=.85;cx.drawImage(tiles,(k&31)*16,(k>>5)*16,16,16,lx-z/2,ly-z/2,z,z);cx.globalAlpha=1}
 /* Land formen streut wie im Original um bis zu drei Kacheln, deshalb ein Kreis statt eines Kästchens */
 for(const[b,f]of[[4,'#000'],[2,'#ff0']]){cx.lineWidth=b;cx.strokeStyle=f;if(G.werk===5){cx.beginPath();cx.arc(lx,ly,3*z,0,7);cx.stroke()}else cx.strokeRect(lx-z/2,ly-z/2,z,z)}
 cx.restore();cx.setTransform(s,0,0,s,0,0);
 cx.beginPath();cx.arc(lx,ly,r,0,7);cx.lineWidth=6;cx.strokeStyle='#808080';cx.stroke();cx.lineWidth=2;cx.strokeStyle='#fff';cx.stroke();
 if(V.z>14&&!land){const q=feld(t);cx.strokeStyle='#ff0';cx.strokeRect(q.x,q.y,V.z,V.z)}
 if(land)hoehe(t,lx,ly-r-12<30?ly+r+28:ly-r-12);
}
const feld=t=>{let x=W/2+(t.x-mod(V.x,128))*V.z;if(x>W)x-=128*V.z;if(x<-V.z)x+=128*V.z;return{x,y:H/2+(t.y-V.y)*V.z}};
const ort=(x,y)=>({x:mod(Math.floor(V.x+(x-W/2)/V.z),128),y:clamp(Math.floor(V.y+(y-H/2)/V.z),0,63),drin:Math.abs((y-H/2)/V.z+V.y-32)<=32});
function halten(){
 V.z=clamp(V.z,zmin(),96);
 const h=H/2/V.z,r=70/V.z;                 /* etwas Himmel über den Polen, damit die Tafeln sie nicht verdecken */
 V.y=h>=32?32:clamp(V.y,h-r,64-h+r);V.x=mod(V.x,128);
}

/* ===== Finger ===== */
const P=new Map;let zeig=null,griff=null,druck=0,tragen=null;
const pos=e=>{const r=$('#g').getBoundingClientRect();return{x:(e.clientX-r.left)/SK,y:(e.clientY-r.top)/SK}};
const malt=()=>G.werk===5||G.werk===8;
c.addEventListener('pointerdown',e=>{
 try{c.setPointerCapture(e.pointerId)}catch(_){}
 P.set(e.pointerId,pos(e));V.vx=V.vy=0;palette(0);
 if(P.size===1){
  const p=pos(e);
  zeig={x:p.x,y:p.y,t:ort(p.x,p.y),zeit:performance.now(),weg:0,fern:V.globus>.5};
  zeig.lupe=G.werk&&G.werk!==9&&!zeig.fern&&zeig.t.drin;
  if(zeig.lupe&&G.werk===7)tragen=aufheben(zeig.t);
  if(zeig.lupe&&malt()){zeig.malt=1;zeig.naechste=performance.now()+110}
  clearTimeout(druck);
  druck=setTimeout(()=>{if(zeig&&zeig.weg<10&&!zeig.fern&&!zeig.malt&&zeig.t.drin){info(zeig.t,zeig.x);zeig.fertig=1;zeig.lupe=0;tragen=null}},520);
 }else{
  clearTimeout(druck);if(zeig){zeig.fertig=1;zeig.lupe=0;zeig.malt=0;tragen=null}
  griff=zwei();
 }
});
/* liegt schon ein Finger auf dem Schirm, gehört der zweite immer zum Zoomen, auch über den Tafeln */
const FINGER=new Map;
document.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch')return;
 FINGER.set(e.pointerId,e);
 if(FINGER.size!==2||G.titel||!$('#blatt').hidden||!$('#hilfe').hidden||!$('#g').contains(e.target)||e.target===c&&P.size===1)return;
 e.stopPropagation();clearTimeout(druck);clearTimeout(HALT.t);palette(0);HALT.zwei=1;
 if(zeig){zeig.fertig=1;zeig.lupe=0;zeig.malt=0;tragen=null}
 for(const[id,f]of FINGER){try{c.setPointerCapture(id)}catch(_){}P.set(id,pos(f))}
 V.vx=V.vy=0;griff=zwei();
},true);
document.addEventListener('pointermove',e=>{if(FINGER.has(e.pointerId))FINGER.set(e.pointerId,e)},true);
for(const t of['pointerup','pointercancel'])document.addEventListener(t,e=>{FINGER.delete(e.pointerId);if(!FINGER.size&&HALT.zwei)setTimeout(()=>HALT.zwei=0,350)},true);
function zwei(){const[a,b]=[...P.values()];return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)||1}}
c.addEventListener('pointermove',e=>{
 if(!P.has(e.pointerId))return;
 const p=pos(e),q=P.get(e.pointerId);P.set(e.pointerId,p);
 if(P.size>=2){
  const n=zwei();zoom(n.d/griff.d,griff.x,griff.y);
  V.x-=(n.x-griff.x)/V.z;V.y-=(n.y-griff.y)/V.z;halten();griff=n;$('#g').classList.add('schiebt');return;
 }
 if(!zeig||zeig.fertig)return;
 const dx=p.x-q.x,dy=p.y-q.y;zeig.weg+=Math.abs(dx)+Math.abs(dy);zeig.x=p.x;zeig.y=p.y;
 if(zeig.lupe){zeig.t=ort(p.x,p.y);return}
 if(zeig.weg>8){
  const z=zeig.fern?9:V.z;V.x-=dx/z;if(!zeig.fern)V.y-=dy/z;
  const n=performance.now(),d=Math.max(4,n-(zeig.zuletzt||n-16));zeig.zuletzt=n;      /* Schwung in Kacheln je ms, geglättet */
  V.vx+=(-dx/z/d-V.vx)*.4;V.vy+=((zeig.fern?0:-dy/z/d)-V.vy)*.4;halten();$('#g').classList.add('schiebt');
 }
});
function los(e){
 if(!P.has(e.pointerId))return;
 P.delete(e.pointerId);clearTimeout(druck);
 if(P.size){griff=P.size>1?zwei():null;return}
 $('#g').classList.remove('schiebt');
 const t=zeig;zeig=null;
 if(!t||performance.now()-(t.zuletzt||0)>70)V.vx=V.vy=0;                                /* stehender Finger: kein Nachrollen */
 else{const m=2/V.z;V.vx=clamp(V.vx,-m,m);V.vy=clamp(V.vy,-m,m)}
 if(t&&e.type==='pointerup'&&!t.fertig){
  if(t.fern){if(t.weg<10){if(KERN.offen){KERN.offen=0;hud()}else ausGlobus(t)}}
  else if(t.lupe){if(!t.malt)anwenden(t.t);else if(performance.now()-t.zeit<110)malen(t.t)}
  else if(t.weg<10){if(t.t.drin)info(t.t,t.x);else info(null)}
 }
 tragen=null;
}
c.addEventListener('pointerup',los);c.addEventListener('pointercancel',los);
c.addEventListener('wheel',e=>{e.preventDefault();const p=pos(e);zoom(Math.exp(-e.deltaY*.0015),p.x,p.y)},{passive:false});
function zoom(f,x,y){
 if(V.ziel){if(f>1.02)V.ziel=0;return}
 if(f<1&&V.z<=zmin()*1.001){if(f<.985){V.ziel=1;info(null)}return}
 const a=V.z;V.z=clamp(V.z*f,zmin(),96);
 V.x+=(x-W/2)*(1/a-1/V.z);V.y+=(y-H/2)*(1/a-1/V.z);halten();
}
function ausGlobus(t){
 const R=radius(),u=(t.x-W/2)/R,v=(t.y-H/2)/R,m=u*u+v*v;if(m>=1)return;
 V.x=mod(V.x+Math.atan2(u,Math.sqrt(1-m))/Math.PI*64,128);V.y=(Math.asin(v)/Math.PI+.5)*64;V.z=zmin()*2.6;V.ziel=0;halten();
}
const hin=(x,y)=>{V.ziel=0;V.x=x+.5;V.y=y+.5;if(V.z<22)V.z=26;halten()};

/* ===== Werkzeuge ===== */
const LISTE=[...Array(14).keys()].map(i=>({i,n:TX.klassen[i],k:i?352+i*16+3:353}))
 .concat([...Array(7).keys()].map(i=>({i:14+i,n:TX.technik[i+1],k:0x40+(i+1)*4+2})),TX.former.map((n,i)=>({i:21+i,n,k:i===5?119:i===6?0x68:0x73+i})));
const EREIG=[0,1,2,3,4,5,6,11];
const erlaubt=i=>{const a=F.timeScale[0];return!((i>1&&i<14&&a<2)||(i>13&&i<17&&a<3)||(i>16&&i<21&&a<4)||(i>13&&i<21&&a===5))};
function vorschau(){return G.werk===4?LISTE[G.item].k:G.werk===8?(G.biom?0x30+G.biom:10):G.werk===6?0x66+EREIG[G.ereig]:G.werk===7?(tragen?tragen.k:67):-1}
const preis=()=>({4:E.item_cost(G.item),5:50,6:50,7:30,8:50}[G.werk]||0);
function fehler(r){
 if(!r)return;
 if(r!==5)signal(20);
 const u=F.omegaMax[0]-F.omegaUsed[0];
 toast({1:tr('Dafür fehlt Energie. Nötig sind Ω {0}, übrig Ω {1}.',preis(),u),2:DATA.hinweise[10],
  3:tr('Hier wirkt der Monolith nicht. Er braucht jetzt {0}.',{1:tr('Einzeller'),2:tr('höhere Tiere'),3:tr('eine Stadt')}[F.timeScale[0]]||tr('eine hoch entwickelte Stadt')),
  4:tr('Das lässt sich nur auf Land bauen.'),5:tr('Der Monolith bleibt stumm. Die Chance liegt bei eins zu zwei.')}[r],3200);
}
function anwenden(t){
 let q;G.schmutz=1;
 if(G.werk===4){fehler(q=E.place_item(G.item,t.x,t.y));if(!q){klang(G.item===27?'ereignis':'leben');if(G.item>1&&G.item<14)gaiaLaune(2,1);if(G.item===26&&TX.monolith[F.timeScale[0]])toast('<span class="gelb">'+TX.monolith[F.timeScale[0]]+'</span><br> '+tr('Außerirdische haben nachgeholfen.'),5000)}}
 else if(G.werk===6){fehler(q=E.trigger_event(t.x,t.y,EREIG[G.ereig],G.richt));if(!q){klang('ereignis');gaiaRollt();gaiaLaune(1,1)}}
 else if(G.werk===7&&tragen){fehler(q=E.move_item(tragen.x,tragen.y,t.x,t.y));if(!q)ton(6)}
 kachelNeu();hud();
}
function malen(t){
 if(G.werk===8&&G.biom>1&&F.tileMap[t.x*64+t.y]&0x8000){toast(tr('Biome wachsen nur an Land.'),1500);return}
 const v=F.tileMap[t.x*64+t.y]>>5&7,q=G.werk===5?E.shape_land(t.x,t.y,G.hoch):E.paint_biome(t.x,t.y,G.biom);fehler(q);
 if(!q&&G.werk===8&&v!==G.biom){ton(G.biom*2);if(G.biom>1)gaiaLaune(2,2)}
 kachelNeu();hud();
}
/* nur zum Zeigen unter der Lupe, bewegt wird erst beim Loslassen */
function aufheben(t){
 const i=t.x*64+t.y,m=F.tileMap[i],k=m>>8&63?idx[i]:F.lifeMap[i]?352+F.lifeMap[i]:m>>5&7?(F.timeScale[0]===5?0x78:0x30)+(m>>5&7):0;
 if(!k)return null;ton(30);return{x:t.x,y:t.y,k};
}
const kachelBild=(k,z=2)=>{const[a,x]=leinwand(16,16);a.style.width=a.style.height=16*z+'px';a.style.flex='none';x.drawImage(tiles,(k&31)*16,(k>>5)*16,16,16,0,0,16,16);return a};
const img=(k,z)=>{const i=B[k].cloneNode();i.style.width=B[k].width*z+'px';i.style.height=B[k].height*z+'px';i.alt='';i.draggable=false;return i};
function werkzeuge(){
 const r=$('#werk .raster');
 for(const i of[4,5,6,7,8,9]){
  const b=el('button','wz');b.title=TX.werk[i];b.setAttribute('aria-label',TX.werk[i]);b.append(img('t'+i,3));b.dataset.w=i;b.dataset.hilfe=96+i;
  b.onclick=()=>{
   const gleich=G.werk===i;info(null);
   if(gleich){G.werk=0;palette(0)}
   else{G.werk=i;palette([4,5,6,8].includes(i)?i:0);if(i===9)toast(tr('Antippen zeigt, was dort ist. Das geht auch ganz ohne Werkzeug.'),2600)}
   aktiv();
  };
  r.append(b);
 }
 $('#aktiv').dataset.hilfe=122;$('#aktiv').title=tr('Aktives Werkzeug');$('#vorrat').dataset.hilfe=121;$('#vorrat').title=tr('Energie');
 $('#aktiv').onclick=()=>{if([4,5,6,8].includes(G.werk))palette($('#palette').hidden?G.werk:0)};
}
function aktiv(){
 document.querySelectorAll('.wz').forEach(b=>b.classList.toggle('an',+b.dataset.w===G.werk));
 const a=$('#aktiv');a.innerHTML='';
 if(!G.werk){a.innerHTML='<span class="matt">'+tr('Kein Werkzeug.<br>Finger bewegt<br>den Planeten.')+'</span>';return}
 const k={4:()=>LISTE[G.item].k,5:()=>G.hoch?142:143,6:()=>0x66+EREIG[G.ereig],7:()=>67,8:()=>G.biom?0x30+G.biom:10,9:()=>48}[G.werk]();
 a.append(kachelBild(k));
 a.append(el('div','',{4:LISTE[G.item].n,5:G.hoch?tr('Land heben'):tr('Land senken'),6:TX.ereignis[EREIG[G.ereig]]+(EREIG[G.ereig]===6?' '+TX.richtung[G.richt]:''),7:tr('Bewegen'),8:TX.biome[G.biom],9:tr('Überprüfen')}[G.werk]));
 if(preis())a.append(el('div','gelb','Ω '+preis()));
}
const spalten=(L,n)=>{const z=Math.ceil(L.length/n),o=[];for(let i=0;i<z;i++)for(let s=0;s<n;s++)if(L[i+s*z])o.push(L[i+s*z]);return o};
function palette(w){
 const p=$('#palette');p.hidden=!w;p.innerHTML='';if(!w)return;
 const reihe=(L,sp)=>{const d=el('div','wahl');d.style.gridTemplateColumns='repeat('+sp+',auto)';d.append(...L);return d};
 const knopf=(k,n,pr,an,zu,f)=>{const b=el('button',(an?'an ':'')+(zu?'zu':''));b.append(kachelBild(k));if(n)b.append(el('span','',n));if(pr)b.append(el('i','',pr));b.onclick=f;return b};
 if(w===4){
  p.append(el('h3','',tr('Was soll hier leben?')),reihe(spalten(LISTE,4).map(l=>knopf(l.k,l.n+'<small>'+E.item_cost(l.i)+'</small>',0,G.item===l.i,!erlaubt(l.i),()=>{G.item=l.i;palette(0);aktiv();if(!erlaubt(l.i))fehler(2)})),4),el('p','klein matt',tr('Eine Tierart lange drücken: ausrotten.')));
  p.querySelectorAll('.wahl button').forEach((b,n)=>{const l=spalten(LISTE,4)[n];if(l.i<14){b.dataset.lang=1;b.addEventListener('lang',()=>ausrotten(l.i))}});
 }
 if(w===6){
  p.append(el('h3','',tr('Was soll geschehen?')),reihe(EREIG.map((e,i)=>knopf(0x66+e,TX.ereignis[e],50,G.ereig===i,0,()=>{G.ereig=i;palette(e===6?6:0);aktiv()})),2));
  if(EREIG[G.ereig]===6){
   const d=el('div','wahl');d.style.gridTemplateColumns='repeat(8,44px)';
   TX.richtung.forEach((n,i)=>{const b=knopf(40+i,'',0,G.richt===i,0,()=>{G.richt=i;palette(0);aktiv()});b.setAttribute('aria-label',n);d.append(b)});
   p.append(el('h3','',tr('Wohin drückt das Beben?')),d);
  }
 }
 if(w===5)p.append(el('h3','',tr('Wohin mit dem Land?')),reihe([[1,142,tr('Land heben')],[0,143,tr('Land senken')]].map(([h,k,n])=>knopf(k,n,50,G.hoch===h,0,()=>{G.hoch=h;palette(0);aktiv()})),1),el('p','klein matt',tr('Finger auf der Stelle halten.<br>Nach kurzer Zeit geht es schneller.')));
 if(w===8)p.append(el('h3','',tr('Was soll hier wachsen?')),reihe(TX.biome.map((n,i)=>knopf(i?0x30+i:10,n,50,G.biom===i,0,()=>{G.biom=i;palette(0);aktiv()})),1));
}

function ausrotten(i){
 palette(0);const d=el('div');d.style.width='560px';d.append(el('p','',tr('Sie verschwinden vom ganzen Planeten. Das kostet nichts, aber Gaia wird Ihnen das übel nehmen.')));const k=el('div','zeile');
 const a=el('button','knopf',tr('Ausrotten'));a.onclick=()=>{zu();E.extinguish_class(i);gaiaRollt();gaiaLaune(3,4);musik(LIED.klasse);toast(tr('Ausgestorben: ')+'<span class="gelb">'+TX.klassen[i]+'</span>',3000);kachelNeu()};
 const b=el('button','knopf',tr('Leben lassen'));b.onclick=zu;k.append(a,b);d.append(k);blatt(tr('Alle {0} ausrotten?',TX.klassen[i]),d,'frage');
}

/* ===== Ebenen ===== */
const SCHALT={1:'ereig',3:'ozean',9:'biome',10:'leben',11:'ziv'};
const nurLand=()=>!G.an.biome&&!G.an.leben&&!G.an.ziv&&!G.ueber;
function ebene(i){
 let s;
 if(SCHALT[i]){const k=SCHALT[i];G.an[k]^=1;s=tr(G.an[k]?'{0} eingeblendet':'{0} ausgeblendet',TX.ebenen[i][0])}
 else if(i===0){const nur=nurLand();for(const k of['biome','leben','ziv'])G.an[k]=nur?1:0;G.ueber=0;s=nur?tr('Alles eingeblendet'):tr('Nur Gelände')}
 else{G.ueber=G.ueber===i?0:i;s=G.ueber?TX.ebenen[i][0]:tr('Klimaebene aus')}
 toast(s,1300);ebenenAn();kachelNeu();
}
function ebenen(){
 const p=$('#ebenen');p.innerHTML='';
 const g=ids=>{const d=el('div','gruppe');for(const i of ids){const b=el('button');b.append(img('t'+(261+i),2));b.title=TX.ebenen[i][0];b.setAttribute('aria-label',TX.ebenen[i][0]);b.dataset.e=i;b.dataset.hilfe=[200,201,202,203,204,205,206,207,208,210,211,209][i];b.onclick=()=>ebene(i);d.append(b)}return d};
 const s=(n,k,f)=>{const b=el('button','knopf schild',n);b.style.color=f;if(k){b.onclick=()=>modell(k);b.dataset.hilfe={geo:213,atm:214,bio:215,ziv:216}[k]}else b.classList.add('stumm');return b};
 p.append(g([0,1,2]),s(tr('Geosphäre'),'geo','var(--geo)'),g([3,4,5]),s(tr('Hydrosphäre'),null,'var(--hyd)'),g([6,7,8]),s(tr('Atmosphäre'),'atm','var(--atm)'));
 const z=el('div','zwei'),a=el('div'),b=el('div');
 a.append(g([9,10]),s(tr('Bio'),'bio','var(--bio)'));b.append(g([11]),s(tr('Ziv'),'ziv','var(--ziv)'));z.append(a,b);p.append(z);ebenenAn();
}
function ebenenAn(){
 document.querySelectorAll('#ebenen [data-e]').forEach(b=>{const i=+b.dataset.e;b.classList.toggle('an',SCHALT[i]?!!G.an[SCHALT[i]]:i===0?nurLand():G.ueber===i)});
 const l=$('#legende'),u=G.ueber;l.hidden=!u;if(!u)return;
 l.innerHTML='<span>'+TX.ebenen[u][0]+'</span>';
 if([4,6,7].includes(u)){const d=el('div');for(let i=1;i<8;i++){const q=el('i');q.style.cssText=`width:26px;height:24px;background:rgb(${KLIMA[i]})`;d.append(q)}const v=n=>{const q=waerme(n);return(q<0?'−':'+')+Math.abs(q)+'°'},[k]=leinwand(128,40);k.id='kurve';k.style.cssText='width:128px;height:40px;background:#000;border:1px solid var(--grau)';k.title=tr('Durchschnitt im Verlauf');l.append(el('span','matt',u===7?tr('trocken'):v(30)),d,el('span','matt',u===7?tr('nass'):v(250)),k);kurve()}
 else l.append(el('span','matt',tr('Die Pfeile zeigen die Richtung.')));
}

/* Durchschnitt des ganzen Planeten, 32 Messungen (1028:23a0) */
function kurve(){
 const k=$('#kurve');if(!k||![4,6,7].includes(G.ueber))return;const x=k.getContext('2d');x.clearRect(0,0,128,40);x.strokeStyle='#ffff00';x.lineWidth=2;x.beginPath();
 for(let i=0;i<32;i++)x.lineTo(i*4+2,38-F.history[G.ueber*32+i]/7);x.stroke();
}

/* ===== Anzeigen ===== */
const jahr=n=>n<10000?n:zahl(n),zahl=n=>String(n).replace(/\B(?=(\d{3})+$)/g,SPR==='de'?'.':',');
function seit(t,m,j){let a=m-G.start.m,b=j-G.start.j;if(b<0){b+=1e6;a--}return t===3||t===4||t===6?zahl(a*1e6+b)+' '+tr('Jahre')+' ':zahl(a)+' '+tr('Mio. Jahre')+' '}
function hud(){
 const t=F.timeScale[0],m=F.millionYears[0],j=F.years[0];
 $('#name').textContent=G.name;const gl=V.ziel?tr('Karte'):tr('Globus');if($('#globus').textContent!==gl)$('#globus').textContent=gl;if(!V.ziel)KERN.offen=0;const kn=$('#kern');kn.hidden=!V.ziel;kn.textContent=KERN.offen?tr('Schließen'):tr('Kern');
 $('#datum').textContent=(t===0?'':EIN.seitEpoche?seit(t,m,j):t===3||t===4||t===6?tr('Jahr {0}, ',jahr(j)):zahl(m)+' '+tr('Mio. Jahre')+', ')+TX.zeitalter[t];
 const e=F.omegaMax[0]<0?'∞':Math.max(0,F.omegaMax[0]-F.omegaUsed[0]);
 $('#vorrat').innerHTML='<span class="cyan">Ω '+e+'</span>';
}
let markenAlt='';
function marken(){
 const n=performance.now();G.marken=G.marken.filter(m=>m.bis>n);
 const s=G.marken.map(m=>m.t+':'+m.x+':'+m.y).join();if(s===markenAlt)return;markenAlt=s;
 const d=$('#meldungen');d.innerHTML='';
 for(const m of G.marken){const b=el('button');b.append(kachelBild(0x66+m.t));b.title=TX.ereignis[m.t];b.setAttribute('aria-label',tr('Zum Ereignis {0}',TX.ereignis[m.t]));b.onclick=()=>hin(m.x,m.y);d.append(b)}
}
let tz=0;function toast(h,ms){const t=$('#toast');t.innerHTML=h;t.hidden=false;clearTimeout(tz);tz=setTimeout(()=>t.hidden=true,ms||2500)}
const TEMPO=[[0,'║',tr('Pause')],[1,'►',tr('Langsam')],[3,'►►',tr('Mittel')],[6,'►►►',tr('Schnell')],[60,'»»»',tr('Zeitraffer')]];
function zeit(){
 const d=$('#unten');d.innerHTML='';
 TEMPO.forEach(([n,s,w],i)=>{const b=el('button','knopf'+(G.tempo===i?' an':''),s);b.title=w;b.setAttribute('aria-label',w);b.dataset.hilfe=306;b.onclick=()=>{G.tempo=i;zeit();toast(n>1?tr('{0}, {1} Schritte pro Sekunde',w,n):n?tr('{0}, 1 Schritt pro Sekunde',w):w,1200)};d.append(b)});
}
/* Regel des Originals; es zählt dabei Kacheln mit, deshalb danach alles zurückstellen: Nachsehen verändert nichts */
function gedeiht(t,b,blume){
 if(blume)return E.daisy_for_tile(t.x,t.y)===b;
 const q=F.biomeSeq[0],k=F.coldTiles[0],r=F.rngState.slice();F.biomeSeq[0]=3;
 const n=E.biome_for_tile(t.x,t.y);F.biomeSeq[0]=q;F.coldTiles[0]=k;F.rngState.set(r);return n!==0;
}
function info(t,px){
 const d=$('#info');if(!t){d.hidden=true;G.info=null;return}
 G.info=t;d.hidden=false;
 if(px!=null)d.style.cssText=px>W/2?'left:162px':'right:212px';
 const i=t.x*64+t.y,k=(t.x>>1)*32+(t.y>>1),m=F.tileMap[i],b=m>>5&7,l=F.lifeMap[i],h=m>>8&63,see=m&0x8000,alt=m&31,sl=F.seaLevel[0],blume=F.timeScale[0]===5;
 const grad=v=>waerme(v)+' °C',ev=F.eventMap[k],w=F.windMap[k],mg=F.magmaMap[k];
 d.innerHTML='';const r=el('div','bilder');
 const sp=(bi,z,txt,kl)=>{const q=el('div');if(bi)q.append(img(bi,z));q.append(el('div','',txt));if(kl)q.append(kachelBild(kl));r.append(q)};
 const nass=see&&!b,stirbt=b&&!gedeiht(t,b,blume);
 sp(nass?'b7008':blume&&b?'b'+(8149+b):'b'+(7000+b),1.6,'<span class="gelb">'+(nass?(sl-alt<3?tr('Schelf'):sl-alt<6?tr('Ozean'):tr('Tiefsee')):blume&&b?tr('Blumen'):see?tr('Meereis'):TX.biome[b])+'</span><br>'+(b?(stirbt?tr('stirbt ab'):tr('gedeiht')):''));
 sp(l?'b'+(8000+(l>>4)):null,1.6,l?'<span class="gelb">'+TX.klassen[l>>4]+'</span><br>'+tr('Art {0} von 16',(l&15)+1):'<span class="matt">'+tr('Keine Tiere')+'</span>',l?352+l:0);
 sp(h&32?'b'+(8099+(h&7)):h?'b'+(8500+(h>>2)):null,h&32?2:1.6,h&32?'<span class="gelb">'+TX.former[(h&7)-1]+'</span>':h?'<span class="gelb">'+TX.technik[h>>2]+'</span><br>'+(h&3?tr('Stadt, {0} Mio.',(h>>2)*(h&3)):tr('Reisende')):'<span class="matt">'+(m&0x4000?tr('Dünn besiedelt'):tr('Unbewohnt'))+'</span>');
 d.append(r);
 const Z=[[tr('Luft'),grad(F.airTemp[k])],[see?tr('Wasser'):tr('Höhe'),see?grad(F.seaTemp[k]):zahl((alt-sl)*stufe())+' m'],[tr('Regen'),tr('{0} cm/Jahr',F.rainMap[k])],[see?tr('Tiefe'):tr('Magma'),see?zahl((sl-alt)*stufe())+' m':mg>>4?tr('{0} cm/Jahr',mg>>4):tr('ruhig')],[tr('Wind'),w?tr('nach {0}',TX.richtung[(w-1)&7]):tr('still')]];if(ev&15)Z.push([tr('Ereignis'),TX.ereignis[ev>>4]]);
 d.append(el('div','werte',Z.map(z=>'<span><span class="matt">'+z[0]+'</span> '+z[1]+'</span>').join('')));
}
function zeigeGeschichte(w){
 const d=$('#geschichte');d.hidden=w==null;if(w==null)return;
 const[b,z]={1:['b13000',0],leben:['b13005',6],2:['b13001',12],3:['b13002',18],4:['b13003',24],auszug:['b13004',30],ende:['b13006',36],mars:['b13000',42],venus:['b13000',48]}[w];
 const T=DATA.story.slice(z,z+6).map(s=>s.trim()).filter(Boolean);
 d.innerHTML='';d.append(img(b,2));
 const r=el('div','','<div class="gelb gross">'+(T[0]||'')+'</div><p>'+T.slice(1).join(' ')+'</p>'),k=el('button','knopf',tr('Weiter'));
 d.onclick=()=>d.hidden=true;r.append(k);d.append(r);
}

/* ===== Große Tafeln ===== */
function blatt(titel,inhalt,b,h){
 G.blatt=b||null;const d=$('#blatt');d.innerHTML='';d.hidden=false;$('#schleier').hidden=false;palette(0);info(null);
 const t=el('div','titel'),n=el('span','gross');n.textContent=titel;n.style.flex=1;t.append(n);
 if(h){const q=el('button','knopf','?');q.setAttribute('aria-label',tr('Hilfe'));q.onclick=()=>hilfe(h,titel);t.append(q)}
 const x=el('button','knopf',tr('Schließen'));x.onclick=zu;t.append(x);d.append(t,inhalt);
}
function zu(){$('#blatt').hidden=true;$('#schleier').hidden=true;$('#hilfe').hidden=true;G.blatt=null;if(!G.laeuft&&!G.titel)titel()}
$('#schleier').onclick=zu;
function regler(name,i,icon,gewaehlt){
 const l=el('label');if(icon)l.append(kachelBild(icon));l.append(el('span','',name));
 const z=el('div','zug'),k=el('b');z.append(k);z.tabIndex=0;z.setAttribute('role','slider');z.setAttribute('aria-label',name);z.setAttribute('aria-valuemin',0);z.setAttribute('aria-valuemax',15);
 const frei=!F.terraforming[0]||i>29;if(!frei)z.classList.add('gesperrt');
 let w=F.sliders[i];const zeige=()=>{const p=w/15;k.style.left='calc('+p*100+'% - '+p*28+'px)';z.setAttribute('aria-valuenow',w)};
 /* eine Stufe kostet 30, ein größerer Sprung 150; gerechnet wird erst beim Loslassen */
 const fertig=()=>{if(w===F.sliders[i])return;G.schmutz=1;const q=E.move_slider(i,w);if(q){signal(q===2?12:20);toast(q===2?tr('Beim Terraforming lassen sich nur die Regler der Zivilisation bewegen.'):tr('Dafür fehlt Energie.'),2500)}w=F.sliders[i];zeige();hud()};
 const ziehe=e=>{const r=z.getBoundingClientRect();w=clamp(Math.round(((e.clientX-r.left)/SK-14)/(r.width/SK-28)*15),0,15);zeige()};
 z.onpointerdown=e=>{try{z.setPointerCapture(e.pointerId)}catch(_){}gewaehlt&&gewaehlt(l);z.zieht=1;ziehe(e)};z.onpointermove=e=>{if(z.zieht)ziehe(e)};
 z.onpointerup=()=>{if(z.zieht){z.zieht=0;fertig()}};z.onpointercancel=()=>{z.zieht=0;w=F.sliders[i];zeige()};
 z.onkeydown=e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(d){w=clamp(w+d,0,15);fertig()}};
 l.dataset.hilfe=500+i;l.title=name;
 l.onclick=()=>gewaehlt&&gewaehlt(l);zeige();return[l,z];
}
function modell(k){
 const m=TX.modelle[k],d=el('div'),r=el('div','reiter');
 for(const q in TX.modelle){const b=el('button','knopf'+(q===k?' an':''),TX.modelle[q].name);b.style.color=TX.modelle[q].farbe;b.onclick=()=>modell(q);r.append(b)}
 d.append(r);
 const a=el('div','modell');
 if(k!=='ziv'){
  const bk=el('div','bildkasten'),ma=el('div','marke'),g=el('div','regler');bk.append(img(m.bild,2),ma);
  const waehl=(l,q)=>{g.querySelectorAll('label').forEach(x=>x.classList.toggle('an',x===l));ma.style.cssText='left:'+(q[0]*2-4)+'px;top:'+(q[1]*2-4)+'px;width:'+(q[2]*2+8)+'px;height:'+(q[3]*2+8)+'px'};
  m.r.forEach(([n,i,q],nr)=>{const[l,z]=regler(n,i,0,x=>waehl(x,q));g.append(l,z);if(!nr)waehl(l,q)});
  a.append(bk,g);
 }else for(const[t,L]of[[tr('Arbeit für Energie'),m.r1],[tr('Wofür die Energie dient'),m.r2]]){
  const s=el('div'),g=el('div','regler');L.forEach(([n,i,ic])=>g.append(...regler(n,i,ic)));s.append(el('div','gelb',t),g);a.append(s);
 }
 d.append(a,el('p','klein matt',F.terraforming[0]&&k!=='ziv'?tr('Gesperrt: Beim Terraforming steuern Sie nur die Zivilisation.'):tr('Eine Stufe kostet Ω 30, ein größerer Sprung Ω 150.')));blatt(tr('Modelle'),d,'modell',{geo:213,atm:214,bio:215,ziv:216}[k]);
}
function neu(){
 let sz=4,al=1,st=1,name=tr('Gaia Eins');const d=el('div');d.style.width='1000px';musik(LIED.neu);
 const aus=(b,x,y,w,h,z)=>{const[k,q]=leinwand(w,h);k.style.cssText='flex:none;width:'+w*z+'px;height:'+h*z+'px';q.drawImage(B[b],x,y,w,h,0,0,w,h);return k};
 const bau=()=>{
  d.innerHTML='';const g=el('div','szen');
  TX.szenarien.forEach(([n,t,u],i)=>{const b=el('button',n===sz?'an':'');b.append(aus('b1007',i%2?236:7,86+(i>>1)*46,38,38,1.8),el('span','',t+'<small>'+u+'</small>'));b.title=t;b.dataset.hilfe=3000+n;b.onclick=()=>{sz=n;name={4:tr('Gaia Eins'),5:tr('Aquarium'),6:tr('Stag Nation'),7:tr('Erde'),8:tr('Erde'),9:tr('Mars'),10:tr('Venus'),11:tr('Blumenwelt')}[n];bau()};g.append(b)});
  const z=el('div','zeitalter');z.style.visibility=sz===4?'visible':'hidden';
  TX.zeitalter.slice(1,5).forEach((t,i)=>{const b=el('button',al===i+1?'an':'');b.append(aus('b1009',4,73+i*41,44,38,1.5),el('span','',t));b.onclick=()=>{al=i+1;bau()};z.append(b)});
  const s=el('div');s.style.cssText='display:flex;gap:6px;align-items:stretch';
  TX.stufen.forEach(([t,u],i)=>{const b=el('button','knopf'+(st===i?' an':''),'<span>'+t+'<br><span class="klein">'+u+'</span></span>');b.style.flex=1;b.title=t;b.dataset.hilfe=3000+i;b.onclick=()=>{st=i;bau()};s.append(b)});
  const l=el('button','knopf gross',tr('Erschaffen'));l.style.cssText='margin-left:16px;padding:8px 22px';
  l.onclick=()=>vorherFragen(()=>{G.laeuft=1;zu();G.name=name.trim()||tr('Planet');V.x=64;V.y=32;V.z=zmin();neuesSpiel(sz,al,st);aktiv()},neu);
  s.append(l);const N=el('div','zeile'),f=el('input','feld');f.value=name;f.maxLength=18;f.setAttribute('aria-label',tr('Name'));f.oninput=()=>name=f.value;N.append(el('span','matt',tr('Name')),f);d.append(N,g,z,s);
 };
 bau();blatt(tr('Neuer Planet'),d,'neu',301);
}
/* ===== Takt ===== */
const HALTAN=new Set(['neu','planeten','menue','ein','glossar','frage']);
let sichert=0,letzte=0,rest=0,bildZeit=0,hudZeit=0;
const[HK,hkx]=leinwand(229,127);
function takt(t){
 const dt=G.dt=Math.min(100,t-letzte);letzte=t;const n=TEMPO[G.tempo][0];
 if(n&&F.timeScale[0]!==0&&!G.titel&&!HALTAN.has(G.blatt)){
  rest+=dt*n/1000;let k=0;
  while(rest>=1&&k<8){E.sim_timer_tick();rest--;k++}
  if(rest>2)rest=0;
  if(k){G.frisch=1;if(G.laeuft)G.schmutz=1}
 }
 if(G.frisch&&t-bildZeit>140){bildZeit=t;G.frisch=0;kachelNeu()}
 if(zeig&&zeig.malt&&!zeig.fertig&&t>zeig.naechste){malen(zeig.t);zeig.naechste=t+(G.werk===5?(t-zeig.zeit<900?140:40):30)}
 if(V.ziel!==V.globus){V.globus=clamp(V.globus+(V.ziel>V.globus?1:-1)*dt/320,0,1)}
 if(!P.size){
  if(V.globus===1)V.x=mod(V.x+dt*.0022,128);
  if(V.vx||V.vy){V.x+=V.vx*dt;V.y+=V.vy*dt;const r=Math.pow(.994,dt);V.vx*=r;V.vy*=r;halten();if((Math.abs(V.vx)+Math.abs(V.vy))*V.z<.02)V.vx=V.vy=0}
 }
 if(t-hudZeit>250){
  hudZeit=t;hud();kurve();marken();tonmonitor(t);if(!sichert)sichert=t;if(t-sichert>60000){sichert=t;autosichern()}
  gesicht(hkx,1);const x=$('#gesicht').getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(HK,64,5,102,102,0,0,68,68);
  if(G.info)info(G.info);
  if(G.blatt==='berichte')fuelle();
 }
 gaiaTakt(t);
 if(G.blatt==='gaia'&&gk){gesicht(gk,3);GA.feld.textContent=GA.text}
 zeichnen();requestAnimationFrame(takt);
}
function masse(){
 const r=$('#rahmen').getBoundingClientRect();DPR=window.devicePixelRatio||1;
 SK=Math.min(r.width/1200,r.height/752);W=r.width/SK;H=r.height/SK;
 const g=$('#g');g.style.width=W+'px';g.style.height=H+'px';g.style.transform='scale('+SK+')';
 c.width=Math.round(W*SK*DPR);c.height=Math.round(H*SK*DPR);kugel=null;halten();
}
(async()=>{
 await laden();pixelHolen();await document.fonts.load('21px Gaia');einLaden();werkzeuge();ebenen();zeit();
 const q=new URLSearchParams(location.search);G.stumm=q.has('stumm')?1:0;
 $('#menue').onclick=menue;$('#berichte').onclick=()=>berichte();$('#oben').onclick=gaiaGross;$('#oben').dataset.hilfe=12750;$('#oben').title='Gaia';$('#menue').textContent=tr('Menü');$('#berichte').textContent=tr('Berichte');$('#globus').onclick=()=>{V.ziel=V.ziel?0:1;info(null)};$('#globus').dataset.hilfe=600;$('#kern').dataset.hilfe=600;$('#kern').title=tr('Globus öffnen');$('#kern').onclick=()=>{KERN.offen^=1;hud()};$('#berichte').dataset.hilfe=302;
 if(PC){Geraet.symbol($('#gesicht').toDataURL().slice(22));addEventListener('click',e=>{const b=e.detail&&e.target.closest&&e.target.closest('button');if(b)b.blur()})}
 window.addEventListener('resize',masse);masse();
 window.SE={E,F,G,V,GA,TON,EIN,FELD,neuesSpiel,kachelNeu,modell,berichte,neu,gaiaGross,palette,aktiv,info,hud,zu,menue,ebene,zeigeGeschichte,zeit,masse,sichere,stelleHer,planeten,einstellungen,glossar,hilfe,schritte,titel,musik,klang,ablegenAls,lade,rendere,tonBereit};
 neuesSpielStill();aktiv();titel();requestAnimationFrame(takt);
})();
/* hinter dem Titelbild dreht sich schon ein Planet */
function neuesSpielStill(){const m=TON.musik;TON.musik=0;neuesSpiel(4,2,1);zeigeGeschichte(null);TON.musik=m;G.laeuft=0;V.globus=V.ziel=1}
