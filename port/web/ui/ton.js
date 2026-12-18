/* ===== Ton: Lieder und Geräusche des Originals, Klang aus snd.c (AdLib) ===== */
const TON={ctx:null,musik:1,effekt:1,laut:8,monitor:0,quelle:1,puffer:{},lied:0,quell:null,letzter:0};
/* Lied je Szenario und Anlass, wie im Original */
const LIED={titel:1,klasse:2,technik:3,neu:5,geschichte:6,alarm:7,epoche:19,szenario:{4:15,5:11,6:13,7:14,8:17,9:16,10:18,11:20}};
function tonBereit(){
 if(G.stumm)return null;
 if(!TON.ctx){
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;
  TON.ctx=new C({sampleRate:44100});TON.haupt=TON.ctx.createGain();TON.haupt.connect(TON.ctx.destination);tonLaut();
  new Uint8Array(E.memory.buffer).set(bin(DATA.instrumente),E.snd_inst());E.snd_init();
 }
 if(TON.ctx.state==='suspended')TON.ctx.resume();
 return TON.ctx;
}
function tonLaut(){if(TON.haupt)TON.haupt.gain.value=Math.pow(TON.laut/10,1.6)*.8}
function rendere(bytes){
 const u=new Uint8Array(E.memory.buffer);u.set(bytes,E.snd_in());E.snd_start(1,bytes.length);
 const t=[];while(t.length<600&&E.snd_render(1,4096))t.push(new Float32Array(E.memory.buffer,E.snd_out(),4096).slice());
 let n=t.length*4096;const b=TON.ctx.createBuffer(1,Math.max(1,n),44100),d=b.getChannelData(0);t.forEach((x,i)=>d.set(x,i*4096));return b;
}
function spiele(b,pegel){const q=TON.ctx.createBufferSource(),g=TON.ctx.createGain();g.gain.value=pegel;q.buffer=b;q.connect(g);g.connect(TON.haupt);q.start();return{q,g}}
function musikAus(){const a=TON.quell;if(!a)return;TON.quell=null;TON.lied=0;a.g.gain.setTargetAtTime(0,TON.ctx.currentTime,.08);a.q.stop(TON.ctx.currentTime+.5)}
/* sanft: ein laufendes Stück nicht abbrechen (Anlässe, die oft kommen) */
function musik(n,sanft){
 if(!TON.musik||!DATA.lieder[n]||!tonBereit())return;
 if(TON.quell&&(TON.lied===n||sanft))return;
 musikAus();
 const b=TON.puffer[n]||(TON.puffer[n]=rendere(bin(DATA.lieder[n]))),a=spiele(b,.75);
 TON.quell=a;TON.lied=n;a.q.onended=()=>{if(TON.quell===a){TON.quell=null;TON.lied=0}};
}
function klang(name){
 if(!TON.effekt||!tonBereit())return;
 const k=typeof name==='string'?name:null,b=k?TON.puffer[k]||(TON.puffer[k]=rendere(bin(DATA.klang[k]))):rendere(name);spiele(b,.9);
}
const note=(t,p,i,v)=>[t&255,t>>8,p<<2&255,i<<4|v];
const ton=n=>klang([...note(0,n+31,1,15),...note(711,0,0,0),...note(711,63,0,15)]);              /* 1000:51e0: kurzer Ton beim Bewegen und Malen */
const signal=n=>klang([...note(0,n+1,12,15),...note(2560,0,12,15),...note(2560,63,0,15)]);       /* 1000:5168: Fehlerton (20) und Tonmonitor */
/* 1000:5281: Mittelwert einer Breitenlage, 0..31 */
function datenWert(q,i){
 let s=0;
 if(q===0){for(let x=0;x<128;x+=8)s+=F.tileMap[x*64+i*4]&31;return s>>4&31}
 if(q<4){const A=[0,F.airTemp,F.rainMap,F.seaTemp][q];for(let x=0;x<64;x+=4)s+=A[x*32+i*2];return s>>7&31}
 if(q===4){for(let x=0;x<128;x+=8)s+=F.tileMap[x*64+i*4]>>5&7;return s>>2&31}
 if(q===5){for(let x=0;x<128;x+=4)s+=F.lifeMap[x*64+i*4];return Math.min(31,s>>3)}
 for(let x=0;x<128;x+=8)s+=F.tileMap[x*64+i*4]>>8&63;return s>>4&31;
}
function datensong(){const e=[];for(let i=0;i<16;i++)e.push(...note(i*2560,datenWert(TON.quelle,i)+12,0,15));e.push(...note(40960,63,0,15));musikAus();klang(e)}
function tonmonitor(t){
 if(!TON.monitor||t-TON.letzter<15125||TEMPO[G.tempo][0]===0)return;
 TON.letzter=t;let s=0;for(let i=0;i<16;i++)s+=datenWert(TON.quelle,i);signal(s>>4);
}
