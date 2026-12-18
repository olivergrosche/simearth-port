/* ===== Ortsnamen (1028:2e5f; das Original zeigt sie, solange man die Karte gedrückt hält; Lage in Kartenpunkten, 4 je Kachel) ===== */
const ORTE={
 9:[['Olympus Mons',35,80],['Hellas Planitia',310,215],['Chryse Planitia',190,135],['Utopia Planitia',360,50],['Elysium Planitia',410,85],['Valles Marineris',130,160],['Tharsis Montes',60,130],['Syrtis Major',340,105]],
 10:[['Ishtar Terra',130,30],['Aphrodite Terra',290,170],['Beta Regio',35,115],['Aino Planitia',210,215],['Niobe Planitia',310,105],['Tethys',300,30],['Lavinia Planitia',80,240]],
 8:[[tr('Nordamerika'),70,70],[tr('Südamerika'),125,145],[tr('Afrika'),250,110],[tr('Europa'),240,65],[tr('Asien'),335,70],[tr('Australien'),400,165],[tr('Antarktis'),365,245]],
 frueh:[['Gondwana',220,205],['Laurasia',250,60]],spaet:[[tr('Pangäa'),170,140]],
 6:[['Stagopolis',425,175],[tr('Der Wilde Westen'),160,135]],
 /* liegt im Original bereit, wird dort aber nirgends aufgerufen */
 platten:[[tr('Nordamerikanische Platte'),75,60],[tr('Pazifische Platte'),15,130],[tr('Antarktische Platte'),160,235],[tr('Nazca-Platte'),90,165],[tr('Südamerikanische Platte'),130,135],[tr('Eurasische Platte'),290,60],[tr('Afrikanische Platte'),215,105],[tr('Australische Platte'),370,170],[tr('Philippinische Platte'),420,125]]};
function orte(){
 const s=F.scenario[0],m=F.millionYears[0];
 if(s===7)return m>4300?null:m<4031?ORTE.frueh:ORTE.spaet;
 if(s===8)return m>4502?null:G.ueber===2?ORTE.platten:ORTE[8];
 return ORTE[s]||null;
}
function ortsnamen(s){
 if(!EIN.orte||V.globus>0&&V.globus<1||KERN.offen)return;
 const L=orte();if(!L||!V.globus&&V.z>17)return;
 cx.save();cx.setTransform(s,0,0,s,0,0);cx.font='21px Gaia';cx.textAlign='center';cx.lineJoin='round';
 const male=(t,x,y,a)=>{cx.globalAlpha=a;cx.lineWidth=6;cx.strokeStyle='#000';cx.strokeText(t,x,y);cx.fillStyle='#fff';cx.fillText(t,x,y)};
 for(const[t,px,py]of L){
  const x=px/4,y=py/4;
  if(V.globus){
   const a=(x-mod(V.x,128))/64*Math.PI,b=(y/64-.5)*Math.PI,tief=Math.cos(a)*Math.cos(b);if(tief<.25)continue;
   const R=radius();male(t,W/2+R*Math.sin(a)*Math.cos(b),H/2+R*Math.sin(b)+7,clamp((tief-.25)*4,0,1));
  }else for(const q of[-128,0,128]){const sx=W/2+(x+q-mod(V.x,128))*V.z;if(sx>-160&&sx<W+160)male(t,sx,H/2+(y-V.y)*V.z+7,1)}
 }
 cx.restore();
}

