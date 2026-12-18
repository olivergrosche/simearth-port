"""Runs the original SimEarth for Windows code (WGAIA.EXE) headless in Unicorn.
Native: simulation, date, new planet, game start, timer tick, C runtime. Everything else is a logged stub.
  from emu import Sim;  s=Sim(); s.new_game(scenario=4, age=1, seed=1, level=1); s.tick(); s.state()"""
import struct,os,csv,collections
import ne
from unicorn import *
from unicorn.x86_const import *
R=ne.R
NATIVE_SEG={0x1038,0x1040,0x1058,0x1008}
NATIVE={'1000:47e8','1000:07aa','1000:37dd','1000:767e','1030:0000','1030:0132','1030:328e','1030:4183','1030:4ea0','1030:50ea','1010:3df2','1010:3e5d','1010:3ec8'}
STUB_IN_NATIVE={'1058:14de','1058:12bf','1058:13a6','1058:17c0','1058:183c','1058:186c','1058:011b','1058:00e7','1058:0086'}
PURGE={'PEEKMESSAGE':12,'GETPROP':6,'ISWINDOWVISIBLE':2,'INVALIDATERECT':8,'SETSCROLLPOS':8,'TRANSLATEMESSAGE':4,'DISPATCHMESSAGE':4,'OUTPUTDEBUGSTRING':4}
def res_all():
    """(type,id)->bytes from HCEGAIA + SHARED"""
    out={}
    for b in('HCEGAIA','SHARED'):
        x=open(R+'/orig/win/%s.NDX'%b,'rb').read();d=open(R+'/orig/win/%s.DAT'%b,'rb').read()
        for i in range(struct.unpack_from('<H',x,0)[0]):
            o,rid,t,f=struct.unpack_from('<IHBB',x,0x14+8*i);s=struct.unpack_from('<I',d,0xe+o+6)[0];p=d[0xe+o+10:0xe+o+10+s]
            out[t,rid]=lzss(p) if f&1 else p
    return out
def lzss(p):
    n=struct.unpack_from('<H',p,0)[0];o=bytearray();r=bytearray(b' '*4096);q=4096-18;i=2
    while len(o)<n and i<len(p):
        f=p[i];i+=1
        for b in range(8):
            if len(o)>=n or i>=len(p):break
            if f>>b&1: c=p[i];i+=1;o.append(c);r[q]=c;q=(q+1)&4095
            else:
                a,h=p[i],p[i+1];i+=2;a|=(h&0xf0)<<4
                for k in range((h&15)+3): c=r[(a+k)&4095];o.append(c);r[q]=c;q=(q+1)&4095
    return bytes(o[:n])
