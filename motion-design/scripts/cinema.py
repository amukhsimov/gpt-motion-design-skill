"""Layered camera, cuts and transitions. Coordinates use a 960 x 540 gate."""
from functools import lru_cache
from pathlib import Path
from math import cos,sin,pi,hypot,isfinite
from PIL import Image, ImageDraw, ImageFilter
from fx import ease
from motion import clamp

CAM=[
 ('Приближение','Zoom In','Увеличение вокруг светила без сдвига точки привязки.'),
 ('Отдаление','Zoom Out','От крупного плана к общей композиции.'),
 ('Бесконечный зум','Infinite Zoom','Внутри светила открывается следующий мир. Конец совпадает с началом.'),
 ('Панорама','Pan','Камера проходит вдоль берега без изменения масштаба.'),
 ('Наезд','Dolly','Ближние планы увеличиваются быстрее дальних.'),
 ('Тряска','Camera Shake','Короткий импульс с затуханием по двум осям.'),
 ('Параллакс','Parallax','Четыре слоя движутся с разной скоростью.'),
 ('Слежение','Tracking','Камера следует за бумажным самолётом.'),
 ('Глубина резкости','Depth of Field','Резкий средний план на фоне размытого неба и переднего плана.'),
 ('Перевод фокуса','Rack Focus','Резкость переходит с дальнего берега на передний план.')]
CUT=[
 ('Через темноту','Fade','Один кадр уходит в чёрный, из него появляется второй.'),
 ('Наплыв','Cross Dissolve','Одна сцена постепенно проявляется поверх другой.'),
 ('Шторка','Wipe','Новая сцена открывается слева направо.'),
 ('Круг','Iris','Растущая круговая маска с центром на светиле.'),
 ('Фигурная маска','Shape Mask','Контур раскрывает второй кадр. Можно выбрать форму.'),
 ('Резкая панорама','Whip Pan','Кадры скользят вместе с направленным размытием.'),
 ('Склейка по форме','Match Cut','Мгновенная смена окружения вокруг совпадающих дисков.'),
 ('Морфинг','Morph','Диск превращается в четырёхлучевую звезду и снова в диск.'),
 ('Вспышка','Flash','Одна световая вспышка в точке склейки.'),
 ('Расфокусировка','Blur','Вторая сцена появляется из размытия.'),
 ('Сквозной зум','Zoom Transition','Движение вперёд продолжается после смены сцены.'),
 ('Сквозной объект','Shared Object','Самолёт сохраняет траекторию поверх сменяющегося пейзажа.')]
EFFECTS={f'{prefix}-{j:02}':dict(title=name,en=en,note=note)
         for prefix,items in [('CAM',CAM),('TR',CUT)]
         for j,(name,en,note) in enumerate(items,1)}
SCENES=Path(__file__).resolve().parents[1]/'references'/'scenes'
DEPTH=(.1,.42,.72,1)
ORBIT=10
CY=(155*ORBIT-270)/(ORBIT-1)
PLANE=[([(-51,-16),(56,-13),(-12,10)],'#fff7e8'),
       ([(-12,10),(56,-13),(-20,30)],'#65345b'),
       ([(-33,0),(56,-13),(-20,30)],'#ff6548'),
       ([(-33,0),(-12,10),(56,-13)],'#ffbf75')]


def flight(t):
    return 480+195*(2*t-1),259-37*sin(2*pi*t),-.49*cos(2*pi*t)


def camera(key,u,s=1,depth=1,target=None):
    """Get uniform scale, translation and blur per layer. Target is a point to track."""
    v=ease(clamp(u))
    z=1
    dx=dy=blur=0
    if key in ('CAM-01','CAM-02'):
        z=1+1.12*s*(v if key=='CAM-01' else 1-v)
        dy=115*(z-1)
    elif key=='CAM-04':dx=(1-2*v)*200*s
    elif key=='CAM-05':
        z=1+s*v*(.13+.95*depth)
        dy=(z-1)*42
    elif key=='CAM-06':
        f=clamp((u-.16)/.84)
        force=sin(pi*f**.45)**2*s
        dx=force*(21*sin(87*f)+7*sin(229*f))
        dy=force*13*cos(127*f)
    elif key=='CAM-07':dx=(1-2*v)*220*depth*s
    elif key=='CAM-08':
        x,y=(target if target is not None else flight(u)[:2])
        z=1+.26*s
        dx=z*(480-x)*s
        dy=z*(270-y)*s
    elif key=='CAM-09':
        blur=abs(depth-.72)*21*s
        z=1+v*.12
    elif key=='CAM-10':
        blur=abs(depth-(.1+.9*v))*14*s
    return z,dx,dy,blur


@lru_cache(maxsize=8)
def load(scene,i):
    with Image.open(SCENES/f'{scene}-{i}.png') as source:
        return source.convert('RGB' if i==0 else 'RGBa')


