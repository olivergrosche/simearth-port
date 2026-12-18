"""Compares the simulation's data tables (DGROUP 0x39a0-0x4700) with the DOS files."""
import ne,collections
D=ne.seg(21);R=ne.R+'/orig/dos/'
F={n:open(R+n,'rb').read() for n in('simearth.exe','sim.ovl','map.ovl','gr.ovl','globe.ovl')}
rel=set(o for o in ne.dgseg())
def run(lo,hi):
    o=lo;same=0;miss=[]
    while o<hi:
        best=0;w=None
        for n,f in F.items():
            k=f.find(D[o:o+12]);
            if k>=0:
                l=12
                while o+l<hi and k+l<len(f) and f[k+l]==D[o+l]:l+=1
                if l>best:best=l;w=(n,k)
        if best and len(set(D[o:o+best]))>2: print('%04x-%04x %4d gleich  %s:%05x'%(o,o+best,best,*w));same+=best;o+=best
        else: miss.append(o);o+=1
    # compress misses
    r=[];
    for x in miss:
        if r and x==r[-1][1]: r[-1][1]=x+1
        else:r.append([x,x+1])
    print('gleich',same,'von',hi-lo,'abweichend:',[('%04x-%04x'%(a,b),bytes(D[a:min(b,a+20)]).hex()) for a,b in r if b-a>3][:60])
run(0x39c0,0x4700)
