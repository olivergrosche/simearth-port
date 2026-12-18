"""token diff of one function: difftok.py <func> <image> <from> <to>"""
import sys,difflib
sys.argv,av=[sys.argv[0],'1078'],sys.argv
import io,contextlib
with contextlib.redirect_stdout(io.StringIO()):
    import cmp_code as c
import ne
f=av[1];seg,o=f.split(':');o=int(o,16);code=ne.seg((int(seg,16)-0x1000)//8+1)
st=sorted(int(x[0][5:],16) for x in c.F if x[0][:4]==seg)+[len(code)];e=st[st.index(o)+1]
w=c.stream(code,o,e);d=dict((n,b) for n,b,_ in c.IMG)[av[2]];y=c.stream(d,int(av[3],16),int(av[4],16))
a=[x[0] for x in w];b=[x[0] for x in y]
print('==',f,len(a),len(b))
for t,i1,i2,j1,j2 in difflib.SequenceMatcher(None,a,b,False).get_opcodes():
    if t!='equal': print(t,'WIN@%04x'%w[min(i1,len(w)-1)][1],a[i1:i2],'| DOS@%05x'%y[min(j1,len(y)-1)][1],b[j1:j2])
