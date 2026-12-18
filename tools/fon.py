"""Reads the bitmap fonts of FONTRES.FON.  fon.py [text] shows them as text art; fonts() -> list of dict(name,h,first,last,glyph{code:(w,rows)})"""
import struct,sys,ne
def fonts():
    d=open(ne.R+'/orig/win/FONTRES.FON','rb').read();o=struct.unpack_from('<H',d,0x3c)[0];t=o+struct.unpack_from('<H',d,o+0x24)[0];sh=struct.unpack_from('<H',d,t)[0];p=t+2;out=[]
    while struct.unpack_from('<H',d,p)[0]:
        ty,n=struct.unpack_from('<HH',d,p);p+=8
        for _ in range(n):
            off,ln=struct.unpack_from('<HH',d,p);p+=12
            if ty==0x8008:
                f=d[off<<sh:(off+ln)<<sh];ver=struct.unpack_from('<H',f,0)[0];pts,_,_,asc=struct.unpack_from('<HHHH',f,68);w,h=struct.unpack_from('<HH',f,86);first,last=f[95],f[96];face,_,bits=struct.unpack_from('<III',f,105-0)
                face=struct.unpack_from('<I',f,105)[0];G={}
                q=118 if ver==0x200 else 148
                for c in range(first,last+1):
                    if ver==0x200: gw,go=struct.unpack_from('<HH',f,q+4*(c-first))
                    else: gw,go=struct.unpack_from('<HI',f,q+6*(c-first))
                    rows=[]
                    for y in range(h):
                        v=0
                        for b in range((gw+7)//8): v=v<<8|f[go+b*h+y]
                        rows.append(v>>((gw+7)//8*8-gw))
                    G[c]=(gw,rows)
                out.append(dict(name=f[face:f.index(0,face)].decode('latin1'),h=h,pts=pts,first=first,last=last,g=G))
    return out
if __name__=='__main__':
    for f in fonts():
        print(f['name'],'Höhe',f['h'],'Punkte',f['pts'],'Zeichen',f['first'],f['last'])
        for y in range(f['h']): print(' '.join(''.join('#' if f['g'][ord(c)][1][y]>>(f['g'][ord(c)][0]-1-x)&1 else '.' for x in range(f['g'][ord(c)][0])) for c in (sys.argv[1] if len(sys.argv)>1 else 'Volcanic') if ord(c) in f['g']))
