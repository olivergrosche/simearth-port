"""Second witness: the DOS version (simearth.exe + sim.ovl) in Unicorn. Simulation sections loaded flat, UI calls stubbed on first use."""
import struct,collections,ne
from unicorn import *
from unicorn.x86_const import *
EXE=open(ne.R+'/orig/dos/simearth.exe','rb').read();OVL=open(ne.R+'/orig/dos/sim.ovl','rb').read();IMG=EXE[0x5000:]
L=0x100
# section: file position, paragraphs, relocs, link segment
SEC={}
for k in range(0x13,0x1d):
    a=0x2a970+(k-0x13)*16;i,s,fl,pos,x,par,rel,_=struct.unpack('<8H',IMG[a:a+16]);SEC[k-1]=(pos*16,par,rel,s,fl)
FLAT=(0x12,0x13,0x14,0x15,0x16,0x17,0x1b)
# native image ranges (image offsets) of the main program: simulation, date, RNG, history, sliders, DoGAIASim, runtime
def savetable():
    """finds the {off,seg,size,count} table: 8192x2, 8192x1, 2048x1 ..."""
    pat=lambda i:struct.unpack_from('<4H',IMG,i)
    for i in range(0,len(IMG)-64,2):
        if pat(i+8)[2:]==(8192,2) and pat(i+16)[2:]==(8192,1) and pat(i+24)[2:]==(2048,1):
            T=[];o=i
            while pat(o)[2]: T.append(pat(o));o+=8
            return i,T
DGROUP=0x518b;SS=L+DGROUP;SP=0xe5de
import os,json
STF=ne.R+'/bin/dos_stubs.json'
STUBS=set(json.load(open(STF))) if os.path.exists(STF) else set()
class NeedStub(Exception): pass
class Dos:
    def __init__(s):
        u=s.uc=Uc(UC_ARCH_X86,UC_MODE_16);u.mem_map(0,0x110000);s.calls=collections.Counter();s.err=None;s.clock=1000
        m=bytearray(IMG)+bytearray(0x70000-len(IMG));H=struct.unpack_from('<14H',EXE,0);s.warn=[]
        s.base={};f=L+0x6100
        for k in FLAT: s.base[k]=f;f+=SEC[k][1]+1
        relv=set()
        for i in range(H[3]):
            o,g=struct.unpack_from('<HH',EXE,H[12]+4*i);q=g*16+o;v=struct.unpack_from('<H',m,q)[0];relv.add(q);struct.pack_into('<H',m,q,(v+L)&0xffff)
        # overlay thunks: E8 xxxx EA off seg  section
        for a in range(0x29fb0+0xc84,0x29fb0+0xf90,10):
            if IMG[a]!=0xe8 or IMG[a+3]!=0xea: continue
            o,g,k=struct.unpack_from('<HHH',IMG,a+4)
            if k in s.base: m[a:a+3]=b'\x90\x90\x90';struct.pack_into('<HH',m,a+4,o,s.base[k]+g-SEC[k][3])
            else: m[a:a+3]=b'\xcd\xf2\xcb'
        u.mem_write(L*16,bytes(m))
        for k in FLAT:
            pos,par,rel,sg,fl=SEC[k];st=(pos+rel*4+15)&~15;c=bytearray(OVL[st:st+par*16])
            for i in range(rel):
                o,g=struct.unpack_from('<HH',OVL,pos+4*i);q=(g-sg)*16+o;v=struct.unpack_from('<H',c,q)[0]
                if v<0x2c8c: n=v+L
                elif sg<=v<=sg+par: n=s.base[k]+v-sg
                elif v>=0x33c5: n=v+L
                else: s.warn.append((hex(k),hex(q),hex(v)));n=v+L
                struct.pack_into('<H',c,q,n)
            u.mem_write(s.base[k]*16,bytes(c))
        u.mem_write(0xF0000,b'\xf4'*0x10000);s.H=H
        s.ds=struct.unpack_from('<H',IMG,0)[0]
        s.native=[(0x0,0x3530),(0x35a0,0x3860),(0x3d60,0x41e0),(0x6cb8,0x6d42),(0xd900,0xdb30),(0x13bf0,0x13da8),(0x149e0,0x14cb0),(0x24670,0x295b0),(0x29fb0,0x2af40)]
        u.hook_add(UC_HOOK_INTR,s._intr);u.hook_add(UC_HOOK_BLOCK,s._blk,None,L*16,L*16+0x2db70);s.stub=STUBS
        for o in STUBS: u.mem_write(L*16+o,b'\xcd\xf2\xcb')
        s.hist=collections.deque(maxlen=12)
    def ok(s,o): return any(a<=o<b for a,b in s.native) or o in s.stub or o-2 in s.stub
    def _blk(s,u,a,n,_):
        o=a-L*16
        if not s.ok(o): s.need=o;u.emu_stop()
    def _intr(s,u,n,_):
        cs=u.reg_read(UC_X86_REG_CS);ip=u.reg_read(UC_X86_REG_IP)
        if n==0xF2:
            o=(cs-L)*16+ip-2;s.calls[o]+=1;u.reg_write(UC_X86_REG_AX,0);u.reg_write(UC_X86_REG_DX,0)
            if o==s.tickfn: s.clock+=1;u.reg_write(UC_X86_REG_AX,s.clock&0xffff)
        else: s.err='int %02x at image %05x'%(n,(cs-L)*16+ip);u.emu_stop()
    tickfn=None
    def call(s,lin,*args,seg=None):
        """lin = image offset or ('k',off) inside a section; seg = link segment of the code"""
        u=s.uc;s.err=None
        if isinstance(lin,tuple): k,g,o=lin;cs=s.base[k]+g-SEC[k][3]
        else: cs=L+seg;o=lin-seg*16
        ss=L+s.H[7];sp=s.H[8];b=b''.join(struct.pack('<H',x&0xffff) for x in args)
        for r in(UC_X86_REG_DS,UC_X86_REG_ES): u.reg_write(r,L+DGROUP)
        u.reg_write(UC_X86_REG_SS,SS);sp=SP-len(b)
        if b:u.mem_write(SS*16+sp,b)
        sp-=4;u.mem_write(SS*16+sp,struct.pack('<HH',0x10,0xF000))
        u.reg_write(UC_X86_REG_SP,sp);u.reg_write(UC_X86_REG_BP,0);u.reg_write(UC_X86_REG_EFLAGS,2);u.reg_write(UC_X86_REG_CS,cs)
        pc=cs*16+o
        while True:
            s.need=None;u.emu_start(pc,0xF0010)
            if s.err: raise Exception(s.err)
            if s.need is None: break
            STUBS.add(s.need);json.dump(sorted(STUBS),open(STF,'w'));raise NeedStub(hex(s.need))
        e=u.reg_read(UC_X86_REG_CS)*16+u.reg_read(UC_X86_REG_IP)
        if e!=0xF0010: raise Exception('halt at %05x'%(e-L*16))
        assert u.reg_read(UC_X86_REG_SP)==sp+4
        return u.reg_read(UC_X86_REG_AX)
if __name__=='__main__':
    for k in SEC: print(hex(k),[hex(x) for x in SEC[k]])
    i,T=savetable();print('Tabelle',hex(i),len(T),sum(a[2]*a[3] for a in T))
    import mem;W=mem.savetab();print('Windows',len(W),sum(w[2]*w[3] for w in W))
    print('gleiche Groessen:',[(a[2],a[3]) for a in T]==[(w[2],w[3]) for w in W])
    for a,w in list(zip(T,W))[:60:6]: print('DOS %04x:%04x'%(a[1],a[0]),a[2:],' WIN',w)
