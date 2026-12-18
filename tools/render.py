"""State pictures without PIL: terrain/biomes/ocean/life/city (left), air temperature, rain (right)."""
import struct,zlib
B=[(120,110,100),(235,240,245),(70,110,90),(225,205,130),(150,200,90),(50,140,60),(20,100,40),(90,130,110)]
class Img:
    def __init__(s,w,h,c=(40,40,40)): s.w,s.h=w,h;s.d=bytearray(bytes(c)*(w*h))
    def rect(s,x,y,w,h,c):
        row=bytes(c)*w
        for j in range(y,y+h): s.d[(j*s.w+x)*3:(j*s.w+x+w)*3]=row
    def paste(s,o,x,y):
        for j in range(o.h): s.d[((y+j)*s.w+x)*3:((y+j)*s.w+x+o.w)*3]=o.d[j*o.w*3:(j+1)*o.w*3]
    def save(s,p):
        raw=b''.join(b'\0'+bytes(s.d[j*s.w*3:(j+1)*s.w*3]) for j in range(s.h));k=lambda t,d:struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
        open(p,'wb').write(b'\x89PNG\r\n\x1a\n'+k(b'IHDR',struct.pack('>IIBBBBB',s.w,s.h,8,2,0,0,0))+k(b'IDAT',zlib.compress(raw))+k(b'IEND',b''))
cl=lambda v:max(0,min(255,int(v)))
def picture(s,z=3):
    t=struct.unpack('<8192H',s.rd('1090:980c',16384));life=s.rd('1090:73fc',8192);sea=s.r16('10a0:4410');im=Img(192*z+6,64*z)
    for x in range(128):
        for y in range(64):
            v=t[x*64+y];h=v&31;l=life[x*64+y]>>4
            if v&0x8000: d=max(0,sea-h);c=(10,max(20,110-d*9),max(70,220-d*10))
            else: k=0.6+min(h,24)/40;c=tuple(cl(q*k) for q in B[v>>5&7])
            if l and (x+y)%2==0: c=(255,l*16,200)
            if v&0x3f00: c=(255,60,30)
            if v&0x2000: c=(255,255,0)
            im.rect(x*z,y*z,z,z,c)
    for k,(a,f) in enumerate((('1098:4494',lambda v:(v,60,255-v)),('1098:d212',lambda v:(60,cl(v*2),cl(60+v*2))))):
        d=s.rd(a,2048)
        for x in range(64):
            for y in range(32): im.rect(128*z+6+x*z,k*32*z+y*z,z,z-(1 if y==31 else 0),f(d[x*32+y]))
    return im
def sheet(p,fn,cols=2):
    w=Img(p[0].w*cols+6*(cols-1),(p[0].h+4)*((len(p)+cols-1)//cols),(0,0,0))
    for i,q in enumerate(p): w.paste(q,(i%cols)*(q.w+6),(i//cols)*(q.h+4))
    w.save(fn)
