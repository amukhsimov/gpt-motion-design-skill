"""Build the two original, layered poster landscapes. Overscan: 240x135 per side."""
import math as m
import random
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageColor

OUT=Path(__file__).resolve().parents[1]/'motion-design/references/scenes'
S=2
W,H=1440*S,810*S
def rgb(col):
    return ImageColor.getrgb('#'+col)
def pt(x,y):
    return (round(S*(x+240)),round(S*(y+135)))
def poly(points,col):
    d.polygon([pt(*p) for p in points],rgb(col))
def box(x,y,X,Y,col):
    d.rectangle([pt(x,y),pt(X,Y)],rgb(col))
def line(points,col,width=1):
    d.line([pt(*p) for p in points],rgb(col),width=max(1,round(S*width)),joint='curve')
def dot(x,y,r,col):
    d.ellipse([pt(x-r,y-r),pt(x+r,y+r)],rgb(col))
def blank():
    global im,d
    im=Image.new('RGBA',(W,H))
    d=ImageDraw.Draw(im)
def save(n):
    # Keep the full overscan for panning and filter kernels.
    out=im.resize((1920,1080),Image.Resampling.LANCZOS)
    if n==0: out=out.convert('RGB')
    out.save(OUT/f'{scene}-{n}.png',optimize=True)
def tree(x,y,h,col):
    poly([(x,y-h),(x-h*.018,y),(x+h*.018,y)],col)
    for j in range(16):
        z=j/17
        a=y-h+h*.9*z
        for sign in (-1,1):
            b=x+sign*h*(.038+.15*z)*rand(.7,1.12)
            poly([(x,a),(b,a+h*.17),((x+b)/2,a+.14*h),(x,a+.18*h)],col)
def ridge(base,amp,seed,col):
    points=[]
    for x in range(-250,1220,4):
        y=base+amp*(.53*m.sin(x*.014+seed)+.3*m.cos(x*.027-seed)+.17*m.cos(x*.062+seed)+.08*m.sin(x*.133)+rand(-.05,.05))
        points.append((x,y))
    poly(points+[(1220,700),(-250,700)],col)
def sky():
    global im,d
    colors=['0d1538','422a71','cc5685','ff976d'] if night else ['394990','ea7275','ffb964','ffe59a']
    y,x=np.ogrid[-135:675:1/S,-240:1200:1/S]
    grad=np.stack([np.interp(y,[-90,114,270,345],[rgb(c)[i] for c in colors]) for i in range(3)],axis=-1)
    glow=np.exp(-((x-480)**2+(y-154)**2)/33500)
    a=grad+glow[:,:,None]*([35,52,73] if night else [30,37,17])
    im=Image.fromarray(np.uint8(np.clip(a,0,255))).convert('RGBA')
    d=ImageDraw.Draw(im)
    if night:
        for _ in range(840):
            x,y=rand(-240,1200),rand(-135,239)
            r=rand(.2,1.22)
            dot(x,y,r,'b7acf2')
            if r>1.2:
                line([(x-4,y),(x+4,y)],'fff6da')
                line([(x,y-5),(x,y+5)],'fff6da')
    for _ in range(40):
        x,y=rand(-240,1200),rand(20,280)
        if abs(x-480)<155:continue
        w=rand(42,222)
        c=choice(['624185','81478f','a65089'] if night else ['ffad83','ffd391','ef8f7a'])
        poly([(x-w*.5,y),(x-w*.28,y-3),(x-w*.25,y-6),(x+w*.18,y-7),(x+w*.23,y-4),(x+w*.37,y-4),(x+w*.4,y-2),(x+w*.5,y)],c)
        line([(x-w*.24,y+5),(x+w*.16,y+5)],c,.9)
    dot(480,155,59,'fff2cf' if not night else 'def9ff')
    if night:
        for x,y,r in [(455,177,8),(463,188,4),(512,145,10),(500,128,4)]:
            dot(x,y,r,'c0e6fa')
    else:
        for j in range(10):
            x=332+j*12
            y=140+19*m.cos(j*5.8)-4*j
            line([(x-6,y-3),(x,y),(x+4,y-4)],'7c405c',1.6)
    save(0)
def shore():
    blank()
    ridge(281,57,7,'8e5183' if night else 'd56860')
    ridge(314,41,5,'643d76' if night else 'ac505a')
    if night:
        for j,col in enumerate(['513568','2a2758']):
            x=-240
            while x<1200:
                w=rand(13,42)
                y=rand(158,298)+j*54+80*m.exp(-((x-480)/166)**2)
                box(x,min(y,370),x+w,372,col)
                if rand(0,1)>.5:
                    box(x+w*.4,y-8,x+w*.85,y,col)
                    line([(x+w*.55,y),(x+w*.55,y-24)],col)
                    dot(x+w*.55,y-24,1,'ff828f')
                for a in range(4,int(w)-1,6):
                    for b in range(int(y)+6,357,9):
                        if rand(0,1)<.38:box(x+a,b,x+a+2,b+3,choice(['fb9d8f','8e68d7','56cdea','ffdd96']))
                x+=w+rand(-4,5)
    else:
        for sign in (-1,1):
            pts=[]
            for i in range(0,760,3):
                x=480+sign*i
                y=380-110*i/760+rand(-2,2)-9*m.sin(i/39)
                pts.append((x,y))
                if i>156:tree(x,y+3,rand(5,16),'743b5d')
            poly(pts+[(x,450),(480,450)],'743b5d')
    # Bay, reflected skyline and broken glints
    cols=['4d4296','282d6d','181c47'] if night else ['ffa166','df605b','713963']
    for yy in range(358*S,676*S):
        f=yy/S
        shade=tuple(round(np.interp(f,[358,449,610],[rgb(c)[i] for c in cols])) for i in range(3))
        d.line((0,round((135+f)*S),W,round((135+f)*S)),shade)
    for _ in range(840):
        x,y=rand(-240,1200),rand(359,594)
        width=rand(2,36)*(y/490)
        line([(x,y),(x+width,y)],choice(['6954b0','3674bf','313266'] if night else ['ffd183','b75168','ed8064']),rand(.3,1.5))
    for xx in ([180,284,480,675,790,895] if night else [480]):
        for j in range(85):
            y=rand(358,551)
            x=xx+rand(-1,1)*(14+.23*(y-358))
            line([(x,y),(x+rand(2,33),y)],choice(['83dffa','c5b3fc'] if xx==480 and night else ['ffbc85','fff1ae']),rand(.5,2.3))
    save(1)
