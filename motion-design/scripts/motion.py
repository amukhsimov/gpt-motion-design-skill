"""Motion Design 0.4. Time is normalized; angles are in radians."""
from dataclasses import dataclass
from math import atan2, cos, exp, hypot, isfinite, pi, sin, sqrt
import random
from PIL import Image


def clamp(x):
    return max(0., min(1., x))


def cubic(t, x1=.42, y1=0., x2=.58, y2=1.):
    """CSS-style time mapping. Solve x(s) first, then evaluate y(s)."""
    if not (0 <= x1 <= 1 and 0 <= x2 <= 1):
        raise ValueError('Bezier time handles must be in [0,1]')
    if t <= 0 or t >= 1:
        return clamp(t)
    def poly(u, a, b):
        return 3*u*(1-u)*((1-u)*a+u*b)+u**3
    lo, hi = 0., 1.
    for _ in range(32):
        mid = (lo+hi)*.5
        if poly(mid,x1,x2) < t:
            lo = mid
        else:
            hi = mid
    return poly((lo+hi)*.5,y1,y2)


def damped(t, frequency=1.6, damping=.34):
    """Unit step of a damped oscillator, including critical and overdamped cases."""
    if frequency <= 0 or damping < 0:
        raise ValueError('Check frequency and damping')
    a = max(t,0)*2*pi*frequency
    if damping == 1:
        return 1-(1+a)*exp(-a)
    if damping < 1:
        d = sqrt(1-damping*damping)
        return 1-exp(-damping*a)*(cos(d*a)+damping*sin(d*a)/d)
    d = sqrt(damping*damping-1)
    r, s = -1/(damping+d), -damping-d
    return 1-(s*exp(r*a)-r*exp(s*a))/(s-r)


def bounce(t, restitution=.48, count=3):
    """Parabolic bounces. Each flight loses a fixed fraction of velocity."""
    if not 0 <= restitution < 1 or not isinstance(count,int) or count<0:
        raise ValueError('Invalid bounce')
    q=clamp(t)*(1+2*sum(restitution**n for n in range(1,count+1)))
    if q <= 1:
        return q*q
    q -= 1
    for n in range(1,count+1):
        h = restitution**n
        if q < 2*h:
            return 1-q*(2*h-q)
        q -= 2*h
    return 1.


def overshoot(t, strength=1.8):
    q=clamp(t)-1
    return 1+(strength+1)*q**3+strength*q*q


def elastic(t, cycles=2.5):
    t=clamp(t)
    return 1-(1-t)**2*exp(-2.8*t)*cos(2*pi*cycles*t)


def anticipate(t, strength=.14, prep=.24):
    if not 0 < prep < 1:
        raise ValueError('prep must lie between 0 and 1')
    if t < prep:
        return -strength*cubic(t/prep)
    return -strength+(1+strength)*cubic((t-prep)/(1-prep),.22,0,.24,1)


def follow(curve,t,delay=.16):
    """Delayed layer with a compressed time span so both end together."""
    if not 0 <= delay < 1:
        raise ValueError('Invalid delay')
    return curve(clamp((t-delay)/(1-delay)))


def squash(stretch):
    """Area-preserving scale pair."""
    if stretch<=0:
        raise ValueError('Stretch must be positive')
    return stretch,1/stretch


