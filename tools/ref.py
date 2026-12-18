"""Reference runs of the original -> bin/ref/<name>.json.gz (start state, md5 of the save state after every tick, full state every 50 ticks)."""
import gzip,json,hashlib,base64,os,time
from emu import *
from statemap import R
RUNS=[('zufall1',4,1,1,1,1000),('zufall2',4,2,2,1,500),('zufall3',4,3,3,1,500),('zufall4',4,4,4,1,500),('aquarium',5,1,5,1,400),('stag',6,1,6,1,400),('kambrium',7,1,7,1,500),('erde',8,1,8,1,500),('mars',9,1,9,1,400),('venus',10,1,10,1,400),('daisy',11,1,11,1,400),('regler2',4,2,12,2,400),('regler4',4,4,13,3,400)]
def full(s): return s.state()+b''.join(s.rd('%s:%04x'%(g,a),b-a) for g,a,b in R)
if __name__=='__main__':
    os.makedirs(ne.R+'/bin/ref',exist_ok=True);t=time.time();n=0
    for nm,sc,age,seed,lv,N in RUNS:
        s=Sim();s.logging=False;s.new_game(sc,age,seed,lv);z=lambda b:base64.b64encode(b).decode()
        o=dict(name=nm,scenario=sc,age=age,seed=seed,level=lv,hidden=R,start=z(full(s)),md5=[],full={})
        for k in range(1,N+1):
            s.tick();o['md5'].append(hashlib.md5(s.state()).hexdigest())
            if k%50==0:o['full'][k]=z(full(s))
        n+=N
        with gzip.open(ne.R+'/bin/ref/%s.json.gz'%nm,'wt') as f: json.dump(o,f)
    print(len(RUNS),'Laeufe',n,'Ticks %.0fs'%(time.time()-t))
