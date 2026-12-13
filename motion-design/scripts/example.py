"""Run with Python 3, Pillow, NumPy and ffmpeg. Writes a new MP4."""
import wave, subprocess, tempfile, sys
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np
from fx import phase, ease, project, sparks, pulse, swoosh, impact, bezier

HIT=2.0
ZOOM=1.65
COUNT=52
FPS=30
SIZE=(960,540)
def frame(t):
    u=phase(t,HIT,.8)
    z=1+(ZOOM-1)*ease(phase(t,HIT,.3))
    def pos(p):
        return project(p,(0,0),SIZE,z)
    im=Image.new('RGB',SIZE,'#0b122c')
    d=ImageDraw.Draw(im)
    def disk(p,r,color):
        x,y=p
        d.ellipse((x-r,y-r,x+r,y+r),fill=color)
    for x,y,r in np.random.default_rng(4).random((130,3)):
        disk(pos(((x-.5)*960,(y-.5)*540)),1.8*r,'#91b9e4')
    for r,col in [(178,'#172958'),(162,'#2455ab'),(153,'#46ddfe'),(147,'#2189d9'),(135,'#1562aa')]:
        disk(pos((-150,0)),r*z,col)
    for i in range(3):
        d.arc([*pos((-285,-135)),*pos((-15,135))],145+i*33+15*t,198+i*33+15*t,fill='#36d6bd',width=int(12*z))
    if t<HIT:
        v=phase(t,0,HIT)**1.65
        x=bezier(494,330,125,15,v)
        y=bezier(-220,-180,-56,0,v)
        for j in reversed(range(28)):
            disk(pos((x+j*4,y-j*1.85)),21-j*.72,(255,190-j*4,62))
        disk(pos((x,y)),17,'#a54130')
        disk(pos((x+4,y-5)),9,'#ed7742')
    else:
        for x,y,a in sparks((0,0),u,COUNT,180):
            disk(pos((x,y)),4*a*z,(255,198,95))
        for delay in [0,.11]:
            pulse(d,pos((0,0)),180*z,phase(t,HIT+delay,.63),'#ffe8ac',7)
        if u<.22:disk(pos((0,0)),85*(1-u/.22),'#fff6d8')
    return im

if __name__=='__main__':
    outfile=sys.argv[1] if len(sys.argv)>1 else 'impact-demo.mp4'
    audio=np.zeros(4*48000)
    swoosh(audio,HIT-.65,.75)
    impact(audio,HIT)
    with tempfile.TemporaryDirectory() as root:
        path=Path(root)/'mix.wav'
        with wave.open(str(path),'wb') as w:
            w.setparams((1,2,48000,0,'NONE',''))
            w.writeframes((audio.clip(-1,1)*32767).astype('<i2').tobytes())
        with subprocess.Popen(['ffmpeg','-n','-loglevel','error','-f','rawvideo','-s','960x540','-pix_fmt','rgb24','-r',str(FPS),'-i','-','-i',str(path),'-c:v','libx264','-pix_fmt','yuv420p','-movflags','faststart','-c:a','aac',outfile],stdin=subprocess.PIPE) as proc:
            for j in range(4*FPS):proc.stdin.write(frame(j/FPS).tobytes())
        sys.exit(proc.returncode)
