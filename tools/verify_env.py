"""Does the test bench influence the result?  (a) repeatability (b) garbage from UI stubs (c) garbage on the stack (d) save/load"""
import random,hashlib,struct,sys
from emu import *
from unicorn.x86_const import *
class Noisy(Sim):
    noise=None;stack=None
    def _intr(s,u,n,x):
        super()._intr(u,n,x)
        if s.noise and not s.err and n==0xF0:
            cs=u.reg_read(UC_X86_REG_CS);a='%04x:%04x'%(s.inv[cs],u.reg_read(UC_X86_REG_IP)-2)
            if a not in('1050:46f3','1070:0cf9','1050:4cc7','1078:10df','1000:6372','1000:672b'):
                for r in(UC_X86_REG_AX,UC_X86_REG_DX,UC_X86_REG_BX,UC_X86_REG_CX): u.reg_write(r,s.noise.randrange(65536))
                u.reg_write(UC_X86_REG_ES,s.para[0x1088])
    def call(s,a,*k,**kw):
        if s.stack: s.uc.mem_write(s.DG*16+0xE000,bytes(s.stack.randrange(256) for _ in range(0x1E00)))
        return super().call(a,*k,**kw)
def run(cls,sc,age,seed,n,noise=0,stack=0,mid=None):
    s=cls();s.logging=False
    if noise:s.noise=random.Random(noise)
    if stack:s.stack=random.Random(stack)
    s.new_game(sc,age,seed,1);h=[]
    for k in range(n):
        s.tick();h.append(hashlib.md5(s.state()).digest())
        if mid==k:
            st=s.state();t=cls();t.logging=False;t.new_game(sc,age,seed+99,1);load(t,st);s2=s.segments();s=t
    return h,s
def load(s,st):
    o=0
    for g,a,n,c,_ in TAB: s.wr('%s:%04x'%(g,a),st[o:o+n*c]);o+=n*c
def first(a,b):
    for i,(x,y) in enumerate(zip(a,b)):
        if x!=y:return i
    return None
G=[(4,1,700),(4,2,400),(4,3,400),(4,4,400),(5,1,200),(6,1,300),(7,1,400),(8,1,400),(9,1,400),(10,1,400),(11,1,400)]
N={4:'Zufall',5:'Aquarium',6:'Stag Nation',7:'Kambrium',8:'Moderne Erde',9:'Mars',10:'Venus',11:'Daisyworld'}
if __name__=="__main__":
  for sc,age,n in G:
      a,s0=run(Sim,sc,age,7,n);r=[]
      for nm,k in (('Wiederholung',{}),('Stub-Muell',dict(noise=5)),('Stapel-Muell',dict(stack=9)),('Speichern/Laden',dict(mid=n//3))):
          b,_=run(Noisy,sc,age,7,n,**k);d=first(a,b);r.append('%s: %s'%(nm,'gleich' if d is None else 'ABWEICHUNG ab Tick %d'%(d+1)))
      print('%-12s Zeitalter %d %4d Ticks | %s | Ende: Zeitalter %d'%(N[sc],age,n,' | '.join(r),s0.r16('10a0:4400')),flush=True)
