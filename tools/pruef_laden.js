// Verändert "Original-Spielstand laden und danach den eigenen Planeten zurückholen" den weiteren Verlauf? (gleicher Ablauf wie in der App)
const fs=require('fs'),DATA=JSON.parse(fs.readFileSync(__dirname+'/../bin/app/daten.json','utf8'));
const bin=s=>Uint8Array.from(Buffer.from(s,'base64')),RO={},RS={};
const{exports:E}=new WebAssembly.Instance(new WebAssembly.Module(bin(DATA.wasm)),{js:{msg(){},res:(t,i)=>RO[t+'/'+i]||0,ressize:(t,i)=>RS[t+'/'+i]||0,sin:Math.sin,pow:Math.pow}});
const b=E.memory.buffer,u=new Uint8Array(b),d=new DataView(b),F={},L=[];let o=0;for(const k in DATA.res){const x=bin(DATA.res[k]);u.set(x,E.heap()+o);RO[k]=o;RS[k]=x.length;o+=x.length}
for(let i=0;i<E.field_count();i++){const a=E.fields()+i*16;let p=d.getUint32(a,true),n='';while(u[p])n+=String.fromCharCode(u[p++]);const w=d.getUint8(a+8),art=String.fromCharCode(d.getUint8(a+9)),c=d.getUint16(a+10,true),pos=d.getUint32(a+12,true)+(art==='T'?E.tables():E.planet());F[n]={w,c,pos};L.push({n,w,c,pos,art});if(DATA.tab[n])u.set(bin(DATA.tab[n]),pos)}
E.init();const H=x=>d.getInt16(F[x].pos,true),land=()=>{let n=0;for(let i=0;i<8192;i++)n+=!(d.getUint16(F.tileMap.pos+i*2,true)&0x8000);return n};
const sichern=()=>L.filter(x=>x.art!=='T').map(x=>u.slice(x.pos,x.pos+x.w*x.c)),holen=s=>L.filter(x=>x.art!=='T').forEach((x,i)=>u.set(s[i],x.pos));
const hash=()=>{let h=0;for(const x of L)if(x.art!=='T')for(let i=0;i<x.w*x.c;i++)h=(Math.imul(h,31)+u[x.pos+i])|0;return h};
let schlecht=0,sprung=[];
for(let saat=1;saat<=12;saat++){
 for(let i=0;i<5;i++)d.setUint16(F.rngState.pos+i*2,(saat*7919*(i+1))%65535+1,true);
 E.new_game(4,2,0);for(let i=0;i<900+saat*40;i++)E.sim_timer_tick();const s=sichern();
 const lauf=()=>{const a=[];let v=land(),m=H('seaLevel');for(let i=0;i<600;i++){E.sim_timer_tick();const n=land(),q=H('seaLevel');if(saat<5&&Math.abs(n-v)>150)sprung.push(`Planet ${saat}, Schritt ${i}: Land ${v} -> ${n}, Meeresspiegel ${m} -> ${q}`);v=n;m=q;if(i%50===0)a.push(hash())}return a.join()};
 const k=lauf();sprung.splice(6);
 E.new_game(4,1,1);E.new_game(9,1,1);E.apply_sliders();for(let i=0;i<80;i++)E.sim_timer_tick();holen(s);const t=sprung.length,z=lauf();sprung.length=Math.min(t,sprung.length);schlecht+=k!==z;
}
console.log('12 Planeten, Verlauf nach dem Umweg abweichend:',schlecht);console.log(sprung.join('\n'));
