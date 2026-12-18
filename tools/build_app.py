"""Puts the app together: port/web/ui/* + wasm + graphics, texts, songs from the user's game files -> bin/app/www/index.html
The result contains original data and must not be published."""
import struct,zlib,base64,json,csv,sys,os
import ne
from gfx import R,PAL,bitmap
from pixfont import build,metric
b64=lambda b:base64.b64encode(b).decode()
def png(rows,trans=None,pal=PAL):
    """4 bit palette PNG"""
    h=len(rows);w=len(rows[0]);raw=bytearray()
    for r in rows:
        raw.append(0);r=list(r)+[0]*(w%2)
        for x in range(0,len(r),2): raw.append(r[x]<<4|r[x+1])
    k=lambda t,d:struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    return b'\x89PNG\r\n\x1a\n'+k(b'IHDR',struct.pack('>IIBBBBB',w,h,4,3,0,0,0))+k(b'PLTE',b''.join(bytes(c) for c in pal))+(k(b'tRNS',bytes(0 if i==trans else 255 for i in range(16))) if trans is not None else b'')+k(b'IDAT',zlib.compress(bytes(raw),9))+k(b'IEND',b'')
def tile(d,k): p=d[k*128:k*128+128];return [[(p[y*8+x//2]>>(4 if x%2==0 else 0))&15 for x in range(16)] for y in range(16)]
tiles=[tile(R[9,950],k) for k in range(352)]+[tile(R[9,951],k) for k in range(256)]
def sheet(T,cols=32):
    rows=[]
    for a in range(0,len(T),cols):
        g=T[a:a+cols];g+=[[[0]*16]*16]*(cols-len(g))
        for y in range(16): rows.append(sum((list(t[y]) for t in g),[]))
    return rows
# arrows that float above the map: background transparent (13), shadow black
def arrow(k,bg,col):
    t=tiles[k];o=[[13]*16 for _ in range(16)];on=[[t[y][x]!=bg for x in range(16)] for y in range(16)]
    for y in range(16):
        for x in range(16):
            if on[y][x]:o[y][x]=col
    for y in range(16):
        for x in range(16):
            if o[y][x]==13 and any(0<=y+j<16 and 0<=x+i<16 and on[y+j][x+i] for j in(-1,0,1) for i in(-1,0,1)): o[y][x]=0
    return o
arrows=[arrow(40+d,6,15) for d in range(8)]+[arrow(56+d,4,14) for d in range(8)]+[arrow(40+d,6,11) for d in range(8)]
FONT=R[11,21]
# the paintings of the model windows carry English words: (rectangle, text colours) to clear, then German lines (text,x,y)
DE={1001:[((52,1,50,25),{15},15,None,[('Vulkane',54,3)]),((68,80,68,26),{11},11,None,[('Kontinental-',70,81),('drift',70,94)]),((6,108,32,24),{11},11,None,[('Kern-',8,109),('hitze',8,121)]),
          ((149,110,60,24),{11},11,None,[('Kern-',148,109),('bildung',148,121)]),((214,1,56,21),{9,1},9,None,[('Meteore',213,5)]),((211,78,58,12),{12,4},12,None,[('Achse',224,77)])],
    1002:[((40,28,40,24),{6},6,None,[('Sonnen-',42,29),('licht',42,41)]),((108,18,42,24),{6},6,None,[('Wolken-',107,19),('albedo',107,31)]),((156,4,66,24),{6},6,None,[('Treibhaus-',168,5),('effekt',168,17)]),
          ((25,70,92,13),{6},6,None,[('Wolkenbildung',26,68)]),((57,101,48,14),{12},12,None,[('Regen',60,100)]),((109,96,48,24),{12},12,None,[('Boden-',110,95),('albedo',110,107)]),
          ((188,87,54,36),{12},12,None,[('W\xe4rme-',190,86),('austausch',190,98),('Luft-Meer',190,110)])],
    1003:[((37,18,58,24),{11,6,3,8},11,6,[('W\xe4rme-',39,19),('toleranz',39,31)]),((97,22,74,24),{12},12,None,[('Vermehrung',107,27)]),((209,8,62,24),{1},1,None,[('CO2-',206,8),('Aufnahme',206,20)]),
          ((51,115,48,24),{11},11,None,[('Fort-',52,114),('schritt',52,126)]),((160,121,50,22),{11},11,None,[('Mutation',150,122)])]}
def deutsch(i,r):
    h=len(r);w=len(r[0]);m=set()
    for (x,y,a,b),cols,_,_,_ in DE[i]: m|={(u,v) for u in range(x,min(w,x+a)) for v in range(y,min(h,y+b)) if r[v][u] in cols}
    o=[list(q) for q in r]
    for u,v in m:                                  # the nearest free pixel at an even distance keeps the dither pattern
        for d in range(2,40,2):
            c=[(u+i,v+j) for i,j in((0,-d),(0,d),(-d,0),(d,0)) if 0<=u+i<w and 0<=v+j<h and (u+i,v+j) not in m]
            if c: o[v][u]=r[c[0][1]][c[0][0]];break
    def put(t,x,y,c):
        for ch in t.encode('cp437'):
            a,l,v=metric(FONT,ch)
            for j in range(14):
                for b in range(8):
                    u=x+b-a+l
                    if FONT[ch*14+j]>>(7-b)&1 and 0<=u<w and 0<=y+j<h: o[y+j][u]=c
            x+=v
    for _,_,c,sh,L in DE[i]:
        for t,x,y in L:
            if sh is not None: put(t,x+1,y+1,sh)
            put(t,x,y,c)
    return o
img={}
def add(i,t=2,trans=None):
    b,w,h,r=bitmap(R[t,i])
    if t==2 and i in DE: r=deutsch(i,r)
    img[('t' if t==15 else 'b')+str(i)]={'w':w,'h':h,'d':b64(png(r,trans) if b==4 else png([[15 if v else 0 for v in q] for q in r]))}
for i in [*range(7000,7009),*range(8000,8016),*range(8100,8107),*range(8150,8157),*range(8501,8508),1001,1002,1003,1007,1009,2000,*range(13000,13007),18000,18002,*range(17000,17016),*range(19000,19013),*range(19500,19511),*range(128,136)]:
    if (2,i) in R: add(i)
for t,i in sorted(R):
    if t==15:add(i,15)
res={}
for (t,i),d in R.items():
    if t==9 and (1000<=i<=1031 or i in(1212,2275,11960,30599,32054,32196)): res['%d/%d'%(t,i)]=b64(d)
dg=ne.seg(21);tab={}
for r in csv.reader(open(ne.R+'/types.csv')):
    if len(r)>4 and r[0][:2]=='10':
        o=int(r[0][5:],16);n=int(r[2])*{'u8':1,'i16':2,'u16':2,'i32':4}[r[1]]
        if r[0][:4]=='10a0' and o+n<=len(dg): tab[r[3]]=b64(dg[o:o+n])
from emu import lzss
L={}
x=open(ne.R+'/orig/dos/language.ndx','rb').read();dd=open(ne.R+'/orig/dos/language.dat','rb').read()
for i in range(struct.unpack_from('<H',x,0)[0]):
    o,rid,t,f=struct.unpack_from('<IHBB',x,0x14+8*i);n=struct.unpack_from('<I',dd,0xe+o+6)[0];p=dd[0xe+o+10:0xe+o+10+n];L[t,rid]=lzss(p) if f&1 else p
def strs(d):
    i=2;o=[]
    for _ in range(struct.unpack('>H',d[:2])[0]): o.append(d[i+1:i+1+d[i]].decode('cp437'));i+=1+d[i]
    return o
hint=dict(zip([1,2,3,4,10,11,12,13,14,15,16,17,18,19,20,21,22],strs(L[4,1008])))
hint[15]=hint[15].replace('schichten f\xfchrt','schichten f\xfchren')   # Tippfehler im Original
txt=lambda i:L[10,i].replace(b'\xbd',b'\xea').decode('cp437').replace('\r','\n').replace('\0','')
hilfen={i:txt(i) for (t,i) in L if t==10 and i not in(1000,1001,20000,601,602,217,219,590,591,592,3012)}
gloss=[]
for z in txt(20000).split('\n'):
    z=z.strip()
    if ' - ' in z: a,b=z.split(' - ',1);gloss.append([a.strip(),b.strip()])
    elif z and gloss: gloss[-1][1]+=' '+z
import snd
dgb=lambda a,n:b64(dg[a:a+n])
import mem
NAME={(r[0][:4],int(r[0][5:],16)):r[3] for r in csv.reader(open(ne.R+'/types.csv')) if len(r)>4 and r[0][:2]=='10'}
pla=[[NAME[s,o],n*c] for s,o,n,c,_ in mem.savetab()]
data={'pla':pla,'story':strs(L[4,1009]),'hinweise':hint,'img':img,'tiles':b64(png(sheet(tiles))),'arrows':b64(png(sheet(arrows,24),13)),'res':res,'tab':tab,'wasm':b64(open(ne.R+'/port/build-test/sim.wasm','rb').read()),
 'hilfe':hilfen,'glossar':gloss,'lieder':{i:b64(R[5,i]) for i in range(22)},'klang':{'ereignis':dgb(0x64aa,24),'leben':dgb(0x5f4,24),'piks':dgb(0x397e,24)},'instrumente':b64(snd.instruments())}
# where to find things in the player's files (no game data): used by port/web/ui/import.js
def fnv(b):
    h=0x811c9dc5
    for v in b: h=((h^v)*0x01000193)&0xffffffff
    return '%08x'%h
tabs=[[r[3],int(r[0][5:],16),int(r[2])*{'u8':1,'i16':2,'u16':2,'i32':4}[r[1]]] for r in csv.reader(open(ne.R+'/types.csv')) if len(r)>4 and r[0][:4]=='10a0' and r[3] in tab]
karte={'tab':tabs,'pruef':fnv(b''.join(dg[o:o+n] for _,o,n in tabs)),'pla':pla,'bilder':[[15 if n[0]=='t' else 2,int(n[1:])] for n in img],'res':list(res),'klang':{'ereignis':0x64aa,'leben':0x5f4,'piks':0x397e},
 'ohne':[1000,1001,20000,601,602,217,219,590,591,592,3012],
 'saetze':{'ruhe':[0x3808,0x3813,0],'g1':[0,0x376b,0x3776,0x378d],'g2':[0,0x37a5,0x37b4,0x37c2,0x37d9],'g3':[0,0x3716,0x372b,0x3740,0x3754],'g4':[0,0x37e4,0,0x37f4],
  'krieg':[0x1db9,0x1da7,0x1ddd,0x1dc9],'dank':[0x381f,0x3832,0x3846,0x385c,0x386e,0x387f,0x3891,0x389e,0x38ae,0x38c8,0x38e5],'joke':[0x4360,0x4340]}}
def satz(o): return dg[o:dg.index(0,o)].decode('cp437') if o else ''
data['saetze']={k:[satz(o) for o in v] for k,v in karte['saetze'].items()};data['font']=b64(build(R[11,21]))
from build_frei import seite,js,ablegen,frei
os.makedirs(ne.R+'/bin/app',exist_ok=True);json.dump(data,open(ne.R+'/bin/app/daten.json','w'));open(ne.R+'/port/web/karte.json','w',newline='\n').write(js(karte)+'\n')
print('Bilder',len(img),'Hilfetexte',len(hilfen),'Glossar',len(gloss))
ablegen('/bin/app/www',seite(DATA=js(data)))      # private: contains the game data
frei()                                            # without game data
