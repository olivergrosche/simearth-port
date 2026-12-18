// Fernsteuerung der Windows-Fassung zum Prüfen: startet SimEarthTouch.exe stumm ausserhalb des Bildschirms und führt Ausdrücke in der Seite aus.
// const{starte}=require('./cdp'); const s=await starte(ordner); await s.js('1+1'); await s.bild('x.png'); await s.ende()
const{spawn}=require('child_process'),fs=require('fs'),path=require('path');
const warte=ms=>new Promise(r=>setTimeout(r,ms));
async function starte(ordner,{port=9377,quelle='1',versteckt=0}={}){
 const exe=path.join(ordner,'SimEarthTouch.exe'),env={...process.env};if(!versteckt)env.SIMEARTH_TEST=quelle;      /* versteckt: der normale Start, aber auf einem unsichtbaren Desktop */
 const p=spawn(versteckt?'py':exe,versteckt?['-3',path.join(__dirname,'versteckt.py'),exe,'--mute']:['--mute'],{env:{...env,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:`--remote-debugging-port=${port} --disable-features=CalculateNativeWinOcclusion`},stdio:['ignore','ignore','inherit']});
 let aus=null;p.on('exit',c=>aus=c??-1);let t;
 for(let i=0;i<100&&!t;i++){await warte(200);if(aus!==null)throw new Error('Programm beendet: '+aus);try{t=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page'&&x.url.includes('simearth.example'))}catch(_){}}
 if(!t)throw new Error('keine Seite');
 const w=new WebSocket(t.webSocketDebuggerUrl);await new Promise((r,f)=>{w.onopen=r;w.onerror=f});let n=0;const offen=new Map,meldungen=[];
 w.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){offen.get(m.id)?.(m);offen.delete(m.id)}else if(m.method==='Runtime.exceptionThrown')meldungen.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);else if(m.method==='Log.entryAdded')meldungen.push(m.params.entry.text+' '+(m.params.entry.url||''))};
 const ruf=(method,params={},ms=30000)=>new Promise((r,x)=>{const i=++n,u=setTimeout(()=>{offen.delete(i);x(new Error('keine Antwort auf '+method+(aus!==null?', Programm beendet: '+aus:'')))},ms);offen.set(i,m=>{clearTimeout(u);r(m)});w.send(JSON.stringify({id:i,method,params}))});
 await ruf('Runtime.enable');await ruf('Log.enable');await ruf('Page.enable');
 const js=async x=>{const r=await ruf('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true,replMode:true});if(r.result.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text);return r.result.result.value};
 return{js,ruf,meldungen,pid:p.pid,lebt:()=>aus===null,bild:async f=>fs.writeFileSync(f,Buffer.from((await ruf('Page.captureScreenshot',{format:'png'})).result.data,'base64')),
  bis:async(x,ms=15000)=>{const t0=Date.now();while(Date.now()-t0<ms){try{if(await js(x))return true}catch(_){}await warte(150)}return false},
  ende:async()=>{js('Geraet.ende()').catch(()=>{});for(let i=0;i<40&&aus===null;i++)await warte(150);const c=aus;if(aus===null)p.kill();return c}};
}
module.exports={starte,warte};
