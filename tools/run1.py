"""run1.py <seed> [ticks] [every]: one planet from birth on, log + picture sheet in bin/run"""
import sys,time,os
from emu import *
from render import picture,sheet
seed=int(sys.argv[1]);N=int(sys.argv[2]) if len(sys.argv)>2 else 6000;E=int(sys.argv[3]) if len(sys.argv)>3 else 500
s=Sim();s.logging=False;s.new_game(4,1,seed,1);last=None;t=time.time();pics=[];os.makedirs(ne.R+'/bin/run',exist_ok=True)
for k in range(N):
    ts=s.r16('10a0:4400')
    if ts!=last or k%E==0:
        print('Tick %5d Zeitalter %d | %5d Mio + %6d J | Meer %2d | Biomasse %6d Bev %4d Technik %d | N2 %d O2 %d Staub %d H2O %d CO2 %d CH4 %d | %.0fs'%((k,ts,s.r32('10a0:4680'),s.r32('10a0:467c'),s.r16('10a0:4410'),s.r32('1098:4e7c'),s.r32('1090:101e'),s.r16('10a0:440c'))+tuple(s.r32('1090:%04x'%(0xfdbc+4*i)) for i in range(6))+(time.time()-t,)),flush=True)
        pics.append(picture(s,3))
    last=ts
    if ts==0: break
    s.tick()
sheet(pics[:12],ne.R+'/bin/run/seed%d.png'%seed);print({k+' '+s.names.get(k,''):v for k,v in s.calls.most_common(60)})
