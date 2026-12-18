"""dis.py <dos image> <file offset> <n bytes>: raw 16-bit disassembly of a DOS file"""
import sys,capstone,ne
d=open(ne.R+'/orig/dos/'+sys.argv[1],'rb').read();a=int(sys.argv[2],16);n=int(sys.argv[3],0)
md=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_16)
for i in md.disasm(d[a:a+n],a): print('%05x  %s %s'%(i.address,i.mnemonic,i.op_str))
