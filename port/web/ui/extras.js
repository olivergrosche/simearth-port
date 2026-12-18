/* ===== Planeten speichern und laden ===== */
const LAG={alle(){try{return JSON.parse(ABLAGE.hole('se.liste')||'[]')}catch(_){return[]}},setz(l){ABLAGE.setze('se.liste',JSON.stringify(l))}};
const zuB64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
/* der ganze Zustand, auch der, den das Original beim Speichern vergisst: Das Spiel läuft danach exakt so weiter */
function sichere(){
 const f={};for(const x of FELD)if(x.art!=='T')f[x.n]=zuB64(new Uint8Array(E.memory.buffer,x.pos,x.w*x.c));
 return{v:1,name:G.name,schmutz:G.schmutz?1:0,f,start:G.start,tempo:G.tempo,an:G.an,sicht:[V.x,V.y,V.z,V.ziel]};
}
function stelleHer(s){
 for(const x of FELD)if(x.art!=='T'&&s.f[x.n]){const b=bin(s.f[x.n]);if(b.length===x.w*x.c)new Uint8Array(E.memory.buffer,x.pos,b.length).set(b)}
 G.name=s.name;G.start=s.start;Object.assign(G.an,s.an);[V.x,V.y,V.z,V.ziel]=s.sicht;V.vx=V.vy=0;G.marken=[];luftAlt=null;GA.wach=F.lifeStarted[0];
 if(s.tempo!=null){G.tempo=s.tempo;zeit()}
 info(null);zeigeGeschichte(null);$('#toast').hidden=true;G.werk=0;aktiv();ebenenAn();halten();kachelNeu();hud();
}
function bildchen(){const[c,x]=leinwand(128,64);x.imageSmoothingQuality='high';x.drawImage(Z,0,0,128,64);return c.toDataURL('image/png')}
function ablegenAls(id){
 const l=LAG.alle(),e={id:id||'p'+Date.now().toString(36),name:G.name,datum:$('#datum').textContent,zeit:Date.now(),bild:bildchen()};
 try{ABLAGE.setze('se.'+e.id,JSON.stringify(sichere()));LAG.setz([e,...l.filter(x=>x.id!==e.id)]);G.platz=e.id;G.schmutz=0;toast(tr('„{0}“ ist gespeichert.',G.name),2000);return true}
 catch(_){toast(tr('Der Speicher ist voll. Löschen Sie zuerst einen alten Planeten.'),4000);return false}
}
function lade(id){try{const s=JSON.parse(ABLAGE.hole('se.'+id));if(!s)return false;stelleHer(s);G.platz=id==='auto'?s.platz:id;G.schmutz=id==='auto'?s.schmutz??1:0;return true}catch(_){return false}}
function autosichern(){if(!G.laeuft)return;try{const s=sichere();s.platz=G.platz;s.datum=$('#datum').textContent;s.bild=bildchen();ABLAGE.setze('se.auto',JSON.stringify(s))}catch(_){}}
function planeten(){
 const d=el('div'),alt=G.name;d.style.width='860px';
 const bau=()=>{
  d.innerHTML='';const k=el('div','zeile'),n=el('input','feld');n.value=G.name;n.maxLength=18;n.setAttribute('aria-label',tr('Name des Planeten'));n.oninput=()=>{G.name=n.value||tr('Planet');hud()};
  const a=el('button','knopf',tr('Neu speichern'));a.onclick=()=>{ablegenAls();bau()};k.append(el('span','matt',tr('Planet')),n,a);
  if(G.platz&&LAG.alle().some(e=>e.id===G.platz)){const b=el('button','knopf',tr('Speichern'));b.onclick=()=>{ablegenAls(G.platz);bau()};k.append(b)}
  if(G.laeuft){d.append(k);const neuerName=()=>{const w=n.value;if(geheimFragen(w,alt))n.oninput=null};n.addEventListener('keydown',e=>{if(e.key==='Enter')neuerName()})}const L=el('div','liste');
  for(const e of LAG.alle()){
   const z=el('div','eintrag'+(e.id===G.platz?' an':'')),i=el('img');i.src=e.bild;i.style.cssText='width:128px;height:64px';
   const t=el('div');t.style.flex=1;const nm=el('div');nm.textContent=e.name;t.append(nm,el('div','klein matt',e.datum+'<br>'+new Date(e.zeit).toLocaleString(SPR==='de'?'de-DE':'en-GB',{dateStyle:'medium',timeStyle:'short'})));
   const l=el('button','knopf',tr('Laden'));l.onclick=()=>vorherFragen(()=>{if(lade(e.id)){G.laeuft=1;zu();toast(tr('Willkommen zurück auf „{0}“.',G.name),2500)}else toast(tr('Dieser Spielstand lässt sich nicht lesen.'),3000)},planeten);
   const x=el('button','knopf',tr('Löschen'));x.onclick=()=>{if(x.dataset.sicher){ABLAGE.weg('se.'+e.id);LAG.setz(LAG.alle().filter(q=>q.id!==e.id));bau()}else{x.dataset.sicher=1;x.textContent=tr('Wirklich?');setTimeout(()=>{if(x.isConnected){delete x.dataset.sicher;x.textContent=tr('Löschen')}},3000)}};
   z.append(i,t,l,x);L.append(z);
  }
  if(!L.children.length)L.append(el('p','matt',tr('Noch ist kein Planet gespeichert. Das laufende Spiel merkt sich die App von selbst.')));
  const o=el('button','knopf',tr('Original-Spielstand öffnen'));o.style.marginTop='12px';o.onclick=originalWaehlen;d.append(L,o);
 };
 bau();blatt(tr('Planeten'),d,'planeten',301);
}
function schnappschuss(){
 const[c,x]=leinwand(2048,1024);x.drawImage(Z,0,0);const u=c.toDataURL('image/png'),n='SimEarth '+G.name.replace(/[^\wäöüÄÖÜß -]/g,'')+' '+new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,19).replace(/[T:]/g,'-')+'.png';
 if(window.Geraet){toast(Geraet.bild(n,u.slice(22))?tr(PC?'Das Bild liegt im Ordner Bilder unter SimEarth.':'Das Bild liegt in der Galerie unter SimEarth.'):tr('Das Bild ließ sich nicht speichern.'),3500)}
 else{const a=el('a');a.href=u;a.download=n;a.click();toast(tr('Das Bild des Planeten ist gespeichert.'),2500)}
}

