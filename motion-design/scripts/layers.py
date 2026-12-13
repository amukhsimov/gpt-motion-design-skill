"""Reusable Pillow effects. RGB frames, pixel coordinates, u in [0,1]."""
import math
import random
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageColor
from fx import ease, stagger

def circle(draw,xy,r,color):
    x,y=xy
    draw.ellipse((x-r,y-r,x+r,y+r),fill=color)

def mix(a,b,u):
    return tuple(round(x+(y-x)*u) for x,y in zip(ImageColor.getrgb(a),ImageColor.getrgb(b)))

def iris(before,after,u,center=None):
    """Circular mask wipe with exact first and last frames."""
    if before.size!=after.size: raise ValueError('Frame sizes must match')
    if u<=0: return before.copy()
    if u>=1: return after.copy()
    w,h=before.size
    x,y=center or (w/2,h/2)
    r=math.hypot(max(x,w-x),max(y,h-y))*ease(u)
    mask=Image.new('L',(w,h))
    circle(ImageDraw.Draw(mask),(x,y),r,255)
    return Image.composite(after,before,mask)

def glow(base,light,radius=18,strength=.9):
    """Add an RGB light layer (bright marks on black) and its halo."""
    if radius<0 or strength<0: raise ValueError('Negative glow parameter')
    halo=light.filter(ImageFilter.GaussianBlur(radius)).point(lambda x:x*strength)
    return ImageChops.screen(ImageChops.screen(base,halo),light)

def reveal_words(im,center,words,font,t,color,gap=.14,duration=.42,rise=28):
    """Reveal one centered line, preserving final word positions."""
    parts=words.split()
    d=ImageDraw.Draw(im)
    space=d.textlength(' ',font)
    widths=[d.textlength(p,font) for p in parts]
    x=center[0]-(sum(widths)+space*(len(parts)-1))/2
    for i,(word,width) in enumerate(zip(parts,widths)):
        f=stagger(t,i,gap,duration)
        if f:
            layer=Image.new('RGBA',im.size)
            ImageDraw.Draw(layer).text((x,center[1]+rise*(1-f)),word,font=font,
                anchor='lm',fill=(*ImageColor.getrgb(color),round(255*f)))
            im.paste(layer,(0,0),layer)
        x+=width+space

def bars(draw,rect,values,t,scale,colors,gap=.12,duration=.8):
    """Nonnegative bars with common zero origin. Return (center,top) anchors."""
    if not colors or not values or not math.isfinite(scale) or scale<=0 or any(not 0<=v<=scale for v in values):
        raise ValueError('Use nonempty values in range [0,scale] and a positive finite scale')
    x,y,w,h=rect
    step=w/len(values)
    points=[]
    for i,v in enumerate(values):
        left=x+(i+.2)*step
        top=y+h-h*v/scale*stagger(t,i,gap,duration)
        if top<y+h:
            draw.rectangle((left,top,left+.6*step,y+h),fill=colors[i%len(colors)])
        points.append((x+(i+.5)*step,top))
    return points

def molecule(draw,atoms,bonds,width=6,color='white'):
    """atoms = [(x,y,radius,fill), ...], bonds = index pairs."""
    for i,j in bonds: draw.line([atoms[i][:2],atoms[j][:2]],fill=color,width=width)
    for x,y,r,fill in atoms: circle(draw,(x,y),r,fill)

def rain(draw,size,t,count=100,seed=7,speed=500,wind=-110,color='#76abcc'):
    """Looping streaks. Use a constant seed between frames."""
    rng=random.Random(seed)
    w,h=size
    for _ in range(count):
        depth=rng.uniform(.3,1)
        x=(rng.random()*w+wind*t*depth)%w
        y=(rng.random()*(h+50)+speed*t*depth)%(h+50)-25
        draw.line((x,y,x+wind*.04*depth,y+speed*.04*depth),fill=color,width=max(1,round(2*depth)))

def toggle(draw,center,height,u,off='#4e526b',on='#9cefc9',knob='#11132c'):
    x,y=center
    r=height/2
    f=ease(u)
    draw.rounded_rectangle((x-height,y-r,x+height,y+r),radius=r,fill=mix(off,on,f))
    point=(x-r+height*f,y)
    circle(draw,point,.76*r,knob)
    return point
