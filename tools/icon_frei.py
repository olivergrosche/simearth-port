"""App icon of the edition without game data: public/icon/earth.png (the globe of Noto Color Emoji, Google, SIL OFL 1.1)
-> public/icon/android/ic_launcher.png, ic_vorn.png (layer of the adaptive icon) and port/windows/app.ico"""
import struct,zlib,os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
def lies(p):
    b=open(p,'rb').read();i=8;d=b''
    while i<len(b):
        n,t=struct.unpack('>I4s',b[i:i+8])
        if t==b'IHDR': w,h,tiefe,art=struct.unpack('>IIBB',b[i+8:i+18])
        if t==b'IDAT': d+=b[i+8:i+8+n]
        i+=12+n
    assert tiefe==8 and art==6;d=zlib.decompress(d);z=w*4;o=[];v=bytearray(z)
    for y in range(h):
        f=d[y*(z+1)];r=bytearray(d[y*(z+1)+1:(y+1)*(z+1)])
        for x in range(z):
            a=r[x-4] if x>3 else 0;u=v[x];c=v[x-4] if x>3 else 0
            if f==1:p=a
            elif f==2:p=u
            elif f==3:p=(a+u)>>1
            elif f==4:
                q=a+u-c;pa,pb,pc=abs(q-a),abs(q-u),abs(q-c);p=a if pa<=pb and pa<=pc else u if pb<=pc else c
            else:p=0
            r[x]=(r[x]+p)&255
        o.append(r);v=r
    return w,h,o
def kleiner(B,n,kugel):
    """area average, weighted with the opacity; globe of the given diameter in the middle of n x n"""
    w,h,P=B;O=[];m=(n-kugel)/2;s=w/kugel
    for y in range(n):
        z=bytearray()
        for x in range(n):
            x0,x1,y0,y1=[(v-m)*s for v in(x,x+1,y,y+1)];r=g=b=a=t=0
            for j in range(int(y0//1),int(-(-y1//1))):
                fy=min(y1,j+1)-max(y0,j)
                for i in range(int(x0//1),int(-(-x1//1))):
                    f=fy*(min(x1,i+1)-max(x0,i));t+=f
                    if 0<=i<w and 0<=j<h:
                        q=P[j][i*4:i*4+4];k=f*q[3];r+=k*q[0];g+=k*q[1];b+=k*q[2];a+=k
            z+=bytes([round(r/a),round(g/a),round(b/a),round(a/t)] if a else [0]*4)
        O.append(z)
    return O
def png(O):
    n=len(O);k=lambda t,d:struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    return b'\x89PNG\r\n\x1a\n'+k(b'IHDR',struct.pack('>IIBBBBB',n,n,8,6,0,0,0))+k(b'IDAT',zlib.compress(b''.join(b'\0'+bytes(z) for z in O),9))+k(b'IEND',b'')
def dib(O):
    n=len(O);z=(n+31)//32*4;return struct.pack('<IiiHHIIiiII',40,n,2*n,1,32,0,0,0,0,0,0)+b''.join(bytes(v for x in range(n) for v in(r[x*4+2],r[x*4+1],r[x*4],r[x*4+3])) for r in reversed(O))+b'\0'*(z*n)
if __name__=='__main__':
    B=lies(R+'/public/icon/earth.png');os.makedirs(R+'/public/icon/android',exist_ok=True)
    open(R+'/public/icon/android/ic_launcher.png','wb').write(png(kleiner(B,192,188)));open(R+'/public/icon/android/ic_vorn.png','wb').write(png(kleiner(B,432,276)))
    I=[(n,png(kleiner(B,n,n)) if n>64 else dib(kleiner(B,n,n))) for n in(16,20,24,32,48,64,256)];o=6+16*len(I);k=struct.pack('<HHH',0,1,len(I));d=b''
    for n,b in I: k+=struct.pack('<BBBBHHII',n&255,n&255,0,0,1,32,len(b),o+len(d));d+=b
    open(R+'/port/windows/app.ico','wb').write(k+d);print(len(k+d),'Byte app.ico')
