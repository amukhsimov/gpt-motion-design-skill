"""Run python scripts/showcase.py new.mp4 [path-to-cyrillic-bold.ttf]."""
import math,sys
from pathlib import Path
import wave, tempfile, subprocess
from functools import lru_cache
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from layers import bars,iris,toggle,glow,rain,molecule,reveal_words,circle
from fx import ease,phase,ping,swoosh,impact,pulse

SIZE=(960,540)
FPS=30
PALETTE=['#161638','#f4efde','#142f3b','#0b1027','#38205d']
NAMES=['Типографика','Диаграммы','Молекулы','Дождь и свечение','Интерфейсы']
MINT='#96f7cb'
FONT='DejaVuSans-Bold.ttf'

@lru_cache(None)
def font(n): return ImageFont.truetype(FONT,n)

def scene(i,t):
    im=Image.new('RGB',SIZE,PALETTE[i])
    d=ImageDraw.Draw(im)
    fg='#19152e' if i==1 else '#faf5ea'
    def text(x,y,s,n,c=fg,anchor='mm'):
        d.text((x,y),s,font=font(n),fill=c,anchor=anchor)
    if i==0:
        for j in range(8):
            r=105+j*28+12*math.sin(t*2+j*.32)
            d.ellipse((480-r,260-r,480+r,260+r),outline='#403572',width=2)
        reveal_words(im,(480,212),'Слово за словом',font(76),t-.13,fg,gap=.22,rise=48)
        reveal_words(im,(480,315),'В ритме кадра',font(76),t-.76,MINT,gap=.18,rise=48)
    elif i==1:
        text(50,134,'Заказы по кварталам',34,fg,'lm')
        text(50,492,'Демонстрационные данные',16,fg,'lm')
        values=[36,54,48,80]
        for v in [0,40,80]:
            y=413-v*2.35
            d.line((120,y,870,y),'#c7c0b8',2)
            text(85,y,str(v),18)
        pts=bars(d,(120,178,750,235),values,t-.22,100,['#7048e6']*3+['#f46e43'],gap=.17)
        for j,(x,y) in enumerate(pts):
            text(x,442,['I','II','III','IV'][j],20)
            if y<412:text(x,y-24,str(round((413-y)/2.35)),25)
    elif i==2:
        a=ease(phase(t,.25,1.06))
        x,y=474,276+7*math.sin(3*t)
        atoms=[(x,y,74,'#ff765f')]
        for sign in [-1,1]:
            theta=math.radians(52.25)
            r=179+115*(1-a)
            atoms.append((x+sign*r*math.sin(theta),y+r*math.cos(theta),44,'#75dafa'))
        molecule(d,atoms,[(0,1),(0,2)] if a>.75 else [],round(16*a))
        for j,(xx,yy,*_) in enumerate(atoms):
            text(xx,yy,'H' if j else 'O',32 if j else 50,'#15243a')
        text(474,125,'Вода',42)
        if t>1.4:
            d.arc((x-116,y-116,x+116,y+116),37.75,142.25,fill=MINT,width=3)
            text(x,y+155,'104,5°',24,MINT)
    elif i==3:
        rain(d,SIZE,t,count=175,speed=420,color='#263158')
        layer=Image.new('RGB',SIZE)
        pen=ImageDraw.Draw(layer)
        for j in range(3):
            r=112-j*23
            pen.arc((480-r,280-r,480+r,280+r),-170+20*math.sin(t+j),-165+20*math.sin(t+j)+340*ease(phase(t,.16+j*.12,1.24)),fill=['#56dafa','#9574ff','#ff77ce'][j],width=10)
        im=glow(im,layer,16,1.6)
        rain(ImageDraw.Draw(im),SIZE,t,count=25,seed=17,speed=710,color='#6672a0')
    else:
        u=phase(t,.8,.42)
        d.rounded_rectangle((117,180,843,360),radius=42,fill='#f6f2ff')
        text(167,247,'Уведомления',41,'#29164c','lm')
        text(169,304,'Включены' if u>.5 else 'Выключены',23,'#68587f','lm')
        point=toggle(d,(681,270),100,u,on='#71e9b5',off='#c9bfdd')
        pulse(d,point,89,phase(t,1.2,.6),'#28b990',6)
    d=ImageDraw.Draw(im)
    text(50,54,'0'+str(i+1)+'   /   '+NAMES[i],24,fg,'lm')
    text(910,54,'MOTION DESIGN     0.3',16,fg,'rm')
    for j in range(5):
        d.line((50+174*j,86,210+174*j,86),fg if j==i else ('#c7c0b8' if i==1 else '#5d5982'),4)
    return im

def render(t):
    i=int(t/3)
    s=t-i*3
    im=scene(i,s)
    if i and s<.4: im=iris(scene(i-1,3+s),im,s/.4)
    return im

if __name__=='__main__':
    if len(sys.argv)>2:FONT=sys.argv[2]
    render(0)
    track=np.zeros(15*48000)
    for i in range(1,5):swoosh(track,3*i-.06,.48)
    for j,t in enumerate([.24,.46,.68,.84,1.02,1.2,4.02,4.19,4.36,4.53,7.32,9.5,9.8,10.1,13.1]):
        ping(track,t,[440,554,659,880][j%4],.07)
    impact(track,7.31,.17)
    with tempfile.TemporaryDirectory() as root:
        path=Path(root)/'mix.wav'
        with wave.open(str(path),'wb') as w:
            w.setparams((1,2,48000,0,'NONE',''))
            w.writeframes((track.clip(-1,1)*32767).astype('<i2').tobytes())
        cmd=['ffmpeg','-n','-loglevel','error','-f','rawvideo','-s','960x540','-pix_fmt','rgb24','-r',str(FPS),'-i','-','-i',str(path),'-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-movflags','faststart','-c:a','aac',sys.argv[1]]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
            for j in range(15*FPS):proc.stdin.write(render(j/FPS).tobytes())
        sys.exit(proc.returncode)
