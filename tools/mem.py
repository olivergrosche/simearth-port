"""Tracks ES/pointer registers through asm.txt and resolves every global memory access.
Output ghidra/out/mem.csv: func,insn,seg:off,indexed(0/1),R|W|RW|A,size
mem.py build | mem.py var <seg:off> [len] | mem.py fn <func> | mem.py save"""
import re,sys,os,collections,struct
import ne
O=ne.R+'/ghidra/out/'
SW={int(a,16):b for a,b in (l.split() for l in open(ne.R+'/bin/segwords.txt'))}
MEM=re.compile(r'(?:(byte|word|dword|qword|float|double) ptr )?(?:(ES|CS|SS|DS):)?\[([^\]]+)\]')
RW={'INC','DEC','ADD','SUB','AND','OR','XOR','NEG','NOT','SHL','SHR','SAR','ADC','SBB','RCL','RCR','ROL','ROR','XCHG'}
R16={'AX','BX','CX','DX','SI','DI'}
def ops(s):
    out=[];d=0;c=''
    for ch in s:
        if ch=='[':d+=1
        if ch==']':d-=1
        if ch==',' and not d: out.append(c);c=''
        else:c+=ch
    return out+[c] if c else out
def num(x):
    x=x.strip()
    m=re.fullmatch(r'(-?)0x([0-9a-f]+)',x)
    return None if not m else (-1 if m[1] else 1)*int(m[2],16)
_seg={}
def CODE(a):
    s,o=a.split(':');s=(int(s,16)-0x1000)//8+1
    if s not in _seg:_seg[s]=ne.seg(s)
    return _seg[s][int(o,16)]
def build():
    out=open(O+'mem.csv','w');unk=res=0;f=None
    for l in open(O+'asm.txt'):
        if l.startswith('//@'): f=l.split()[1];st={};continue
        a,ins=l.rstrip().split('  ',1)
        mm=re.fullmatch(r'MOV (AX|BX|CX|DX|SI|DI),(ES|DS)',ins)
        if mm and CODE(a)==0x8e: ins='MOV %s,%s'%(mm[2],mm[1])   # Ghidra prints mov sreg,reg reversed
        p=ins.split(' ',1);mn=p[0].split('.')[0];o=ops(p[1]) if len(p)>1 else []
        rep='.REP' in p[0]
        def ea(x):
            m=MEM.search(x)
            if not m:return None
            sz,sg,e=m.groups();base=0;regs=[]
            for t in e.split('+'):
                t=t.strip();n=num(t)
                if n is not None: base+=n
                else: regs.append(t)
            return sz,sg,base,regs,x
        def slot(e): return ('s',e[2]) if e and e[3]==['BP'] and e[1] is None else None
        def resolve(e,kind):
            nonlocal unk,res
            sz,sg,base,regs,_=e
            if 'BP' in regs or 'SP' in regs or sg in('SS','CS'): return
            idx=0
            for r in regs:
                v=st.get(r)
                if v and v[0]=='imm': base+=v[1]
                elif v and v[0]=='idx': base+=v[1];idx=1
                else: idx=1
            if sg=='ES':
                s=st.get('ES')
                if not s or s[0]!='seg': unk+=1;out.write('%s,%s,?:%04x,%d,%s,%s\n'%(f,a,base&0xffff,idx,kind,sz));return
                s=s[1]
            else:
                if regs and not(base&0xffff>=0x10): return
                s='10a0'
            if s=='10a0' and (base&0xffff) in SW: return
            res+=1;out.write('%s,%s,%s:%04x,%d,%s,%s\n'%(f,a,s,base&0xffff,idx,kind,sz or 'word'))
        for k,x in enumerate(o):
            e=ea(x)
            if not e: continue
            if mn=='LEA': continue
            if mn in('CMP','TEST','PUSH','LES','LDS','MUL','IMUL','DIV','IDIV','CALLF','CALL','JMP','JMPF'): kind='R'
            elif mn=='MOV': kind='W' if k==0 else 'R'
            elif mn=='POP': kind='W'
            elif mn in RW: kind='RW' if k==0 else 'R'
            elif mn.startswith('F'): kind='W' if mn.startswith(('FST','FIST')) else 'R'
            elif mn.startswith('MOVS') or mn.startswith('STOS'): kind='W' if k==0 else 'R'
            else: kind='R'
            resolve(e,kind)
        # state update
        if mn=='MOV' and len(o)==2:
            d,s=o;es=ea(s);ed=ea(d);v=None
            if es:
                if es[1] is None and not es[3] and es[2] in SW: v=('seg',SW[es[2]])
                elif slot(es): v=st.get(slot(es))
            elif num(s) is not None: v=('seg','%04x'%num(s)) if num(s) in(0x1088,0x1090,0x1098,0x10a0) else ('imm',num(s)&0xffff)
            elif s in('AX','BX','CX','DX','SI','DI','ES'): v=st.get(s)
            elif s=='DS': v=('seg','10a0')
            if ed:
                if slot(ed): st[slot(ed)]=v
            else:
                st[d]=v
                if d in('AL','AH'):st['AX']=None
                if d in('BL','BH'):st['BX']=None
                if d in('CL','CH'):st['CX']=None
                if d in('DL','DH'):st['DX']=None
        elif mn in('LES','LDS') and len(o)==2:
            e=ea(o[1]);st['ES']=None;st[o[0]]=None
            if slot(e): st[o[0]]=st.get(('s',e[2]));st['ES']=st.get(('s',e[2]+2))
        elif mn=='ADD' and o and o[0] in R16:
            n=num(o[1]);v=st.get(o[0]);v2=st.get(o[1]) if o[1] in R16 else None
            if n is not None: st[o[0]]=('imm',(v[1]+n)&0xffff) if v and v[0]=='imm' else ('idx',((v[1] if v and v[0]=='idx' else 0)+n)&0xffff)
            elif v and v[0] in('imm','idx') : st[o[0]]=('idx',v[1])
            elif v2 and v2[0] in('imm','idx'): st[o[0]]=('idx',v2[1])
            else: st[o[0]]=None
        elif mn in('INC','DEC') and o and o[0] in R16:
            v=st.get(o[0])
            if v and v[0]=='imm' : st[o[0]]=('idx',v[1])
        elif mn=='LEA' and o: 
            e=ea(o[1]);st[o[0]]=('idx',e[2]&0xffff) if e and 'BP' not in e[3] and e[2] else None
        elif mn in('CALL','CALLF'):
            for r in('AX','BX','CX','DX','ES'): st[r]=None
        elif mn in('MUL','IMUL','DIV','IDIV','CWD'):
            st['DX']=None
            if mn!='CWD': st['AX']=None
        elif mn in('XCHG',) and len(o)==2 and all(x in R16 for x in o): st[o[0]],st[o[1]]=st.get(o[1]),st.get(o[0])
        elif mn=='POP' and o: st[o[0]]=None
        elif mn in RW and o and o[0] in R16 and mn not in('ADD',): st[o[0]]=None
        # address taken: PUSH segword directly followed/preceded by offset handled approx
        if mn=='PUSH' and o:
            e=ea(o[0])
            if e and e[1] is None and not e[3] and e[2] in SW: st['pseg']=SW[e[2]]
            elif o[0]=='ES' and st.get('ES') and st['ES'][0]=='seg': st['pseg']=st['ES'][1]
            elif o[0]in R16 and st.get(o[0]) and st[o[0]][0]=='seg': st['pseg']=st[o[0]][1]
            elif o[0]=='DS': st['pseg']=None
            else:
                n=num(o[0]);v=st.get(o[0]) if o[0] in R16 else None
                if n is None and v and v[0] in('imm','idx'): n=v[1]
                if n is not None and st.get('pseg'): out.write('%s,%s,%s:%04x,0,A,ptr\n'%(f,a,st['pseg'],n&0xffff))
                st['pseg']=None
        elif mn!='MOV': st['pseg']=None
    print('resolved',res,'unknown',unk)
