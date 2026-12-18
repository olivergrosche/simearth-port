/* ===== Gaia: Ablauf wie 1030:4732 (Zähler je Laune, Blinzeln, Augenrollen, Pieksen) ===== */
const GA={auge:10,braue:6,mund:6,text:TX.gaia.ruhe[0],z:{1:0,2:0,3:0,4:0},w:{1:0,2:0,3:0,4:0},wach:0,pause:0,roll:0,blinzel:0,takt:0,naechster:0,blick:null,piks:0,probe:0};
const wuerfel=n=>Math.random()*n|0;
/* 1 wütend, 2 froh, 3 traurig, 4 verwundert */
function gaiaLaune(k,w){GA.z[k]=20;GA.w[k]=w}
const gaiaRollt=()=>{GA.roll=7};
function gaiaPrueft(){
 const h=i=>F.history[i*32+31],k=++GA.probe&7;
 if(k===0){if(h(6)<20)gaiaLaune(3,2)}
 else if(k===1){if(h(6)>230)gaiaLaune(3,3)}
 else if(k===2){if(h(10)>220)gaiaLaune(2,3)}                      /* Original: Text 4 („Nice Try“), offensichtlich verzählt */
 else if(k===3){if(h(1)>50)gaiaLaune(1,2)}
 else if(k===4){if(h(3)>10)gaiaLaune(1,3)}
}
function augenrichtung(){
 const b=GA.blick;if(!b)return 0;
 const[x,y]=b;
 if(Math.abs(y)<=19&&Math.abs(x)<=39||!wuerfel(4))return 0;
 /* 1 oben, dann gegen den Uhrzeiger: 2 links oben, 3 links, 4 links unten, 5 unten, 6 rechts unten, 7 rechts, 8 rechts oben */
 return[7,6,5,4,3,2,1,8][Math.round(Math.atan2(y,x)/Math.PI*4+8)%8];
}
function gaiaTakt(t){
 if(GA.roll){if(t<GA.naechster)return;GA.auge=[0,6,7,8,1,2,3,4][GA.roll--];GA.mund=5;GA.naechster=t+100;return}
 if(GA.blinzel){if(t<GA.naechster)return;GA.blinzel=0;GA.auge=9;GA.naechster=t+50;return}
 if(t<GA.naechster)return;
 GA.naechster=t+605;
 if(GA.dank){if(G.blatt!=='gaia'){GA.dank=0}else{if(t>(GA.dankBis||0)){GA.dankBis=t+2970;GA.text=DANK[GA.dank-1];if(++GA.dank>DANK.length)GA.dank=1}GA.auge=augenrichtung();GA.mund=13+wuerfel(3);GA.braue=8;return}}
 if(F.lifeStarted&&!F.lifeStarted[0]&&F.timeScale[0]===1){GA.auge=10;GA.mund=6;GA.wach=0;GA.text=TX.gaia.ruhe[0];return}
 if(!GA.wach){GA.wach=1;GA.auge=9;GA.mund=0;GA.pause=2+wuerfel(3);GA.text=TX.gaia.ruhe[1];return}
 if(GA.pause){GA.pause--;return}
 if(!wuerfel(4)&&!GA.piks){GA.blinzel=1;GA.auge=10;GA.naechster=t+35}
 if(!wuerfel(100)){GA.auge=9;GA.mund=0;GA.pause=2+wuerfel(3);return}
 if(!GA.blinzel)GA.auge=augenrichtung();
 for(const k in GA.z)if(GA.z[k])GA.z[k]--;
 if(GA.z[1]){GA.mund=wuerfel(4);GA.braue=1+wuerfel(2);GA.text=TX.gaia[1][GA.w[1]]}
 else if(GA.z[3]){GA.mund=4+wuerfel(3);GA.braue=3+wuerfel(2);GA.text=TX.gaia[3][GA.w[3]]}
 else if(GA.z[4]){GA.mund=7+wuerfel(3);GA.braue=5+wuerfel(2);GA.text=TX.gaia[4][GA.w[4]]}
 else if(GA.z[2]){GA.mund=13+wuerfel(3);GA.braue=Math.min(9,7+wuerfel(4));GA.text=TX.gaia[2][GA.w[2]]}
 else{gaiaPrueft();GA.mund=10+wuerfel(3);GA.braue=Math.min(9,6+wuerfel(5));GA.text=''}
}
function gaiaPiks(links){klang('piks');GA.roll=0;GA.auge=links?12:11;GA.mund=0;GA.braue=1;GA.text=TX.gaia[3][1];gaiaLaune(3,1);GA.naechster=performance.now()+900}
function gesicht(x,z){
 x.imageSmoothingEnabled=false;x.drawImage(B.b18000,0,0,229*z,127*z);
 const t=(b,a,o,w,h)=>B[b]&&x.drawImage(B[b],a*z,o*z,w*z,h*z);
 t('b'+(19500+GA.braue),89,24,53,12);t('b'+(19000+GA.auge),90,36,51,13);t('b'+(17000+GA.mund),93,62,45,24);
}
let gk=null;
function gaiaGross(){
 const d=el('div'),[a,x]=leinwand(687,336),t=el('div','gross gelb');
 a.style.cssText='width:687px;height:336px;touch-action:none;cursor:pointer';t.style.cssText='text-align:center;margin-top:12px;min-height:32px';d.append(a,t);gk=x;GA.feld=t;
 a.onpointermove=a.onpointerdown=e=>{
  const r=a.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*229,y=(e.clientY-r.top)/r.height*112;GA.blick=[x-115,y-42];
  if(e.type==='pointerdown'&&Math.abs(y-42)<7&&Math.abs(x-115)<26)gaiaPiks(x<115);
 };
 a.onpointerleave=()=>GA.blick=null;
 blatt(G.name,d,'gaia',12750);
}
