"""All functions of a segment: constants (immediates) that occur in only one of the two versions, inside the matched core."""
import sys,difflib,collections,io,contextlib,re
segs=sys.argv[1:];sys.argv=[sys.argv[0],'1078']
with contextlib.redirect_stdout(io.StringIO()):
    import cmp_code as c
import ne,cc
def core(w,best):
    k,q=best;s=c.DOS[k][1];lo=max(0,q*24-60);hi=min(len(s),q*24+len(w)+100);return s[lo:hi]
for seg in segs:
    code=ne.seg((int(seg,16)-0x1000)//8+1);st=sorted(int(x[0][5:],16) for x in c.F if x[0][:4]==seg)+[len(code)];n=cl=0
    for a,b in zip(st,st[1:]):
        W=c.stream(code,a,b);w=[x[0] for x in W]
        if len(w)<6: continue
        V=collections.Counter()
        for j in range(len(w)-c.N):
            h=c.IX.get(tuple(w[j:j+c.N]),())
            if len(h)<40:
                for k,q in h: V[k,(q-j)//24]+=1
        n+=1;nm='%s:%04x %s'%(seg,a,cc.FN.get('%s:%04x'%(seg,a),''))
        if not V: print(nm,'-- nicht gefunden, tokens',len(w));continue
        bb=None
        for key,_ in V.most_common(3):
            Y=core(w,key);y=[x[0] for x in Y];m=[z for z in difflib.SequenceMatcher(None,w,y,False).get_matching_blocks() if z.size>=4]
            t=sum(z.size for z in m)
            if m and (bb is None or t>bb[0]): bb=(t,Y,y,m)
        if not bb: print(nm,'-- zu kurz fuer Vergleich',len(w));continue
        t,Y,y,m=bb;i0,j0=m[0].a,m[0].b;i1,j1=m[-1].a+m[-1].size,m[-1].b+m[-1].size
        num=lambda L:collections.Counter(re.sub(r'^\D*','',x) for x in L if re.search(r'\d',x) and not x.endswith('A'))
        A=num(w[i0:i1]);B=num(y[j0:j1]);d1=A-B;d2=B-A
        for x in list(d1)+list(d2):      # address arithmetic of tile[128][64] and DOS-side string addresses
            if x in('6','1','2','31'): d1.pop(x,0);d2.pop(x,0)
        if d1 or d2: print(nm,'WIN',dict(d1),'DOS',dict(d2))
        else: cl+=1
    print('Segment',seg,'Funktionen',n,'ohne abweichende Konstante',cl)