def load(): return [l.strip().split(',') for l in open(O+'mem.csv')]
def savetab():
    d=ne.seg(21);r=ne.dgseg();o=0xaf6;T=[];tot=0
    while True:
        off,sg,n,c=struct.unpack_from('<4H',d,o)
        if n==0:break
        T.append(('%04x'%(0x1000+8*(r[o+2][1]-1)) if o+2 in r else '10a0',off,n,c,tot));tot+=n*c;o+=8
    return T
if __name__=='__main__':
    c=sys.argv[1]
    if c=='build': build()
    M=load()
    if c=='var':
        s,o=sys.argv[2].split(':');o=int(o,16);n=int(sys.argv[3],0) if len(sys.argv)>3 else 1
        D=collections.defaultdict(list)
        for f,a,t,i,k,z in M:
            q=t.split(':')
            if q[0]==s and o<=int(q[1],16)<o+n: D[f].append((a[5:],q[1],k,z))
        for f in sorted(D): print(f,collections.Counter(x[2] for x in D[f]),D[f][:3])
    if c=='fn':
        D=collections.defaultdict(collections.Counter)
        for f,a,t,i,k,z in M:
            if f==sys.argv[2]: D[t+('[]' if i=='1' else '')][k]+=1
        for t in sorted(D): print(t,dict(D[t]))
    if c=='save':
        for s,o,n,cnt,fo in savetab():
            w=collections.Counter();r=collections.Counter();A=collections.Counter()
            for f,a,t,i,k,z in M:
                q=t.split(':')
                if q[0]==s and o<=int(q[1],16)<o+max(n*cnt,1):
                    if 'W' in k:w[f[:4]]+=1
                    if 'R' in k:r[f[:4]]+=1
                    if k=='A':A[f[:4]]+=1
            print('%s:%04x %4dx%-2d +%04x W:%s R:%s A:%s'%(s,o,n,cnt,fo,dict(w),dict(r),dict(A)))
