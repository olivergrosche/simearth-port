"""Adds provoked situations to the coverage: player events, extreme sliders, era changes, end of world."""
import json,random,time,struct
from cover import *
C={tuple(x) for x in json.load(open(ne.R+'/bin/cover.json'))};W={tuple(x) for x in json.load(open(ne.R+'/bin/written.json'))}
t=time.time()
def add(s,what):
    global C,W
    n=len(C);C|=s.covered();W|=s.wr_;print('%-34s +%d (%.0fs)'%(what,len(C)-n,time.time()-t),flush=True)
def sliders(s,**kw):
    for k,v in kw.items(): s.w16('1098:%04x'%(0x4d16+2*int(k[1:])),v)
    s.call('1030:4183')
for sc,age in ((4,1),(4,2),(4,4)):
    s=Cov();s.new_game(sc,age,5,1);s.tick(40);r=random.Random(3)
    for k in range(12):
        for ty in range(9): s.call('1038:1afe',r.randrange(128),r.randrange(64),ty)
        for d in range(8): s.call('1038:226b',r.randrange(128),r.randrange(64),d)
        s.tick(2)
    add(s,'Spielerereignisse Zeitalter %d'%age)
for nm,kw in (('heiss',dict(s10=15,s11=0,s12=15,s13=15,s14=15,s20=15)),('kalt',dict(s10=0,s11=15,s12=0,s13=0)),('Geologie wild',dict(s0=15,s1=15,s2=15,s3=15,s4=15,s5=15,s6=15))):
    for sc,age in ((4,1),(4,2),(4,3),(4,4),(11,1)):
        s=Cov();s.new_game(sc,age,9,1);sliders(s,**kw);s.tick(50 if age>1 else 90);add(s,'Regler %s, %d/%d'%(nm,sc,age))
for cls in (3,6,8,13,14):
    s=Cov();s.new_game(4,2,cls,1);s.tick(20);m=bytearray(s.rd('1090:73fc',8192));tm=struct.unpack('<8192H',s.rd('1090:980c',16384))
    for i in range(8192):
        if (tm[i]>>5&7)>2 and i%3==0:m[i]=cls<<4|15
    s.wr('1090:73fc',bytes(m));s.tick(40);add(s,'Intelligenz Klasse %d -> Zeitalter %d'%(cls,s.r16('10a0:4400')))
s=Cov();s.new_game(4,2,4,1);s.tick(5);s.wr('1090:73fc',bytes(8192));s.tick(120);add(s,'Aussterben -> Zeitalter %d'%s.r16('10a0:4400'))
for sc,age in ((4,1),(4,3)):
    s=Cov();s.new_game(sc,age,4,1);s.tick(5);s.wr('10a0:4680',struct.pack('<i',9999));s.wr('10a0:467c',struct.pack('<i',999990));s.tick(40);add(s,'Weltende -> Zeitalter %d'%s.r16('10a0:4400'))
m=report(C);N=names()
for f,(a,b) in sorted(m.items(),key=lambda x:-x[1][0])[:40]:
    if a:print(f,N.get(f,''),'fehlt %d von %d'%(a,b))
json.dump(sorted(C),open(ne.R+'/bin/cover.json','w'));json.dump(sorted(W),open(ne.R+'/bin/written.json','w'))
