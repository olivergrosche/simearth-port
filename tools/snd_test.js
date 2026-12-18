// renders note lists without playing them: node snd_test.js <list.bin> [out.wav]  -> peak, loudness, main pitch
const fs=require('fs'),D=__dirname+'/../bin/snd/';
const {exports:E}=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(__dirname+'/../port/build-test/sim.wasm')),{js:{msg(){},res(){return 0},ressize(){return 0},sin:Math.sin,pow:Math.pow}});
const M=()=>new Uint8Array(E.memory.buffer);E.snd_init();M().set(fs.readFileSync(D+'inst.bin'),E.snd_inst());
for(const a of process.argv[2]==='alle'?[...Array(22).keys()].map(String):[process.argv[2]]){
 const b=fs.readFileSync(D+a+'.bin');M().set(b,E.snd_in());E.snd_start(0,b.length);let o=[],t=Date.now();
 while(E.snd_render(0,4096))o.push(new Float32Array(E.memory.buffer,E.snd_out(),4096).slice());
 t=Date.now()-t;const s=new Float32Array(o.length*4096);o.forEach((x,i)=>s.set(x,i*4096));let p=0,q=0;for(const x of s){p=Math.max(p,Math.abs(x));q+=x*x}
 const w=s.subarray(6000,6000+8192);let best=0,f=0;for(let l=40;l<900;l++){let c=0;for(let i=0;i<4096;i++)c+=w[i]*w[i+l];if(c>best*1.02){best=c;f=44100/l}}
 console.log(a,(s.length/44100).toFixed(1)+' s','Spitze',p.toFixed(2),'Effektiv',Math.sqrt(q/s.length).toFixed(3),'Grundton~',f.toFixed(0)+' Hz','Rechenzeit',t+' ms');
 if(process.argv[3]){const h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+s.length*2,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(44100,24);h.writeUInt32LE(88200,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(s.length*2,40);fs.writeFileSync(process.argv[3],Buffer.concat([h,Buffer.from(Int16Array.from(s,x=>Math.max(-1,Math.min(1,x))*32000).buffer)]))}
}
