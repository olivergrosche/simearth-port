"""Whole games: original (emulator) against the C port, every variable after every tick.  runcmp.py <ticks> [seeds] [pattern]"""
import sys,time,ctypes,random,re,struct
from emu import *
from chk import Port,diff
SK={'saveHeader','hv_f2d8','chosenLevel','timerTick','eventSounds'}
def start(s,p,sc,age,seed,lv):
    s.new_game(sc,age,seed,lv);n=p.F[-1]
    size=max(f[6]+f[3]*f[5] for f in p.F if f[4]!='T');ctypes.memset(p.P,0,size)
    tb={'1090':None,'10a0':s.rd('10a0:0000',0x7a00)}
    for f in p.F:
        if f[4]=='T': ctypes.memmove(p.T+f[6],tb[f[1]][f[2]:f[2]+f[3]*f[5]],f[3]*f[5])
    # initialised data of the original program (everything else starts as zero)
    import ne
    d=ne.seg(21)
    for f in p.F:
        if f[4]!='T' and f[1]=='10a0' and f[2]+f[3]*f[5]<=len(d): ctypes.memmove(p.P+f[6],d[f[2]:f[2]+f[3]*f[5]],f[3]*f[5])
    r=random.Random(seed);ctypes.memmove(p.P+next(f[6] for f in p.F if f[0]=='rngState'),struct.pack('<5H',0,*[r.randrange(1,65536) for _ in range(4)]),10)
    p.l.new_game(sc,age,lv)
def cmp(nm,sc,age,seed,lv,N,ev=False,poke=None):
    s=Sim();s.logging=False;p=Port();start(s,p,sc,age,seed,lv);t=time.time();d=diff(s,p,SK)
    if d: print('START verschieden',nm,d[:6],flush=True);return False
    r=random.Random(seed);A=set();cost=0
    for k in range(N):
        if poke and k in poke: poke[k](s,p)
        if ev and k%5==2:
            a=(r.randrange(128),r.randrange(64),r.randrange(9));s.call('1038:1afe',*a);p.l.start_event(*a)
            a=(r.randrange(128),r.randrange(64),r.randrange(8));s.call('1038:226b',*a);p.l.start_earthquake(*a)
        s.tick();c=time.perf_counter();p.l.sim_timer_tick();cost+=time.perf_counter()-c;A.add(s.r16('10a0:4400'))
        d=diff(s,p,SK) if k%10==9 or k==N-1 else (s.state()!=p.state() and diff(s,p,SK))
        if d: print('ABWEICHUNG %s Tick %d: %s'%(nm,k+1,'; '.join(d[:6])),flush=True);return False
    print('gleich %-30s %5d Ticks, Zeitalter %-9s %5d Mio J. | Port %.0f us je Tick | %.0fs'%(nm,N,sorted(A),s.r32('10a0:4680'),cost/N*1e6,time.time()-t),flush=True);return True
G=[('Zufall 1 Geologie',4,1),('Zufall 2 Evolution',4,2),('Zufall 3 Zivilisation',4,3),('Zufall 4 Technik',4,4),('Aquarium',5,1),('Stag Nation',6,1),('Kambrium',7,1),('Moderne Erde',8,1),('Mars',9,1),('Venus',10,1),('Daisyworld',11,1)]
if __name__=='__main__':
    N=int(sys.argv[1]);S=int(sys.argv[2]) if len(sys.argv)>2 else 1;pat=sys.argv[3] if len(sys.argv)>3 else '.';ok=tot=0
    for seed in range(1,S+1):
        for nm,sc,age in G:
            if not re.search(pat,nm): continue
            tot+=1;ok+=cmp('%s (Seed %d)'%(nm,seed),sc,age,seed,(seed-1)%4,N)
    print('%d von %d Laeufen bytegleich'%(ok,tot))
