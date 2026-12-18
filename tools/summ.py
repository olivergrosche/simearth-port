"""summ.py <seg>: one block per function: size, callers, callees, globals written/read (names)"""
import sys,collections,csv
import cc,ne
O=ne.R+'/ghidra/out/';S=sys.argv[1]
F=[l.strip().split(',') for l in open(O+'functions.csv')]
C=[l.strip().split(',') for l in open(O+'calls.csv')]
M=collections.defaultdict(lambda:[collections.Counter(),collections.Counter()])
for l in open(O+'mem.csv'):
    f,a,t,i,k,z=l.strip().split(',')
    if t[0]=='?':continue
    sg,o=t.split(':');n=cc.name(sg,int(o,16))
    if 'W' in k:M[f][0][n]+=1
    if 'R' in k:M[f][1][n]+=1
def nm(a): return cc.FN.get(a,a)
for a,n,s,*_ in F:
    if a[:4]!=S:continue
    cl=sorted({nm(q[0]) for q in C if q[2]==a});ce=collections.Counter(nm(q[2]) if 'FUN_' in q[3] or q[2] in cc.FN else q[3].split('::')[-1] for q in C if q[0]==a)
    print('## %s %s %s  <- %s'%(a,cc.FN.get(a,''),s,' '.join(cl)))
    print('   calls',' '.join(x for x in ce if x not in('_aFldiv','_aFlmul','dprintf_nop')))
    print('   W',' '.join(M[a][0]));print('   R',' '.join(x for x in M[a][1] if x not in M[a][0]))
