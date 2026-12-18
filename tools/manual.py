"""manual.py <page>... : German manual pages (scan) as small grey PNGs in bin/man; two pages side by side"""
import re,zlib,sys,struct,ne
d=open(ne.R+'/orig/dos/Sim Earth - Manual-DE.pdf','rb').read();L=[]
for m in re.finditer(rb'/Subtype\s*/Image',d):
    a=d.rfind(b'obj',0,m.start());s=d.find(b'stream',m.start());h=d[a:s];g=lambda k:int((re.search(rb'/'+k+rb'\s*(\d+)',h) or [0,0])[1])
    s+=6;s+=2 if d[s:s+2]==b'\r\n' else 1;L.append((g(b'Width'),g(b'Height'),g(b'BitsPerComponent'),s,g(b'Length'),b'ICC' in h or b'RGB' in h))
def page(i,f=3):
    w,h,b,s,n,_=L[i];raw=zlib.decompress(d[s:s+n]);o=[]
    if b!=8 or len(raw)<w*h: return [bytes(w//f)]*(h//f)
    nc=len(raw)//(w*h)
    inv=raw[0]<128
    for y in range(h//f):
        r=bytearray()
        rows=[raw[(y*f+j)*w*nc:(y*f+j+1)*w*nc] for j in range(f)]
        for x in range(w//f): r.append(sum(q[(x*f+k)*nc] for q in rows for k in range(f))//(f*f))
        o.append(bytes(r))
    return o
def save(P,fn):
    H=max(len(p) for p in P);W=sum(len(p[0])+4 for p in P);raw=b''.join(b'\0'+b''.join((p[y] if y<len(p) else bytes(len(p[0])))+b'\0'*4 for p in P) for y in range(H))
    k=lambda t,q:struct.pack('>I',len(q))+t+q+struct.pack('>I',zlib.crc32(t+q))
    open(fn,'wb').write(b'\x89PNG\r\n\x1a\n'+k(b'IHDR',struct.pack('>IIBBBBB',W,H,8,0,0,0,0))+k(b'IDAT',zlib.compress(raw))+k(b'IEND',b''))
if __name__=='__main__':
    a=[int(x) for x in sys.argv[1:]];save([page(i) for i in a],ne.R+'/bin/man/m%s.png'%'_'.join(map(str,a)))
