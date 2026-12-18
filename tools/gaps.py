"""Lists undisassembled byte ranges per code segment."""
import sys,os,struct
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');b=open(R+'/orig/win/WGAIA.EXE','rb').read()
h=b[0x400:];st=struct.unpack_from('<H',h,0x22)[0]
seg=[struct.unpack_from('<4H',h,st+8*i) for i in range(21)]
sys.path.insert(0,R+'/tools')
import capstone
md=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_16)
cov={}
for l in open(R+'/ghidra/out/asm.txt'):
    if l[0]=='/':continue
    a=l.split()[0];s,o=a.split(':');cov.setdefault(s,set()).add(int(o,16))
for i in range(16):
    s='%04x'%(0x1000+8*i);o=seg[i][0]<<9;n=seg[i][1];d=b[o:o+n];c=bytearray(n)
    for x in cov.get(s,()):
        for q in md.disasm(d[x:x+16],x,1):
            c[x:x+q.size]=b'\1'*q.size
    j=0
    while j<n:
        if not c[j]:
            k=j
            while k<n and not c[k]:k+=1
            if k-j>7: print(s,'%04x-%04x'%(j,k),k-j,d[j:j+24].hex())
            j=k
        else:j+=1