def wiggle(t, frequency=5, seed=4):
    """Smooth reproducible value noise; t may be seconds or a fraction."""
    z=t*frequency
    i=int(z//1)
    f=z-i
    a,b=[random.Random(seed*1000003+k).uniform(-1,1) for k in (i,i+1)]
    return a+(b-a)*f*f*(3-2*f)


@dataclass(frozen=True)
class Transform:
    """2D affine matrix. Apply child locally before parent."""
    a: float=1
    b: float=0
    c: float=0
    d: float=1
    x: float=0
    y: float=0

    @classmethod
    def local(cls,x=0,y=0,angle=0,sx=1,sy=1,anchor=(0,0)):
        a,b,c,d=cos(angle)*sx,sin(angle)*sx,-sin(angle)*sy,cos(angle)*sy
        u,v=anchor
        return cls(a,b,c,d,x-a*u-c*v,y-b*u-d*v)

    def point(self,x,y):
        return self.x+self.a*x+self.c*y,self.y+self.b*x+self.d*y

    def __matmul__(self,o):
        return Transform(self.a*o.a+self.c*o.b, self.b*o.a+self.d*o.b,
                         self.a*o.c+self.c*o.d, self.b*o.c+self.d*o.d,
                         *self.point(o.x,o.y))


class Path:
    """Polyline or connected cubic segments, sampled at constant arc speed."""
    def __init__(self,points,curves=False,steps=160):
        points=list(points)
        if len(points)<2 or (curves and (len(points)-1)%3) or steps<1:
            raise ValueError('Supply a polyline or 3N+1 cubic points')
        self.points=[points[0]]
        self.lengths=[0.]
        def append(p):
            x,y=self.points[-1]
            dist=hypot(p[0]-x,p[1]-y)
            if dist>1e-10:
                self.points.append(p)
                self.lengths.append(self.lengths[-1]+dist)
        if curves:
            for j in range(0,len(points)-1,3):
                coords=list(zip(*points[j:j+4]))
                for k in range(1,steps+1):
                    u=k/steps
                    append(tuple((1-u)**3*a+3*(1-u)**2*u*b+3*(1-u)*u*u*c+u**3*d
                                 for a,b,c,d in coords))
        else:
            for p in points[1:]:
                append(p)
        if len(self.points)<2:
            raise ValueError('Empty path')

    def at(self,t):
        from bisect import bisect_right
        dist=clamp(t)*self.lengths[-1]
        i=min(len(self.points)-1,bisect_right(self.lengths,dist))
        q=(dist-self.lengths[i-1])/(self.lengths[i]-self.lengths[i-1])
        (x,y),(a,b)=self.points[i-1:i+1]
        return x+q*(a-x),y+q*(b-y),atan2(b-y,a-x)


def exposure(render,t,fps,shutter=180,samples=8):
    """Accumulate RGB frames over a centered shutter interval in seconds."""
    if fps<=0 or not 0<=shutter<=360 or samples<1:
        raise ValueError('Check exposure settings')
    if not shutter or samples==1:
        return render(t)
    span=shutter/(360*fps)
    for i in range(samples):
        im=render(t+span*((i+.5)/samples-.5))
        acc=im if not i else Image.blend(acc,im,1/(i+1))
    return acc


# IDs are persistent. Do not renumber when adding presets.
PRESETS={
 'MD-01': ('Тайминг','Равномерно','Постоянная скорость от начала до конца.'),
 'MD-02': ('Тайминг','Разгон','Плавный старт с ускорением к концу.'),
 'MD-03': ('Тайминг','Торможение','Быстрый старт с мягкой остановкой.'),
 'MD-04': ('Тайминг','Easy Ease','Симметричный разгон и торможение.'),
 'MD-05': ('Тайминг','Кривая Безье','Короткая подготовка и длинное плавное замедление.'),
 'MD-06': ('Динамика','Пружина','Затухающие колебания вокруг точки назначения.'),
 'MD-07': ('Динамика','Отскок','Три отскока с постепенной потерей скорости.'),
 'MD-08': ('Динамика','Эластичность','Быстрый рывок и упругое возвращение.'),
 'MD-09': ('Динамика','Перелёт','Один выход за цель перед остановкой.'),
 'MD-10': ('Динамика','Упреждение','Движение назад перед основным рывком.'),
 'MD-11': ('Пластика','Инерция','Второй элемент догоняет первый с задержкой.'),
 'MD-12': ('Пластика','Сжатие и растяжение','Форма меняется при разгоне с сохранением площади.'),
 'MD-13': ('Пластика','Покачивание','Плавные отклонения с повторяемым случайным рисунком.'),
 'MD-14': ('Траектории','Движение по дуге','Объект следует за кривой, сохраняя наклон.'),
 'MD-15': ('Траектории','Автоповорот','Ориентация по касательной к траектории.'),
 'MD-16': ('Траектории','Связанные слои','Дочерний объект наследует движение и вращение группы.'),
 'MD-17': ('Пластика','Шлейф движения','Смешивание субкадров при быстром пролёте.'),
}
ARC=Path([(0,0),(180,-295),(300,295),(480,0)],True)


def pose(key,t,strength=1.):
    """Return x, y, radians, scale x/y, child dx/dy. Logical stage 880 x 340."""
    if key not in PRESETS or not isfinite(t) or not 0<=strength<=1:
        raise ValueError('Unknown effect, time or intensity')
    t=clamp(t)
    n=int(key[-2:])
    u=t
    y=angle=dx=dy=0.
    sx=sy=1.
    if n==2: u=cubic(t,.42,0,1,1)
    if n==3: u=cubic(t,0,0,.58,1)
    if n==4: u=cubic(t)
    if n==5: u=cubic(t,.76,.01,.12,1)
    if n==6: u=1+(damped(t,1.92,.41)-1)*(1-cubic((t-.70)/.30))
    if n==7: u=bounce(t)
    if n==8: u=elastic(t)
    if n==9: u=overshoot(t)
    if n==10: u=anticipate(t)
    if n>=11: u=cubic(t)
    if n==11:
        dx=-70+480*(follow(cubic,t,.21)-u)*strength
        dy=38
    if n==12:
        sx,sy=squash(1+strength*(.74*exp(-((t-.48)/.15)**2)-.26*exp(-((t-.8)/.068)**2))*sin(pi*t))
    if n==13:
        y=100*wiggle(t,8)*sin(pi*t)
        angle=wiggle(t,9,13)*sin(pi*t)
    if n in (14,15):
        x,y,angle=ARC.at(u)
        u=x/480
        if n==14: angle=0
    if n==16:
        angle=2*pi*u*strength
        child=Transform.local(angle=angle) @ Transform.local(0,-102)
        dx,dy=child.point(0,0)
    if n==17: u=cubic(t,.95,0,.05,1)
    base=t if n<11 else cubic(t)
    return 480*(base+(u-base)*strength)-240,y*strength,angle if n==16 else angle*strength,sx,sy,dx,dy
