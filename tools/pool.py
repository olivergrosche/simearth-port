"""Pool of realistic planet states taken from runs of the original -> bin/pool.pkl.gz"""
import pickle,gzip,random,time
from emu import *
RUNS=[(4,1,31,1,(0,5,60,200,430)),(4,1,32,2,(40,300,460)),(4,2,33,1,(0,30,170,400)),(4,2,34,3,(20,150)),(4,3,35,1,(0,25,130,390)),(4,4,36,1,(0,40,170,420)),(4,4,37,3,(90,260)),
      (5,1,38,1,(0,90)),(6,1,39,1,(0,140)),(7,1,40,1,(0,33,150)),(8,1,41,1,(0,25,200)),(9,1,42,1,(0,120)),(10,1,43,1,(0,120)),(11,1,44,1,(0,35,210))]
if __name__=='__main__':
    out=[];t=time.time()
    for sc,age,seed,lv,at in RUNS:
        s=Sim();s.logging=False;s.new_game(sc,age,seed,lv);k=0
        for a in at: s.tick(a-k);k=a;out.append(('%d/%d@%d'%(sc,age,a),s.segments()))
    with gzip.open(ne.R+'/bin/pool.pkl.gz','wb',3) as f: pickle.dump(out,f)
    print(len(out),'Zustaende %.0fs'%(time.time()-t))
