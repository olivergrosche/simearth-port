"""cx.py <func>...: compact decompile from ghidra/out2 with resolved names (types.csv + labels.csv), declarations stripped"""
import sys,re,csv,ne
V=[];FN={}
for r in csv.reader(open(ne.R+'/types.csv')):
    if len(r)>4 and r[0][0]!='#': V.append((r[0][:4],int(r[0][5:],16),{'u8':1,'u16':2,'i16':2,'i32':4}[r[1]]*int(r[2]),r[3],{'u8':1,'u16':2,'i16':2,'i32':4}[r[1]]))
for r in csv.reader(open(ne.R+'/labels.csv',encoding='utf8')):
    if len(r)>1 and r[0][:1]=='1' and int(r[0][:4],16)<0x1080: FN[r[0].replace(':','_')]=r[1]
def nm(sg,o):
    for s,b,n,name,w in V:
        if s==sg and b<=o<b+n: return name if o==b else '%s@%d'%(name,o-b)
    return 'g%s_%04x'%(sg,o)
src={};cur=None
for l in open(ne.R+'/ghidra/out2/all.c',encoding='utf8',errors='replace'):
    if l.startswith('//@ '):cur=l.split()[1];src[cur]=[]
    elif cur:src[cur].append(l)
M={}
for l in open(ne.R+'/ghidra/out/mem.csv'):
    f,a,t,i,k,z=l.strip().split(',')
    if t[0]!='?':M.setdefault(f,{}).setdefault(int(t[5:],16),set()).add(t[:4])
def show(f):
    s=''.join(src[f]);w=re.findall(r'WARNING[^*]*',s);s=re.sub(r'/\*.*?\*/','',s,flags=re.S);m=M.get(f,{})
    def rp(x):
        v=int(x.group(2),16)*(-1 if x.group(1) else 1)&0xffff
        if v in m and v>0xff: return ('+ ' if x.group(1) else '')+'&'+'|'.join(nm(q,v) for q in sorted(m[v]))
        return x.group(0)
    s=re.sub(r'(\+ -|- |-)?0x([0-9a-f]{3,4})\b',lambda x:rp(x) if (x.group(1) or '')!='- ' else x.group(0),s)
    s=re.sub(r'\+ \+ &','+ &',s)
    s=re.sub(r'\(char \*\)s_\w*?_10a0_([0-9a-f]{4})( \+ (0x[0-9a-f]+|\d+))?',lambda x:'DG+0x%x'%(int(x[1],16)+(int(x[3],0) if x[3] else 0)),s)
    s=re.sub(r'(?:_?DAT|WORD|PTR_\w*|BYTE)_(10[0-9a-f]{2})_([0-9a-f]{4})',lambda x:nm(x[1],int(x[2],16)),s)
    s=re.sub(r'FUN_(10\w\w_\w{4})',lambda x:FN.get(x[1],'F_'+x[1]),s)
    s=re.sub(r'\bundefined2\b','u16',s);s=re.sub(r'\bundefined4\b','u32',s);s=re.sub(r'\bundefined1?\b','u8',s)
    L=[l.rstrip() for l in s.split('\n')]
    L=[l for l in L if l.strip() and not re.fullmatch(r'  (u8|u16|u32|byte|uint|int|long|ulong|bool|char|undefined\d?|code|ushort|short)\b[ \w\*]*(\[\d+\])?( ?\[\d+\])?;',l) and l.strip()!='{' or l=='{']
    # halve the indentation, join braces
    out=[]
    for l in L:
        n=len(l)-len(l.lstrip());out.append(' '*(n//2)+l.lstrip())
    print('=====',f,FN.get(f.replace(':','_'),''),*w);print('\n'.join(out))
if __name__=='__main__':
    for f in sys.argv[1:]:show(f)
