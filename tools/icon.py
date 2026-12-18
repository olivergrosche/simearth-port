"""App icon from the original Gaia picture: globe with eyes and mouth -> port/android/res (ignored by git, original graphics)"""
import ne,struct,zlib
from gfx import R,PAL,bitmap
g=[list(q) for q in bitmap(R[2,18000])[3]]
for i,x,y in((19508,89,24),(19000,90,36),(17014,93,62)):
    for j,q in enumerate(bitmap(R[2,i])[3]):
        for k,c in enumerate(q): g[y+j][x+k]=c
def png(fn,n,size,round_=True):
    cx,cy,r=115,55,49;o=bytearray();a=(n-size)/2
    for y in range(n):
        o.append(0)
        for x in range(n):
            u=(x-a)/size*2*r+cx-r;v=(y-a)/size*2*r+cy-r
            if 0<=u<229 and 0<=v<127 and (u-cx)**2+(v-cy)**2<r*r: o+=bytes(PAL[g[int(v)][int(u)]])+b'\xff'
            else: o+=b'\0\0\0\0'
    k=lambda t,d:struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    open(ne.R+'/port/android/res/mipmap-xxxhdpi/'+fn,'wb').write(b'\x89PNG\r\n\x1a\n'+k(b'IHDR',struct.pack('>IIBBBBB',n,n,8,6,0,0,0))+k(b'IDAT',zlib.compress(bytes(o),9))+k(b'IEND',b''))
png('ic_launcher.png',192,188);png('ic_vorn.png',432,276)
