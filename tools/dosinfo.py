import struct,collections,ne,capstone,re
d=open(ne.R+'/orig/dos/simearth.exe','rb').read();H=struct.unpack_from('<14H',d,0)
print('cblp %x cp %x crlc %d cparhdr %x minalloc %x maxalloc %x ss:sp %x:%x csum cs:ip %x:%x lfarlc %x ovno %d'%(H[1],H[2],H[3],H[4],H[5],H[6],H[7],H[8],H[11],H[10],H[12],H[13]))
hs=H[4]*16;img=d[hs:];print('image',hex(len(img)))
rel=[struct.unpack_from('<HH',d,H[12]+4*i) for i in range(H[3])]
segs=collections.Counter(struct.unpack_from('<H',img,s*16+o)[0] for o,s in rel)
print('Relokationsziele (Segmente):',[(hex(k),v) for k,v in sorted(segs.items())])
ov=open(ne.R+'/orig/dos/sim.ovl','rb').read()
md=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_16);c=collections.Counter();p=0x70
while p<len(ov):
    n=0
    for i in md.disasm(ov[p:p+4096],p):
        n=1;p=i.address+i.size
        if i.mnemonic=='lcall' and ',' in i.op_str: c[i.op_str.split(',')[0]]+=1
    if not n:p+=1
print('lcall-Segmente in sim.ovl',c.most_common(60))
for m in re.finditer(rb'(?i)[\w.:\\]*\.ovl',d): print(hex(m.start()),m.group())
s=0x2db70+hs;print('2db7:0000',d[s:s+96].hex(' '))
print('Ende sim.ovl',ov[-64:].hex(' '))