/* ===== Der geöffnete Globus (1028:51af): Kern wächst und Mantel sinkt mit Kernbildung mal Alter ===== */
const KERN={offen:0,auf:0};
function schichten(){
 const R=117,k=Math.trunc,cm=F.pCoreForm[0]*F.millionYears[0]*R;                 /* R und Reihenfolge der Prüfungen wie im Original */
 let moho=R+k(k(cm/-4000)/300),mantel=R+k(k(cm/-2000)/300),kern=k(k(cm/600)/300);
 if(moho<=mantel)moho=-1;if(mantel<=kern)mantel=-1;
 if(R-3<moho)moho=R-3;if(moho-3<mantel)mantel=moho-3;if(mantel-3<kern)kern=mantel-3;
 if(moho<1)moho=-1;if(mantel<1)mantel=-1;if(kern<1)kern=-1;
 if([0,9,10].includes(F.scenario[0]))kern=moho=mantel=R;                         /* Mars, Venus: fest bis zur Kruste */
 kern=kern===-1?5:Math.max(8,kern);let c=kern;
 if(mantel!==-1){mantel=Math.max(mantel,c+2);c=mantel}
 if(moho!==-1)moho=Math.max(moho,c+2);
 return{R:Math.max(R,kern,mantel,moho)+2,kern,mantel,moho};
}
function kernZeichnen(s,dt){
 KERN.auf=clamp(KERN.auf+(KERN.offen&&V.globus===1?dt:-dt)/350,0,1);if(!KERN.auf)return;
 const q=schichten(),R=radius(),f=R/q.R,a=KERN.auf,mx=W/2,my=H/2;
 cx.save();cx.setTransform(s,0,0,s,0,0);
 /* der Globus klappt wie ein Auge auf */
 cx.beginPath();cx.ellipse(mx,my,R*Math.sqrt(a),R,0,0,7);cx.clip();
 const ring=(r,f1,f2)=>{const g=cx.createRadialGradient(mx-r*.25,my-r*.25,r*.1,mx,my,r);g.addColorStop(0,f1);g.addColorStop(1,f2);cx.fillStyle=g;cx.beginPath();cx.arc(mx,my,r,0,7);cx.fill()};
 ring(R,'#ffffff','#c0c0c0');if(q.moho>0)ring(q.moho*f,'#ffff00','#c0a000');if(q.mantel>0)ring(q.mantel*f,'#a01000','#600000');ring(q.kern*f,'#e0e0e0','#808080');
 cx.restore();
 if(a<1)return;
 cx.save();cx.setTransform(s,0,0,s,0,0);cx.font='21px Gaia';cx.lineJoin='round';
 const text=(t,x,y,al)=>{cx.textAlign=al;cx.lineWidth=6;cx.strokeStyle='#000';cx.strokeText(t,x,y);cx.fillStyle='#ff0';cx.fillText(t,x,y)};
 text(tr('Kern'),mx,my+7,'center');if(q.mantel>q.kern+8)text(tr('Mantel'),mx,my-(q.kern+q.mantel)/2*f+7,'center');
 /* Kruste und Moho sind dünn: Beschriftung außen mit Strich */
 const aussen=(t,r,w)=>{const x=mx-Math.cos(w)*r,y=my-Math.sin(w)*r,e=mx-R-26;cx.strokeStyle='#ff0';cx.lineWidth=2;cx.beginPath();cx.moveTo(x,y);cx.lineTo(e,y);cx.stroke();text(t,e-8,y+7,'right')};
 aussen(tr('Kruste'),(R+(q.moho>0?q.moho:q.kern)*f)/2,.62);if(q.moho>q.mantel)aussen(tr('Moho'),(q.moho+q.mantel)/2*f,.42);
 cx.restore();
}

/* ===== Nachfrage, bevor der laufende Planet verschwindet (Original: „Save changes before loading another planet?“) ===== */
function vorherFragen(weiter,zurueck){
 const auto=G.laeuft?null:(()=>{try{return JSON.parse(ABLAGE.hole('se.auto')||'null')}catch(_){return null}})();
 if(G.laeuft?!G.schmutz:!(auto&&auto.schmutz)){weiter();return}
 const name=G.laeuft?G.name:auto.name,d=el('div');d.style.width='640px';
 d.append(el('p','',tr('Dieser Planet ist noch nicht gespeichert und geht sonst verloren.')));const k=el('div','zeile');
 const a=el('button','knopf',tr('Speichern'));a.onclick=()=>{
  if(G.laeuft?ablegenAls(G.platz):ausAuto(auto))weiter();
 };
 const b=el('button','knopf',tr('Nicht speichern'));b.onclick=weiter;const c=el('button','knopf',tr('Abbrechen'));c.onclick=()=>zurueck();
 k.append(a,b,c);d.append(k);blatt(tr('„{0}“ behalten?',name),d,'frage');
}
/* der zuletzt gespielte Planet liegt nur in der Zwischensicherung: als richtigen Spielstand ablegen */
function ausAuto(s){
 const l=LAG.alle(),alt=l.find(x=>x.id===s.platz),e={id:alt?alt.id:'p'+Date.now().toString(36),name:s.name,datum:s.datum||'',zeit:Date.now(),bild:s.bild||''};
 try{ABLAGE.setze('se.'+e.id,JSON.stringify(s));LAG.setz([e,...l.filter(x=>x.id!==e.id)]);s.schmutz=0;ABLAGE.setze('se.auto',JSON.stringify(s));return true}catch(_){toast(tr('Das Speichern hat nicht geklappt.'),3000);return false}
}

