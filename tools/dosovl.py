"""sim.ovl layout: blocks of [relocation list (off,seg)*, 0,0][code]. Returns the linked overlay image."""
import struct,ne
def blocks(fn='sim.ovl',lo=0x2db7,hi=0x33c5):
    d=open(ne.R+'/orig/dos/'+fn,'rb').read();p=0;out=[]
    def lst(p):
        r=[];q=p
        while q+4<=len(d):
            o,s=struct.unpack_from('<HH',d,q)
            if o==0 and s==0: return (r,q+4) if len(r)>=2 else None
            if not lo<=s<hi: return None
            r.append((o,s));q+=4
        return None
    cur=lst(0);starts=[]
    p=0
    while p<len(d):
        x=lst(p)
        if x: starts.append((p,x[1],x[0]));p=x[1]
        else:p+=1
    for i,(a,c,r) in enumerate(starts):
        e=starts[i+1][0] if i+1<len(starts) else len(d)
        out.append((a,c,e,r))
    return d,out
if __name__=='__main__':
    for fn in('sim.ovl','map.ovl'):
        d,b=blocks(fn);print(fn,len(d))
        for a,c,e,r in b:
            S=sorted({s for _,s in r});print('  Liste %05x Code %05x-%05x (%5d) Relok %3d Segmente %s Offsets %04x-%04x'%(a,c,e,e-c,len(r),[hex(x) for x in S],min(o for o,_ in r),max(o for o,_ in r)), d[c:c+8].hex())
