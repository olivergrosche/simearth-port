from gfx import *
def tiles(d,n,pal,cols=32,z=2,flip=False):
    o=Img(cols*(16*z+2),(n+cols-1)//cols*(16*z+2),(90,0,90))
    for k in range(n):
        p=d[k*128:k*128+128]
        for y in range(16):
            for x in range(16):
                b=p[(15-y if flip else y)*8+x//2];v=(b>>(4 if x%2==0 else 0))&15;o.rect((k%cols)*(16*z+2)+x*z,(k//cols)*(16*z+2)+y*z,z,z,pal[v])
    return o
G=ne.R+'/gfx/'
tiles(R[9,950],352,PAL).save(G+'tiles950.png');tiles(R[9,951],256,PAL).save(G+'tiles951.png')
I=sorted(i for t,i in R if t==2)
sheet([i for i in I if 5000<=i<8000],G+'s1.png');sheet([i for i in I if 8000<=i<10100 or 13000<=i<14000],G+'s2.png');sheet([128,129,130,131,132,133,134,135,150,151,998,999,1001,1002,1003,1004],G+'s0.png')
sheet([1007,1008,1009,1010,1011,2000],G+'s3.png');sheet([i for i in I if 3000<=i<4000 or 14000<=i<19700],G+'s4.png')
sheet([i for t,i in sorted(R) if t==15],G+'s15.png',t=15)
