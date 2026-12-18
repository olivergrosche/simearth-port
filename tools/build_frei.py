"""Page without game data: port/web/ui/* + karte.json (offsets only) + simulation (port/web/build.sh) -> bin/frei/www/index.html
It reads the player's own files at start (port/web/ui/import.js).  Needs no original files to build."""
import os,json,base64
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
rd=lambda f:open(R+'/port/web/ui/'+f,encoding='utf8').read()
js=lambda d:json.dumps(d,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
def seite(**k):
    start=rd('text.js')+rd('text.en.js')+'const importiere=(()=>{'+rd('import.js')+'return importiere})();\n'+rd('start.js')
    app='\n'.join(rd(f) for f in('app.js','ton.js','gaia.js','bericht.js','extras.js','mehr.js'));assert '</script' not in app+start
    h=rd('index.html').replace('/*CSS*/',rd('style.css')).replace('/*START*/',start).replace('/*APP*/',app)
    for n,v in k.items(): assert h.count('/*%s*/null'%n)==1;h=h.replace('/*%s*/null'%n,v)
    return h
def ablegen(ziel,h): os.makedirs(R+ziel,exist_ok=True);open(R+ziel+'/index.html','w',encoding='utf8',newline='\n').write(h);print(ziel+'/index.html',len(h)//1024,'KB')
def frei():
    w=base64.b64encode(open(R+'/port/build-test/sim.wasm','rb').read()).decode()
    ablegen('/bin/frei/www',seite(KARTE=open(R+'/port/web/karte.json',encoding='utf8').read().strip(),WASM='"'+w+'"'))
if __name__=='__main__': frei()
