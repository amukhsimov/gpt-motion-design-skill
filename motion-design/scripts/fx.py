"""Motion primitives. Time in seconds, audio samples in float32."""
from math import exp,cos,pi,sin
import numpy as np
def phase(t,start,duration):
    return min(1,max(0,(t-start)/duration))
def ease(u):
    return u*u*(3-2*u)
def spring(u):
    return 1-exp(-7*u)*cos(10*u) if 0<u<1 else u
def stagger(t,index,gap,duration):
    return ease(phase(t,index*gap,duration))
def drift(t,amplitude=4,hz=.5):
    return amplitude*sin(2*pi*t*hz)
def pulse(draw,center,radius,u,color,width=5):
    if 0<u<1:
        x,y=center
        r=radius*(1-(1-u)**2)
        draw.ellipse([x-r,y-r,x+r,y+r],outline=color,width=max(1,round(width*(1-u))))
def ping(track,t,f=660,level=.1,sr=48000):
    i=round(t*sr)
    a=track[i:i+sr]
    x=np.arange(len(a))/sr
    a+=level*(1-np.exp(-200*x))*np.exp(-7*x)*np.sin(2*pi*f*x)
def swoosh(track,t,duration=.5,level=.14,sr=48000):
    i=round(t*sr)
    a=track[i:i+round(duration*sr)]
    x=np.arange(len(a))/(duration*sr)
    n=np.random.default_rng(i).normal(size=len(a))
    if len(a)>24:
        a+=level*np.sin(pi*x)**2*np.convolve(n,np.ones(24)/6,'same')
def bezier(p0,p1,p2,p3,u):
    """Scalar or numpy vector path."""
    v=1-u
    return v**3*p0+3*v*v*u*p1+3*v*u*u*p2+u**3*p3
def project(point,center,viewport,zoom=1,depth=1):
    return tuple(v/2+(p-c*depth)*zoom for p,c,v in zip(point,center,viewport))
def counter(start,end,u):
    return start+(end-start)*ease(u)
def sparks(center,u,n=32,radius=200,seed=1):
    for a,r in np.random.default_rng(seed).random((n,2)):
        d=radius*(.4+.6*r)*(2*u-u*u)
        yield center[0]+d*cos(2*pi*a), center[1]+d*sin(2*pi*a), (1-u)**2

def impact(track,t,level=.32,sr=48000):
    """Short descending bass hit. Mix into a mono float track."""
    i=round(t*sr)
    a=track[i:i+round(.56*sr)]
    x=np.arange(len(a))/sr
    a+=level*(1-np.exp(-450*x))*np.exp(-10*x)*np.sin(2*pi*(51*x+2*(1-np.exp(-38*x))))
