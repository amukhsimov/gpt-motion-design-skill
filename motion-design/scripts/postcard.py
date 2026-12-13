"""Twelve-second looping composition using both landscapes. No text overlays."""
import sys
from math import sin, cos, pi
import numpy as np
from cinema import load, layer_frame, DEPTH, life, plane, transition
from fx import ease, phase, ping, swoosh
from render_motion import export


def landscape(scene,t,size):
    # Dolly with horizontal parallax. Both cuts start and end at the normal gate.
    q=phase(t,0,3.4) if scene=='bay' else phase(t,6.6,2.6)
    direction=1 if scene=='bay' else -1
    strength=sin(pi*q)**2
    settings=[(1+.19*d*strength, direction*100*d*strength,0,0) for d in DEPTH]
    frame=layer_frame([load(scene,i) for i in range(4)],settings,size)
    return life(frame,scene,(t/12 if scene=='bay' else (t-3.4)/9),settings[1])


def render(p,size,fps,t):
    if t<3.4:return landscape('bay',t,size)
    if t<6.6:
        def carry(im,u):
            return plane(im,u,(1.25,640*(u-.5),0,0))
        return transition(landscape('bay',t,size),landscape('city',t,size),
                          'TR-12',phase(t,3.4,3.2),shared=carry)
    if t<9.2:return landscape('city',t,size)
    return transition(landscape('city',t,size),landscape('bay',t,size),
                      'TR-08',phase(t,9.2,2.8))


def audio(track):
    t=np.arange(len(track))/48000
    for i,f in enumerate([110,165,220,277.18,329.63]):
        track+=.035*np.sin(2*pi*f*t)*(.5+.5*np.sin(2*pi*t/6+i))
    for i,f in enumerate([440,659,830,880,659,554,440,330,494,659,880,1108]):
        ping(track,i+.15,f,.067)
        ping(track,i+.37,1.5*f,.018)
    swoosh(track,3.8,2.35,.07)
    swoosh(track,9.65,1.8,.045)
    track*=np.clip(np.minimum(t,12-t)*3,0,1)


if __name__=='__main__':
    export(sys.argv[1],[{'duration':12}],(1280,720),30,0,render,audio)
