import ne,struct,collections
d=ne.seg(21);r=ne.dgseg()
print(len(r));c=collections.Counter()
L=[]
for o in sorted(r):
    t,s,off=r[o]
    if t==2: L.append((o,s))
    c[t,s]+=1
print(c);print([('%04x'%o,s) for o,s in L if s>=17][:400])
