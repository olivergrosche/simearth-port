'use strict';
/* Runs first: storage, language, and (edition without game data) the import of the player's own files. Then starts the program in #programm */
if(!window.Geraet&&window.chrome&&chrome.webview&&chrome.webview.hostObjects)window.Geraet=chrome.webview.hostObjects.sync.geraet;
const PC=!!(window.chrome&&chrome.webview);
/* Ablage: in der App sofort in Dateien (der Browserspeicher schreibt erst Sekunden später), im PC-Browser localStorage */
const ABLAGE=window.Geraet?{hole:k=>Geraet.lies(k),setze:(k,v)=>{if(!Geraet.schreibe(k,v))throw new Error('voll')},weg:k=>Geraet.loesche(k)}
 :{hole:k=>localStorage.getItem(k),setze:(k,v)=>localStorage.setItem(k,v),weg:k=>localStorage.removeItem(k)};
const SPR=KARTE?ABLAGE.hole('se.sprache')||(navigator.language.startsWith('de')?'de':'en'):'de',TX=SPR==='de'?TXD:TXE;
const tr=(s,...a)=>(SPR==='en'&&EN[s]||s).replace(/\{(\d)\}/g,(_,i)=>a[i]);
const spracheSetzen=s=>{ABLAGE.setze('se.sprache',s);location.reload()};
document.documentElement.lang=SPR;
(async()=>{
 const aus64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),nach64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
 const NOETIG=['WGAIA.EXE','HCEGAIA.DAT','HCEGAIA.NDX','SHARED.DAT','SHARED.NDX'],DOS=['SIMEARTH.EXE','LANGUAGE.DAT','LANGUAGE.NDX'],ALLE=new Set([...NOETIG,...DOS]);
 const teile=p=>{const a=p.replace(/\\/g,'/').split('/'),n=a.pop().toUpperCase();return[a.join('/'),n]};
 /* ZIP: only the entries with the names above */
 async function zip(u,wo){
  const d=new DataView(u.buffer,u.byteOffset,u.length),o=[];let e=u.length-22;while(e>=0&&d.getUint32(e,true)!==0x06054b50)e--;if(e<0)return o;
  let p=d.getUint32(e+16,true);
  for(let n=d.getUint16(e+10,true);n>0&&p+46<=u.length&&d.getUint32(p,true)===0x02014b50;n--){
   const art=d.getUint16(p+10,true),g=d.getUint32(p+20,true),l=d.getUint16(p+28,true),q=d.getUint32(p+42,true),name=new TextDecoder().decode(u.subarray(p+46,p+46+l)),[ord,datei]=teile(name);
   if(ALLE.has(datei)&&(art===0||art===8)){
    const s=q+30+d.getUint16(q+26,true)+d.getUint16(q+28,true),r=u.subarray(s,s+g);
    o.push({o:wo+'/'+ord,n:datei,lade:async()=>art?new Uint8Array(await new Response(new Blob([r]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()):r});
   }
   p+=46+l+d.getUint16(p+30,true)+d.getUint16(p+32,true);
  }
  return o;
 }
 /* L: [{o: folder, n: NAME, lade}] -> {win, dos} of the first complete Windows folder and the best DOS folder */
 async function suche(L){
  const G={};for(const f of L)(G[f.o.toLowerCase()]??={})[f.n]=f;
  const hol=async(g,N)=>{const r={};for(const n of N)if(g[n])r[n]=await g[n].lade();return r};
  const w=Object.values(G).find(g=>NOETIG.every(n=>g[n])),D=[];
  for(const g of Object.values(G))if(!g['WGAIA.EXE']&&(g['SIMEARTH.EXE']||g['LANGUAGE.DAT']))D.push(await hol(g,DOS));
  const deutsch=d=>d['LANGUAGE.DAT']&&new TextDecoder('latin1').decode(d['LANGUAGE.DAT']).includes('Epoche')?1:0;
  D.sort((a,b)=>(deutsch(b)-deutsch(a))*(SPR==='de'?1:0)||!!b['SIMEARTH.EXE']-!!a['SIMEARTH.EXE']);
  return{win:w?await hol(w,NOETIG):null,halb:!w&&Object.values(G).find(g=>g['WGAIA.EXE']),dos:D[0]||{}};
 }
 async function vomGeraet(){
  const L=[];
  for(const f of JSON.parse(Geraet.dateien())){const[o,n]=teile(f);if(/\.zip$/i.test(n))L.push(...await zip(aus64(Geraet.datei(f)),f));else if(ALLE.has(n))L.push({o,n,lade:async()=>aus64(Geraet.datei(f))})}
  return L;
 }
 const merken=F=>{if(window.Geraet)for(const[k,d]of[['windows',F.win||{}],['dos',F.dos]])for(const n in d)Geraet.legeAb(k+'/'+n,nach64(d[n]))};
 let fehler='';
 const baue=F=>{
  if(!F.win){fehler=F.halb?tr('Im Ordner von WGAIA.EXE fehlen Dateien. Nötig sind {0}.',NOETIG.join(', ')):'';return null}
  try{return importiere(F.win,F.dos,KARTE,SPR==='de')}
  catch(e){fehler=e.message==='ausgabe'?tr('Diese Ausgabe von WGAIA.EXE kennt das Programm noch nicht (Kennung {0}). Bitte melden Sie sie auf der Projektseite.',e.pruef+'-'+F.win['WGAIA.EXE'].length):tr('Die Dateien lassen sich nicht lesen. Vielleicht sind sie beschädigt.');return null}
 };
 function einrichten(){
  return new Promise(fertig=>{
   const d=document.createElement('div');d.id='einricht';document.body.append(d);
   const kaputt=()=>{fehler=tr('Die Dateien lassen sich nicht lesen. Vielleicht sind sie beschädigt.');male()};
   const nimm=async L=>{try{await nehme(L)}catch(_){kaputt()}};
   const nehme=async L=>{const F=await suche(L),D=baue(F);if(D){merken(F);d.remove();fertig(D)}else{if(!F.win&&!F.halb)fehler=tr('Dort liegt keine Windows-Fassung von SimEarth.');male()}};
   const male=()=>{
    d.innerHTML='';const k=document.createElement('div');d.append(k);
    const t=(a,s)=>{const e=document.createElement(a);e.textContent=s;k.append(e);return e};
    t('h1','SimEarth');t('p',tr('Dieses Programm enthält keine Spieldaten. Es braucht Ihr eigenes SimEarth für Windows 3.x, also den Ordner mit WGAIA.EXE.'));
    t('p',tr('Haben Sie auch die DOS-Fassung, dann nehmen Sie sie mit: Aus ihr kommt der AdLib-Klang der Musik, aus der deutschen DOS-Ausgabe kommen die deutschen Hilfetexte.'));
    const z=t('div','');z.className='knoepfe';const knopf=(s,f)=>{const b=document.createElement('button');b.textContent=s;b.onclick=f;z.append(b);return b};
    const frage=(attr,f)=>{const i=document.createElement('input');i.type='file';Object.assign(i,attr);i.onchange=()=>i.files.length&&f([...i.files]);i.click()};
    knopf(tr('Ordner wählen'),()=>{if(window.Geraet)Geraet.ordner();else frage({webkitdirectory:true},A=>nimm(A.map(f=>{const[o,n]=teile(f.webkitRelativePath);return{o,n,lade:async()=>new Uint8Array(await f.arrayBuffer())}}).filter(f=>ALLE.has(f.n))))});
    knopf(tr('ZIP-Datei wählen'),()=>frage({accept:'.zip',multiple:true},async A=>{try{const L=[];for(const f of A)L.push(...await zip(new Uint8Array(await f.arrayBuffer()),f.name));await nehme(L)}catch(_){kaputt()}}));
    knopf(SPR==='de'?'English':'Deutsch',()=>spracheSetzen(SPR==='de'?'en':'de')).className='leise';
    if(window.Geraet&&!PC)t('p',tr('Den Ordner „Download“ selbst gibt Android nicht frei, einen Ordner darin schon. Ein ZIP darf überall liegen.')).className='klein';
    if(PC)t('p',tr('Sie können die Ordner auch selbst in den Ordner „Game“ neben dem Programm legen und es neu starten.')).className='klein';
    if(fehler)t('p',fehler).className='fehler';
   };
   window.ordnerDa=async()=>{fehler='';nimm(await vomGeraet())};male();
  });
 }
 if(document.readyState==='loading')await new Promise(r=>addEventListener('DOMContentLoaded',r));      /* #programm stands further down */
 if(!DATA){
  DATA=(window.Geraet&&baue(await suche(await vomGeraet())))||await einrichten();
  DATA.wasm=WASM;
 }
 const s=DATA.saetze;if(SPR==='en'&&s){TXE.gaia.ruhe=[...s.ruhe];for(const i of[1,2,3,4])TXE.gaia[i]=s['g'+i];TXE.krieg=[[s.krieg[0],s.krieg[1]],[s.krieg[2],s.krieg[3]]]}
 document.fonts.add(await new FontFace('Gaia',aus64(DATA.font)).load());
 const p=document.createElement('script');p.textContent=document.getElementById('programm').textContent;document.body.append(p);
})();
