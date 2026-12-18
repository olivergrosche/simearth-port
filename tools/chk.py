"""Compares the C port with the original, function by function.  chk.py [pattern] [rounds]
Every round: a real planet state + random generator state + random arguments -> run both -> compare every variable and the return value."""
import sys,ctypes,random,pickle,gzip,re,time,struct,os
from emu import *
LIB=os.environ.get('SIMDLL',ne.R+'/port/build-test/sim.dll')
class Field(ctypes.Structure): _fields_=[('name',ctypes.c_char_p),('sel',ctypes.c_uint16),('off',ctypes.c_uint16),('width',ctypes.c_uint8),('kind',ctypes.c_char),('count',ctypes.c_uint16),('pos',ctypes.c_uint32)]
class Port:
    def __init__(s):
        s.l=l=ctypes.CDLL(LIB);n=ctypes.c_int.in_dll(l,'sim_field_count').value
        s.F=[(f.name.decode(),'%04x'%f.sel,f.off,f.width,f.kind.decode(),f.count,f.pos) for f in (Field*n).in_dll(l,'sim_fields')]
        s.P=ctypes.addressof(ctypes.c_char.in_dll(l,'P'));s.T=ctypes.addressof(ctypes.c_char.in_dll(l,'T'))
        RF=ctypes.CFUNCTYPE(ctypes.c_void_p,ctypes.c_int,ctypes.c_int,ctypes.POINTER(ctypes.c_int));s.keep={}
        R=res_all()
        def res(t,i,sz):
            d=R.get((t,i))
            if d is None:return None
            if (t,i) not in s.keep:s.keep[t,i]=ctypes.create_string_buffer(d,len(d))
            sz[0]=len(d);return ctypes.addressof(s.keep[t,i])
        s.rf=RF(res);ctypes.c_void_p.in_dll(l,'sim_res').value=ctypes.cast(s.rf,ctypes.c_void_p).value
        MF=ctypes.CFUNCTYPE(None,ctypes.c_int,ctypes.c_int,ctypes.c_int,ctypes.c_int);s.msgs=[]
        s.mf=MF(lambda k,a,b,c:s.msgs.append((k,a,b,c)));ctypes.c_void_p.in_dll(l,'sim_msg').value=ctypes.cast(s.mf,ctypes.c_void_p).value
    def put(s,seg):
        for n,g,o,w,k,c,p in s.F: ctypes.memmove((s.T if k=='T' else s.P)+p,seg[g][o:o+w*c],w*c)
    def get(s,f): n,g,o,w,k,c,p=f;return ctypes.string_at((s.T if k=='T' else s.P)+p,w*c)
    def state(s): return b''.join(s.get(f) for f in s.F if f[4]=='S')
def split(b): return {'1090':b[:0x10000],'1098':b[0x10000:0x20000],'10a0':b[0x20000:]}
def restore(s,seg):
    for g in seg: s.wr(g+':0000',seg[g])
