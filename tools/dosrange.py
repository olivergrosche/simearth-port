"""Disassembles a range of the DOS exe image: dosrange.py <start> <end> (hex offsets in the load image)"""
import capstone,struct,sys,ne
d=open(ne.R+'/orig/dos/simearth.exe','rb').read();img=d[struct.unpack_from('<H',d,8)[0]*16:]
md=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_16);p=int(sys.argv[1],16);e=int(sys.argv[2],16)
while p<e:
    n=0
    for i in md.disasm(img[p:e],p): n=1;p=i.address+i.size;print('%05x %-14s %s %s'%(i.address,i.bytes.hex(),i.mnemonic,i.op_str))
    if not n: print('%05x db %02x'%(p,img[p]));p+=1
