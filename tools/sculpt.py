"""Procedural stone sculpture. Units are metres, the bridge follows the X axis.
Run with Python 3, NumPy, scipy, scikit-image and fast-simplification."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes
from fast_simplification import simplify
origin=np.array([-12,-25,-14])
step=.116
X,Y,Z=[np.arange(a,b,step,dtype=np.float32) for a,b in zip(origin,[14,15,26])]
x,y,z=X[:,None,None],Y[None,:,None],Z[None,None,:]
val=np.full((len(X),len(Y),len(Z)),30,dtype=np.float32)
def blend(d,k=1):
    global val
    h=np.maximum(k-np.abs(val-d),0)
    val=np.minimum(val,d)-h*h*(.25/k)
def lobe(p,r,k,angle=0):
    u,v,w=x-p[0],y-p[1],z-p[2]
    c,s=np.cos(angle).astype('f'),np.sin(angle).astype('f')
    blend((np.sqrt((u/r[0])**2+((v*c-w*s)/r[1])**2+((w*c+v*s)/r[2])**2)-1)*min(r),k)
def strand(ps,k,ratio=1):
    d=val*0+30
    for a,b in zip(ps,ps[1:]):
        vx,vy,vz,dr=np.subtract(b,a).astype('f')
        ax,ay,az=x-a[0],y-a[1],z-a[2]
        t=np.clip((ax*vx+ay*vy+az*vz)/(vx*vx+vy*vy+vz*vz),0,1)
        s=np.sqrt(((ax-t*vx)/ratio)**2+(ay-t*vy)**2+(az-t*vz)**2)-(a[3]+t*dr)
        d=np.minimum(d,s)
    blend(d,k)
# Rise and taper from the rubble, up to the palm heel.
strand([(-.75,-16.9,20,5.25),(-.21,-12.85,13.74,4.89),(.41,-8.42,7.72,4.36),(.55,-5.86,2.53,4.32)],2.46,1.17)
lobe((.24,-5,-1),(7.62,3.63,7.7),2.1,.24)
lobe((.18,-3.37,-5.17),(7.75,2.9,4.5),1.48,.39)
lobe((3.47,-4.08,3.72),(4.12,3.27,5.41),1.2,.39)
lobe((-3.62,-4.61,1.74),(3.7,2.24,6.82),1.55,.38)
# The outer fingers fan out over the valley. Each joint has a proximal pad,
# an angular bony crest and a tapered tip curving back into the palm.
digits=[(-5.13,-7.77,5.68,1.27,-5.85),(-1.82,-3.27,7.58,1.5,-6.91),
        (1.50,1.45,8.79,1.61,-7.34),(4.77,6.86,8.04,1.49,-6.39)]
for i,(a,b,h,r,j) in enumerate(digits):
    root=j+1.05
    f=[(a,-3.45,-4.13,r*1.44),(a,-1.19,root,r*1.27),(.67*a+.33*b,.2*h,j-.09,r*1.021),
       (.43*a+.57*b,.414*h,j-.76,r*1.057),(.22*a+.78*b,.62*h,j-.88,r*.899),
       (.105*a+.895*b,.758*h,j-.735,r*.961),(b,h-.37,j-.18,r*.875),
       (b+.031,h,j+.026,r*.798)]
    strand(f,1.11,.965)
    lobe((b-.05,h-.46,j-.12),(r*.878,r*1.128,r*.904),.23,-.36)
    lobe((b-.049,h-.193,j-r*.864),(r*.626,r*.736,.32),.127,-.41)
    # relief of the extensor tendons under the palm
    strand([(a*.57,-8.58,1.71,.29),(a*.84,-7.33,-3.64,.43),(a,-6.16,-5.1,.59)],.96)
strand([(2.96,-6.78,6.57,3.34),(5.49,-3.44,5.85,2.95),(7.51,.74,5.23,2.23),
        (7.97,3.01,5.02,2.07),(7.77,4.5,4.93,1.812),(6.77,6.71,4.53,1.57)],1.52)
lobe((6.77,6.13,4.65),(1.63,2.028,1.684),.42,.23)
lobe((6.876,6.54,6.02),(1.166,1.47,.425),.118,.36)
# Preserve continuous clearance around the ribbon and a contact ledge underneath.
deck=np.maximum(-1.471-y,np.abs(z-x*x/153)-2.71)
val=np.maximum(val,-deck)+np.maximum(.38-np.abs(val+deck),0)**2/(.38*4)
# Concave joint folds turn with the finger axis. Work in subvolumes to keep memory low.
def score(a,b,h,r,j,thumb=False):
    for location,cut,slant in [(.363,.136,-.076),(.425,.06,-.1),(.739,.12,.119),(.782,.055,.071)]:
        if thumb and location<.5:continue
        centre=a+(b-a)*min(1,location*1.24)
        idx=np.s_[np.abs(X-centre)<2.16*r,:,:]
        u=x[idx]-centre
        lim=np.clip(1.67-(u/r)**4,0,1)*np.clip((z-2.75) if thumb else (-z-3.2),0,1)
        line=y-h*location+u*(slant+.093*(b-a))-.114*u*u-.181*(z-j)-.055*np.sin(2.33*u+.83*z)
        val[idx]+=lim*cut*np.exp(-np.square(line/.13))
for digit in digits:score(*digit)
score(7.92,7.15,6.68,1.88,5,True)
# Vary actual surface, then compute curvature and ambient occlusion
random=np.random.default_rng(1221)
def n(p,f):
    return map_coordinates(random.normal(size=(40,40,40)).astype('f'),p.T*f,order=1,mode='grid-wrap')
vs,fs,_,_=marching_cubes(val,0,spacing=(step,)*3,gradient_direction='ascent')
vs,fs=simplify(vs,fs,target_count=59000)
p=vs+origin
N=np.stack([map_coordinates(np.gradient(val,axis=i),vs.T/step,order=1) for i in range(3)],1)
N/=np.maximum(np.linalg.norm(N,axis=1)[:,None],.001)
ao=np.ones(len(p))
for dist,q in [(.47,.38),(1.67,.32),(3.61,.3)]:
    d=map_coordinates(val, (vs+N*dist).T/step,order=1,mode='nearest')
    ao-=q*np.clip(1.-d/dist,-.08,1)
p+=N*(.088*n(p,.49)+.029*n(p,1.27)+.022*n(p,3.15)+.015*n(p,7))[:,None]
# seams, fractures, dark lichen, scattered mineral inclusions
f=n(p,.33)*.64+n(p,.89)*.34+n(p,2)*.32+n(p,5.33)*.27+n(p,10)*.21
m=np.clip((f-.06*N[:,1]+np.clip(-p[:,1]*.039,-.17,.46)-.28)*1.44,0,1)[:,None]
v=np.clip(.75+.12*f+.26*n(p,1.17)+.17*n(p,3.71)+.14*n(p,9.75),.12,1)[:,None]
c=((1-m)*[.924,.941,.963]+m*[.187,.208,.132])*(.64+.36*v)*ao[:,None]
print(p.shape,fs.shape, 'outward',np.mean(np.sum(np.cross(p[fs[:,1]]-p[fs[:,0]],p[fs[:,2]]-p[fs[:,0]])*N[fs[:,0]],1)))
def write(asset,pts,faces,cols):
    with open(Path(__file__).resolve().parents[1]/'src/assets'/asset,'wb') as out:
        np.array([len(pts)],dtype='<u4').tofile(out)
        np.round(pts*1024).astype('<i2').tofile(out)
        faces.astype('<u2').tofile(out)
        np.clip(cols*255,0,255).astype('u1').tofile(out)
write('sculpture.bin',p,fs,c)
from scipy.spatial import cKDTree
small,tris=simplify(p,fs,target_count=12600)
write('distant.bin',small,tris,c[cKDTree(p).query(small)[1]])
