// Hat jeder deutsche Text der Oberfläche eine englische Fassung? Sind beide Texttafeln gleich gebaut?
const fs=require('fs'),U=__dirname+'/../port/web/ui/',rd=f=>fs.readFileSync(U+f,'utf8');let f=0;
const{EN,TXD,TXE}=new Function(rd('text.js')+rd('text.en.js')+';return{EN,TXD,TXE}')();
const alles=['app','ton','gaia','bericht','extras','mehr','start'].map(n=>rd(n+'.js')).join('\n'),da=new Set;
for(const m of alles.matchAll(/\btr\((?:[^()'?]*\?)?'((?:[^'\\]|\\.)*)'(?::'((?:[^'\\]|\\.)*)')?/g))for(const k of[m[1],m[2]])if(k!=null){da.add(k);if(!(k in EN)){f++;console.log('ohne Englisch:',k)}}
for(const k in EN){if(!da.has(k)){console.log('ungenutzt:',k)}const a=(k.match(/\{\d\}/g)||[]).sort().join(),b=(EN[k].match(/\{\d\}/g)||[]).sort().join();if(a!==b){f++;console.log('Platzhalter:',k)}}
const g=(a,b,w)=>{if(typeof a!==typeof b||Array.isArray(a)!==Array.isArray(b)){f++;console.log('Bauart',w);return}if(a&&typeof a==='object'){const k=Object.keys(a),l=Object.keys(b);if(k.join()!==l.join()){f++;console.log('Schlüssel',w,k.length,l.length)}for(const i of k)if(i in b)g(a[i],b[i],w+'.'+i)}else if(typeof a==='number'&&a!==b&&!/^\.modelle\.\w+\.r\.\d+\.2\./.test(w)){f++;console.log('Zahl',w,a,b)}};
g(TXD,TXE,'');console.log(da.size,'Texte,',f,'Fehler');process.exit(f?1:0);