def layer_frame(layers, transforms, size):
    """Compose overscanned images. Layer 0 covers 1440 x 810, others have alpha."""
    w,h=size
    scale=max(w/960,h/540)
    result=None
    for im,(z,x,y,blur) in zip(layers,transforms,strict=True):
        r=im.width/(1440*z*scale)
        left=im.width/2-(w/2+x*scale)*r
        top=im.height/2-(h/2+y*scale)*r
        tile=im.transform(size,Image.Transform.AFFINE,(r,0,left,0,r,top),Image.Resampling.BILINEAR)
        if blur>.1:
            tile=tile.filter(ImageFilter.GaussianBlur(blur*scale))
        if result is None:
            result=tile.convert('RGB')
        else:
            tile=tile.convert('RGBA')
            result.paste(tile,(0,0),tile)
    return result


def plane(im,t,camera_transform):
    w,h=im.size
    k=max(w/960,h/540)
    z,dx,dy,_=camera_transform
    x,y,a=flight(t)
    x,y=w/2+k*((x-480)*z+dx),h/2+k*((y-270)*z+dy)
    d=ImageDraw.Draw(im)
    for pts,color in PLANE:
        d.polygon([(round(x+z*k*(p*cos(a)-q*sin(a))),round(y+z*k*(q*cos(a)+p*sin(a))))
                   for p,q in pts],color)
    return im


@lru_cache(maxsize=10)
def still(scene,size):
    return layer_frame([load(scene,i) for i in range(4)],[(1,0,0,0)]*4,size)


def infinite(layers,u,size):
    """Recursion fixed point is CY. One decade per cycle; three levels suffice."""
    w,h=size
    k=max(w/960,h/540)
    for j in range(3):
        z=ORBIT**((u%1)-j)
        dy=(270-CY)*(z-1)
        cx=w/2
        cy=h/2+k*(CY-270)*(1-z)
        if j==0:
            out=layer_frame(layers,[(z,0,dy,0)]*4,size)
        else:
            # The next world fits in the parent sun; expand once it covers the gate.
            r=k*z*(385+400*ease(clamp((z-.78)/.22)))
            mask=Image.new('L',size)
            ImageDraw.Draw(mask).ellipse((cx-r,cy-r,cx+r,cy+r),255)
            out.paste(layer_frame(layers,[(z,0,dy,0)]*4,size),(0,0),mask)
    return out


def life(im,scene,u,transform):
    """Small moving details, drawn in the water plane."""
    w,h=im.size
    z,dx,dy,_=transform
    k=max(w/960,h/540)
    def pt(x,y):
        return (w/2+k*(dx+z*(x-480)),h/2+k*(dy+z*(y-270)))
    d=ImageDraw.Draw(im)
    for i in range(28):
        f=.5+.5*sin(2*pi*(u*2+i*.381))
        x=480+sin(i*155)*51
        y=371+i*3.1
        d.line([pt(x,y),pt(x+f*26,y)],fill='#ffefa9' if scene=='bay' else '#b5ebff',width=max(1,round(k*z*1.5)))
    if scene=='bay':
        for i in range(3):
            x=587+115*u+i*18
            y=123+13*sin(u*pi*1.4)+i*6
            dywing=5*cos(u*13+i)
            d.line([pt(x-8,y+dywing),pt(x,y),pt(x+7,y+dywing)],fill='#672643',width=max(1,round(k*z*2)))
    else:
        x=852-u*245
        d.polygon([pt(x,426),pt(x+72,426),pt(x+63,437),pt(x+9,437)],fill='#161c43')
        d.rectangle([pt(x+13,416),pt(x+63,426)],fill='#cdf2fe')
        for i in range(6):
            d.rectangle([pt(x+16+i*8,418),pt(x+20+i*8,423)],fill='#585693')
        d.line([pt(x+54,437),pt(x+130,437)],fill='#83c1ec',width=max(1,round(k*z)))
    return im


def shot(scene,key,u,s,size):
    layers=[load(scene,i) for i in range(4)]
    if key=='CAM-03':
        return infinite(layers,u,size)
    poses=[camera(key,u,s,d) for d in DEPTH]
    im=layer_frame(layers,poses,size)
    life(im,scene,u,poses[1])
    if key=='CAM-08':
        plane(im,u,camera(key,u,s))
    return im


def morph(a,b,u):
    """Interpolate matching vertices in the same winding order."""
    if len(a)!=len(b) or len(a)<3:
        raise ValueError('Corresponding vertices required')
    return [(x+(X-x)*u,y+(Y-y)*u) for (x,y),(X,Y) in zip(a,b)]


def radial(n,ratio=1):
    return [(cos(i*pi/n-pi/2)*(ratio if i%2 else 1),sin(i*pi/n-pi/2)*(ratio if i%2 else 1))
            for i in range(2*n)]


MASKS={'star':radial(5,.5),'diamond':radial(2,.70710678),
       'hexagon':radial(3,.8660254)}


def zoom(im,z,anchor=(.5,.5)):
    x=im.width*anchor[0]
    y=im.height*anchor[1]
    return im.transform(im.size,Image.Transform.AFFINE,(1/z,0,x*(1-1/z),0,1/z,y*(1-1/z)),
                        Image.Resampling.BILINEAR)


