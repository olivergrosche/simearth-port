"""Do both versions send the same messages to the player, in the same order?"""
import sys,random,struct,ctypes
from fuzz import *
AL={0x3fea:1,0x4232:2,0x3d91:3,0x3de9:4,0x3e33:5,0x447d:6};CE={0x3d02:(0,1),0x3d14:(0,0),0x3d24:(1,1),0x3d38:(1,0)}
def orig(log):
    o=[]
    for a,g in log:
        if a=='1000:6a00': o.append(('story',g[0],g[1]))
        elif a=='1000:656c': o.append(('alert',AL.get(g[0],g[0])))
        elif a=='1000:60e6': o.append(('class',g[0]-8000))
        elif a=='1000:61bc': o.append(('tech',g[0]-0x40))
        elif a=='1000:6c7f': o.append(('war',)+CE.get(g[1],(g[1],)))
        elif a=='1010:1b48': o.append(('center',g[0],g[1]))
        elif a=='1010:1b33': o.append(('age',g[0]))
    return o
def port(m):
    o=[]
    for k,a,b,c in m:
        if k==5:o.append(('story',a,b))
        elif k==4:o.append(('alert',a))
        elif k==2:o.append(('class',a))
        elif k==3:o.append(('tech',a))
        elif k==12:o.append(('war',a,b))
        elif k==1:o.append(('center',a,b))
        elif k==8 and a:o.append(('age',a))
    return o
s=Sim();p=Port();B=pool();import collections
C=collections.Counter();bad=collections.Counter();ex={}
names=[n for n in TESTS if n not in SKIPF and re.search('^(sim_|check|age_|to_|back|gas_c|civ_|boil|adv|geologic_l|ocean|place|begin_[ge]|earth|solar)',n)]
N_=int(sys.argv[1]) if len(sys.argv)>1 else 150
for nm in names:
    ad,ag,ret=TESTS[nm];r=random.Random('m'+nm)
    for k in range(N_):
        sn,seg=B[r.randrange(len(B))];restore(s,seg);p.put(seg);disturb(s,p,r)
        if nm.startswith('begin'): s.w16('10a0:4678',4);ctypes.memmove(p.P+next(f[6] for f in p.F if f[0]=='scenario'),b'\4\0',2)
        av=[];ac=[]
        for g in ag:
            if isinstance(g,tuple): v=g[1](r);av+=[v&0xffff,v>>16&0xffff];ac.append(v)
            else: v=g(r);av.append(v);ac.append(v)
        s.log.clear();s.call(ad,*av);p.msgs.clear();getattr(p.l,nm)(*ac);a,b=orig(s.log),port(p.msgs)
        for x in a:C[x[0]]+=1
        if a!=b: bad[nm]+=1;ex.setdefault(nm,(sn,ac,a[:5],b[:5]))
print('Meldungen im Original:',dict(C));print('Abweichungen:',dict(bad))
for n,x in ex.items(): print(n,x)
