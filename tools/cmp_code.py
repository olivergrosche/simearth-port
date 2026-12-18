"""Finds each Windows simulation function in the DOS program and compares normalised instruction streams."""
import ne,capstone,collections,difflib,struct,sys,csv
import cc
md=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_16)
R=ne.R+'/orig/dos/';exe=open(R+'simearth.exe','rb').read();hs=struct.unpack_from('<H',exe,8)[0]*16
IMG=[('simearth.exe',exe,hs)]+[(n,open(R+n,'rb').read(),0x70) for n in('sim.ovl','map.ovl','gr.ovl','globe.ovl')]
SW=set(int(l.split()[0],16) for l in open(ne.R+'/bin/segwords.txt'))
def tok(i):
    """mnemonic plus small immediates; addresses, registers and frame offsets dropped"""
    m=i.mnemonic;o=i.op_str
    if m in('nop','push','pop','leave','retf','ret','lcall','call','enter','inc','dec') and ('bp' in o or 'ds' in o or m in('nop','leave','retf','ret','enter')): return None
    if m in('les','lds') or (m=='mov' and (o.startswith('es,') or ', es' in o)): return None
    if m in('lcall','call'): return 'call'
    if m[0]=='j' : return m if m!='jmp' else None
    if m=='push' or (m=='mov' and ('[bp' in o)): return None
    p=o.split(',');imm=''
    if len(p)==2 and '[' not in p[1]:
        try:
            v=int(p[1].strip(),16 if 'x' in p[1] else 10);imm=str(v&0xffff) if (v&0xffff)<0x2800 or (v&0xffff)>0xff00 else 'A'
        except ValueError: imm=''
    if m in('shl','sal'): m='shl'
    if m=='mov' and not imm: return None
    if m in('cwde','cdq','cwd','xor','sub') and not imm: return None if m!='sub' else 'sub'
    return m+imm
def stream(d,a,e,base=0):
    out=[];p=a
    while p<e:
        g=False
        for i in md.disasm(d[p:min(e,p+4096)],p):
            t=tok(i);g=True
            if t:out.append((t,p))
            p=i.address+i.size
            if p>=e:break
        if not g:p+=1
    return out
DOS=[(n,stream(d,s,len(d))) for n,d,s in IMG]
N=5;IX=collections.defaultdict(list)
for k,(n,s) in enumerate(DOS):
    for j in range(len(s)-N): IX[tuple(x[0] for x in s[j:j+N])].append((k,j))
F=[l.strip().split(',') for l in open(ne.R+'/ghidra/out/functions.csv')]
seg=sys.argv[1] if len(sys.argv)>1 else '1038'
code=ne.seg((int(seg,16)-0x1000)//8+1);tot=sm=0
starts=sorted(int(f[0][5:],16) for f in F if f[0][:4]==seg)+[len(code)]
for a,b in zip(starts,starts[1:]):
    w=[x[0] for x in stream(code,a,b)]
    if len(w)<6: continue
    V=collections.Counter()
    for j in range(len(w)-N):
        h=IX.get(tuple(w[j:j+N]),())
        if len(h)<40:
            for k,q in h: V[k,(q-j)//24]+=1
    if not V: print('%s:%04x %-18s tokens %4d  NICHT GEFUNDEN'%(seg,a,cc.FN.get('%s:%04x'%(seg,a),''),len(w)));tot+=len(w);continue
    best=(0,)
    for (k,q),_ in V.most_common(4):
        s=DOS[k][1];lo=max(0,q*24-40);hi=min(len(s),q*24+len(w)+80);y=[x[0] for x in s[lo:hi]]
        sm2=difflib.SequenceMatcher(None,w,y,False);m=sum(z.size for z in sm2.get_matching_blocks())
        if m>best[0]:
            mb=[z for z in sm2.get_matching_blocks() if z.size];best=(m,k,s[lo+mb[0].b][1],s[min(len(s)-1,lo+mb[-1].b+mb[-1].size-1)][1])
    tot+=len(w);sm+=best[0]
    print('%s:%04x %-18s tokens %4d  gleich %5.1f%%  %s %05x-%05x'%(seg,a,cc.FN.get('%s:%04x'%(seg,a),''),len(w),100*best[0]/len(w),IMG[best[1]][0],best[2],best[3]))
print('gesamt %.1f%% von %d'%(100*sm/tot,tot))
