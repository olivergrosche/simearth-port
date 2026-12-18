/* Builds DATA (graphics, font, texts, songs, tables) from the player's own SimEarth files. No game data in here, only where to look.
   needed: folder of the Windows version (WGAIA.EXE, HCEGAIA.DAT/NDX, SHARED.DAT/NDX)
   optional: folder of the DOS version (SIMEARTH.EXE: AdLib instruments; LANGUAGE.DAT/NDX of the German edition: German texts) */
const u16=(b,o)=>b[o]|b[o+1]<<8,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,b16=(b,o)=>b[o]<<8|b[o+1];
const OBEN='ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0';
const cp437=b=>{let s='';for(const c of b)s+=c<128?String.fromCharCode(c):OBEN[c-128];return s};
const zuCp=s=>[...s].map(c=>c.charCodeAt(0)<128?c.charCodeAt(0):OBEN.indexOf(c)+128);
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
function lzss(p){
 const n=u16(p,0),o=new Uint8Array(n),r=new Uint8Array(4096).fill(32);let q=4078,i=2,k=0;
 while(k<n&&i<p.length){
  const f=p[i++];
  for(let b=0;b<8&&k<n&&i<p.length;b++){
   if(f>>b&1){const c=p[i++];o[k++]=r[q]=c;q=q+1&4095}
   else{const a=p[i]|(p[i+1]&0xf0)<<4,h=p[i+1]&15;i+=2;for(let j=0;j<h+3;j++){const c=r[a+j&4095];if(k<n)o[k++]=c;r[q]=c;q=q+1&4095}}
  }
 }
 return o;
}
/* resource file pair: index of (offset, id, type, flags) */
function archiv(x,d,aus={}){
 const n=u16(x,0);
 for(let i=0;i<n;i++){const a=0x14+8*i,o=u32(x,a)+0xe,l=u32(d,o+6),p=d.subarray(o+10,o+10+l);aus[x[a+6]+'/'+u16(x,a+4)]=x[a+7]&1?lzss(p):p}
 return aus;
}
/* data segment (21) of the 16 bit Windows program */
function datensegment(b){
 const N=u32(b,0x3c);if(b[0]!==0x4d||b[N]!==0x4e||b[N+1]!==0x45||u16(b,N+0x1c)<21)return null;
 const s=N+u16(b,N+0x22)+8*20,al=u16(b,N+0x32),o=u16(b,s)<<al;return b.subarray(o,o+(u16(b,s+2)||65536));
}
/* 4 bit PNG with stored (uncompressed) data, so it needs no library and works at once */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^c>>>1:c>>>1;t[n]=c>>>0}return t})();
function pngAus(w,h,px,trans){
 const pal=[0,0,0,128,0,0,0,128,0,128,128,0,0,0,128,128,0,128,0,128,128,192,192,192,128,128,128,255,0,0,0,255,0,255,255,0,0,0,255,255,0,255,0,255,255,255,255,255];
 const z=(w+1>>1)+1,roh=new Uint8Array(z*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)roh[y*z+1+(x>>1)]|=px[y*w+x]<<(x&1?0:4);
 const be=v=>[v>>>24,v>>>16&255,v>>>8&255,v&255],t=[];
 const teil=(n,d)=>{const k=new Uint8Array(4+d.length);k.set([...n].map(c=>c.charCodeAt(0)));k.set(d,4);let c=~0;for(const v of k)c=CRC[(c^v)&255]^c>>>8;t.push(be(d.length),k,be(~c>>>0))};
 const zl=[[0x78,1]];for(let o=0;o<roh.length;o+=65535){const s=roh.subarray(o,o+65535),l=s.length;zl.push([o+65535>=roh.length?1:0,l&255,l>>8,~l&255,~l>>8&255],s)}
 let a=1,b=0;for(const v of roh){a=(a+v)%65521;b=(b+a)%65521}zl.push(be((b<<16|a)>>>0));
 teil('IHDR',[...be(w),...be(h),4,3,0,0,0]);teil('PLTE',pal);if(trans!=null)teil('tRNS',Array.from({length:16},(_,i)=>i===trans?0:255));teil('IDAT',fuege(zl));teil('IEND',[]);
 return fuege([[137,80,78,71,13,10,26,10],...t]);
}
function fuege(L){let n=0;for(const x of L)n+=x.length;const o=new Uint8Array(n);n=0;for(const x of L){o.set(x,n);n+=x.length}return o}
/* bitmap resource -> {b,w,h,px} (colour indices, top row first) */
function bitmap(d){
 const b=d[0],w=u16(d,3),h=u16(d,5),p=d.subarray(7),st=p.length/h|0,px=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0,a=(h-1-y)*st;x<w;x++)px[y*w+x]=b===4?p[a+(x>>1)]>>(x&1?0:4)&15:p[a+(x>>3)]>>7-(x&7)&1?15:0;
 return{b,w,h,px};
}
const kachelAus=(d,k)=>{const t=new Uint8Array(256);for(let i=0;i<256;i++)t[i]=d[k*128+(i>>1)]>>(i&1?0:4)&15;return t};
function bogen(T,sp=32){const w=sp*16,h=Math.ceil(T.length/sp)*16,px=new Uint8Array(w*h);T.forEach((t,k)=>{for(let y=0;y<16;y++)px.set(t.subarray(y*16,y*16+16),((k/sp|0)*16+y)*w+k%sp*16)});return[w,h,px]}
/* arrows that float above the map: background transparent (13), shadow black */
function pfeil(t,bg,f){
 const o=new Uint8Array(256).fill(13);for(let i=0;i<256;i++)if(t[i]!==bg)o[i]=f;
 for(let y=0;y<16;y++)for(let x=0;x<16;x++)if(o[y*16+x]===13)
  for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)if(y+j>=0&&y+j<16&&x+i>=0&&x+i<16&&t[(y+j)*16+x+i]!==bg)o[y*16+x]=0;
 return o;
}
/* ===== TrueType font from the game's own 8x14 pixel font ===== */
const FH=14,FA=11,FU=100,istBuchstabe=c=>c<32?false:/\p{L}/u.test(c<128?String.fromCharCode(c):OBEN[c-128]);
/* -> first ink column, left margin, advance. The original prints every character 8 wide; narrow letters get their own width here */
function metrik(B,c){
 let o=0;for(let y=0;y<FH;y++)o|=B[c*FH+y];
 if(c===32||!o)return[0,0,c===32?6:8];
 const a=Math.clz32(o)-24,w=8-a-(31-Math.clz32(o&-o)),l=istBuchstabe(c);
 if(c>=48&&c<=57||!l&&c>=128||c<32)return[a,a,8];
 if(l)return[a,0,w+1];
 return w<6?[a,1,w+2]:[a,a+w<8?a:0,8];
}
function schrift(B){
 const uni=new Map;for(let c=32;c<256;c++)uni.set(c<128?c:OBEN.charCodeAt(c-128),c);
 [...'☺☻♥♦♣♠•◘○◙♂♀♪♫☼►◄↕‼¶§▬↨↑↓→←∟↔▲▼'].forEach((z,i)=>uni.set(z.charCodeAt(0),i+1));
 uni.set(0xa0,32);for(const[a,z]of[[0x2013,45],[0x2212,45],[0x2019,39],[0x201e,34],[0x201c,34]])uni.set(a,z);
 const codes=[...new Set(uni.values())].sort((a,b)=>a-b),gid=new Map(codes.map((c,i)=>[c,i+1]));
 const H=a=>{const o=[];for(const v of a)o.push(v>>8&255,v&255);return o},I=v=>[v>>>24,v>>>16&255,v>>>8&255,v&255];
 let maxP=0;
 const zeichen=c=>{
  const akt=new Map,R=[],dx=metrik(B,c)[1]-metrik(B,c)[0];
  for(let y=0;y<=FH;y++){
   const r=y<FH?B[c*FH+y]:0,L=new Map;let x=0;
   while(x<8)if(r>>7-x&1){const a=x;while(x<8&&r>>7-x&1)x++;L.set(a*16+x,[a,x])}else x++;
   for(const[k,v]of[...akt])if(!L.has(k)){R.push([v[0],v[2],v[1],y]);akt.delete(k)}
   for(const[k,v]of L)if(!akt.has(k))akt.set(k,[v[0],v[1],y]);
  }
  if(!R.length)return[];
  const P=[],E=[];for(const[x0,y0,x1,y1]of R){const a=(x0+dx)*FU,b=(x1+dx)*FU,o=(FA-y0)*FU,u=(FA-y1)*FU;P.push([a,u],[a,o],[b,o],[b,u]);E.push(P.length-1)}
  maxP=Math.max(maxP,E.length*4);const X=P.map(p=>p[0]),Y=P.map(p=>p[1]);
  const g=[...H([E.length,Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)]),...H(E),0,0,...P.map(()=>1),...H(X.map((x,i)=>x-(i?X[i-1]:0))),...H(Y.map((y,i)=>y-(i?Y[i-1]:0)))];
  while(g.length%4)g.push(0);return g;
 };
 const G=[[],...codes.map(zeichen)],n=G.length,loca=[0];for(const g of G)loca.push(loca[loca.length-1]+g.length);
 const T={glyf:G.flat(),loca:loca.flatMap(I)};
 T.head=[...I(0x10000),...I(0x10000),...I(0),...I(0x5f0f3cf5),...H([3,FH*FU]),...Array(16).fill(0),...H([0,(FA-FH)*FU,8*FU,FA*FU,0,8,2,1,0])];
 T.hhea=[...I(0x10000),...H([FA*FU,(FA-FH)*FU,0,8*FU,0,0,8*FU,1,0,0,0,0,0,0,0,n])];
 T.hmtx=[...H([8*FU,0]),...codes.flatMap(c=>{const m=metrik(B,c);return H([m[2]*FU,m[1]*FU])})];
 T.maxp=[...I(0x10000),...H([n,maxP,maxP>>2,0,0,1,0,0,0,0,0,0,0,0])];
 const S=[];for(const u of[...uni.keys()].sort((a,b)=>a-b)){const g=gid.get(uni.get(u)),l=S[S.length-1];if(l&&l[1]===u-1&&l[2]+u-l[0]===g)l[1]=u;else S.push([u,u,g])}
 S.push([0xffff,0xffff,0]);const k=S.length;let s=1;while(s*2<=k)s*=2;
 T.cmap=[...H([0,1,3,1]),...I(12),...H([4,16+8*k,0,2*k,2*s,Math.log2(s),2*k-2*s]),...H(S.map(q=>q[1])),0,0,...H(S.map(q=>q[0])),...H(S.map(q=>q[0]===0xffff?1:q[2]-q[0])),...Array(2*k).fill(0)];
 const N=[[1,'SimEarth Pixel'],[2,'Regular'],[3,'SimEarth Pixel'],[4,'SimEarth Pixel'],[5,'1.0'],[6,'SimEarthPixel']];let st=[],nr=[];
 for(const[i,t]of N){const b=H([...t].map(c=>c.charCodeAt(0)));nr.push(...H([3,1,0x409,i,b.length,st.length]));st.push(...b)}
 T.name=[...H([0,N.length,6+12*N.length]),...nr,...st];
 T.post=[...I(0x30000),...I(0),...H([-100,50]),...Array(20).fill(0)];
 T['OS/2']=[...H([0,8*FU,400,5,0,400,400,0,100,400,400,0,300,50,300,0]),...Array(10).fill(0),...I(1),...Array(12).fill(0),32,32,32,32,...H([0x40,0x20,0xfffd,FA*FU,(FA-FH)*FU,0,FA*FU,(FH-FA)*FU])];
 const summe=b=>{let v=0;for(let i=0;i<b.length;i+=4)v=(v+((b[i]<<24|(b[i+1]||0)<<16|(b[i+2]||0)<<8|(b[i+3]||0))>>>0))%4294967296;return v};
 const tags=Object.keys(T).sort(),m=tags.length;let e=1;while(e*2<=m)e*=2;
 const kopf=[...I(0x10000),...H([m,e*16,Math.log2(e),m*16-e*16])],leib=[];let o=12+16*m,hp=0;
 for(const t of tags){const x=T[t];if(t==='head')hp=o;kopf.push(...[...t].map(c=>c.charCodeAt(0)),...I(summe(x)),...I(o),...I(x.length));leib.push(x,Array((4-x.length%4)%4).fill(0));o+=x.length+(4-x.length%4)%4}
 const f=fuege([kopf,...leib]);f.set(I((0xb1b0afba-summe(f)+4294967296)%4294967296),hp+8);return f;
}
/* ===== the three model paintings carry English words; in German they are painted over ===== */
const BILDDE={1001:[[[52,1,50,25],[15],15,null,[['Vulkane',54,3]]],[[68,80,68,26],[11],11,null,[['Kontinental-',70,81],['drift',70,94]]],[[6,108,32,24],[11],11,null,[['Kern-',8,109],['hitze',8,121]]],
  [[149,110,60,24],[11],11,null,[['Kern-',148,109],['bildung',148,121]]],[[214,1,56,21],[9,1],9,null,[['Meteore',213,5]]],[[211,78,58,12],[12,4],12,null,[['Achse',224,77]]]],
 1002:[[[40,28,40,24],[6],6,null,[['Sonnen-',42,29],['licht',42,41]]],[[108,18,42,24],[6],6,null,[['Wolken-',107,19],['albedo',107,31]]],[[156,4,66,24],[6],6,null,[['Treibhaus-',168,5],['effekt',168,17]]],
  [[25,70,92,13],[6],6,null,[['Wolkenbildung',26,68]]],[[57,101,48,14],[12],12,null,[['Regen',60,100]]],[[109,96,48,24],[12],12,null,[['Boden-',110,95],['albedo',110,107]]],
  [[188,87,54,36],[12],12,null,[['Wärme-',190,86],['austausch',190,98],['Luft-Meer',190,110]]]],
 1003:[[[37,18,58,24],[11,6,3,8],11,6,[['Wärme-',39,19],['toleranz',39,31]]],[[97,22,74,24],[12],12,null,[['Vermehrung',107,27]]],[[209,8,62,24],[1],1,null,[['CO2-',206,8],['Aufnahme',206,20]]],
  [[51,115,48,24],[11],11,null,[['Fort-',52,114],['schritt',52,126]]],[[160,121,50,22],[11],11,null,[['Mutation',150,122]]]]};
