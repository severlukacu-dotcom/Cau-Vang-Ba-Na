"""Grow a local atlas of procedurally shaded tropical highland trees."""
import math,random
from PIL import Image, ImageDraw
import numpy as np
from pathlib import Path
r=random.Random(1213)
U=r.uniform
W=576
atlas=Image.new('RGBA',(W*4,W*2))
for i in range(8):
    im=Image.new('RGBA',(W,W))
    g=ImageDraw.Draw(im)
    evergreen=i in [2,6]
    blobs=[]
    def wood(x1,y1,x2,y2,w):
        g.line((x1,y1,x2,y2),fill=(67,49,34),width=max(1,int(w)))
        g.line((x1,y1,x2,y2),fill=(98,84,56),width=max(1,int(w*.37)))
    def tuft(x,y,z,radius,b):
        blobs.append((z,x,y,radius,b))
    def branch(x,y,z,a,l,w,depth):
        X,Y=x+math.cos(a)*l,y+math.sin(a)*l
        wood(x,y,X,Y,w)
        if depth<=0:
            tuft(X,Y,z,U(16,33),U(.69,1.28))
            return
        for k in (-1,0,1):
            branch(X,Y,z+U(-.55,.55),a*.73-(1-.73)*math.pi/2+k*U(.28,1.03),l*U(.47,.82),w*.59,depth-1)
    if evergreen:
        wood(284,564,291,32,9)
        for j in range(37):
            y=40+j*11
            for side in [-1,1]:
                l=U(.59,1.13)*(.39*y+14)
                wood(286,y,286+side*l,y+l*.36,3.7)
                for k in range(11):
                    s=U(.1,1)
                    tuft(286+side*l*s,y+s*l*.36+U(-11,11),U(-.95,.95),U(8,21),U(.7,1.17))
    else:
        top=U(240,318)
        wood(286,563,288,top,17)
        for j in range(13):
            a=U(-2.97,-.14)
            branch(286,U(top,405),U(-.96,.96),a,U(52,106),10,3)
        for j in range(10):
            a=U(-2.43,-.74)
            branch(286,U(242,299),U(-.64,.87),a,U(44,81),7.8,3)
    # Fit crowns into the tile with a gutter for bilinear filtering
    xmin=min(x-radius*1.7 for z,x,y,radius,b in blobs)
    xmax=max(x+radius*1.7 for z,x,y,radius,b in blobs)
    ymin=min(y-radius*1.7 for z,x,y,radius,b in blobs)
    sx=min(1,554/(xmax-xmin))
    sy=min(1,530/(541-ymin))
    for z,x,y,w,bright in sorted(blobs,key=lambda t:t[0]-.002*t[2]):
        x=286+(x-(xmin+xmax)/2)*sx
        y=(y-ymin)*sy+11
        shade=(.65+(1-y/540)*.46+.21*z-.00039*(x-240))*bright
        for _ in range(66):
            t=U(0,math.tau)
            d=math.sqrt(U(0,1))
            u,v=math.cos(t)*d,math.sin(t)*d
            px,py=x+u*w,y+v*w*.86
            f=U(.64,1.14)*shade*(.83-.34*v-.12*u+.11*(1-d))
            hue=U(.8,1.09)
            color=tuple(int(min(255,max(0,v))) for v in ((110+61*(f-.63))*f*hue,152*f+6,68*f+13))
            l=U(.1,.31)*w
            if evergreen:g.line((px,py,px+U(-6,6),py+l*1.2),color,width=r.randint(2,5))
            else:g.ellipse((px-l,py-l*.55,px+l,py+l*.75),color)
    im=im.resize((W//2,W//2),Image.Resampling.LANCZOS)
    atlas.paste(im,((i%4)*W//2,(i//4)*W//2))
atlas.crop((0,0,W*2,W)).save(Path(__file__).resolve().parents[1]/'src/assets/canopy.webp',quality=93,method=5)
