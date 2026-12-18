"""Which functions outside the simulation modify planet state (save table)? Lists func -> variables."""
import collections,mem,cc,ne
T=mem.savetab();W=collections.defaultdict(set)
for f,a,t,i,k,z in mem.load():
    if 'W' not in k or t[0]=='?' or f[:4] in('1038',):continue
    s,o=t.split(':');o=int(o,16)
    for q in T:
        if q[0]==s and q[1]<=o<q[1]+max(q[2]*q[3],1): W[f].add(cc.name(s,o))
for f in sorted(W): print(f,cc.FN.get(f,''),' '.join(sorted(W[f])))
