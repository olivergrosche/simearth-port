"""q.py fn <name|addr>      show decompiled function + callers/callees
q.py api [segment]         Windows API calls per code segment
q.py data <seg:off> [len]  functions touching a data range
q.py str <regex>           strings in DGROUP with address + users"""
import sys,re,csv,collections,os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');O=R+'/ghidra/out/'
F={};src={}
for l in open(O+'functions.csv'): a,n,s,p,c,t=l.strip().split(','); F[a]=(n,int(s),int(p),c)
cur=None
for l in open(O+'all.c',encoding='utf8',errors='replace'):
    if l.startswith('//@ '): cur=l.split()[1];src[cur]=[]
    elif cur: src[cur].append(l)
calls=[l.strip().split(',') for l in open(O+'calls.csv')]
refs=[l.strip().split(',',4) for l in open(O+'refs.csv')]
SC=[l.strip().split(',') for l in open(O+'scalars.csv')] if os.path.exists(O+'scalars.csv') else []
def ad(x):
    x=x.replace('FUN_','').replace('_',':'); return x
def dg():
    d=open(R+'/orig/win/WGAIA.EXE','rb').read();return d[0x10000:0x10000+31182]
if __name__=='__main__':
    c=sys.argv[1]
    if c=='fn':
        for x in sys.argv[2:]:
            a=ad(x);print('=====',a,F.get(a));print(' callers:',' '.join(sorted({q[0] for q in calls if q[2]==a})))
            s=''.join(src.get(a,[]));s=re.sub(r'/\*.*?\*/','',s,flags=re.S);print(re.sub(r'\n\s*\n+','\n',s))
    elif c=='api':
        d=collections.defaultdict(collections.Counter)
        for a,i,t,n in calls:
            if 'FUN_' not in n and '::' in n: d[a[:4]][n.split('::')[-1]]+=1
        for s in sorted(d):
            if len(sys.argv)<3 or s==sys.argv[2]: print(s,sum(d[s].values()),dict(d[s].most_common(40)))
    elif c=='data':
        s,o=sys.argv[2].split(':');o=int(o,16);n=int(sys.argv[3],0) if len(sys.argv)>3 else 1
        h=collections.defaultdict(list)
        for a,i,t,k,ins in refs:
            q=t.split(':')
            if len(q)==2 and q[0]==s and o<=int(q[1],16)<o+n: h[a].append((q[1],k,ins))
        for a in sorted(h): print(a,F[a][1],len(h[a]),h[a][:4])
    elif c=='str':
        b=dg();SU={a:{int(y,16) for y in re.findall(r'_10a0_([0-9a-f]{4})',''.join(v))} for a,v in src.items()}
        for m in re.finditer(rb'[\x09\x0a\x0d\x20-\x7e]{3,}',b):
            s=m.group().decode()
            if re.search(sys.argv[2],s,re.I):
                o=m.start();u=sorted({r[0] for r in refs if r[2].startswith('10a0:') and o<=int(r[2][5:],16)<o+len(s)}|{q[0] for q in SC if q[3]!='CMP' and int(q[2],16)==o+(1 if 0 else 0)}|{a for a,v in SU.items() if any(o<=y<o+len(s) for y in v)})
                print('10a0:%04x'%o,repr(s[:110]),u)
