"""Songs and instruments.  snd.py            lists the 22 songs and 16 instruments
instruments() -> bytes (16 x 56) from the DOS exe, 22eb:00aa"""
import struct,ne
def instruments():
    d=open(ne.R+'/orig/dos/simearth.exe','rb').read();o=struct.unpack_from('<H',d,8)[0]*16+0x22eb0+0xaa;return d[o:o+16*56]
if __name__=='__main__':
    from emu import res_all
    R=res_all();I=instruments()
    for i in range(16): print('Instrument',i,struct.unpack_from('<28h',I,i*56))
    for i in range(22):
        e=[struct.unpack_from('<HBB',R[5,i],k) for k in range(0,len(R[5,i])-3,4)]
        print('Lied %2d: %3d Ereignisse, Ende %.1f s, Schluss %02x, Instrumente %s'%(i,len(e),max(x[0] for x in e)/64/64.73,e[-1][1],sorted({x[2]>>4 for x in e if x[1]>>2 and x[1]<0xfe})))
