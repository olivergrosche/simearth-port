"""Writes bin/segwords.txt: DGROUP words that hold a (load-time constant) segment selector."""
import ne
L=[(o,s) for o,(t,s,c) in sorted(ne.dgseg().items()) if t==2 and o>=0x6600]
open(ne.R+'/bin/segwords.txt','w').write(''.join('%04x %04x\n'%(o,0x1000+8*(s-1)) for o,s in L));print(len(L),hex(L[0][0]),hex(L[-1][0]))
