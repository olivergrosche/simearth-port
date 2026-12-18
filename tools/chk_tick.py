import random,struct,ctypes
from fuzz import *
s=Sim();s.logging=True;p=Port();B=pool();r=random.Random(5);n=bad=tech=0
F={f[0]:f for f in p.F}
def put(n_,v):
    f=F[n_];b=(v&(1<<8*f[3])-1).to_bytes(f[3],'little');s.wr('%s:%04x'%(f[1],f[2]),b);ctypes.memmove(p.P+f[6],b,len(b))
for k in range(400):                                            # timer tick with spent energy, also after the end of the world
    sn,seg=B[r.randrange(len(B))];restore(s,seg);p.put(seg)
    put('omegaUsed',r.choice((0,3,8,500,1999,2000,2001,5000,6000)));put('omegaMax',r.choice((-1,2000,5000)));put('techLevel',r.randrange(8))
    if k%9==0: put('timeScale',0)
    s.w16('10a0:46b6',0);s.w16('10a0:0192',1);s.w16('10a0:01a4',0);s.call('1000:07aa');p.l.sim_timer_tick();d=diff(s,p,{'saveHeader','hv_f2d8','timerTick'});n+=1
    if d: bad+=1;print(sn,d[:4])
for k in range(60000):                                          # technology advances: 1 in 500 cities
    if k%200==0:
        sn,seg=B[r.randrange(len(B))]
    if k%200==0: restore(s,seg);p.put(seg);[put('invest',0)];f=F['invest'];b=struct.pack('<5i',*[10**6]*5);s.wr('%s:%04x'%(f[1],f[2]),b);ctypes.memmove(p.P+f[6],b,20);f=F['civTiles'];s.wr('%s:%04x'%(f[1],f[2]),bytes(32));ctypes.memset(p.P+f[6],0,32)
    x,y,c=r.randrange(128),r.randrange(64),r.randrange(1,7)*4+r.randrange(1,4);a='1090:%04x'%(0x980c+(x*64+y)*2);s.w16(a,s.r16(a)&0xc0ff|c<<8);ctypes.memmove(p.P+F['tileMap'][6]+(x*64+y)*2,s.rd(a,2),2)
    s.log.clear();p.msgs.clear();s.call('1038:3a6e',x,y);p.l.civ_step(x,y)
    t=[g[0]-0x40 for q,g in s.log if q=='1000:61bc'];u=[m[1] for m in p.msgs if m[0]==3];tech+=len(t)
    if t!=u: bad+=1;print('Technik',t,u)
print(n,'Zeitgeber-Proben,',tech,'Technik-Meldungen, Abweichungen',bad)
