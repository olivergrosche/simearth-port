"""Code coverage of the simulation + set of written globals. cover.py -> bin/cover.json, bin/written.txt"""
import json,sys,time,bisect,random
from emu import *
from unicorn import *
ins={}
for l in open(ne.R+'/ghidra/out/asm.txt'):
    if l[0]=='/':f=l.split()[1];continue
    a=l.split()[0]
    if a[:4] in('1038','1040','1058'): ins.setdefault(a[:4],{})[int(a[5:],16)]=f
class Cov(Sim):
    def __init__(s,*a):
        super().__init__(*a);s.logging=False;s.cov=set();s.wr_=set();s.h=[]
        for g in('1038','1040','1058'):
            b=s.para[int(g,16)]*16;s.uc.hook_add(UC_HOOK_BLOCK,lambda u,a,n,g:s.cov.add((g,a,n)),g,b,b+len(ne.seg((int(g,16)-0x1000)//8+1)))
        for g,n in(('1090',0x10000),('1098',0x10000),('10a0',0x79ce)):
            b=s.para[int(g,16)]*16;s.uc.hook_add(UC_HOOK_MEM_WRITE,lambda u,t,a,n,v,q:s.wr_.add((q[0],a-q[1],n)),(g,b),b,b+n-1)
    def covered(s): return {(g,a-s.para[int(g,16)]*16+k) for g,a,n in s.cov for k in range(n)}
def report(C):
    miss={}
    for g in ins:
        tot=len(ins[g]);c=sum(1 for o in ins[g] if (g,o) in C);print(g,'%d von %d Befehlen = %.1f%%'%(c,tot,100*c/tot))
        for o,f in ins[g].items():
            m=miss.setdefault(f,[0,0]);m[1]+=1;m[0]+=(g,o) not in C
    return miss
def names():
    s={}
    import csv
    for r in csv.reader(open(ne.R+'/labels.csv',encoding='utf8')):
        if len(r)>1:s[r[0]]=r[1]
    return s
if __name__=='__main__':
    C=set();W=set();t=time.time()
    for sc,age,lv,n in ((4,1,1,470),(4,2,3,150),(4,3,1,120),(4,4,3,120),(5,1,1,60),(6,1,1,60),(7,1,1,150),(8,1,1,100),(9,1,1,60),(10,1,1,60),(11,1,1,60)):
        s=Cov();s.new_game(sc,age,21+sc+age,lv);s.tick(n);C|=s.covered();W|=s.wr_;print(sc,age,n,'Befehle',len(C),'%.0fs'%(time.time()-t),flush=True)
    m=report(C);N=names()
    for f,(a,b) in sorted(m.items(),key=lambda x:-x[1][0])[:45]: print(f,N.get(f,''),'fehlt %d von %d'%(a,b))
    json.dump(sorted(C),open(ne.R+'/bin/cover.json','w'))
    json.dump(sorted(W),open(ne.R+'/bin/written.json','w'))