/* ===== Hilfe: Originaltexte zu jedem Symbol, lange drücken ===== */
const HALT={t:0,el:null,auf:0};
document.addEventListener('pointerdown',e=>{
 const q=e.target.closest&&e.target.closest('[data-hilfe],[data-lang]');clearTimeout(HALT.t);HALT.auf=0;if(!q)return;
 const x=e.clientX,y=e.clientY;HALT.weg=0;HALT.x=x;HALT.y=y;
 HALT.t=setTimeout(()=>{if(HALT.weg)return;HALT.auf=1;if(q.dataset.lang)q.dispatchEvent(new CustomEvent('lang'));else hilfe(q.dataset.hilfe,q.title||q.getAttribute('aria-label')||q.textContent)},600);
},true);
document.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-HALT.x,e.clientY-HALT.y)>12)HALT.weg=1},true);
for(const t of['pointerup','pointercancel'])document.addEventListener(t,()=>clearTimeout(HALT.t),true);
document.addEventListener('click',e=>{if(HALT.auf||HALT.zwei){HALT.auf=0;e.stopPropagation();e.preventDefault()}},true);
document.addEventListener('contextmenu',e=>{e.preventDefault();const q=e.target.closest&&e.target.closest('[data-hilfe]');if(q&&e.pointerType!=='touch'&&$('#hilfe').hidden)hilfe(q.dataset.hilfe,q.title||q.textContent)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList.contains('feld'))e.target.blur()});
const sauber=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
function hilfe(id,titel){
 const t=DATA.hilfe[id];if(!t)return;
 const d=$('#hilfe');d.innerHTML='';d.hidden=false;const k=el('div','titel'),h=el('span','gross gelb');h.textContent=titel||tr('Hilfe');const x=el('button','knopf',tr('Schließen'));x.onclick=()=>d.hidden=true;k.append(h,x);
 const p=el('div','text');p.innerHTML=t.split('\n').map(z=>z.trim()?'<p>'+sauber(z).replace(/\t/g,'&nbsp;&nbsp;')+'</p>':'').join('');d.append(k,p);
}
function glossar(){
 const d=el('div');d.style.width='940px';const L=DATA.glossar,A=[...new Set(L.map(e=>e[0][0].toUpperCase().normalize('NFD')[0]))].sort(),r=el('div','buchstaben'),t=el('div','text');
 for(const a of A){const b=el('button','knopf',a);b.onclick=()=>{r.querySelectorAll('button').forEach(q=>q.classList.toggle('an',q===b));t.innerHTML=L.filter(e=>e[0][0].toUpperCase().normalize('NFD')[0]===a).map(e=>'<p><span class="gelb">'+sauber(e[0])+'</span> '+sauber(e[1])+'</p>').join('');t.scrollTop=0};r.append(b)}
 d.append(r,t);blatt(tr('Glossar'),d,'glossar');r.firstChild.click();
}
function schritte(n=0){
 const S=TX.schritte;document.querySelectorAll('.zeigt').forEach(e=>e.classList.remove('zeigt'));const d=$('#geschichte');
 if(n>=S.length){d.hidden=true;return}
 const[t,x,ziel]=S[n];zu();d.onclick=null;d.hidden=false;d.innerHTML='';if(ziel)document.querySelectorAll(ziel).forEach(e=>e.classList.add('zeigt'));
 const r=el('div','',`<div class="gelb gross">${t}</div><p>${x}</p>`),k=el('div','zeile');r.style.flex=1;
 const w=el('button','knopf',n===S.length-1?tr('Los geht’s'):tr('Weiter'));w.onclick=()=>schritte(n+1);k.append(w);if(n<S.length-1){const a=el('button','knopf',tr('Beenden'));a.onclick=()=>schritte(99);k.append(a)}
 k.append(el('span','matt',tr('{0} von {1}',n+1,S.length)));r.append(k);d.append(r);
}