function bildDeutsch(L,{w,h,px},B){
 const m=new Set,o=px.slice();
 for(const[[x,y,a,b],f]of L)for(let u=x;u<Math.min(w,x+a);u++)for(let v=y;v<Math.min(h,y+b);v++)if(f.includes(px[v*w+u]))m.add(v*w+u);
 for(const i of m){const u=i%w,v=i/w|0;                     /* the nearest free pixel at an even distance keeps the dither pattern */
  aussen:for(let d=2;d<40;d+=2)for(const[a,b]of[[0,-d],[0,d],[-d,0],[d,0]]){const x=u+a,y=v+b;if(x>=0&&x<w&&y>=0&&y<h&&!m.has(y*w+x)){o[i]=px[y*w+x];break aussen}}}
 const setze=(t,x,y,c)=>{for(const z of zuCp(t)){const[a,l,v]=metrik(B,z);for(let j=0;j<FH;j++)for(let b=0;b<8;b++){const u=x+b-a+l;if(B[z*FH+j]>>7-b&1&&u>=0&&u<w&&y+j>=0&&y+j<h)o[(y+j)*w+u]=c}x+=v}};
 for(const[,,c,s,T]of L)for(const[t,x,y]of T){if(s!=null)setze(t,x+1,y+1,s);setze(t,x,y,c)}
 return{w,h,px:o};
}
const liste=d=>{const o=[];let i=2;for(let n=b16(d,0);n>0;n--){o.push(cp437(d.subarray(i+1,i+1+d[i])));i+=1+d[i]}return o};
const fnv=b=>{let h=0x811c9dc5;for(const v of b)h=Math.imul(h^v,0x01000193);return(h>>>0).toString(16).padStart(8,'0')};
/* AdLib instruments: 13 x 28 words in a row (two operators with 13 values each, two wave forms); found by their value ranges */
function instrumente(d){
 const max=[3,15,15,15,15,1,15,15,63,1,1,1,1],treffer=[];
 const gut=o=>{const v=new Set;for(let i=0;i<364;i++){const p=i%28;if(p===15)continue;if(d[o+i*2+1]||d[o+i*2]>(p>25?3:max[p%13]))return false;v.add(d[o+i*2])}return v.size>12};
 for(let o=0;o+896<=d.length;o++)if(!d[o+1]&&!d[o+3]&&d[o]<4&&d[o+2]<16&&gut(o))treffer.push(o);
 return treffer.length===1?d.slice(treffer[0],treffer[0]+896):null;
}
/* ===== win, dos: {file name in capitals: bytes}; k = KARTE (offsets, from tools/build_app.py); deutsch: German surface ===== */
function importiere(win,dos,k,deutsch){
 const dg=datensegment(win['WGAIA.EXE']);if(!dg)throw new Error('exe');
 const stueck=k.tab.map(([,o,n])=>dg.subarray(o,o+n)),pruef=fnv(fuege(stueck));if(pruef!==k.pruef){const e=new Error('ausgabe');e.pruef=pruef;throw e}
 const R={};for(const b of['HCEGAIA','SHARED'])archiv(win[b+'.NDX'],win[b+'.DAT'],R);
 const L=dos['LANGUAGE.DAT']&&dos['LANGUAGE.NDX']?archiv(dos['LANGUAGE.NDX'],dos['LANGUAGE.DAT']):null;
 const de=deutsch&&L&&L['4/1008']&&/VORSICHT/.test(liste(L['4/1008'])[0]);   /* the German DOS edition */
 const K=Array.from({length:608},(_,i)=>i<352?kachelAus(R['9/950'],i):kachelAus(R['9/951'],i-352)),FB=R['11/21'],img={};
 const P=[];for(const[a,b]of[[6,15],[4,14],[6,11]])for(let d=0;d<8;d++)P.push(pfeil(K[(a===4?56:40)+d],a,b));
 for(const[t,i]of k.bilder){
  let q=bitmap(R[t+'/'+i]);if(t===2&&deutsch&&BILDDE[i])q=bildDeutsch(BILDDE[i],q,FB);
  img[(t===15?'t':'b')+i]={w:q.w,h:q.h,d:b64(pngAus(q.w,q.h,q.px))};
 }
 const res={},tab={},hilfe={},glossar=[],hinweise={};
 for(const n of k.res)res[n]=b64(R[n]);
 k.tab.forEach(([n],i)=>tab[n]=b64(stueck[i]));
 const Q=de?L:R,roh=i=>de?cp437(Q['10/'+i]).replace(/╜/g,'Ω'):String.fromCharCode(...Q['10/'+i]).replace(/\xd5/g,"'").replace(/\xb0/g,'∞');
 const txt=i=>roh(i).replace(/\r/g,'\n').replace(/\0/g,'');
 for(const n in Q){const[t,i]=n.split('/').map(Number);if(t===10&&!k.ohne.includes(i))hilfe[i]=txt(i)}
 for(let z of txt(20000).split('\n')){
  z=z.trim();const m=de?/^(.*?) - (.*)$/s.exec(z):/^(.+?)\s*-\s+(.*)$/s.exec(z);
  if(m)glossar.push([m[1].trim(),m[2].trim()]);else if(z&&glossar.length)glossar[glossar.length-1][1]+=' '+z;
 }
 const H=liste(Q['4/1008']);
 if(de){[1,2,3,4,10,11,12,13,14,15,16,17,18,19,20,21,22].forEach((n,i)=>hinweise[n]=H[i]);hinweise[15]=hinweise[15].replace('schichten führt','schichten führen')}
 else for(const n of[1,2,3,4,10,11,12,13,14,15,16,17,18,19,20,21,22])hinweise[n]=H[n];
 const satz=o=>{let e=o;while(dg[e])e++;return cp437(dg.subarray(o,e))},klang={};for(const n in k.klang)klang[n]=b64(dg.slice(k.klang[n],k.klang[n]+24));
 const satzTafel={};for(const n in k.saetze)satzTafel[n]=k.saetze[n].map(o=>o?satz(o):'');
 const lieder={};for(let i=0;i<22;i++)lieder[i]=b64(R['5/'+i]);
 const ins=dos['SIMEARTH.EXE']&&instrumente(dos['SIMEARTH.EXE']);
 return{pla:k.pla,story:liste(Q['4/1009']),hinweise,img,tiles:b64(pngAus(...bogen(K))),arrows:b64(pngAus(...bogen(P,24),13)),res,tab,hilfe,glossar,lieder,klang,
  instrumente:b64(ins||ersatzKlang()),font:b64(schrift(FB)),saetze:satzTafel,adlib:!!ins,deutscheTexte:!!de};
}
/* own simple sounds for the 16 places, if the DOS version is not there: [multiple, level, attack, decay, sustain, release, wave] for modulator and carrier, feedback */
function ersatzKlang(){
 const N=[[[2,28,15,4,4,5,0],[1,0,15,3,3,6,0],4],[[1,30,12,3,2,6,0],[1,0,12,2,2,7,0],2],[[3,34,15,6,6,6,0],[1,0,15,4,5,6,0],0],[[1,22,9,3,3,5,0],[1,0,8,2,2,6,0],5],
  [[1,18,15,5,3,6,0],[1,0,15,4,4,7,0],6],[[4,36,15,7,8,6,0],[1,0,15,5,7,6,0],0],[[2,32,7,2,2,5,0],[1,0,7,2,1,5,0],2],[[7,38,15,7,9,6,0],[1,0,15,5,8,5,0],0]],o=new Uint8Array(896);
 for(let i=0;i<16;i++){const[m,c,fb]=N[i&7];[m,c].forEach(([mu,tl,ar,dr,sl,rr,wa],j)=>{[0,mu,fb,ar,sl,1,dr,rr,tl,0,0,0,1].forEach((v,p)=>o[(i*28+j*13+p)*2]=v);o[(i*28+26+j)*2]=wa})}
 return o;
}
