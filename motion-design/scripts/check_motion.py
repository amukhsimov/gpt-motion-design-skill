"""Numerical tests and small raster checks for motion presets."""
from math import isclose, isfinite, pi
from PIL import Image
from motion import (Path, Transform, anticipate, bounce, cubic, damped, exposure,
                    elastic, follow, overshoot, pose, PRESETS, squash, wiggle)
from render_motion import clip, settings
from card import TOTAL, LOCK, count, heights

for k in range(101):
    t=k/100
    assert abs(cubic(t,0,0,1,1)-t)<1e-8
    assert 0<=bounce(t)<=1
    assert 0<=follow(cubic,t)<=1
    assert wiggle(t)==wiggle(t)
assert anticipate(.2)<0 and overshoot(.7)>1 and elastic(.2)>1
assert squash(2)==(2,.5)
for damping in (0.4,1,2):
    assert damped(0,damping=damping)==0
    assert isclose(damped(20,damping=damping),1)
parent=Transform.local(x=8,y=6,angle=pi/2,sx=2)
child=Transform.local(x=5,y=1,anchor=(1,2))
assert all(isclose(x,y) for x,y in zip((parent@child).point(1,2),(7,16)))
path=Path([(0,0),(3,0),(3,9)])
assert path.at(.5)==(3,3,pi/2)
curve=Path([(0,0),(0,1),(1,1),(1,0),(2,-1),(3,-1),(4,0)],True)
assert curve.at(1)[:2]==(4,0)
assert 120<=exposure(lambda t:Image.new('L',(1,1),255 if t>0 else 0),0,30).getpixel((0,0))<=130
for key in PRESETS:
    for s in (0,.53,1):
        for t in (0,.25,.5,.75,1):
            x,y,a,w,h,dx,dy=pose(key,t,s)
            assert all(map(isfinite,(x,y,a,w,h,dx,dy)))
            assert abs(w*h-1)<1e-6
            if t in (0,1):
                assert abs(x-480*t+240)<1e-6 and abs(y)<1e-6
    for size in [(640,360),(360,640)]:
        im=clip(settings({'id':key}),size,30,.90)
        assert im.size==size
for fps in (30,60):
    counts=[count(i/fps) for i in range(5*fps)]
    assert counts==sorted(counts) and counts[-1]==TOTAL==160
    assert count(LOCK)==TOTAL and count(0)==0
    assert abs(sum(heights(LOCK))-TOTAL)<.001
for bad in ({'id':'MD-99'},{'duration':-1},{'color':'red'},{'strength':1.1}):
    try: settings(bad)
    except ValueError: continue
    raise AssertionError(bad)
print('Motion checks OK')
