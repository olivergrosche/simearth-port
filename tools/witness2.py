"""Second-witness runs: long run across the age change, Daisyworld, random sliders, player events."""
import sys,time,random
from witness import *
def pair(sc,age,seed,level):
    w=WinGame();w.logging=False;w.new_game(sc,age,seed,level);d=DosGame()
    if sc==4: d.new_game(age,seed,level)
    else:     # Daisyworld as in 1000:47e8 case 11
        r=random.Random(seed);d.uc.mem_write(d.addr('10a0',0x43f6),struct.pack('<5H',0,*[r.randrange(1,65536) for _ in range(4)]))
        d.w16('10a0',0x4678,11);d.w16('10a0',0x467a,level);d.uc.mem_write(d.addr('10a0',0x4688),struct.pack('<i',5000));d.uc.mem_write(d.addr('1098',0xc998),b'\1')
        d.call(0x13d00,level,seg=0x13d0);d.call(0x14ac5,seg=0x13d0);d.call(0x3d66,0,0,0,0,seg=0x3d6)
        d.call((0x17,0x2e6b,0x611),0xffff,0,2,0x14,0,5,0,0,0,0,0)
        sea=(d.r16('10a0',0x4410)-5)&0xffff;d.w16('10a0',0x4410,sea);d.w16('10a0',0x440e,sea-d.r16('1098',0xca04)-d.r16('1098',0x4f86));d.call((0x1b,0x2f7e,0x9c5))
        d.w16('10a0',0x4400,5);d.call(0xd9ee,0xffff,0,seg=0xd9e);d.call(0x3db0,0,0,seg=0x3d6)
    return w,d
def go(nm,sc,age,seed,level,n,ev=None):
    while True:
        try:
            t=time.time();w,d=pair(sc,age,seed,level);x=where(w.state(),d.state())
            if x: print(nm,'START',x[:6]);return
            r=random.Random(seed);A=set()
            for k in range(n):
                if ev and k%7==3:
                    a=(r.randrange(128),r.randrange(64),r.randrange(9));w.call('1038:1afe',*a);d.call(EV,*a,seg=0xbc if EV<0xef0 else 0xef)
                w.tick();d.tick();A.add(w.r16('10a0:4400'))
                if w.state()!=d.state(): print(nm,'ABWEICHUNG Tick',k+1,where(w.state(),d.state())[:6]);return
            print('%-34s %5d Ticks bytegleich, Zeitalter %s, %d Mio Jahre, %.0fs'%(nm,n,sorted(A),w.r32('10a0:4680'),time.time()-t),flush=True);return
        except NeedStub: pass
pro=[m for m in range(0xdf0,0xf10) if IMG[m:m+5]==bytes.fromhex('558becb8')+IMG[m+4:m+5] or IMG[m:m+3]==b'\x33\xc0\x9a' and IMG[m+3:m+5]==b'\xc0\x02']
EV=0xef4   # StartEvent (0xdf7 is BiomeForNewTile)
if __name__=='__main__':
    print('StartEvent DOS',[hex(x) for x in pro])



    go('Daisyworld',11,1,5,1,400)
    go('Zufallsregler, Zeitalter 2',4,2,11,2,300)
    go('Zufallsregler, Zeitalter 4',4,4,12,3,300)
    go('Geburt bis Evolution',4,1,1,1,1200)
    go('Spielerereignisse, Zeitalter 2',4,2,13,1,200,ev=1)
    go('Spielerereignisse, Zeitalter 4',4,4,14,1,200,ev=1)
    go('Spielerereignisse, Zeitalter 1',4,1,15,1,200,ev=1)