/* ===== Einstellungen ===== */
const EIN={meldungen:1,springen:0,seitEpoche:0,orte:1};
function einMerken(){ABLAGE.setze('se.ein',JSON.stringify({...EIN,musik:TON.musik,effekt:TON.effekt,laut:TON.laut,monitor:TON.monitor,quelle:TON.quelle}))}
function einLaden(){try{const s=JSON.parse(ABLAGE.hole('se.ein')||'{}');for(const k in EIN)if(k in s)EIN[k]=s[k];for(const k of['musik','effekt','laut','monitor','quelle'])if(k in s)TON[k]=s[k]}catch(_){}}
function einstellungen(){
 const d=el('div');d.style.cssText='width:760px;display:grid;grid-template-columns:1fr 1fr;gap:8px';
 const s=(n,o,k,h,f)=>{const b=el('button','knopf schalter');const z=()=>{b.innerHTML=`<span>${n}</span><span>${tr(o[k]?'ein':'aus')}</span>`;b.classList.toggle('an',!!o[k])};b.title=n;if(h)b.dataset.hilfe=h;b.onclick=()=>{o[k]=o[k]?0:1;z();einMerken();f&&f()};z();return b};
 d.append(s(tr('Musik'),TON,'musik',305,()=>{if(TON.musik)musik(LIED.szenario[F.scenario[0]]||1);else musikAus()}),s(tr('Geräusche'),TON,'effekt',305),s(tr('Mitteilungen'),EIN,'meldungen',305),s(tr('Zu Ereignissen springen'),EIN,'springen',305),s(tr('Datum seit Epochenbeginn'),EIN,'seitEpoche',306,hud),s(tr('Ortsnamen auf der Karte'),EIN,'orte',302),s(tr('Tonmonitor'),TON,'monitor',307));
 const l=el('div','regler breit');l.style.gridColumn='1/3';const z=el('div','zug'),k=el('b');z.append(k);const zeige=()=>k.style.left=`calc(${TON.laut*10}% - ${TON.laut*2.8}px)`;
 const ziehe=e=>{const r=z.getBoundingClientRect();TON.laut=clamp(Math.round(((e.clientX-r.left)/SK-14)/(r.width/SK-28)*10),0,10);zeige();tonLaut()};
 z.onpointerdown=e=>{try{z.setPointerCapture(e.pointerId)}catch(_){}z.zieht=1;ziehe(e)};z.onpointermove=e=>{if(z.zieht)ziehe(e)};z.onpointerup=z.onpointercancel=()=>{if(z.zieht){z.zieht=0;einMerken();klang('leben')}};zeige();l.append(el('label','',tr('Lautstärke')),z);
 const q=el('div');q.style.gridColumn='1/3';q.append(el('div','matt',tr('Woraus Tonmonitor und Datensong ihre Töne machen')));const w=el('div','reiter');w.style.margin='6px 0';
 TX.quellen.forEach((n,i)=>{const b=el('button','knopf'+(TON.quelle===i?' an':''),n);b.onclick=()=>{TON.quelle=i;einMerken();w.querySelectorAll('button').forEach((x,j)=>x.classList.toggle('an',j===i));signal(datenWert(i,8))};w.append(b)});
 const p=el('button','knopf',tr('Datensong spielen'));p.dataset.hilfe=307;p.title=tr('Datensong');p.onclick=datensong;q.append(w,p);d.append(l,q);
 if(KARTE){const z=el('div','zeile');z.style.gridColumn='1/3';z.append(el('span','matt',tr('Sprache')));for(const[k,n]of[['de','Deutsch'],['en','English']]){const b=el('button','knopf'+(k===SPR?' an':''),n);b.onclick=()=>{if(k!==SPR){autosichern();spracheSetzen(k)}};z.append(b)}if(SPR==='de'&&!DATA.deutscheTexte)z.append(el('span','klein matt',tr('Die Hilfetexte sind englisch, weil die deutsche DOS-Ausgabe fehlt.')));d.append(z);
  if(window.Geraet&&(!DATA.adlib||SPR==='de'&&!DATA.deutscheTexte)){const y=el('div','zeile'),b=el('button','knopf',tr('DOS-Fassung hinzufügen'));y.style.gridColumn='1/3';b.onclick=()=>{window.ordnerDa=()=>{autosichern();location.reload()};Geraet.ordner()};y.append(b,el('span','klein matt',tr('für den AdLib-Klang der Musik')));d.append(y)}}
 blatt(tr('Einstellungen'),d,'ein',305);
}
function menue(){
 const d=el('div');d.style.cssText='display:grid;gap:8px;width:420px';
 for(const[n,f]of[[tr('Neuer Planet'),neu],[tr('Planeten laden und speichern'),planeten],[tr('Bild des Planeten sichern'),()=>{zu();schnappschuss()}],[tr('Einstellungen und Ton'),einstellungen],[tr('Erste Schritte'),()=>schritte()],[tr('Glossar'),glossar],...(PC?[[tr('Vollbild'),()=>{zu();Geraet.vollbild()}],[tr('Spiel beenden'),()=>{autosichern();Geraet.ende()}]]:[])]){const b=el('button','knopf',n);b.onclick=f;d.append(b)}
 d.append(el('p','klein matt',tr('Halten Sie ein Symbol, ein Schild oder einen Regler gedrückt: Dann erklärt es sich selbst.')));blatt(tr('Menü'),d,'menue');
}
/* Android: Zurück-Taste schließt, was offen ist */
window.zurueck=()=>{
 if(!$('#hilfe').hidden){$('#hilfe').hidden=true;return true}
 if(G.blatt||!$('#blatt').hidden){zu();return true}
 if(!$('#palette').hidden){palette(0);return true}
 if(G.info){info(null);return true}
 if(G.werk){G.werk=0;aktiv();return true}
 return false;
};
window.ruhe=()=>{autosichern();if(TON.ctx)TON.ctx.suspend()};
window.weiter=()=>{if(TON.ctx)TON.ctx.resume()};
document.addEventListener('visibilitychange',()=>document.hidden?window.ruhe():window.weiter());

/* ===== Titelbild ===== */
function titel(){
 const d=$('#titel'),i=img('b2000',1);i.style.cssText='height:calc(100% - 96px);width:auto';d.innerHTML='';d.hidden=false;const k=el('div','titelwahl');
 const weg=f=>()=>{tonBereit();d.hidden=true;G.titel=0;f()};
 const da=ABLAGE.hole('se.auto');
 if(da){const b=el('button','knopf gross',tr('Weiterspielen'));b.onclick=weg(()=>{if(lade('auto')){G.laeuft=1;musik(LIED.szenario[F.scenario[0]])}else{ABLAGE.weg('se.auto');neu()}});k.append(b)}
 const n=el('button','knopf gross',tr('Neuer Planet'));n.onclick=weg(neu);k.append(n);
 if(LAG.alle().length){const l=el('button','knopf gross',tr('Laden'));l.onclick=weg(planeten);k.append(l)}
 d.append(i,k);G.titel=1;musik(LIED.titel);
}