def landmark():
    blank()
    if not night:
        poly([(-240,211),(78,317),(164,315),(224,328),(270,360),(309,365),(329,395),(-240,417)],'452c52')
        for x in range(-27,155,6):tree(x,332,rand(37,112),'452c52')
        for j in range(9):
            x=226+j*12
            poly([(x,357+j*5),(x+25,347+j*6),(x+41,386+j*2),(x-10,392+j)],'653253')
        # Keeper's cottage and striped tower
        box(131,288,202,324,'ffd69f')
        poly([(121,290),(141,268),(202,268),(220,290)],'b6424d')
        for x in [139,156,173]:box(x,299,x+8,314,'683054')
        for j in range(5):
            y=199+j*26
            w=14+2*j
            poly([(205-w,y),(205+w,y),(207+w,y+26),(203-w,y+26)],'fff0ce' if j%2==0 else 'e7463e')
            poly([(205-w,y),(200,y),(199,y+26),(203-w,y+26)],'da8880' if j%2==0 else '9d3554')
            box(207,y+7,211,y+15,'4c2d55')
        box(184,193,226,202,'482449')
        box(192,167,218,193,'502347')
        box(195,171,215,190,'ffb93d')
        dot(205,180,7,'fffac2')
        poly([(186,168),(205,151),(224,168)],'96294b')
        line([(205,153),(205,138)],'472a4c',2)
        # sailing boat
        poly([(675,398),(750,398),(739,407),(687,407)],'4a2952')
        poly([(715,338),(715,394),(678,394)],'fff8d5')
        poly([(719,348),(745,394),(719,394)],'ffcb86')
    else:
        # red lattice tower
        for sign in [-1,1]:
            line([(752+sign*38,356),(752+sign*12,235),(752,87)],'f85d83',6)
            line([(752+sign*28,356),(752+sign*5,235),(752,87)],'ffbf8c',2)
        for j in range(13):
            y=161+j*15
            w=max(6,(y-167)/5)
            line([(752-w,y),(752+w,y),(752-w,y+14)],'f07d84',2)
        for y,w in [(178,12),(239,22)]:
            box(752-w,y-6,752+w,y+6,'342249')
            box(752-w,y,752+w,y+3,'ffe38f')
        dot(752,86,3,'ff8a9b')
        for x in (133,601,1069):
            box(x-5,240,x+5,407,'171d46')
            box(x-8,238,x+8,243,'ffc59c')
            pts=[]
            for a in range(-234,235,6):
                y=244+74*(1-(1-abs(a)/234)**2)
                pts.append((x+a,y))
                if a%18==0:line([(x+a,y),(x+a,334)],'242649',2)
            line(pts,'ffae9c',2)
        box(-240,330,1200,340,'21214c')
        for x in range(-240,1200,12):dot(x,329,1.7,'ffd498')
    save(2)
def foreground():
    blank()
    dark='0f1330' if night else '251d3e'
    if night:
        for x,h in [(-65,278),(15,206),(68,329),(825,400),(890,252),(933,192),(1017,333)]:
            box(x,h,x+83,675,dark)
            box(x+14,h-12,x+64,h,dark)
            for i in range(7):
                for j in range(24):
                    if rand(0,1)<.48:
                        a,b=x+i*10+7,h+12+j*16
                        box(a,b,a+4,b+8,choice(['ffa073','4750a8','27a4d0']))
        for x in [98,849]:
            line([(x,520),(x,383),(x+15,364),(x+46,364)],dark,6)
            box(x+32,363,x+55,368,'ffcb94')
        for y in [492,538]:box(-250,y,1210,y+9,dark)
        for x in range(-250,1210,98):box(x,495,x+6,680,dark)
        for i in range(3):
            line([(x,3+19*i+52*m.sin((x+100)/350)) for x in range(-250,1212,8)],dark,2)
    else:
        poly([(-250,390),(60,421),(290,510),(411,551),(655,525),(930,406),(1210,331),(1210,680),(-250,680)],dark)
        for j in range(70):
            x=rand(778,1200)
            tree(x,500,rand(100,268)*(x-719)/200,dark)
        for x in [-120,15,60,880,942,1028]:
            tree(x,562,rand(246,458),dark)
        for j in range(180):
            x=rand(-240,1200)
            y=555-abs(488-x)*.21
            if abs(x-480)<170:continue
            line([(x,y+60),(x-8,y)],dark,2)
            if rand(0,1)<.43:dot(x-8,y,rand(1,3),'ff9474')
    save(3)
if __name__=='__main__':
    OUT.mkdir(exist_ok=True,parents=True)
    for scene in ('bay','city'):
        night=scene=='city'
        rng=random.Random(2026)
        rand,choice=rng.uniform,rng.choice
        sky()
        shore()
        landmark()
        foreground()