def transition(a,b,key,u,s=1,shape='star',shared=None,anchor=None):
    """RGB frames of equal size. shape can also be a polygon around the origin."""
    if a.size!=b.size or a.mode!='RGB' or b.mode!='RGB':
        raise ValueError('Use matching RGB frames')
    if u<=0 or u>=1:
        result=(a if u<=0 else b).copy()
        return shared(result,u) if shared and key=='TR-12' else result
    w,h=a.size
    k=max(w/960,h/540)
    x,y=anchor if anchor is not None else (w/2,h/2-k*115)
    v=ease(u)
    peak=sin(pi*u)**2
    if key=='TR-01':
        return Image.blend(a if u<.5 else b,Image.new('RGB',a.size),1-abs(2*v-1))
    if key=='TR-02':return Image.blend(a,b,v)
    if key in ('TR-03','TR-04','TR-05','TR-12'):
        if key=='TR-05' and isinstance(shape,Image.Image):
            # A luminance map controls per-pixel reveal time. White opens first.
            lut=[round(255*clamp((v*1.16-(1-i/255))/.16)) for i in range(256)]
            mask=shape.convert('L').point(lut).resize(a.size,Image.Resampling.BILINEAR)
            return Image.composite(b,a,mask)
        mask=Image.new('L',a.size)
        draw=ImageDraw.Draw(mask)
        if key in ('TR-03','TR-12'):
            p=v if key=='TR-03' else ease(clamp((u-.2)/.6))
            right=(w+h*.32)*p
            draw.polygon([(0,0),(right,0),(right-h*.32,h),(0,h)],255)
        else:
            r=hypot(max(x,w-x),max(y,h-y))*v
            if key=='TR-04':draw.ellipse((x-r,y-r,x+r,y+r),255)
            else:
                pts=MASKS[shape] if isinstance(shape,str) else shape
                # Scale around an interior point so even the shortest edge clears the frame.
                inner=min(abs(A*D-B*C)/max(1e-9,hypot(C-A,D-B)) for (A,B),(C,D) in zip(pts,pts[1:]+pts[:1]))
                if inner<1e-6:raise ValueError('Mask must surround its origin')
                draw.polygon([(x+X*r/inner,y+Y*r/inner) for X,Y in pts],255)
        result=Image.composite(b,a,mask)
        return shared(result,u) if shared and key=='TR-12' else result
    if key=='TR-06':
        strip=Image.new('RGB',(w*2,h))
        strip.paste(a)
        strip.paste(b,(w,0))
        p=ease(clamp((u-.25)*2))
        off=round(w*p)
        out=strip.crop((off,0,off+w,h))
        if 0<p<1 and s:
            for j in range(1,13):
                q=round(w*clamp(p+(.16*j/12-.085)*s*sin(pi*p)))
                out=Image.blend(out,strip.crop((q,0,q+w,h)),1/(j+1))
        return out
    if key=='TR-07':
        return zoom(a if u<.5 else b,1+.65*s*peak,(x/w,y/h))
    if key=='TR-08':
        im=Image.blend(a,b,v)
        # Morph equal-angle samples; both endpoints match the disc.
        p=peak**2
        vertices=morph(radial(32),[(X*(1+.92*max(0,cos(i*pi/8))**4),
                                  Y*(1+.92*max(0,cos(i*pi/8))**4))
                                 for i,(X,Y) in enumerate(radial(32))],p)
        layer=im.copy()
        ImageDraw.Draw(layer).polygon([(x+X*k*60,y+Y*k*60) for X,Y in vertices],'#fff6bd')
        return Image.blend(im,layer,peak)
    if key=='TR-09':
        return Image.blend(a if u<.5 else b,Image.new('RGB',a.size,'#fffbec'),s*peak**7)
    if key=='TR-10':
        return Image.blend(a,b,ease(clamp((u-.37)/.26))).filter(ImageFilter.GaussianBlur(25*k*s*peak))
    if key=='TR-11':
        return Image.blend(zoom(a,1+1.7*s*v),zoom(b,1+.42*s*(1-v)),ease(clamp((u-.32)/.36)))
    raise ValueError(key)


def cinema(p,size,fps,t):
    key=p['id']
    u=clamp(t/p['duration'])
    s=p.get('strength',1.)
    scene=p.get('scene','bay')
    if scene not in ('bay','city') or key not in EFFECTS or not isfinite(s) or not 0<=s<=1:
        raise ValueError('Invalid preset')
    if key.startswith('CAM'):
        return shot(scene,key,u,s,size)
    other='bay' if scene=='city' else 'city'
    a=life(still(scene,size).copy(),scene,u,(1,0,0,0))
    b=life(still(other,size).copy(),other,u,(1,0,0,0))
    shape=p.get('shape','star')
    if shape=='custom':
        shape=Image.frombytes('L',(160,90),bytes(p['mask']))
    return transition(a,b,key,u,s,shape,lambda im,q:plane(im,q,(1,0,0,0)))
