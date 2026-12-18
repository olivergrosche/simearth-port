"""cc.py <func>... : decompiled C with resolved global names (labels.csv + mem.csv)"""
import sys,re,csv,os
import ne
O=ne.R+'/ghidra/out/'
LB={};FN={}
if os.path.exists(ne.R+'/labels.csv'):
    for r in csv.reader(open(ne.R+'/labels.csv',encoding='utf8')):
        if len(r)<2 or not r[0] or r[0][0]=='#':continue
        sz=int(r[3],0) if len(r)>3 and r[3] else 0
        if r[0][:2]=='10' and int(r[0][:4],16)<0x1080: FN[r[0]]=r[1]
        else: LB[r[0]]=(r[1],sz)
src={};cur=None
for l in open(O+'all.c',encoding='utf8',errors='replace'):
    if l.startswith('//@ '): cur=l.split()[1];src[cur]=[]
    elif cur: src[cur].append(l)
M={}
for l in open(O+'mem.csv'):
    f,a,t,i,k,z=l.strip().split(',')
    if t[0]!='?': M.setdefault(f,{}).setdefault(int(t[5:],16),set()).add(t[:4])
AR=[(k[:4],int(k[5:],16),v[0],v[1]) for k,v in LB.items() if v[1]>2]
def name(sg,o):
    k='%s:%04x'%(sg,o)
    if k in LB:return LB[k][0]
    for s,b,n,sz in AR:
        if s==sg and b<o<b+sz:return '%s+0x%x'%(n,o-b)
    return 'g%s_%04x'%(sg,o)
def show(f):
    s=''.join(src.get(f,['?']));s=re.sub(r'/\*.*?\*/','',s,flags=re.S);s=re.sub(r'\n\s*\n+','\n',s)
    m=M.get(f,{})
    def rp(x):
        o=int(x.group(1),16)
        if o in m: return '&'+'|'.join(name(q,o) for q in sorted(m[o]))
        return x.group(0)
    s=re.sub(r'\(char \*\)s_\w*?_(10a0)_([0-9a-f]{4}) \+ (0x[0-9a-f]+|\d+)',lambda x:'0x%x'%(int(x[2],16)+int(x[3],0)),s)
    s=re.sub(r'\((char|int|undefined2) \*\)\s*s_\w*?_(10a0)_([0-9a-f]{4})\b',lambda x:'0x'+x[3],s)
    s=re.sub(r'\b0x([0-9a-f]{3,4})\b',rp,s)
    s=re.sub(r'\*\([a-z0-9 ]+\*\)\s*&(\w+)',r'\1',s)
    s=re.sub(r'\b(?:DAT|PTR|WORD|BYTE)_(10[0-9a-f]{2})_([0-9a-f]{4})',lambda x:name(x[1],int(x[2],16)),s)
    s=re.sub(r'\*\([a-z0-9 ]+\*\)\s*&(\w+)',r'\1',s)
    s=re.sub(r'FUN_(\w{4})_(\w{4})',lambda x:FN.get(x[1]+':'+x[2],x[0]),s)
    s=re.sub(r'\bundefined2\b','u16',s);s=re.sub(r'\bundefined4\b','u32',s);s=re.sub(r'\bundefined1?\b','u8',s)
    print('=====',f,FN.get(f,''));print(s)
if __name__=='__main__':
    for f in sys.argv[1:]: show(f)
