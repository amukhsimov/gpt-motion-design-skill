"""Animated statistics card. All numbers are illustrative."""
import argparse
from PIL import Image,ImageDraw
from motion import Transform, cubic, pose
from fx import phase, ping, swoosh
import render_motion as video

DURATION=5
LOCK=3.5
VALUES=(12,17,14,27,24,30,36)
TOTAL=sum(VALUES)
LIME='#bdfb75'


def heights(t):
    return [cubic(phase(t,1+.24*i,LOCK-1-.24*6))*value for i,value in enumerate(VALUES)]


def count(t):
    return round(sum(heights(t)))


def sound(track):
    swoosh(track,0,.7,.22)
    for i in range(7):
        ping(track,1.13+.24*i,330*2**(i/12),.038)
    ping(track,LOCK,880,.13)
    ping(track,LOCK+.075,1320,.06)


def render(p,size,fps,t):
    w,h=size
    ratio=min(w/830,h/720)
    im=Image.new('RGB',size,'#14161d')
    d=ImageDraw.Draw(im)
    def label(x,y,s,pt,color,anchor='lm'):
        d.text((x,y),s,font=video.font(round(pt*ratio)),fill=color,anchor=anchor)
    progress=phase(t,0,2.35)
    # Camera follows a fraction of the moving group. Text and bars inherit translation.
    movement=(pose('MD-06',progress)[0]-240)*1.18
    camera=.23*movement
    z=ratio*(.95+.05*cubic(phase(t,.35,3.15)))
    for i in range(-18,19):
        x=w/2+z*(i*50-camera)
        d.line((x,0,x,h),'#232630',1)
        y=h/2+z*i*50
        d.line((0,y,w,y),'#232630',1)
    group=Transform.local(w/2+z*(movement-camera),h/2,sx=z,sy=z)
    xy=group.point
    def box(x,y,r,b,radius,color):
        d.rounded_rectangle((*xy(x,y),*xy(r,b)),radius=radius*z,fill=color)
    box(-330,-212,330,224,37,'#0d0e13')
    box(-330,-224,330,212,37,'#f5f5ed')
    def cardtext(x,y,text,sz,col,anchor='lm'):
        d.text(xy(x,y),text,font=video.font(round(sz*z)),anchor=anchor,fill=col)
    cardtext(-280,-167,'ЗАКАЗЫ ЗА НЕДЕЛЮ',20,'#545567')
    cardtext(-284,-82,str(count(t)),99,'#222333')
    box(121,-183,279,-134,22,'#e2e1da' if t<LOCK else LIME)
    cardtext(200,-159,'ИТОГО' if t>=LOCK else 'ПОДСЧЁТ',18,'#272737','mm')
    for i,(value,name) in enumerate(zip(heights(t),('Пн','Вт','Ср','Чт','Пт','Сб','Вс'))):
        x=-246+82*i
        v=value
        box(x-32,-13,x+32,131,13,'#e5e5dd')
        if v>.4:
            box(x-32,131-v*4,x+32,131,min(13,v*2),'#7558ef' if i<6 else '#212331')
        cardtext(x,163,name,18,'#565660','mm')
    label(w/2,h/2-ratio*290,'MD-06     /     ПРУЖИНА',18,LIME,'mm')
    label(w/2,h/2+ratio*286,'Демонстрационные данные',17,'#b0b4bd','mm')
    return im


if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('out')
    a.add_argument('--vertical',action='store_true')
    a.add_argument('--fps',type=int,choices=[30,60],default=30)
    a.add_argument('--font',default=video.FONT)
    args=a.parse_args()
    video.FONT=args.font
    video.export(args.out,[{'duration':DURATION}],(720,1280) if args.vertical else (1280,720),
                 args.fps,0,render,sound)
