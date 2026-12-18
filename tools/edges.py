"""Call edges out of / into a code segment. edges.py <seg>; plus unknown-ES statistics"""
import sys,collections
import ne
O=ne.R+'/ghidra/out/';S=sys.argv[1]
F={l.split(',')[0]:int(l.split(',')[2]) for l in open(O+'functions.csv')}
C=[l.strip().split(',') for l in open(O+'calls.csv')]
out=collections.defaultdict(set);inn=collections.defaultdict(set);cnt=collections.Counter()
for a,i,t,n in C:
    if a[:4]==S and t[:4]!=S: out[t if 'FUN_' in n else n].add(a);cnt[t]+=1
    if t[:4]==S and a[:4]!=S: inn[t].add(a)
print('functions in',S,sum(1 for f in F if f[:4]==S),'bytes',sum(v for f,v in F.items() if f[:4]==S))
print('OUT:');
for t in sorted(out): print('  ->',t,'size',F.get(t),'x%d'%cnt[t],'from',sorted(out[t]))
print('IN:')
for t in sorted(inn): print('  <-',t,'size',F.get(t),'from',sorted(inn[t]))
u=collections.Counter()
for l in open(O+'mem.csv'):
    q=l.split(',')
    if q[0][:4]==S: u['unknown' if q[2][0]=='?' else q[2][:4]]+=1
print('mem',dict(u))
