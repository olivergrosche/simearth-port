"""Windows original vs. DOS original: same seed, same start, state compared after every tick.  witness.py [ticks] [seeds]"""
import sys,random,struct,time
import emu,mem
from dosemu import *
_,TD=savetable();TW=mem.savetab()
D2={(w[0],w[1]):(a[1],a[0]) for a,w in zip(TD,TW)}
class DosGame(Dos):
    def addr(s,g,o,off=0): q=D2[g,o];return (L+q[0])*16+q[1]+off
    def w16(s,g,o,v,off=0): s.uc.mem_write(s.addr(g,o,off),struct.pack('<H',v&0xffff))
    def r16(s,g,o): return struct.unpack('<H',s.uc.mem_read(s.addr(g,o),2))[0]
    def state(s): return b''.join(bytes(s.uc.mem_read((L+g)*16+o,n*c)) for o,g,n,c in TD)
    def new_game(s,age,seed,level):
        r=random.Random(seed);s.uc.mem_write(s.addr('10a0',0x43f6),struct.pack('<5H',0,*[r.randrange(1,65536) for _ in range(4)]))
        s.w16('10a0',0x4678,4);s.w16('10a0',0x467a,level)
        for o in (0x4684,0x4688): s.uc.mem_write(s.addr('10a0',o),struct.pack('<i',0 if o==0x4684 else {0:-1,1:5000}.get(level,2000)))
        s.uc.mem_write(s.addr('1098',0xc998),b'\1' if level<3 else b'\0');s.uc.mem_write(s.addr('1090',0xfdd8),b'\0');s.uc.mem_write(s.addr('10a0',0x468c),b'\0')
        s.call(0x13d00,level,seg=0x13d0);s.call(0x14ac5,seg=0x13d0)
        s.w16('10a0',0x4400,age);s.call((0x17,0x2e6b,{1:0,2:0x10f,3:0x2be,4:0x4f1}[age]))
        s.call(0xd9ee,0xffff,0,seg=0xd9e);s.call(0x3db0,0,0,seg=0x3d6)
    def tick(s):
        if s.r16('10a0',0x4400): s.call(0xd903,seg=0xd7b)
        s.call(0x18f1,seg=0xef)
class WinGame(emu.Sim):
    def tick(s,n=1):
        if s.r16('10a0:4400'): s.call('1000:37dd')
        s.call('1038:2514')
def where(a,b):
    out=[]
    for (g,o,n,c,f) in TW:
        x,y=a[f:f+n*c],b[f:f+n*c]
        if x!=y: out.append('%s:%04x (%d Bytes) %s/%s'%(g,o,sum(p!=q for p,q in zip(x,y)),x[:6].hex(),y[:6].hex()))
    return out
if __name__=='__main__':
    N=int(sys.argv[1]) if len(sys.argv)>1 else 300;S=int(sys.argv[2]) if len(sys.argv)>2 else 1
    jobs=[(q,a) for q in range(1,S+1) for a in (1,2,3,4)]
    while jobs:
        seed,age=jobs[0]
        try:
            t=time.time();w=WinGame();w.logging=False;w.new_game(4,age,seed,1);d=DosGame();d.new_game(age,seed,1)
            x=where(w.state(),d.state())
            if x: print('Seed',seed,'Zeitalter',age,'Start verschieden',x[:8])
            bad=None
            for k in range(N):
                w.tick();d.tick()
                if w.state()!=d.state(): bad=k+1;break
            print('Seed %d Zeitalter %d: %s (Ende Zeitalter %d, %.0fs)'%(seed,age,'%d Ticks bytegleich'%N if bad is None else 'ABWEICHUNG in Tick %d: %s'%(bad,where(w.state(),d.state())[:6]),w.r16('10a0:4400'),time.time()-t),flush=True)
            jobs.pop(0)
        except NeedStub as e: print('  neue Anzeige-Attrappe',e,flush=True)
    print('DOS-Attrappen:',[hex(o) for o in sorted(STUBS)])
