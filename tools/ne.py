"""NE helpers for WGAIA.EXE: segments, relocations. ne.py save = save-game table, ne.py dg <off> <len> = DGROUP dump"""
import struct,os,sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
b=open(R+'/orig/win/WGAIA.EXE','rb').read();N=struct.unpack_from('<I',b,0x3c)[0];h=b[N:]
nseg=struct.unpack_from('<H',h,0x1c)[0];st=struct.unpack_from('<H',h,0x22)[0];al=struct.unpack_from('<H',h,0x32)[0]
segs=[struct.unpack_from('<4H',h,st+8*i) for i in range(nseg)]
def seg(i):
    o,l,f,m=segs[i-1]
    return b[o<<al:(o<<al)+(l or 65536)] if o else b''
def relocs(i):
    """yields (source offset, type, flags, target1, target2)"""
    o,l,f,m=segs[i-1]
    if not o or not f&0x100: return
    p=(o<<al)+(l or 65536);n=struct.unpack_from('<H',b,p)[0];d=seg(i)
    for k in range(n):
        t,fl,s,a,c=struct.unpack_from('<BBHHH',b,p+2+8*k)
        if fl&4: yield s,t,fl,a,c;continue
        while s!=0xffff:
            yield s,t,fl,a,c
            s=struct.unpack_from('<H',d,s)[0]
DG=21
def dgseg():
    r={}
    for s,t,fl,a,c in relocs(DG):
        if fl&3==0: r[s]=(t,(a&255),c)
    return r
if __name__=='__main__':
    d=seg(DG);r=dgseg()
    if sys.argv[1]=='save':
        o=0xaf6;tot=0
        while True:
            off,sg,n,c=struct.unpack_from('<4H',d,o)
            if n==0:break
            t=r.get(o) or r.get(o+2)
            s='%04x'%(0x1000+8*(t[1]-1)) if t else '????'
            if o in r and r[o][0]==3: off=r[o][2]
            print('%04x: %s:%04x  size=%5d x %d  file+%05x'%(o,s,off,n,c,tot));tot+=n*c;o+=8
        print('total',tot)
    if sys.argv[1]=='dg':
        o=int(sys.argv[2],16);n=int(sys.argv[3],0)
        for i in range(o,o+n,16): print('%04x '%i,d[i:i+16].hex(' '),''.join(chr(x) if 32<=x<127 else '.' for x in d[i:i+16]))
