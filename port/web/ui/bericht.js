/* ===== Berichte: Werte und Formeln wie im Original (1030:1c3e Report, 1030:085c Luftprobe, 1030:028b Geschichte) ===== */
const VER=new Set([15,6,10,9]);let reit='stand',luftAlt=null,luftPfeil=[0,0,0,0,0,0];
const HILFE_B={stand:()=>12800+F.timeScale[0],verlauf:()=>12700,luft:()=>12706,biome:()=>12710,leben:()=>12711,technik:()=>12709,drift:()=>212};
function berichte(w){
 reit=w||reit;const d=el('div');d.style.width='960px';const r=el('div','reiter');
 for(const[k,n]of[['stand',tr('Übersicht')],['verlauf',tr('Verlauf')],['luft',tr('Luft')],['biome',tr('Biome')],['leben',tr('Leben')],['technik',tr('Technik')],['drift',tr('Drift')]]){const b=el('button','knopf'+(k===reit?' an':''),n);b.onclick=()=>berichte(k);r.append(b)}
 const i=el('div');i.id='bericht';i.style.minHeight='470px';d.append(r,i);blatt(tr('Berichte'),d,'berichte',HILFE_B[reit]());fuelle(1);
}
const gesichtNr=n=>kachelBild(clamp(n,0x80,0x83),2);
const komma=s=>SPR==='de'?s.replace('.',','):s;
const prozent=(v,n=1)=>komma(v.toFixed(n))+' %';
/* fünf Messungen hintereinander, die jüngste vorn */
function saeulen(L){
 const d=el('div','saeulen');
 for(const[bild,name,werte,text,farbe]of L){
  const[c,x]=leinwand(500,46);c.style.cssText='width:500px;height:46px';
  for(let k=4;k>=0;k--){const b=werte[k]*4.6;if(b<=0)continue;x.globalAlpha=1;x.fillStyle='#000';x.fillRect(k*5-1,(4-k)*0+k*4-1,b+2,24);x.fillStyle=farbe;x.globalAlpha=k?1-.16*k:1;x.fillRect(k*5,k*4,b,22)}
  d.append(bild||el('span'),el('span','',name),c,el('span','matt',text));
 }
 return d;
}
function stand(d){
 const t=F.timeScale[0],g=el('div','stand'),z=(a,...b)=>{const r=el('span','wert');for(const x of b)r.append(x instanceof Node?x:el('span','',x));g.append(el('span','matt',a),r)};
 const leben=()=>F.lifeSurvival[0]/F.pReproduce[0]|0,biom=()=>F.majorBiome[0]?0x30+F.majorBiome[0]:0x10,masse=zahl(F.bioMass[0]);
 const klasse=i=>kachelBild(i?352+i*16+3:353);
 if(t===1){
  z(tr('Lebensfreundlich'),gesichtNr((leben()>>1)+0x81));z(tr('Biomasse'),kachelBild(0x35),masse);
  const a=F.lifeBestShown[1]?F.lifeBestShown[1]+16:F.lifeBestShown[0];z(tr('Höchstes Leben'),...(a?[kachelBild(0x160+a-1),TX.klassen[a>>4]]:[tr('noch keines')]));
 }else if(t===2){
  [[tr('Intelligenz'),'firstClass','firstBest'],['','secondClass','secondBest'],['','thirdClass','thirdBest']].forEach(([a,k,b],i)=>{if(F[b][0])z(a,klasse(F[k][0]),TX.klassen[F[k][0]]+', IQ '+F[b][0]);else if(!i)z(a,tr('noch keine'))});
  z(tr('Biomasse'),kachelBild(biom()),masse);z(tr('Lebensfreundlich'),gesichtNr((leben()>>1)+0x81));const c=F.co2Shortage[0];z(tr('Wachstum'),gesichtNr(c<-70?0x81:c===0?0x83:0x82),c===0?tr('genug CO2'):tr('Pflanzen brauchen CO2'));
 }else if(t===5){
  z(tr('Häufigste Blume'),kachelBild(0x78+F.majorDaisy[0]));const c=F.landArea[0]?F.daisyBare[0]*100/F.landArea[0]|0:0;z(tr('Leeres Land'),gesichtNr(c<6?0x83:c<26?0x82:0x81),c+' %');
  z(tr('Häufigstes Tier'),...(F.majorCritter[0]<7?[tr('noch keines')]:[klasse(F.majorCritter[0]),TX.klassen[F.majorCritter[0]]]));
 }else if(t===6){
  z(tr('Lebensfreundlich'),gesichtNr(leben()+0x81));z(tr('Biomasse'),kachelBild(biom()),tr('{0} von 25.000',masse));z(tr('Einwohner'),kachelBild(F.medianTech[0]*4+0x41),tr('{0} von 1.000 Mio.',zahl(F.population[0])));
 }else if((t===3||t===4)&&F.population[0]){
  const s=F.sapientClass[0];z(tr('Vernunftbegabt'),kachelBild(352+s*16+15),TX.klassen[s]);z(tr('Einwohner'),kachelBild(0x44),tr('{0} Mio.',zahl(F.population[0])));
  z(tr('Höchste Technik'),kachelBild(F.techLevel[0]*4+0x41),TX.technik[F.techLevel[0]]);z(tr('Übliche Technik'),kachelBild(F.medianTech[0]*4+0x41),TX.technik[F.medianTech[0]]);
  const q=clamp(F.civArt[0],0,8);z(tr('Lebensqualität'),gesichtNr((q/3|0)+0x81),TX.qual[q]);
 }else if(t===3||t===4)z(tr('Zivilisation'),tr('Es gibt keine.'));
 if(t)z(tr('Nächstes Ziel'),TX.ziel[t]);else z(tr('Epoche'),TX.zeitalter[0]);
 d.append(g);
 if((t===3||t===4)&&F.population[0]){
  const u=el('div','drei'),h=el('div','heim');
  for(let b=0;b<8;b++){const c=el('div');c.append(kachelBild(b?0x30+b:0),kachelBild(0x80+F.biomeCityMax[b]));c.title=TX.biome[b];h.append(c)}
  const a=el('div','tabelle');a.style.gridTemplateColumns='32px auto auto auto auto';a.append(el('span'),...[tr('Std/Woche'),tr('Wirkung'),'',tr('Energie')].map(x=>el('span','matt',x)));let s=0;
  const m=F.medianTech[0];
  for(let j=0;j<5;j++){const w=F.pWork[j],e=F.energyPool[j],v=w*F.population[0],f=v?e*500/v|0:F.tWorkEff[m*5+j]*10;s+=e;a.append(kachelBild(0x84+j),...[w,f+' %','=',zahl(e)].map(x=>el('span','',x)))}
  a.append(el('span'),el('span'),el('span'),el('span','matt',tr('Summe')),el('span','gelb',zahl(s)));
  const i=el('div','tabelle');i.style.gridTemplateColumns='32px auto';i.append(el('span'),el('span','matt',tr('Verwendung')));for(let j=0;j<5;j++)i.append(kachelBild(0x89+j),el('span','',zahl(F.pInvest[j]*s/1000|0)));
  const l=el('div');l.append(el('div','matt',tr('Lebensräume')),h);u.append(l,a,i);d.append(u);
 }
}
function luft(d){
 const s=F.atmTotal[0]||1,L=el('div','saeulen');L.style.gridTemplateColumns='auto 500px auto 32px';
 if(!luftAlt)luftAlt=[...F.atm];
 TX.gase.forEach((n,i)=>{
  const v=F.atm[i],p=v*100/s;if(v!==luftAlt[i]){luftPfeil[i]=v>luftAlt[i]?1:-1;luftAlt[i]=v}else if(!wuerfel(8))luftPfeil[i]=0;
  const[c,x]=leinwand(500,26);c.style.cssText='width:500px;height:26px';x.fillStyle=p<1?'#ffff00':p<10?'#3050ff':'#ff3030';x.fillRect(0,2,(p<1?p*100:p<10?p*10:p)*5,22);
  L.append(el('span','',n),c,el('span','',prozent(p,p<1?2:1)),el('span','gelb',luftPfeil[i]>0?'+':luftPfeil[i]<0?'-':''));
 });
 d.append(L,el('p','',`<span class="matt">${tr('Luftdruck')}</span> ${komma(((s/320000)**2).toFixed(3))} <span class="matt">${tr('mal so hoch wie auf der Erde')}</span>`),
  el('p','klein matt',tr('Rot: über 10 %. Blau: unter 10 %, zehnfach vergrößert. Gelb: unter 1 %, hundertfach vergrößert.')));
}
let filmBild=0;
function drift(d){
 const A=F.altHistogram,da=[];for(let f=15;f>=0;f--){let s=0;for(let i=0;i<256;i++)s|=A[f*256+i];if(s)da.push(f)}
 if(da.length<2){d.append(el('p','matt',tr('Noch gibt es keine Aufzeichnung. Der Film der Kontinente entsteht in den Epochen Geologie und Evolution.')));return}
 const[c,x]=leinwand(64,32);c.style.cssText='width:832px;height:416px;border:2px solid var(--grau)';
 const z=el('div','zug film'),k=el('b');z.append(k);
 const zeige=n=>{filmBild=clamp(n,0,da.length-1);const f=da[filmBild],m=x.createImageData(64,32);for(let y=0;y<32;y++)for(let i=0;i<64;i++){const w=A[f*256+y*8+(i>>3)]>>(i&7)&1,o=(y*64+i)*4;m.data.set(w?[0,0,128,255]:[128,128,0,255],o)}x.putImageData(m,0,0);const p=filmBild/(da.length-1);k.style.left=`calc(${p*100}% - ${p*28}px)`};
 const ziehe=e=>{const r=z.getBoundingClientRect();zeige(Math.round(((e.clientX-r.left)/SK-14)/(r.width/SK-28)*(da.length-1)))};
 z.onpointerdown=e=>{try{z.setPointerCapture(e.pointerId)}catch(_){}z.zieht=1;ziehe(e)};z.onpointermove=e=>{if(z.zieht)ziehe(e)};z.onpointerup=z.onpointercancel=()=>z.zieht=0;
 const u=el('div');u.style.cssText='display:flex;gap:14px;align-items:center;width:832px';u.append(el('span','matt',tr('früher')),z,el('span','matt',tr('jetzt')));d.append(c,u);zeige(da.length-1);
}
function fuelle(neu){
 const d=$('#bericht');if(!d)return;
 const t=F.timeScale[0];
 if(reit==='drift'){if(neu){d.innerHTML='';drift(d)}return}
 if(reit==='verlauf'){
  if(neu){
   d.innerHTML='';const[a]=leinwand(936,290);a.id='kurven';a.style.cssText='width:936px;height:290px;border:2px solid var(--grau);margin-bottom:12px;image-rendering:auto';
   const g=el('div');g.style.cssText='display:grid;grid-template-columns:repeat(5,1fr);gap:6px';
   for(const[i,n,f]of TX.verlauf){
    const b=el('button','knopf'+(VER.has(i)?' an':''),`<span style="width:14px;height:14px;flex:none;background:${VER.has(i)?f:'transparent'};border:2px solid #000"></span>${n}`);b.style.cssText='padding:4px;white-space:nowrap';
    b.onclick=()=>{if(VER.has(i))VER.delete(i);else{if(VER.size>=4)VER.delete([...VER][0]);VER.add(i)}fuelle(1)};g.append(b);
   }
   d.append(a,g);
  }
  const x=$('#kurven').getContext('2d');x.clearRect(0,0,936,290);x.strokeStyle='#303030';x.lineWidth=2;
  for(let i=1;i<4;i++){x.beginPath();x.moveTo(0,i*72);x.lineTo(936,i*72);x.stroke()}
  if(F.historyPos[0]>0){const p=F.historyPos[0]/31*936;x.strokeStyle='#808080';x.setLineDash([8,8]);x.beginPath();x.moveTo(p,0);x.lineTo(p,290);x.stroke();x.setLineDash([])}
  for(const[i,,f]of TX.verlauf)if(VER.has(i)){x.strokeStyle=f;x.lineWidth=4;x.beginPath();for(let k=0;k<32;k++)x.lineTo(k/31*936,284-F.history[i*32+k]/240*276);x.stroke()}
  return;
 }
 d.innerHTML='';
 const fuenf=(A,i,m=1)=>[0,1,2,3,4].map(k=>A[i*5+k]*m);
 if(reit==='luft')luft(d);
 else if(reit==='biome')d.append(saeulen(TX.biome.map((n,i)=>[kachelBild(i?(t===5?0x78:0x30)+i:10),t===5?tr('Blume {0}',i):n,fuenf(F.biomeHistory,i),F.biomeHistory[i*5]+' %','#20a020']).slice(1)));
 else if(reit==='leben'){const L=TX.klassen.map((n,i)=>[kachelBild(i?352+i*16+3:353),n,fuenf(F.lifeHistory,i,.5),(F.lifeHistory[i*5]/2).toFixed(0)+' %','#30b030']).filter(l=>l[2].some(Boolean));d.append(L.length?saeulen(L):el('p','matt',tr('Noch gibt es kein Leben. Es beginnt im tiefen Meer, von selbst oder durch angesiedelte Prokaryoten.')))}
 else if(reit==='technik'){const s=[1,2,3,4,5,6,7].reduce((a,i)=>a+F.civTiles[i],0);d.append(s?saeulen([1,2,3,4,5,6,7].map(i=>[kachelBild(0x40+i*4+2),TX.technik[i],[F.civTiles[i]*100/s,0,0,0,0],prozent(F.civTiles[i]*100/s,0),'#e0d020'])):el('p','matt',tr('Noch gibt es keine Zivilisation. Sie entsteht, wenn eine Tierklasse an Land ihre höchste Art erreicht.')))}
 else stand(d);
}
