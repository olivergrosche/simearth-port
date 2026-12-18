"""Runs the original tool function ProcessWand (1010:407f) and the "move" function (1010:4b62) in the emulator, with a synthetic mouse event,
and compares with port/sim/player.c.  chk_wand.py [samples per tool]"""
import sys,random,ctypes,struct
import emu
emu.NATIVE|={'1010:407f','1010:4b62'}
emu.PURGE.update(LOADCURSOR=6,SETCURSOR=2,SETCLASSWORD=6,GETCURSORPOS=4,SCREENTOCLIENT=6,GETASYNCKEYSTATE=2,UPDATEWINDOW=2)
from chk import *
N_=int(sys.argv[1]) if len(sys.argv)>1 else 300
s=Sim();s.logging=False;p=Port();B=pool();EV='10a0:7a80'
s.hooks['1050:2ab2']=lambda s:(1,0)                    # point inside the window
s.hooks['1050:46f3']=lambda s:(0,0)
drop=[0,0]
def mouse(s):                                          # 1050:2a3c: mouse position -> drop point
    u=s.uc;b=u.reg_read(UC_X86_REG_SS)*16+((u.reg_read(UC_X86_REG_SP)+4)&0xffff);f,o=struct.unpack('<HH',u.mem_read(b,4))
    u.mem_write(u.reg_read(UC_X86_REG_SS)*16+o,struct.pack('<HH',*drop));return 0,0
s.hooks['1050:2a3c']=mouse
NAMES={4:'ansiedeln',5:'Land formen',6:'Ereignis',7:'bewegen',8:'Biom'}
def setf(n,v,fmt='<h'):
    f=next(f for f in p.F if f[0]==n);d=struct.pack(fmt,v);s.wr('%s:%04x'%(f[1],f[2]),d);ctypes.memmove(p.P+f[6],d,len(d))
bad=0
for tool in(4,5,6,7,8):
    r=random.Random(tool);fail=[];res={}
    for k in range(N_*(4 if tool==4 else 1)):
        sn,seg=B[r.randrange(len(B))];restore(s,seg);p.put(seg)
        rs=struct.pack('<5H',*[r.randrange(65536) for _ in range(5)]);s.wr('10a0:43f6',rs);ctypes.memmove(p.P+next(f[6] for f in p.F if f[0]=='rngState'),rs,10)
        x,y=r.randrange(128),r.randrange(64);setf('omegaMax',r.choice((-1,5000,2000)),'<i');setf('omegaUsed',r.randrange(0,6000),'<i')
        if r.random()<.5: setf('timeScale',r.randrange(1,7))
        if r.random()<.5:                              # look for an interesting tile
            tm=s.rd('1090:97fc' if 0 else '%s:%04x'%next((f[1],f[2]) for f in p.F if f[0]=='tileMap'),16384)
            for _ in range(400):
                x,y=r.randrange(128),r.randrange(64)
                if tm[(x*64+y)*2+1]&0x3f: break
        it=0;cost=0;sub=0x8e;a=b=0
        if tool==4: it=26 if r.random()<.4 else r.randrange(28);cost=p.l.item_cost(it)
        if tool==5: sub=r.choice((0x8e,0x8f));cost=50
        if tool==6: it=r.choice((0,1,2,3,4,5,6,11));cost=50
        if tool==7: cost=30;a,b=r.randrange(128),r.randrange(64)
        if tool==8: it=r.randrange(8);cost=50
        dr=r.randrange(8)
        s.w16('10a0:28d8',tool);s.w16('10a0:46ae',it);s.w16('10a0:469c',cost);s.w16('10a0:469e',sub);s.w16('10a0:4698',0);s.wr('10a0:46a5',b'\0');s.wr('10a0:5559',b'\0\0')
        s.w16('1090:f2da',0);s.w16('1090:f2dc',0);s.w16('10a0:28d6',16);s.w16('10a0:28d4',16);s.w16('10a0:46b2',x);s.w16('10a0:46b4',0);s.w16('1090:fd74',0x1b02+dr)
        drop[0]=((a-x)&127)*16;drop[1]=b*16
        s.wr(EV,b'\0'*7+b'\x02'+struct.pack('<HH',0,y*16)+b'\0'*8)
        st0=s.rd('%s:%04x'%next((f[1],f[2]) for f in p.F if f[0]=='tileMap'),16384)
        try: s.call('1010:407f',0x7a80,s.DG)
        except Exception as e: fail.append('%s Original: %s'%(sn,e));continue
        if tool==4:q=p.l.place_item(it,x,y)
        elif tool==5:q=p.l.shape_land(x,y,sub==0x8e)
        elif tool==6:q=p.l.trigger_event(x,y,it,dr)
        elif tool==7:q=p.l.move_item(x,y,a,b)
        else:q=p.l.paint_biome(x,y,it)
        res[q]=res.get(q,0)+1;d=diff(s,p,SKIP)
        if d: fail.append('%s (%d,%d) Ding %d Rueckgabe %d: %s'%(sn,x,y,it,q,'; '.join(d[:3])))
    n=N_*(4 if tool==4 else 1);bad+=bool(fail)
    print('%s %-12s %d Proben, Abweichungen %d, Rueckgaben %s %s'%('FEHLER' if fail else 'ok    ',NAMES[tool],n,len(fail),sorted(res.items()),fail[:3] if fail else ''))
f=0;r=random.Random(9)
emu_ext='1038:56bc'
for k in range(60):
    sn,seg=B[r.randrange(len(B))];restore(s,seg);p.put(seg);c=r.randrange(16);s.call(emu_ext,c);p.l.extinguish_class(c);d=diff(s,p,SKIP);f+=bool(d)
    if d and f<3: print(d[:3])
print('%s ausrotten     60 Proben, Abweichungen %d'%('FEHLER' if f else 'ok    ',f));sys.exit(bool(bad or f))