def diff(s,p,skip=()):
    out=[]
    for f in p.F:
        n,g,o,w,k,c,pos=f
        if k=='T' or n in skip: continue
        a=s.rd('%s:%04x'%(g,o),w*c);b=p.get(f)
        if a!=b:
            i=next(i for i in range(0,w*c,w) if a[i:i+w]!=b[i:i+w]);m=sum(a[j:j+w]!=b[j:j+w] for j in range(0,w*c,w))
            q=lambda v:int.from_bytes(v[i:i+w],'little',signed=w>1);out.append('%s[%d] orig %d port %d (%d Werte)'%(n,i//w,q(a),q(b),m))
    return out
X=lambda r:r.randrange(128);Y=lambda r:r.randrange(64);N=lambda a,b:(lambda r:r.randrange(a,b))
# port name: (original address, argument generators ('l' prefix = 32 bit), returns value)
TESTS={
 'rnd':('1058:0239',[N(1,400)],1),'rnd_max2':('1038:7dc5',[N(1,60)],1),'rnd_min2':('1038:7e1f',[N(1,60)],1),'rnd_min2_signed':('1038:7e50',[N(1,60)],1),
 'set_date':('1040:0000',[('l',N(0,9000)),('l',N(0,10**6))],0),'advance_date':('1040:0051',[('l',lambda r:r.choice((0,0,10,250000,7500000)))],0),
 'set_history':('1030:0000',[N(-1,18),('l',N(-3000,400000))],0),'clear_history':('1030:0132',[],0),'init_sliders':('1030:328e',[N(0,4)],0),'apply_sliders':('1030:4183',[],0),
 'geology_step':('1038:0f14',[N(0,400)],0),'random_meteor':('1038:0fce',[],0),'update_fuel_pools':('1038:101e',[],0),'record_ocean_history':('1038:10d9',[N(0,100)],0),'clear_ocean_history':('1058:126d',[],0),
 'magma_generate':('1038:11ee',[],0),'magma_step':('1038:16bd',[],0),'drift_step':('1038:140c',[],0),'erosion_step':('1038:14d9',[],0),'random_volcano':('1038:1655',[],0),
 'average_altitude':('1038:1a7a',[],0),'set_sea_level':('1038:1926',[],0),'generate_terrain':('1038:7ecf',[N(0,31)],0),
 'earth_drift_init':('1038:7678',[],0),'earth_drift_next':('1038:76b5',[],0),'earth_drift_blend':('1038:7888',[],0),'earth_drift_apply':('1038:79b9',[],0),'earth_history':('1038:778d',[],0),
 'smooth_terrain':('1038:7c1c',[],0),'scramble_terrain':('1038:7d19',[],0),'sterilize':('1038:7d76',[],0),
 'gas_cycle':('1038:0000',[],0),'update_atmosphere':('1038:07d3',[],0),'ignite_fires_n':('1038:09e4',[N(0,9)],0),'gas_to_graph':('1038:0a56',[('l',N(-200,200000))],2),'update_ice_age':('1038:0af8',[],0),
 'solar_heat_simple':('1038:40b2',[],0),'solar_heat_full':('1038:431c',[],0),'geologic_climate':('1038:5a92',[],0),'diffuse_sea_temp':('1038:45b0',[],0),'diffuse_air_temp':('1038:463f',[],0),
 'boil_oceans':('1038:4756',[],0),'sea_heats_air':('1038:47de',[],0),'wind_step':('1038:495f',[],0),'current_step':('1038:4ad0',[],0),'rain_step':('1038:4e50',[],0),'daisy_climate':('1038:723c',[],0),
 'biome_for_tile':('1038:0be0',[X,Y],1),'biome_for_new_tile':('1038:0e11',[X,Y],1),'life_step':('1038:5078',[X,Y],0),'life_spread':('1038:52d3',[X,Y,N(0,256)],1),
 'ocean_life_step':('1038:5432',[X,Y],0),'ocean_life_spread':('1038:55bf',[X,Y,N(0,256)],1),'geologic_life_scan':('1038:581a',[N(0,2)],0),'biome_life_scan':('1038:5e05',[N(0,2),N(0,2)],0),
 'daisy_for_tile':('1038:7098',[X,Y],1),'daisy_critters':('1038:7522',[X,Y],0),
 'start_event':('1038:1afe',[X,Y,N(0,16)],0),'apply_event':('1038:1b8b',[X,Y,N(0,16)],0),'spawn_tidal_waves':('1038:21ad',[X,Y,N(0,4)],0),'start_earthquake':('1038:226b',[X,Y,N(0,8)],0),'do_events':('1038:2514',[],0),
 'init_civ':('1038:2faa',[N(0,16)],0),'place_city':('1038:3051',[X,Y,N(0,8)],0),'trigger_exodus':('1038:30d5',[],0),'civ_economy':('1038:3103',[],0),'civ_step':('1038:3a6e',[X,Y],0),
 'civ_spread':('1038:3d3b',[X,Y,N(0,32)],1),'city_site_ok':('1038:3e88',[X,Y,N(0,8)],1),'city_adjust':('1038:3f9c',[X,Y],1),
 'raise_land':('1010:3df2',[X,Y],0),'lower_land':('1010:3e5d',[X,Y],0),'spend':('1010:3ec8',[N(0,4000)],1),
 'sim_hints':('1038:2c1c',[],0),'check_terraform_done':('1038:2ee8',[],0),'age_geologic':('1038:5758',[],0),'age_evolution':('1038:5c3a',[],0),'age_civilization':('1038:5ec6',[],0),
 'age_technology':('1038:64d0',[],0),'age_daisyworld':('1038:6ada',[],0),'sim_step':('1000:37dd',[],0),
 'to_evolution_age':('1058:03a8',[X,Y],0),'to_civilization_age':('1058:04e3',[X,Y],0),'to_technology_age':('1058:0700',[X,Y],0),'back_to_geologic_age':('1058:075c',[],0),
 'load_earth_magma':('1058:114d',[],0),'place_earth_cities':('1058:11e2',[],0),
 'begin_geologic_game':('1058:02f4',[],0),'begin_evolution_game':('1058:0410',[],0),'begin_civilization_game':('1058:05cb',[],0),'begin_technology_game':('1058:0811',[],0),
}
SKIP={'saveHeader','hv_f2d8','hv_c824'}
def pool():
    with gzip.open(ne.R+'/bin/pool.pkl.gz','rb') as f: return [(n,split(b)) for n,b in pickle.load(f)]
def poke(seg,**kw):
    """optional state modifications by field name"""
if __name__=='__main__':
    pat=sys.argv[1] if len(sys.argv)>1 else '.';N_=int(sys.argv[2]) if len(sys.argv)>2 else 60
    s=Sim();s.logging=False;p=Port();B=pool();bad=0;tot=0
    for nm,(ad,ag,ret) in TESTS.items():
        if not re.search(pat,nm): continue
        r=random.Random(nm);fail=[];t=time.time()
        for k in range(N_):
            sn,seg=B[r.randrange(len(B))];restore(s,seg);p.put(seg)
            if nm.startswith('begin'): s.w16('10a0:4678',4);ctypes.memmove(p.P+next(f[6] for f in p.F if f[0]=='scenario'),b'\4\0',2)   # random planet only
            rs=struct.pack('<5H',*[r.randrange(65536) for _ in range(5)]);s.wr('10a0:43f6',rs);ctypes.memmove(p.P+next(f[6] for f in p.F if f[0]=='rngState'),rs,10)
            av=[];ac=[]
            for g in ag:
                if isinstance(g,tuple): v=g[1](r);av+=[v&0xffff,v>>16&0xffff];ac.append(v)
                else: v=g(r);av.append(v);ac.append(v)
            try: a=s.call(ad,*av)
            except Exception as e: fail.append('%s%s Original: %s'%(sn,ac,e));continue
            f=getattr(p.l,nm);f.restype=ctypes.c_int;b=f(*ac);d=diff(s,p,SKIP)
            if ret==1 and (a&0xffff)!=(b&0xffff): d.insert(0,'Rueckgabe orig %d port %d'%(a&0xffff,b&0xffff))
            if ret==2 and a!=(b&0xffffffff): d.insert(0,'Rueckgabe orig %d port %d'%(a,b&0xffffffff))
            if d: fail.append('%s%s %s'%(sn,ac,'; '.join(d[:4])))
        tot+=1
        if fail: bad+=1;print('FEHLER %-22s %d/%d  %s'%(nm,len(fail),N_,fail[0]))
        else: print('ok     %-22s %d Proben %.1fs'%(nm,N_,time.time()-t))
    print('%d Funktionen, %d mit Abweichung'%(tot,bad))