/* ===== Spielstände des Originals (*.PLA unter Windows, DOS genauso): 100 Blöcke hintereinander, 40.987 Byte ===== */
function originalLaden(datei){
 datei.arrayBuffer().then(b=>{
  const u=new Uint8Array(b),n=DATA.pla.reduce((a,[,k])=>a+k,0);
  if(u.length!==n){toast(tr('Das ist kein Spielstand von SimEarth.'),4000);return}
  stumm=1;E.new_game(4,1,1);stumm=0;F.altHistogram.fill(0);let o=0;
  for(const[f,k]of DATA.pla){const x=FELD.find(q=>q.n===f);new Uint8Array(E.memory.buffer,x.pos,k).set(u.subarray(o,o+k));o+=k}
  E.apply_sliders();
  let name='';for(let i=2;i<24&&u[i];i++)if(u[i]>31)name+=String.fromCharCode(u[i]);
  G.name=name.trim()||datei.name.replace(/\.[^.]*$/,'').slice(0,18);G.laeuft=1;G.platz=null;G.schmutz=1;G.marken=[];luftAlt=null;GA.wach=F.lifeStarted[0];epocheStart();
  zu();info(null);zeigeGeschichte(null);V.x=64;V.y=32;V.z=zmin();V.ziel=0;kachelNeu();hud();aktiv();musik(LIED.szenario[F.scenario[0]]||LIED.titel);toast(tr('Original-Spielstand „{0}“ geladen.',G.name),3000);
 }).catch(()=>toast(tr('Die Datei ließ sich nicht lesen.'),3000));
}
function originalWaehlen(){const i=el('input');i.type='file';i.accept='*/*';i.onchange=()=>{if(i.files[0])vorherFragen(()=>originalLaden(i.files[0]),planeten)};i.click()}

/* ===== Geheimwörter (1038:7aa4 und 1000:0af6). Mit Tastatur einfach tippen, am Tablet als Planetenname eingeben ===== */
function geheim(w){
 const fertig=()=>{E.mark_all_dirty();kachelNeu();hud();G.schmutz=1};
 if(w==='JOKE'){zu();GA.dank=1;gaiaGross();return true}
 switch(w.toLowerCase()){
 case'smoo':zu();E.smooth_terrain();E.set_sea_level();fertig();toast(tr('Geglättet.'),1500);return true;
 case'rand':zu();E.scramble_terrain();E.set_sea_level();fertig();toast(tr('Durchgeschüttelt.'),1500);return true;
 case'erad':zu();E.sterilize();fertig();toast(tr('Alles Leben ist ausgelöscht.'),2000);return true;
 case'fund':zu();toast('<span class="gelb">'+tr('Sie sind jetzt um 10.000 Dollar reicher.')+'</span><br> '+tr('Leider ist Geld in diesem Spiel wertlos.'),5000);gaiaLaune(2,4);return true;
 case'joke':zu();toast(SPR==='en'?DATA.saetze.joke.join(' '):'Wie viele Glen Campbells braucht man, um eine Glühbirne zu wechseln?',4000);setTimeout(()=>toast('<span class="gelb">'+tr('Zwei (2).')+'</span>',3000),4200);return true;
 }
 return false;
}
/* als Planetenname eingegeben: Wörter, die den Planeten verändern, erst bestätigen lassen; er könnte ja wirklich so heißen */
function geheimFragen(w,alt){
 const was={smoo:tr('glättet das Gelände'),rand:tr('schüttelt das Gelände durcheinander'),erad:tr('löscht alles Leben aus')}[w.toLowerCase()];
 if(!was){if(!/^(fund|joke)$/i.test(w))return false;G.name=alt;hud();return geheim(w)}
 const d=el('div');d.style.width='620px';d.append(el('p','',tr('Das ist ein Geheimwort des Originals. Es {0}.',was)));const k=el('div','zeile'),a=el('button','knopf',tr('Ausführen')),b=el('button','knopf',tr('Nein, so heißt mein Planet'));
 a.onclick=()=>{G.name=alt;hud();geheim(w)};b.onclick=()=>{G.name=w;hud();planeten()};k.append(a,b);d.append(k);blatt(tr('„{0}“',w),d,'frage');return true;
}
let getippt='';
document.addEventListener('keydown',e=>{
 if(e.target.tagName==='INPUT'||e.key.length!==1||!G.laeuft||e.ctrlKey)return;
 getippt=(getippt+e.key).slice(-4);if(geheim(getippt))getippt='';
});
const DANK=DATA.saetze.dank.map((z,i)=>i?z:tr('Besonderer Dank an:'));
/* PC: Tasten neben den Geheimwörtern */
let tempoVorher=3;
document.addEventListener('keydown',e=>{
 if(PC&&(e.key==='F11'||e.key==='Enter'&&e.altKey)){e.preventDefault();Geraet.vollbild();return}
 if(PC&&(e.key==='F5'||e.ctrlKey&&/^[rpfgjsu+-]$/i.test(e.key))){e.preventDefault();return}
 if(e.key==='Escape'){window.zurueck();return}
 if(e.target!==document.body||G.titel||G.blatt)return;
 const n=70/V.z,w={ArrowLeft:[-n,0],ArrowRight:[n,0],ArrowUp:[0,-n],ArrowDown:[0,n]}[e.key];
 if(w){e.preventDefault();V.x+=w[0];if(!V.ziel)V.y+=w[1];halten()}
 else if(e.key===' '){e.preventDefault();if(G.tempo){tempoVorher=G.tempo;G.tempo=0}else G.tempo=tempoVorher;zeit()}
 else if(e.key==='+'||e.key==='-')zoom(e.key==='+'?1.2:1/1.2,W/2,H/2);
 else if(e.key>='1'&&e.key<='4'){G.tempo=+e.key;zeit()}
});
