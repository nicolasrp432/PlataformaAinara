# Parpadeo (b) y boca cerrada (m) a partir de cada pose. Necesita: pip install opencv-python-headless numpy
# Uso: python3 scripts/video/caras.py <e1|e2> [hoja-de-revision.jpg]
# Tapa ojos o boca con fieltro de la frente del propio personaje y dibuja encima el trazo cosido.
import os, sys
import cv2, numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'recursos/img', sys.argv[1], '')
# ojos: (cx,cy,rx,ry) · boca: (cx,cy,rx,ry,forma,giro) · s: centro de fieltro limpio (s2, para el segundo personaje del plano)
# g: giro del trazo dibujado, en grados
CARAS={'e1':{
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
},'e2':{
'dani-1':dict(e=[(695,479,41,42),(861,433,33,41)],m=(800,547,56,46,'s',-14),s=(620,310),g=-12),
'dani-2':dict(e=[(593,440,41,42),(762,400,34,39)],m=(702,500,64,48,'s',-14),s=(550,290),g=-12),
'dani-3':dict(e=[(600,465,41,41),(763,411,35,39)],m=(714,520,56,46,'s',-14),s=(520,370),g=-12),
'dani-4':dict(e=[(554,491,41,41),(722,456,34,41)],m=None,s=(470,390),g=-10),
'suave-1':dict(e=[(748,561,41,45),(908,541,33,43)],m=None,s=(670,410),g=-6),
'suave-2':dict(e=[(670,530,41,44),(835,514,34,43)],m=(752,632,58,46,'s',-4),s=(590,390),g=-5),
'suave-3':dict(e=[(719,546,40,45),(879,514,33,43)],m=None,s=(640,410),g=-8),
'suave-4':dict(e=[(686,548,41,45),(851,514,34,43)],m=(778,630,49,33,'s',-14),s=(600,420),g=-12),
'cafe-1':dict(e=[(931,597,50,38),(1157,643,62,40)],m=None,s=(1100,470),g=10),
'cafe-3':dict(e=[(910,552,42,49),(1127,603,60,53)],m=(997,691,40,26,'f',26),s=(1030,470),g=20),
'cafe-4':dict(e=[(948,475,42,55),(1151,537,56,57)],m=None,s=(1060,430),g=14),
'palabra-1':dict(e=[(970,612,50,40),(1210,664,66,43)],m=(1075,747,58,28,'f',18),s=(1100,480),g=14),
'palabra-2':dict(e=[(920,525,42,62),(1139,600,62,64)],m=(995,704,52,32,'f',24),s=(1030,460),g=20),
'palabra-3':dict(e=[(998,471,44,58),(1214,553,62,61)],m=None,s=(1110,420),g=14),
'palabra-4':dict(e=[(974,460,42,60),(1176,548,60,63)],m=(1020,637,40,24,'f',34),s=(1080,440),g=24),
'manta-1':dict(e=[(975,602,54,43),(1214,636,64,43)],m=None,s=(1090,480),g=6),
'manta-2':dict(e=[(965,620,54,41),(1203,650,64,36)],m=None,s=(1090,490),g=6),
'manta-3':dict(e=[(962,568,54,58),(1193,616,66,58)],m=None,s=(1090,480),g=6),
'arana-1':dict(e=[(1118,595,31,46),(1293,638,53,54)],m=None,s=(1220,480),g=10),
'arana-2':dict(e=[(1097,595,30,46),(1270,640,53,54)],m=(1153,703,50,37,'f',24),s=(1190,480),g=20),
'arana-3':dict(e=[(1027,595,30,46),(1195,633,53,53)],m=(1086,701,44,33,'f',24),s=(1120,500),g=20),
'arana-4':dict(e=[(824,598,31,46),(1003,664,52,53)],m=None,s=(920,480),g=10),
'hofer-2':dict(e=[(545,502,41,49),(722,564,51,49)],m=None,s=(640,400),g=8),
'sala-2':dict(e=[(877,604,40,33),(1037,609,40,30)],m=None,s=(950,490)),
'dos-1':dict(e=[(783,547,41,41),(938,509,33,41),(1153,553,41,53),(1340,612,54,55)],m=None,s=(690,450),s2=(1250,490),corte=1050),
}}
P=CARAS[sys.argv[1]]
def tapar(A,c,s,F):
    cx,cy,rx,ry=c[:4]; ang=c[5] if len(c)>5 else 0; R=max(rx,ry)+6 if ang else 0; wx,wy=(R,R) if R else (rx+6,ry+6)
    n=np.zeros((2*wy+1,2*wx+1),np.uint8); cv2.ellipse(n,(wx,wy),(rx+2,ry+2),ang,0,360,255,-1)
    p=F[s[1]-wy:s[1]+wy+1,s[0]-wx:s[0]+wx+1].copy()
    ys,xs=np.where(n); cx,cy=(int(xs.min()+xs.max())//2-wx+cx,int(ys.min()+ys.max())//2-wy+cy)
    return cv2.seamlessClone(p,A,n,(cx,cy),cv2.NORMAL_CLONE)
def linea(A,segs,g=0):
    L=np.zeros((1080*2,1920*2),np.uint8)
    for (cx,cy),rx,ry,a0,a1,t in segs: cv2.ellipse(L,(cx*2,cy*2),(rx*2,ry*2),g,a0,a1,255,t*2,cv2.LINE_AA)
    al=cv2.GaussianBlur(cv2.resize(L,(1920,1080),interpolation=cv2.INTER_AREA).astype(float)/255,(0,0),1.1)[...,None]*.92
    return np.clip(A*(1-al)+np.array([18,22,26])*al,0,255).astype(np.uint8)
tiles=[]
for n,d in P.items():
    F=cv2.imread(D+n+'.webp'); base=F.copy()
    m=d['m']
    if m:
        A=tapar(F,m,d['s'],F); cx,cy,rx,ry,f=m[:5]; rx=min(rx,52)
        base=linea(A,[((cx,cy-10),rx//2,10,20,160,6)] if f=='s' else [((cx,cy+10),rx//2,10,200,340,6)],d.get('g',0))
        cv2.imwrite(D+n+'m.webp',base,[cv2.IMWRITE_WEBP_QUALITY,84])
    def ojos(B):
        for e in d['e']: B=tapar(B,e,d['s2'] if e[0]>d.get('corte',1e9) else d['s'],F)
        return linea(B,[((e[0],e[1]-2),int(e[2]*.78),int(e[3]*.42),12,168,7) for e in d['e']],d.get('g',0))
    b=ojos(F); cv2.imwrite(D+n+'b.webp',b,[cv2.IMWRITE_WEBP_QUALITY,84])
    xs=[e[0] for e in d['e']]; x0=sum(xs)//2-260; y0=d['e'][0][1]-200
    for v in (F,b,base): tiles.append(cv2.resize(v[y0:y0+420,x0:x0+520],(320,258)))
while len(tiles)%6: tiles.append(np.zeros_like(tiles[0]))
R=[np.hstack(tiles[i:i+6]) for i in range(0,len(tiles),6)]
if len(sys.argv) > 2: cv2.imwrite(sys.argv[2], np.vstack(R))