_RES=None
class Sim:
    TRAP=0xF000
    def __init__(s,trace_ui=True):
        global _RES
        if _RES is None:_RES=res_all()
        s.res=_RES;s.uc=u=Uc(UC_ARCH_X86,UC_MODE_16);u.mem_map(0,0x110000)
        s.para={};p=0x100
        for i in range(1,22):
            o,l,f,m=ne.segs[i-1]
            s.para[0x1000+8*(i-1)]=p;sz=0x10000 if i>=17 else len(ne.seg(i))
            p+=(sz+15)//16+1
        s.heap=p;s.inv={v:k for k,v in s.para.items()};s.clock=1000;s.calls=collections.Counter();s.log=[];s.logging=trace_ui;s.ret={};s.hooks={}
        imp={}
        for l in open(R+'/ghidra/out/calls.csv'):
            f,a,t,n=l.strip().split(',')
            if '::' in n:
                sg,o=a.split(':');imp[int(sg,16),int(o,16)+1]=n.split('::')[-1]
        s.trapname={};trapof={};tn=0
        ent=s.entries();u.mem_write(0xF0000,b'\xf4'*0x10000)
        def trap(name):
            nonlocal tn
            if name not in trapof:
                off=0x100+8*tn;tn+=1;trapof[name]=off;s.trapname[off]=name
                u.mem_write(0xF0000+off,bytes([0xCD,0xF1])+(b'\xca'+struct.pack('<H',PURGE[name]) if name in PURGE else b'\xf4\xf4\xf4'))
            return off if False else trapof[name]
        for i in range(1,22):
            sel=0x1000+8*(i-1);d=bytearray(ne.seg(i))
            for so,t,fl,a,c in ne.relocs(i):
                k=fl&3;add=fl&4
                if k==0:
                    sn=a&255
                    if sn==255: sn,c=ent[c]
                    tg=(s.para[0x1000+8*(sn-1)],c)
                elif k==1: tg=(s.TRAP,trap(imp.get((sel,so),'ORD_%d_%d'%(a,c))))
                else: continue
                if t==2: v=tg[0];w=2
                elif t==3: v=tg[0]<<16|tg[1];w=4
                elif t==5: v=tg[1];w=2
                else: raise Exception('reloc type %d'%t)
                d[so:so+w]=v.to_bytes(w,'little')
            u.mem_write(s.para[sel]*16,bytes(d))
        # stubs: int F0 / retf at every non-native function entry
        s.fn={}
        for l in open(R+'/ghidra/out/functions.csv'):
            a=l.split(',')[0];sg,o=a.split(':');sg=int(sg,16);o=int(o,16)
            if sg>=0x1080: continue
            nat=(sg in NATIVE_SEG and a not in STUB_IN_NATIVE) or a in NATIVE
            if not nat: u.mem_write(s.para[sg]*16+o,b'\xcd\xf0\xcb')
        s.names={}
        for r in csv.reader(open(R+'/labels.csv',encoding='utf8')):
            if len(r)>1 and r[0][:1]=='1': s.names[r[0]]=r[1]
        u.hook_add(UC_HOOK_INTR,s._intr)
        s.DG=s.para[0x10a0];s.resptr={};s.hp=s.heap
        s.ret={'1078:10df':1,'1000:6372':None,'1000:672b':None}
    def entries(s):
        """NE entry table: ordinal->(segment,offset)"""
        h=ne.h;o=struct.unpack_from('<H',h,4)[0];e={};n=1
        while h[o]:
            c,t=h[o],h[o+1];o+=2
            for _ in range(c):
                if t==0: pass
                elif t==0xff: e[n]=(h[o+3],struct.unpack_from('<H',h,o+4)[0]);o+=6
                else: e[n]=(t,struct.unpack_from('<H',h,o+1)[0]);o+=3
                n+=1
        return e
    # memory access with Ghidra-style addresses
    def lin(s,a):
        if isinstance(a,str): g,o=a.split(':');return s.para[int(g,16)]*16+int(o,16)
        return s.para[a[0]]*16+a[1]
    def rd(s,a,n): return bytes(s.uc.mem_read(s.lin(a),n))
    def wr(s,a,d): s.uc.mem_write(s.lin(a),d)
    def r16(s,a): return struct.unpack('<H',s.rd(a,2))[0]
    def r32(s,a): return struct.unpack('<i',s.rd(a,4))[0]
    def w16(s,a,v): s.wr(a,struct.pack('<H',v&0xffff))
    def arg(s,i):
        u=s.uc;b=u.reg_read(UC_X86_REG_SS)*16+((u.reg_read(UC_X86_REG_SP)+4+2*i)&0xffff);return struct.unpack('<H',u.mem_read(b,2))[0]
    def _intr(s,u,n,_):
        cs=u.reg_read(UC_X86_REG_CS);ip=u.reg_read(UC_X86_REG_IP)
        if n==0xF0:
            sel=s.inv[cs];a='%04x:%04x'%(sel,ip-2);ax=s.ret.get(a,0) or 0;dx=0
            if a=='1050:46f3': s.clock+=1;ax=s.clock&0xffff;dx=s.clock>>16
            elif a=='1070:0cf9': ax,dx=s.resource(s.arg(0),s.arg(1))
            elif a=='1050:4cc7': ax,dx=s.resource(s.arg(1),s.arg(0))
            elif a in s.hooks: ax,dx=s.hooks[a](s)
            s.calls[a]+=1
            if s.logging: s.log.append((a,tuple(s.arg(i) for i in range(6))))
            u.reg_write(UC_X86_REG_AX,ax&0xffff);u.reg_write(UC_X86_REG_DX,dx&0xffff)
        elif n==0xF1:
            nm=s.trapname[ip-2];s.calls[nm]+=1
            if nm not in PURGE: s.err='API %s without stub'%nm;u.emu_stop();return
            u.reg_write(UC_X86_REG_AX,0);u.reg_write(UC_X86_REG_DX,0)
        else: s.err='interrupt %02x at %s:%04x'%(n,'%04x'%s.inv.get(cs,cs),ip);u.emu_stop()
    def resource(s,rid,t):
        if (t,rid) not in s.resptr:
            d=s.res[t,rid];h=s.hp*16;s.uc.mem_write(h,struct.pack('<HH',0,s.hp+1)+b'\0'*12+d);s.resptr[t,rid]=s.hp
            s.hp+=2+(len(d)+15)//16;assert s.hp<0xF000
        return 0,s.resptr[t,rid]
    def call(s,a,*args,limit=400000000):
        u=s.uc;sg,o=a.split(':');cs=s.para[int(sg,16)];o=int(o,16);s.err=None
        for r in(UC_X86_REG_DS,UC_X86_REG_SS,UC_X86_REG_ES): u.reg_write(r,s.DG)
        sp=0xFF00;b=b''.join(struct.pack('<H',x&0xffff) for x in args)
        sp-=len(b);u.mem_write(s.DG*16+sp,b) if b else None
        sp-=4;u.mem_write(s.DG*16+sp,struct.pack('<HH',0x10,s.TRAP))
        u.reg_write(UC_X86_REG_SP,sp);u.reg_write(UC_X86_REG_BP,0);u.reg_write(UC_X86_REG_EFLAGS,2)
        u.reg_write(UC_X86_REG_CS,cs)
        u.emu_start(cs*16+o,0xF0010)
        if s.err: raise Exception(s.err)
        e=u.reg_read(UC_X86_REG_CS)*16+u.reg_read(UC_X86_REG_IP)
        if e!=0xF0010: raise Exception('stopped at %s:%04x'%('%04x'%s.inv.get(u.reg_read(UC_X86_REG_CS),0),u.reg_read(UC_X86_REG_IP)))
        assert u.reg_read(UC_X86_REG_SP)==sp+4,'stack'
        return u.reg_read(UC_X86_REG_AX)|u.reg_read(UC_X86_REG_DX)<<16
    # game level
    def seed(s,v):
        s.wr('10a0:43f6',struct.pack('<5H',*[x&0xffff for x in v]))
    def new_game(s,scenario=4,age=1,seed=1,level=1):
        """scenario 4 random (age 1-4), 5 aquarium, 6 stag nation, 7 cambrian, 8 modern earth, 9 mars, 10 venus, 11 daisyworld; level 0-3"""
        import random;r=random.Random(seed);s.seed([0]+[r.randrange(1,65536) for _ in range(4)])
        s.ret['1000:6372']=0x602+scenario;s.ret['1000:672b']=age;s.w16('1090:fdd6',level)
        s.wr('10a0:08d5',b'\0');s.w16('10a0:46b6',0);s.w16('10a0:0192',1);s.w16('10a0:01a4',0)
        s.call('1000:47e8')
    def tick(s,n=1):
        for _ in range(n): s.call('1000:07aa')
    def state(s):
        """all save-game variables, concatenated like the original file body"""
        return b''.join(s.rd('%s:%04x'%(g,o),n*c) for g,o,n,c,_ in TAB)
    def segments(s): return s.rd('1090:0000',0x10000)+s.rd('1098:0000',0x10000)+s.rd('10a0:0000',0x7a00)
import mem
TAB=mem.savetab()
