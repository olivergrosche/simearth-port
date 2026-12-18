"""Is there game data in what would be given away?  pruef_frei.py <files or folders...>
Every 20 byte window (texts: 28 characters) of the original files and their unpacked resources is looked up in the given files, also inside base64."""
import sys,os,re,base64,zipfile
import ne
from emu import res_all,lzss
import struct
Q=[]
for d in('win','dos'):
    for f in os.listdir(ne.R+'/orig/'+d):
        if re.search(r'\.(exe|dat|fon|hlp|ovl|doc|wri)$',f,re.I): Q.append((d+'/'+f,open(ne.R+'/orig/%s/%s'%(d,f),'rb').read()))
Q+=[('Ressource %d/%d'%k,v) for k,v in res_all().items()]
x=open(ne.R+'/orig/dos/language.ndx','rb').read();dd=open(ne.R+'/orig/dos/language.dat','rb').read()
for i in range(struct.unpack_from('<H',x,0)[0]):
    o,rid,t,f=struct.unpack_from('<IHBB',x,0x14+8*i);n=struct.unpack_from('<I',dd,0xe+o+6)[0];p=dd[0xe+o+10:0xe+o+10+n];Q.append(('deutsch %d/%d'%(t,rid),lzss(p) if f&1 else p))
text=lambda b:all(32<=c<127 or c>127 or c in(9,10,13) for c in b)
def fenster(b,schritt):
    for i in range(0,len(b)-28,schritt):
        w=b[i:i+20]
        if len(set(w))<9: continue
        if text(w): w=b[i:i+28]
        yield i,w
W={}
for n,b in Q:
    for i,w in fenster(b,4): W.setdefault(w,(n,i))
def suche(name,b):
    t={};i=0
    while i<len(b)-20:
        h=W.get(b[i:i+20]) or W.get(b[i:i+28])
        if h: t.setdefault(h[0],[]).append((i,b[i:i+28]));i+=20
        else: i+=1
    for k,v in t.items(): print('TREFFER',name,'<-',k,len(v),'mal, z. B.',v[0])
    return len(t)
def alle(p):
    if os.path.isdir(p):
        for a,_,F in os.walk(p):
            for f in F: yield os.path.join(a,f)
    else: yield p
if __name__=='__main__':
    # calibration: a file with game data must be found
    probe=Q[0][1][5000:5200]+R'x'.encode();assert suche('(Gegenprobe)',probe),'Gegenprobe nicht gefunden'
    print('--- Gegenprobe gefunden, jetzt die Dateien');f=n=0
    for a in sys.argv[1:]:
        for p in alle(a):
            b=open(p,'rb').read();n+=1;f+=suche(p,b)
            if p.lower().endswith(('.zip','.apk')):
                with zipfile.ZipFile(p) as z:
                    for m in z.namelist(): f+=suche(p+'!'+m,z.read(m))
            if p.lower().endswith(('.html','.js','.json','.c','.py')):
                f+=suche(p+' (cp437)',b.decode('utf8','ignore').encode('cp437','ignore'))
                for m in re.finditer(rb'[A-Za-z0-9+/]{60,}={0,2}',b):
                    try: f+=suche(p+' (base64)',base64.b64decode(m[0]+b'='*(-len(m[0])%4)))
                    except Exception: pass
    print(n,'Dateien,',f,'Treffer');sys.exit(1 if f else 0)
