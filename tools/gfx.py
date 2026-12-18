"""Decodes SimEarth for Windows graphics (type 2 and 15 of HCEGAIA).  gfx.py sheet -> gfx/sheet_*.png"""
import struct,os,sys
from emu import res_all
from render import Img
import ne
R=res_all()
# Windows/DIB colour order
PAL=[(0,0,0),(128,0,0),(0,128,0),(128,128,0),(0,0,128),(128,0,128),(0,128,128),(192,192,192),(128,128,128),(255,0,0),(0,255,0),(255,255,0),(0,0,255),(255,0,255),(0,255,255),(255,255,255)]
VGA=[(0,0,0),(0,0,170),(0,170,0),(0,170,170),(170,0,0),(170,0,170),(170,85,0),(170,170,170),(85,85,85),(85,85,255),(85,255,85),(85,255,255),(255,85,85),(255,85,255),(255,255,85),(255,255,255)]
def bitmap(d):
    """-> (bpp,w,h,rows of colour indices)"""
    b,sz,w,h=struct.unpack_from('<BHHH',d,0);p=d[7:]
    if b==4:
        st=len(p)//h;return b,w,h,[[(p[(h-1-y)*st+x//2]>>(4 if x%2==0 else 0))&15 for x in range(w)] for y in range(h)]
    if b==1:
        st=len(p)//h;return b,w,h,[[(p[(h-1-y)*st+x//8]>>(7-x%8))&1 for x in range(w)] for y in range(h)]
    return b,w,h,None
def img(d,pal=PAL,z=1):
    b,w,h,r=bitmap(d);i=Img(w*z,h*z)
    for y in range(h):
        for x in range(w): i.rect(x*z,y*z,z,z,pal[r[y][x]] if b==4 else ((0,0,0),(255,255,255))[r[y][x]])
    return i
def sheet(ids,fn,pal=PAL,t=2,W=1240):
    L=[(i,img(R[t,i],pal)) for i in ids];x=y=rowh=0;P=[]
    for i,g in L:
        if x+g.w>W: x=0;y+=rowh+6;rowh=0
        P.append((x,y,g));x+=g.w+6;rowh=max(rowh,g.h)
    o=Img(W,y+rowh,(60,60,90))
    for x,y,g in P:o.paste(g,x,y)
    o.save(fn)
if __name__=='__main__':
    os.makedirs(ne.R+'/gfx',exist_ok=True)
    import collections
    S=collections.defaultdict(list)
    for (t,i),d in sorted(R.items()):
        if t in(2,15): b,w,h,_=bitmap(d);S[t].append((i,b,w,h))
    for t in S: print(t,[('%d:%dx%d'%(i,w,h)+('' if b==4 else '/%d'%b)) for i,b,w,h in S[t]])
    small=[i for i,b,w,h in S[2] if b in(1,4) and w<=640 and i<998]
    sheet([128,129,130,131,132,133,134,135,150,151],ne.R+'/gfx/a_dib.png');sheet([128,129,130,131,132,133,134,135],ne.R+'/gfx/a_vga.png',VGA)
