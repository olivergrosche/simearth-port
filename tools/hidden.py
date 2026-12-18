"""Finds simulation state that is NOT in the save file: copies non-save memory piecewise until continued runs stay identical."""
import hashlib,sys,json
from emu import *
from verify_env import load
SEG=[('1090',0x10000),('1098',0x10000),('10a0',0x7a00)]
inside={g:bytearray(n) for g,n in SEG}
for g,o,n,c,_ in TAB: inside[g][o:o+n*c]=b'\1'*(n*c)
def run(sc,age,seed,n):
    s=Sim();s.logging=False;s.new_game(sc,age,seed,1);h=[]
    for k in range(n): s.tick();h.append(hashlib.md5(s.state()).digest())
    return s,h
def diff_ranges(A,B):
    """ranges that differ between two memories outside the save table"""
    r=[]
    for g,n in SEG:
        a,b=A[g],B[g];i=0
        while i<n:
            if a[i]!=b[i] and not inside[g][i]:
                j=i
                while j<n and j-i<4096 and not inside[g][j] and any(a[q]!=b[q] for q in range(j,min(j+8,n))): j+=1
                r.append((g,i,max(j,i+1)));i=max(j,i+1)
            else:i+=1
    return r
def mems(s): return {g:s.rd(g+':0000',n) for g,n in SEG}
def test(sc,age,seed,at,after):
    s,_=run(sc,age,seed,at);A=mems(s);st=s.state();ref=[]
    for k in range(after): s.tick();ref.append(hashlib.md5(s.state()).digest())
    def ok(rng):
        t=Sim();t.logging=False;t.new_game(sc,age,seed+99,1);load(t,st);B=mems(t)
        for g,a,b in rng: t.wr('%s:%04x'%(g,a),A[g][a:b])
        for k in range(after):
            t.tick()
            if hashlib.md5(t.state()).digest()!=ref[k]:return False
        return True
    t=Sim();t.logging=False;t.new_game(sc,age,seed+99,1);load(t,st);R=diff_ranges(A,mems(t))
    assert ok(R),'even full copy differs'
    # ddmin-like reduction
    n=2
    while len(R)>1:
        sz=max(1,len(R)//n);red=False
        for i in range(0,len(R),sz):
            c=R[:i]+R[i+sz:]
            if ok(c): R=c;n=max(n-1,2);red=True;break
        if not red:
            if sz==1:break
            n=min(n*2,len(R))
    if len(R)==1 and ok([]):R=[]
    return R
if __name__=='__main__':
    tot={}
    for sc,age in ((4,1),(4,2),(4,3),(4,4),(7,1),(8,1),(9,1),(11,1)):
        for at in (97,203):
            R=test(sc,age,3,at,60);print(sc,age,at,[('%s:%04x-%04x'%(g,a,b)) for g,a,b in R],flush=True)
