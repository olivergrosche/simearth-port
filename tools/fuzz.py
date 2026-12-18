"""Like chk.py, but with randomly disturbed states so that rare branches are reached.  fuzz.py [pattern] [rounds] [seed]"""
import sys,re,random,struct,ctypes,time
import chk
from chk import *
def disturb(s,p,r):
    """same random changes in both worlds; keeps values in ranges the game can produce"""
    F={f[0]:f for f in p.F}
    def put(n,vals,at=0):
        f=F[n];b=b''.join(int(v&(1<<8*f[3])-1).to_bytes(f[3],'little') for v in vals)
        s.wr('%s:%04x'%(f[1],f[2]+at*f[3]),b);ctypes.memmove(p.P+f[6]+at*f[3],b,len(b))
    def get(n): f=F[n];return f,p.get(f)
    R=r.randrange;c=lambda q:r.random()<q
    if c(.6): put('sliders',[R(16) for _ in range(40)]);s.call('1030:4183');p.l.apply_sliders()
    if c(.5): put('timeScale',[R(1,7)])
    if c(.4): put('scenario',[r.choice((1,4,5,6,7,8,9,10,11))])
    if c(.2): put('millionYears',[r.choice((9999,10000,10001,12000))]);put('years',[R(990000,1000000)])
    if c(.4): put('autoLife',[R(2)])
    if c(.3): put('bioMass',[R(0,60000)]);put('population',[R(0,3000)])
    if c(.3): put('fossilFuel',[R(0,3000)]);put('atomicFuel',[R(0,3000)])
    if c(.2): put('fossilFuel',[R(0,9000000)]);put('atomicFuel',[R(0,9000000)])
    if c(.4): put('worldWar',[R(2)]);put('nuclearWar',[R(2)])
    if c(.3): put('exodus',[R(2)])
    if c(.5): put('invest',[R(0,200000) for _ in range(5)])
    if c(.4): put('civTiles',[r.choice((0,0,1,R(2,900))) for _ in range(8)])
    if c(.4): put('biomeCityMax',[R(4) for _ in range(8)])
    if c(.3): put('omegaUsed',[R(0,7000)]);put('techLevel',[R(8)])
    if c(.2): put('earthDrift',[1]);put('earthFrame',[R(28,33)])
    if c(.3): put('lifeStarted',[R(2)]);put('eukaryotesArrived',[R(2)])
    if c(.3): put('iceLevel',[R(-15,2)])
    if c(.2): put('seaLevel',[R(32)])
    if c(.3): put('coldTiles',[R(0,2500)])
    if c(.3): put('simTick',[R(0,400)])
    if c(.3): put('hintTick',[R(16)]);put('eventCount',[R(20) for _ in range(16)])
    if c(.3): put('sapientClass',[r.choice((0,0,3,13,15))])
    if c(.3): put('driftDepth',[r.choice((-32768,-32767,-5,179,180,32767))])
    if c(.4): o=R(20,400);put('airTemp',[max(0,min(240,R(o-20,o+20)-160)) for _ in range(2048)])
    if c(.3): o=R(0,200);put('seaTemp',[R(max(0,o-30),o+30) for _ in range(2048)])
    if c(.5):                                                   # cities of every technology, terraformers, travellers
        f,b=get('tileMap');t=list(struct.unpack('<8192H',b))
        for _ in range(R(1,900)):
            i=R(8192);t[i]=t[i]&0xc0ff|(R(0x40) if c(.8) else 0x1f if c(.5) else 0x21)<<8
        put('tileMap',t)
    if c(.5):                                                   # animals at every stage
        f,b=get('lifeMap');t=list(b)
        for _ in range(R(1,2500)): t[R(8192)]=R(256) if c(.8) else R(16)*16+15
        put('lifeMap',t)
    if c(.4):
        f,b=get('eventMap');t=list(b)
        for _ in range(R(1,300)): k=R(16);t[R(2048)]=k*16+(R(1,9) if k in(1,14) else R(16))
        put('eventMap',t)
SKIPF={'trigger_exodus','begin_civilization_game','begin_technology_game','generate_terrain','earth_history','place_earth_cities'}
if __name__=='__main__':
    pat=sys.argv[1] if len(sys.argv)>1 else '.';N_=int(sys.argv[2]) if len(sys.argv)>2 else 200;seed=sys.argv[3] if len(sys.argv)>3 else '1'
    s=Sim();s.logging=False;p=Port();B=pool();bad=tot=n=0
    for nm,(ad,ag,ret) in TESTS.items():
        if not re.search(pat,nm) or nm in SKIPF: continue
        r=random.Random(nm+seed);fail=[];k=0
        while k<N_:
            k+=1;sn,seg=B[r.randrange(len(B))];restore(s,seg);p.put(seg);disturb(s,p,r)
            rs=struct.pack('<5H',*[r.randrange(65536) for _ in range(5)]);s.wr('10a0:43f6',rs);ctypes.memmove(p.P+next(f[6] for f in p.F if f[0]=='rngState'),rs,10)
            av=[];ac=[]
            for g in ag:
                if isinstance(g,tuple): v=g[1](r);av+=[v&0xffff,v>>16&0xffff];ac.append(v)
                else: v=g(r);av.append(v);ac.append(v)
            try: a=s.call(ad,*av)
            except Exception as e: fail.append('%s%s Original: %s'%(sn,ac,e));s=Sim();s.logging=False;continue
            f=getattr(p.l,nm);f.restype=ctypes.c_int;b=f(*ac);d=diff(s,p,SKIP);n+=1
            if ret==1 and (a&0xffff)!=(b&0xffff): d.insert(0,'Rueckgabe orig %d port %d'%(a&0xffff,b&0xffff))
            if ret==2 and a!=(b&0xffffffff): d.insert(0,'Rueckgabe orig %d port %d'%(a,b&0xffffffff))
            if d: fail.append('#%d %s%s %s'%(k,sn,ac,'; '.join(d[:5])))
        tot+=1
        if fail: bad+=1;print('FEHLER %-22s %d/%d  %s'%(nm,len(fail),N_,' || '.join(fail[:2])),flush=True)
    print('%d Funktionen, %d Proben, %d mit Abweichung'%(tot,n,bad))
