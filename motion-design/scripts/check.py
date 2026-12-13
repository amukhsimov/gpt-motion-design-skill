"""Run from the extracted package with python scripts/check.py."""
from layers import *
from fx import *
from PIL import ImageFont

for size in ((960,540),(540,960),(540,540)):
    a=Image.new('RGB',size)
    b=Image.new('RGB',size,'white')
    assert iris(a,b,0).tobytes()==a.tobytes()
    assert iris(a,b,1).tobytes()==b.tobytes()
    assert iris(a,b,.4).getpixel((size[0]//2,size[1]//2))==(255,255,255)
    assert glow(a,a).getbbox() is None
    d=ImageDraw.Draw(a)
    pts=bars(d,(20,50,400,100),[0,12,40],3,40,['blue'])
    assert [p[1] for p in pts]==[150,120,50]
    for value in [-1,41,float('nan')]:
        try: bars(d,(20,50,400,100),[value],1,40,['blue'])
        except ValueError: pass
        else: raise AssertionError('out of range')
    assert toggle(d,(100,100),50,0)==(75,100)
    assert toggle(d,(100,100),50,1)==(125,100)
    y=a.copy()
    reveal_words(a,(60,40),'one two',ImageFont.load_default(),0,'white')
    assert y.tobytes()==a.tobytes()
    molecule(d,[(20,20,4,'red'),(60,60,4,'red')],[(0,1)])
    assert a.getpixel((40,40))==(255,255,255)
    rain(d,size,1.0)
    rain(ImageDraw.Draw(y),size,1.0)
    assert a.crop((0,200,500,500)).tobytes()==y.crop((0,200,500,500)).tobytes()
assert phase(1,1,2)==0 and counter(0,10,1)==10
track=np.zeros(48000)
for f in (ping,impact,swoosh):
    track.fill(0)
    f(track,.25)
    assert not track[:12000].any() and 0<np.abs(track).max()<1
print('OK')
