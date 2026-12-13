"""Exercise layered presets, timing, luminance masks and custom inputs."""
from math import isclose
from PIL import Image,ImageChops
from cinema import (CAM,CUT,EFFECTS,DEPTH,camera,cinema,flight,morph,
                    still,transition)
from render_motion import settings

assert len(CAM)==10 and len(CUT)==12
for size in ((256,144),(144,256)):
    for name in ('bay','city'):
        other='city' if name=='bay' else 'bay'
        for key in EFFECTS:
            p=settings(dict(id=key,scene=name,duration=1.))
            snapshots=[cinema(p,size,30,t) for t in (0,.4,.87,1)]
            assert all(im.mode=='RGB' and im.size==size for im in snapshots)
            assert any(ImageChops.difference(snapshots[0],im).getbbox() for im in snapshots[1:])
            if key=='CAM-03':
                assert snapshots[0].tobytes()==snapshots[-1].tobytes()
            if key.startswith('TR'):
                a,b=still(name,size),still(other,size)
                assert transition(a,b,key,0).tobytes()==a.tobytes()
                assert transition(a,b,key,1).tobytes()==b.tobytes()
for t in (0,.2,.5,.85,1):
    x,y,_=flight(t)
    z,dx,dy,_=camera('CAM-08',t)
    assert abs((x-480)*z+dx)<1e-6 and abs((y-270)*z+dy)<1e-6
    xs=[camera('CAM-04',t,1,d)[1] for d in DEPTH]
    assert max(xs)==min(xs)
for k in ('CAM-05','CAM-07'):
    assert len({camera(k,1,1,d) for d in DEPTH})==4
assert camera('CAM-10',0,1,.1)[3]==camera('CAM-10',1,1,1)[3]==0
a=Image.new('RGB',(160,90),'black')
b=Image.new('RGB',a.size,'white')
mask=Image.new('L',a.size)
mask.paste(255,(0,0,80,90))
frame=transition(a,b,'TR-05',.5,shape=mask)
assert frame.getpixel((5,10))[0]==255 and frame.getpixel((135,10))[0]==0
assert morph([(0,0),(0,1),(1,0)],[(2,2),(2,3),(3,2)],.5)[0]==(1.,1.)
for args in (dict(id='CAM-01',scene='wrong'),dict(id='TR-05',shape='custom',mask=[0]),
             dict(id='TR-05',shape='custom',mask=[256]*14400),dict(id='TR-05',shape='missing')):
    try:settings(args)
    except ValueError:continue
    raise AssertionError(args)
print('22 cinema presets OK')
