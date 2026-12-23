# Parpadeo (b) y boca cerrada (m) a partir de cada pose. Necesita: pip install opencv-python-headless numpy
# Uso: python3 scripts/video/caras.py [hoja-de-revision.jpg]
# Tapa ojos o boca con fieltro de la frente del propio personaje y dibuja encima el trazo cosido.
import os, sys
import cv2, numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'recursos/img/e1/')
# ojos: (cx,cy,rx,ry) · boca: (cx,cy,rx,ry,forma) · src: centro de fieltro limpio
P={
'dani-1':dict(e=[(1030,527,42,46),(1179,517,33,42)],m=(1101,624,60,42,'f',-18),s=(960,400)),
'dani-2':dict(e=[(1015,522,48,54),(1169,504,34,43)],m=None,s=(850,350)),
'dani-3':dict(e=[(1010,481,43,46),(1161,460,34,42)],m=(1105,576,66,50,'f',-28),s=(960,370)),
'dani-4':dict(e=[(1025,455,50,38),(1173,474,35,36)],m=(1084,560,66,45,'f',0),s=(930,350)),
'ira-1':dict(e=[(1164,600,52,44),(1016,577,24,34)],m=None,s=(1260,480)),
'ira-2':dict(e=[(1075,522,52,46),(934,506,24,34)],m=(1000,630,92,66,'f',55),s=(1210,440)),
'ira-3':dict(e=[(1099,538,48,42),(971,493,24,38)],m=(1017,602,70,48,'f',48),s=(1220,440)),
'calma-2':dict(e=[(926,546,40,52),(1096,578,50,53)],m=None,s=(1100,420)),
'calma-3':dict(e=[(953,527,46,50),(1130,557,56,56)],m=(1026,630,76,44,'f',10),s=(1100,400)),
'calma-4':dict(e=[(1012,491,44,50),(1172,570,66,62)],m=None,s=(1200,390)),
'danib-1':dict(e=[(881,466,44,48),(1025,452,33,43)],m=None,s=(830,340)),
'danib-2':dict(e=[(840,487,44,46),(989,501,35,43)],m=(908,576,54,34,'f',0),s=(800,360)),
'danib-4':dict(e=[(865,467,43,47),(1014,454,35,45)],m=(948,544,62,38,'s',0),s=(830,340)),
'senal-1':dict(e=[(1037,528,42,56),(1228,545,64,64)],m=None,s=(1180,400)),
}
def tapar(A,c,s,F):
    cx,cy,rx,ry=c[:4]; ang=c[5] if len(c)>5 else 0; R=max(rx,ry)+6 if ang else 0; wx,wy=(R,R) if R else (rx+6,ry+6)
    n=np.zeros((2*wy+1,2*wx+1),np.uint8); cv2.ellipse(n,(wx,wy),(rx+2,ry+2),ang,0,360,255,-1)
    p=F[s[1]-wy:s[1]+wy+1,s[0]-wx:s[0]+wx+1].copy()
    ys,xs=np.where(n); cx,cy=(int(xs.min()+xs.max())//2-wx+cx,int(ys.min()+ys.max())//2-wy+cy)
    return cv2.seamlessClone(p,A,n,(cx,cy),cv2.NORMAL_CLONE)
def linea(A,segs):
    L=np.zeros((1080*2,1920*2),np.uint8)
    for (cx,cy),rx,ry,a0,a1,t in segs: cv2.ellipse(L,(cx*2,cy*2),(rx*2,ry*2),0,a0,a1,255,t*2,cv2.LINE_AA)
    al=cv2.GaussianBlur(cv2.resize(L,(1920,1080),interpolation=cv2.INTER_AREA).astype(float)/255,(0,0),1.1)[...,None]*.92
    return np.clip(A*(1-al)+np.array([18,22,26])*al,0,255).astype(np.uint8)
tiles=[]
for n,d in P.items():
    F=cv2.imread(D+n+'.webp'); base=F.copy()
    m=d['m']
    if m:
        A=tapar(F,m,d['s'],F); cx,cy,rx,ry,f=m[:5]; rx=min(rx,52)
        base=linea(A,[((cx,cy-10),rx//2,10,20,160,6)] if f=='s' else [((cx,cy+10),rx//2,10,200,340,6)])
        cv2.imwrite(D+n+'m.webp',base,[cv2.IMWRITE_WEBP_QUALITY,84])
    def ojos(B):
        for e in d['e']: B=tapar(B,e,d['s'],F)
        return linea(B,[((e[0],e[1]-2),int(e[2]*.78),int(e[3]*.42),12,168,7) for e in d['e']])
    b=ojos(F); cv2.imwrite(D+n+'b.webp',b,[cv2.IMWRITE_WEBP_QUALITY,84])
    xs=[e[0] for e in d['e']]; x0=sum(xs)//2-260; y0=d['e'][0][1]-200
    for v in (F,b,base): tiles.append(cv2.resize(v[y0:y0+420,x0:x0+520],(320,258)))
R=[np.hstack(tiles[i:i+6]) for i in range(0,len(tiles),6)]
if len(sys.argv) > 1: cv2.imwrite(sys.argv[1], np.vstack(R))
