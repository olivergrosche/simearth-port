// Neuer-Nutzer-Test der Windows-Fassung (bin/frei/windows), stumm und ausserhalb des Bildschirms: alle Wege, an die Originaldateien zu kommen,
// beide Sprachen, alle Startvarianten, Speichern, Beenden, Wiederkommen.   node pruef_windows.js <Arbeitsordner> [Bilderordner] [ausgepacktes ZIP]
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),{starte,warte}=require('./cdp.js');
const R=path.resolve(__dirname,'..'),A=path.resolve(process.argv[2]),BILD=process.argv[3];let f=0,n=0;
const ok=(w,b,x='')=>{n++;if(!b)f++;console.log(b?'  ok  ':'FEHLER',w,x)};
const frisch=name=>{const d=path.join(A,name);fs.rmSync(d,{recursive:true,force:true});fs.cpSync(process.argv[4]||R+'/bin/frei/windows',d,{recursive:true});return d};
const dateien=(von,nach)=>{fs.mkdirSync(nach,{recursive:true});for(const x of fs.readdirSync(von))if(/\.(exe|dat|ndx|ovl)$/i.test(x))fs.copyFileSync(von+'/'+x,nach+'/'+x)};
const zip=(von,ziel)=>execFileSync('py',['-3','-I','-c','import sys,os,zipfile\nz=zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED)\nfor d,_,F in os.walk(sys.argv[1]):\n  for x in F: z.write(os.path.join(d,x),os.path.relpath(os.path.join(d,x),sys.argv[1]))\nz.close()',von,ziel]);
const titel="!document.querySelector('#einricht')&&typeof G!=='undefined'&&G.titel===1&&!!document.querySelector('.titelwahl')";
(async()=>{
 fs.mkdirSync(A,{recursive:true});const q=path.join(A,'quelle');fs.rmSync(q,{recursive:true,force:true});dateien(R+'/orig/win',q+'/Maxis/SimEarth Win');dateien(R+'/orig/dos',q+'/Maxis/simearth dos');
 /* Nachbarspiele mit gleichnamigen Dateien und ein ZIP dürfen nicht mitkommen */
 fs.mkdirSync(q+'/Andere');for(const x of['SHARED.DAT','SHARED.NDX','LANGUAGE.DAT','LANGUAGE.NDX','SIM.ZIP'])fs.writeFileSync(q+'/Andere/'+x,'fremd');
 let d,s;
 console.log('1 Ordner wählen');d=frisch('a');s=await starte(d,{quelle:q});ok('Einrichtung',await s.bis("!!document.querySelector('#einricht button')"));
 await s.js("[...document.querySelectorAll('#einricht button')][0].click()");ok('Titelbild',await s.bis(titel));ok('Dateien in Game',fs.existsSync(d+'/Game/windows/WGAIA.EXE')&&fs.existsSync(d+'/Game/dos/LANGUAGE.DAT')||fs.existsSync(d+'/Game/dos/language.dat'));
 ok('nichts Fremdes kopiert',fs.readdirSync(d+'/Game').sort().join()==='dos,windows'&&['windows','dos'].every(o=>fs.readdirSync(d+'/Game/'+o).every(x=>fs.statSync(d+'/Game/'+o+'/'+x).size>20)),fs.readdirSync(d+'/Game').join());ok('AdLib und deutsche Texte',await s.js('DATA.adlib&&DATA.deutscheTexte'));ok('Fehlermeldungen',!s.meldungen.length,s.meldungen.join('|'));ok('Ende',await s.ende()===0);
 console.log('2 ZIP wählen');d=frisch('b');zip(q,A+'/spiel.zip');s=await starte(d);await s.bis("!!document.querySelector('#einricht button')");
 await s.ruf('Page.setInterceptFileChooserDialog',{enabled:true});const wahl=async datei=>{await s.js("window.__i=null;{const c=HTMLInputElement.prototype.click;HTMLInputElement.prototype.click=function(){window.__i=this}}[...document.querySelectorAll('#einricht button')][1].click()");const o=await s.ruf('Runtime.evaluate',{expression:'window.__i'});await s.ruf('DOM.setFileInputFiles',{files:[datei],objectId:o.result.result.objectId});await s.js("window.__i.files.length")};
 fs.writeFileSync(A+'/leer.zip',Buffer.from('504b0506'+'00'.repeat(18),'hex'));await wahl(A+'/leer.zip');ok('falsches ZIP abgelehnt',await s.bis("!!document.querySelector('#einricht .fehler')",4000),await s.js("document.querySelector('#einricht .fehler')?.textContent"));
 await wahl(A+'/spiel.zip');ok('Titelbild',await s.bis(titel));ok('Dateien in Game',fs.existsSync(d+'/Game/windows/WGAIA.EXE')&&fs.existsSync(d+'/Game/dos/SIMEARTH.EXE'));ok('Ende',await s.ende()===0);
 s=await starte(d);ok('zweiter Start ohne Einrichtung',await s.bis(titel));await s.ende();
 console.log('3 nur Windows-Fassung, von Quiver nach Game gelegt');d=frisch('c');dateien(R+'/orig/win',d+'/Game');fs.mkdirSync(d+'/Saves',{recursive:true});fs.writeFileSync(d+'/Saves/se.sprache.json','en');
 s=await starte(d);ok('Titelbild',await s.bis(titel));ok('englisch',await s.js("SPR==='en'&&document.querySelector('.titelwahl').innerText"),await s.js("document.querySelector('.titelwahl').innerText.replace(/\\n+/g,' | ')"));ok('Ersatzklang',await s.js('!DATA.adlib'));
 if(BILD)await s.bild(BILD+'/titel-en.png');
 /* deutsche Reste in der englischen Oberfläche: alle Tafeln öffnen und Text sammeln */
 const deutsch=/[äöüß„“]|\b(und|der|die|das|nicht|kein|keine|noch|von|mit|Jahre|Leben|Schließen|Weiter|Regen|Luft)\b/i;let reste=new Set;
 const sammle=async()=>{const t=await s.js("[...document.querySelectorAll('#g *')].filter(e=>e.offsetParent!==null&&!e.children.length).map(e=>e.textContent).concat([...document.querySelectorAll('#g [title],#g [aria-label]')].map(e=>e.title||e.getAttribute('aria-label'))).join('\\n')");for(const z of t.split('\n'))if(deutsch.test(z))reste.add(z.slice(0,80))};
 await s.js("[...document.querySelectorAll('.titelwahl button')].find(b=>/New/.test(b.textContent)).click()");await sammle();if(BILD)await s.bild(BILD+'/neu-en.png');
 let starts=0;
 for(const[sz,alter]of[[4,1],[4,2],[4,3],[4,4],[5,1],[6,1],[7,1],[8,1],[9,1],[10,1],[11,1]]){
  await s.js(`zu();neuesSpiel(${sz},${alter},1);G.tempo=1;zeit();for(let i=0;i<150;i++)E.sim_timer_tick();kachelNeu();hud();G.titel=0;document.querySelector('#titel').hidden=true`);await sammle();
  for(const r of['stand','verlauf','luft','biome','leben','technik','drift']){await s.js(`berichte('${r}')`);await sammle();if(BILD&&sz===8&&r==='stand')await s.bild(BILD+'/bericht-en.png')}
  for(const m of['geo','atm','bio','ziv']){await s.js(`modell('${m}')`);await sammle();if(BILD&&sz===8&&m==='atm')await s.bild(BILD+'/modell-en.png')}
  await s.js("zu();for(const t of[[10,20],[40,30],[70,12],[100,40]]){info({x:t[0],y:t[1]},100)}");await sammle();if(BILD&&sz===8)await s.bild(BILD+'/erde-en.png');starts++;
 }
 for(const x of['einstellungen()','menue()','planeten()','gaiaGross()','glossar()',...Array.from({length:8},(_,i)=>`schritte(${i})`),...[4,5,6,8].map(w=>`G.werk=${w};palette(${w});aktiv()`)]){await s.js(`zu();info(null);${x}`);await warte(120);await sammle();if(BILD&&/^(ein|menue)/.test(x))await s.bild(BILD+'/'+x.slice(0,5)+'-en.png')}
 await s.js("G.werk=0;palette(0);aktiv();schritte(99)");
 ok('alle Startvarianten',starts===11);ok('keine deutschen Reste',!reste.size,[...reste].join(' | '));ok('Hilfe englisch',await s.js("hilfe(100,'x');document.querySelector('#hilfe').innerText.includes('cities on the planet')"));
 console.log('4 Speichern, Tasten, Sprache, Wiederkommen');
 await s.js("zu();neuesSpiel(8,1,1);G.name='Test Earth';G.tempo=2;zeit();ablegenAls()");ok('Datei geschrieben',fs.readdirSync(d+'/Saves').some(x=>/^se\.p.*\.json$/.test(x)));
 const taste=async(key,code)=>{await s.ruf('Input.dispatchKeyEvent',{type:'keyDown',key,code:code||key,text:key.length===1?key:undefined});await s.ruf('Input.dispatchKeyEvent',{type:'keyUp',key,code:code||key})};
 await s.js("document.activeElement.blur()");await taste(' ','Space');ok('Leertaste hält an',await s.js('G.tempo===0'));await taste(' ','Space');ok('Leertaste läuft weiter',await s.js('G.tempo===2'));
 const x0=await s.js('V.x');await taste('ArrowRight');ok('Pfeiltaste schiebt',await s.js('V.x')!==x0);await s.js('menue()');await taste('Escape');ok('Esc schließt',await s.js("document.querySelector('#blatt').hidden"));
 const jahr=await s.js('F.years[0]');await s.js('G.tempo=0;autosichern()');ok('Ende',await s.ende()===0);
 s=await starte(d);await s.bis(titel);ok('Weiterspielen angeboten',await s.js("/Continue/.test(document.querySelector('.titelwahl').innerText)&&/Load/.test(document.querySelector('.titelwahl').innerText)"));
 await s.js("[...document.querySelectorAll('.titelwahl button')][0].click()");ok('derselbe Planet',await s.js("G.name")==='Test Earth'&&await s.js('F.years[0]')>=jahr,await s.js("G.name+' '+F.years[0]"));
 s.js("spracheSetzen('de')").catch(()=>{});await warte(1200);ok('auf Deutsch umgeschaltet',await s.bis(titel+"&&SPR==='de'&&/Weiterspielen/.test(document.querySelector('.titelwahl').innerText)"));
 ok('Fehlermeldungen',!s.meldungen.length,s.meldungen.join('|'));ok('Ende',await s.ende()===0);
 d=path.join(A,'c');s=await starte(d,{quelle:q+'/Maxis/simearth dos'});await s.bis(titel);ok('vorher ohne AdLib',await s.js('!DATA.adlib'));await s.js("einstellungen();[...document.querySelectorAll('#blatt button')].find(b=>/DOS/.test(b.textContent)).click()");await warte(1500);
 ok('DOS-Fassung nachgereicht',await s.bis(titel+'&&DATA.adlib&&DATA.deutscheTexte'));ok('Planeten noch da',await s.js("/Laden/.test(document.querySelector('.titelwahl').innerText)"));await s.ende();
 console.log('5 beschädigte und unbekannte Dateien');d=frisch('d');dateien(R+'/orig/win',d+'/Game');const e=fs.readFileSync(d+'/Game/WGAIA.EXE');const stelle=e.indexOf(Buffer.from('Zzzzzzzzzz'));e.fill(7,stelle+0x200,stelle+0x2800);fs.writeFileSync(d+'/Game/WGAIA.EXE',e);
 s=await starte(d);ok('unbekannte Ausgabe gemeldet',await s.bis("/WGAIA/.test(document.querySelector('#einricht .fehler')?.textContent||'')"),await s.js("document.querySelector('#einricht .fehler')?.textContent"));await s.ende();
 fs.rmSync(d+'/Game/HCEGAIA.NDX');s=await starte(d);ok('fehlende Datei gemeldet',await s.bis("/HCEGAIA/.test(document.querySelector('#einricht .fehler')?.textContent||'')"));await s.ende();
 console.log(n,'Prüfungen,',f,'Fehler');process.exit(f?1:0);
})().catch(e=>{console.error('ABBRUCH',e);process.exit(1)});
