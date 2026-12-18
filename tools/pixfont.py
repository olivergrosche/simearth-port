"""Builds a TrueType font from the game's own 8x14 pixel font (resource 11/21, code page 437)."""
import struct
def metric(bits,c,H=14):
    """-> (first ink column, left margin, advance) in font pixels. The original prints every character 8 wide; narrow letters and
    punctuation get their own width here, digits and symbols keep the 8."""
    o=0
    for y in range(H): o|=bits[c*H+y]
    if c==0x20 or not o: return 0,0,6 if c==0x20 else 8
    a=8-o.bit_length();w=8-a-((o&-o).bit_length()-1);ch=bytes([c]).decode('cp437')
    if 0x30<=c<=0x39 or (not ch.isalpha() and c>=0x80) or c<0x20: return a,a,8
    if ch.isalpha(): return a,0,w+1
    return (a,1,w+2) if w<6 else (a,a if a+w<8 else 0,8)
def build(bits,name='SimEarth Pixel',H=14,ASC=11,U=100):
    uni={}
    for c in range(0x20,0x100):
        u=ord(bytes([c]).decode('cp437'));uni[u]=c
    for c,u in zip(range(1,0x20),'☺☻♥♦♣♠•◘○◙♂♀♪♫☼►◄↕‼¶§▬↨↑↓→←∟↔▲▼'): uni[ord(u)]=c
    uni[0xa0]=0x20
    for a,b in ((0x2013,'-'),(0x2212,'-'),(0x2019,"'"),(0x201e,'"'),(0x201c,'"'),(0x2026,None)):
        if b: uni[a]=ord(b)
    codes=sorted(set(uni.values()));gid={c:i+1 for i,c in enumerate(codes)}
    def glyph(c):
        rows=bits[c*H:c*H+H];act={};rect=[]
        for y in range(H+1):
            r=rows[y] if y<H else 0;runs=set();x=0
            while x<8:
                if r>>(7-x)&1:
                    a=x
                    while x<8 and r>>(7-x)&1:x+=1
                    runs.add((a,x))
                else:x+=1
            for q in list(act):
                if q not in runs: rect.append((q[0],act.pop(q),q[1],y))
            for q in sorted(runs):
                if q not in act: act[q]=y
        if not rect:return b''
        P=[];E=[]
        dx=metric(bits,c,H);dx=dx[1]-dx[0]
        for x0,y0,x1,y1 in rect:
            x0+=dx;x1+=dx
            X0,X1=x0*U,x1*U;Y0,Y1=(ASC-y0)*U,(ASC-y1)*U
            P+=[(X0,Y1),(X0,Y0),(X1,Y0),(X1,Y1)];E.append(len(P)-1)
        xs=[p[0] for p in P];ys=[p[1] for p in P]
        g=struct.pack('>hhhhh',len(E),min(xs),min(ys),max(xs),max(ys))+b''.join(struct.pack('>H',e) for e in E)+struct.pack('>H',0)+b'\x01'*len(P)
        px=py=0;bx=by=b''
        for x,y in P: bx+=struct.pack('>h',x-px);by+=struct.pack('>h',y-py);px,py=x,y
        g+=bx+by
        return g+b'\0'*(-len(g)%4)
    G=[b'']+[glyph(c) for c in codes];loca=[0]
    for g in G: loca.append(loca[-1]+len(g))
    n=len(G);T={}
    mp=max(struct.unpack('>h',g[:2])[0]*4 for g in G if g);mc=mp//4
    T['glyf']=b''.join(G);T['loca']=b''.join(struct.pack('>I',o) for o in loca)
    T['head']=struct.pack('>IIIIHHQQhhhhHHhhh',0x10000,0x10000,0,0x5F0F3CF5,3,H*U,0,0,0,(ASC-H)*U,8*U,ASC*U,0,8,2,1,0)
    T['hhea']=struct.pack('>IhhhHhhhhhhhhhhhH',0x10000,ASC*U,(ASC-H)*U,0,8*U,0,0,8*U,1,0,0,0,0,0,0,0,n)
    T['hmtx']=struct.pack('>Hh',8*U,0)+b''.join(struct.pack('>Hh',m[2]*U,m[1]*U) for m in(metric(bits,c,H) for c in codes))
    T['maxp']=struct.pack('>IHHHHHHHHHHHHHH',0x10000,n,mp,mc,0,0,1,0,0,0,0,0,0,0,0)
    seg=[];
    for u in sorted(uni):
        g=gid[uni[u]]
        if seg and seg[-1][1]==u-1 and seg[-1][2]+u-seg[-1][0]==g: seg[-1][1]=u
        else: seg.append([u,u,g])
    seg.append([0xffff,0xffff,0]);k=len(seg);s=1
    while s*2<=k:s*=2
    import math
    cm=struct.pack('>HHHHHHH',4,16+8*k,0,2*k,2*s,int(math.log2(s)),2*k-2*s)+b''.join(struct.pack('>H',q[1]) for q in seg)+b'\0\0'+b''.join(struct.pack('>H',q[0]) for q in seg)+b''.join(struct.pack('>H',(q[2]-q[0])&0xffff if q[0]!=0xffff else 1) for q in seg)+b'\0\0'*k
    T['cmap']=struct.pack('>HHHHI',0,1,3,1,12)+cm
    rec=[(1,name),(2,'Regular'),(3,name),(4,name),(5,'1.0'),(6,name.replace(' ',''))];st=b'';nr=b''
    for i,t in rec: b=t.encode('utf-16-be');nr+=struct.pack('>HHHHHH',3,1,0x409,i,len(b),len(st));st+=b
    T['name']=struct.pack('>HHH',0,len(rec),6+12*len(rec))+nr+st
    T['post']=struct.pack('>IIhhIIIII',0x30000,0,-100,50,0,0,0,0,0)
    T['OS/2']=struct.pack('>HhHHHhhhhhhhhhhh10sIIII4sHHHhhhHH',0,8*U,400,5,0,400,400,0,100,400,400,0,300,50,300,0,b'\0'*10,1,0,0,0,b'    ',0x40,0x20,0xfffd,ASC*U,(ASC-H)*U,0,ASC*U,(H-ASC)*U)
    ck=lambda b:sum(struct.unpack('>%dI'%((len(b)+3)//4),b+b'\0'*(-len(b)%4)))&0xffffffff
    tags=sorted(T);m=len(tags);e=1
    while e*2<=m:e*=2
    o=12+16*m;d=struct.pack('>IHHHH',0x10000,m,e*16,int(math.log2(e)),m*16-e*16);b=b''
    for t in tags:
        x=T[t];d+=t.encode()+struct.pack('>III',ck(x),o+len(b),len(x));b+=x+b'\0'*(-len(x)%4)
    f=bytearray(d+b);adj=(0xB1B0AFBA-ck(bytes(f)))&0xffffffff
    h=o+sum((len(T[t])+3)//4*4 for t in tags[:tags.index('head')]);f[h+8:h+12]=struct.pack('>I',adj)
    return bytes(f)
