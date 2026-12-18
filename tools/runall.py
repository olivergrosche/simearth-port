"""Endurance test: many games in parallel, every variable after every tick.  runall.py <ticks> <seeds> [processes]"""
import sys,ctypes,time,io,contextlib
from multiprocessing import Pool
def job(a):
    ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(),0x40)
    import runcmp
    nm,sc,age,seed,lv,N,ev=a;b=io.StringIO()
    try:
        with contextlib.redirect_stdout(b): ok=runcmp.cmp(nm,sc,age,seed,lv,N,ev)
    except Exception as e: ok=False;b.write('%s AUSNAHME %r\n'%(nm,e))
    return ok,b.getvalue()
if __name__=='__main__':
    from runcmp import G
    N=int(sys.argv[1]);S=int(sys.argv[2]);P_=int(sys.argv[3]) if len(sys.argv)>3 else 6;J=[]
    for seed in range(100,100+S):
        for nm,sc,age in G:
            ev=seed%2==1;J.append(('%s (Seed %d%s)'%(nm,seed,', Eingriffe' if ev else ''),sc,age,seed,seed%4,N,ev))
    t=time.time();ok=0
    with Pool(P_) as p:
        for r,o in p.imap_unordered(job,J): ok+=bool(r);print(o,end='',flush=True)
    print('%d von %d Laeufen bytegleich, %d Ticks, %.0f min'%(ok,len(J),len(J)*N,(time.time()-t)/60))
