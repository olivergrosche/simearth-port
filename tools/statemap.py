"""Complete simulation state = save table + hidden variables (everything native code writes outside the save table).
Writes docs/state.txt and checks: save data + hidden variables copied into a fresh game -> identical continuation."""
import json,hashlib
from emu import *
from verify_env import load
import cc
W=json.load(open(ne.R+'/bin/written.json'));S={'1090':0x10000,'1098':0x10000,'10a0':0x79ce}
ins={g:bytearray(n) for g,n in S.items()}
for g,o,n,c,_ in TAB: ins[g][o:o+n*c]=b'\1'*(n*c)
hid={g:bytearray(n) for g,n in S.items()}
for g,o,n in W:
    for k in range(n):
        if o+k<S[g] and not ins[g][o+k]: hid[g][o+k]=1
def ranges(gap=2):
    out=[]
    for g in S:
        i=0;h=hid[g]
        while i<S[g]:
            if h[i]:
                j=i
                while any(h[j:j+gap]): j+=1
                out.append((g,i,j));i=j
            i+=1
    return out
R=ranges()
if __name__=='__main__':
    RT=lambda g,o: g=='10a0' and 0x4c00<=o<0x5100      # C runtime (float stack)
    with open(ne.R+'/docs/state.txt','w') as f:
        f.write('# Simulation state outside the save file (selector:from-to, bytes, name)\n')
        for g,a,b in R: f.write('%s:%04x-%04x %5d %s%s\n'%(g,a,b,b-a,cc.name(g,a),' (C runtime)' if RT(g,a) else ''))
    print('versteckte Bereiche',len(R),'Bytes',sum(b-a for _,a,b in R))
    for g,a,b in R: print('%s:%04x +%d %s'%(g,a,b-a,cc.name(g,a)),end=' | ')
    print()
    for sc,age in ((4,1),(4,2),(4,3),(4,4),(5,1),(6,1),(7,1),(8,1),(9,1),(10,1),(11,1)):
        s=Sim();s.logging=False;s.new_game(sc,age,3,1);s.tick(150);t=Sim();t.logging=False;t.new_game(sc,age,77,1);load(t,s.state())
        for g,a,b in R: t.wr('%s:%04x'%(g,a),s.rd('%s:%04x'%(g,a),b-a))
        bad=None
        for k in range(150):
            s.tick();t.tick()
            if s.state()!=t.state(): bad=k+1;break
        print('Szenario',sc,age,'identisch weiter' if not bad else 'ABWEICHUNG nach %d'%bad,flush=True)
