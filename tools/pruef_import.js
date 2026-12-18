// Importiert die App dieselben Daten aus den Originaldateien wie tools/build_app.py? Vergleicht jedes Stück mit bin/app/daten.json (Bilder nach dem Auspacken)
const fs=require('fs'),zlib=require('zlib'),R=__dirname+'/..';
const{importiere,instrumente,datensegment,fnv}=new Function(fs.readFileSync(R+'/port/web/ui/import.js','utf8')+';return{importiere,instrumente,datensegment,fnv}')();
const A=JSON.parse(fs.readFileSync(R+'/bin/app/daten.json','utf8')),K=JSON.parse(fs.readFileSync(R+'/port/web/karte.json','utf8'));
const ordner=d=>Object.fromEntries(fs.readdirSync(d).filter(f=>/\.(exe|dat|ndx)$/i.test(f)).map(f=>[f.toUpperCase(),new Uint8Array(fs.readFileSync(d+'/'+f))]));
const win=ordner(R+'/orig/win'),dos=ordner(R+'/orig/dos');
const t0=Date.now(),B=importiere(win,dos,K,true);console.log('Import',Date.now()-t0,'ms');
const png=s=>{const b=Buffer.from(s,'base64'),o={id:[]};let p=8;while(p<b.length){const n=b.readUInt32BE(p),t=b.toString('latin1',p+4,p+8),d=b.subarray(p+8,p+8+n);if(zlib.crc32(b.subarray(p+4,p+8+n))!==b.readUInt32BE(p+8+n))throw new Error('CRC');if(t==='IDAT')o.id.push(d);else o[t]=d.toString('hex');p+=12+n}o.id=zlib.inflateSync(Buffer.concat(o.id)).toString('hex');return JSON.stringify(o)};
let n=0,f=0;const gl=(w,a,b)=>{n++;if(a!==b){f++;console.log('ABWEICHUNG',w,String(a).slice(0,90),'|',String(b).slice(0,90))}};
for(const k in A.img){gl('Bild '+k+' Maße',A.img[k].w+'x'+A.img[k].h,B.img[k]&&B.img[k].w+'x'+B.img[k].h);gl('Bild '+k,png(A.img[k].d),png(B.img[k].d))}
gl('Kacheln',png(A.tiles),png(B.tiles));gl('Pfeile',png(A.arrows),png(B.arrows));gl('Zahl der Bilder',Object.keys(A.img).length,Object.keys(B.img).length);
for(const s of['res','tab','hilfe','hinweise','lieder','klang']){const k=new Set([...Object.keys(A[s]),...Object.keys(B[s])]);for(const i of k)gl(s+' '+i,A[s][i],B[s][i])}
for(const s of['story','glossar','pla','saetze'])gl(s,JSON.stringify(A[s]),JSON.stringify(B[s]));
for(const s of['font','instrumente'])gl(s,A[s],B[s]);
console.log(n,'Vergleiche,',f,'Abweichungen');
const C=importiere(win,{},K,false);console.log('nur Windows, englisch:',Object.keys(C.hilfe).length,'Hilfen,',C.glossar.length,'Glossar,',C.story[0],'|',C.hinweise[22],'|',C.saetze.g1.join(' / '),'|',C.saetze.krieg.join(' / '),'| AdLib',C.adlib);
for(const[w,o]of[['verändert',()=>{const e=win['WGAIA.EXE'].slice(),d=datensegment(e);d[K.tab[0][1]]^=1;return{...win,'WGAIA.EXE':e}}],['kein Programm',()=>({...win,'WGAIA.EXE':new Uint8Array(3000)})]])try{importiere(o(),{},K,false);console.log('FEHLER:',w,'wurde angenommen');f++}catch(e){console.log(w,'-> abgelehnt:',e.message)}
process.exit(f?1:0);
