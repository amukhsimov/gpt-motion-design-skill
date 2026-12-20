"""Render a catalog JSON or the full reel in 16:9 or 9:16."""
import argparse
import json
import re
import math
import subprocess
import tempfile
import wave
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from motion import PRESETS, clamp, exposure, pose, cubic, Transform
from fx import ping, swoosh
from cinema import EFFECTS, MASKS, cinema

DEFAULT={'id':'MD-06','duration':1.8,'strength':1,'color':'#c0f96d'}
BG='#15191e'
INK='#10151b'
FONT='DejaVuSans-Bold.ttf'


def settings(obj):
    fields={'id','duration','strength','color','scene','shape','mask','caption'}
    p={**DEFAULT,**{k:v for k,v in obj.items() if k in fields}}
    if p['id'] in EFFECTS:
        if p.get('scene','bay') not in ('bay','city') or p.get('shape','star') not in (*MASKS,'custom'):
            raise ValueError('Invalid scene or mask')
        if p.get('shape')=='custom':
            pixels=p.get('mask')
            if p['id']!='TR-05' or not isinstance(pixels,list) or len(pixels)!=14400 or not all(
                    type(value) is int and 0<=value<=255 for value in pixels):
                raise ValueError('Custom mask must have 160 x 90 grayscale values')
    elif p['id'] not in PRESETS or not re.fullmatch('#[0-9a-fA-F]{6}',p['color']):
        raise ValueError('Check preset ID and RGB hex color')
    if not .5<=p['duration']<=4 or not 0<=p['strength']<=1:
        raise ValueError('Duration 0.5–4 s, strength 0–1')
    return p


@lru_cache(None)
def font(size):
    return ImageFont.truetype(FONT,size)


@lru_cache(maxsize=40)
def stage(size,key,color):
    w,h=size
    k=w/880
    im=Image.new('RGB',size,BG)
    d=ImageDraw.Draw(im)
    for x in range(w//2%30,w,30):
        for y in range(h//2%30,h,30):
            d.ellipse((x-1,y-1,x+1,y+1),'#32373b')
    d.line((w*.227,h*.5,w*.773,h*.5),'#464d52',2)
    for x in (.227,.773):
        d.ellipse((w*x-7,h*.5-7,w*x+7,h*.5+7),outline='#859193',width=2)
    pad=round(.06*w)
    d.text((pad,pad),key+'    /    '+PRESETS[key][0].upper(),fill=color,font=font(round(19*k)))
    d.text((pad,pad+round(35*k)),PRESETS[key][1],fill='#f0f4f6',font=font(round(36*k)))
    d.text((pad,h-pad),'MOTION DESIGN    /    0.5',anchor='ls',fill='#98a5ac',font=font(round(16*k)))
    return im


def frame(size,p,t):
    key=p['id']
    u=clamp(t/p['duration'])
    x,y,a,sx,sy,dx,dy=pose(key,u,p['strength'])
    w,h=size
    k=w/880
    im=stage(size,key,p['color']).copy()
    d=ImageDraw.Draw(im)
    x,y=w/2+x*k,h/2+y*k
    if dx or dy:
        cx,cy=x+dx*k,y+dy*k
        d.line((x,y,cx,cy),'#d7dce1',2)
        r=16*k
        d.ellipse((cx-r,cy-r,cx+r,cy+r),fill='#ff9a76')
    s=round(86*k*2)
    tile=Image.new('RGBA',(s,s))
    pen=ImageDraw.Draw(tile)
    pen.rounded_rectangle((0,0,s-1,s-1),radius=.30*s,fill=p['color'])
    pen.line([(s*i,s*j) for i,j in [(.28,.5),(.72,.5),(.51,.29),(.72,.5),(.51,.71)]],
             fill=INK,width=round(s*.08),joint='curve')
    tile=tile.resize((round(s*sx/2),round(s*sy/2)),Image.Resampling.LANCZOS)
    tile=tile.rotate(-math.degrees(a),resample=Image.Resampling.BICUBIC,expand=True)
    im.paste(tile,(round(x-tile.width/2),round(y-tile.height/2)),tile)
    d.line((w*.59,h*.89,w*.94,h*.89),'#3e464a',4)
    if u:d.line((w*.59,h*.89,w*(.59+.35*u),h*.89),p['color'],4)
    return im


def clip(p,size,fps,t):
    if p['id'] in EFFECTS:
        im=cinema(p,size,fps,t)
        if p.get('caption') is True:
            d=ImageDraw.Draw(im,'RGBA')
            w,h=size
            name=p['id']+'    /    '+EFFECTS[p['id']]['title']
            f=font(round(min(w/37,h/29)))
            width=d.textlength(name,font=f)
            d.rounded_rectangle((24,h-77,width+66,h-23),radius=14,fill=(14,16,28,216))
            d.text((44,h-51),name,fill='#edffdf',font=f,anchor='lm')
        return im
    if p['id']=='MD-17' and p['strength'] and .29<t/p['duration']<.71:
        return exposure(lambda ts:frame(size,p,ts),t,fps,360*p['strength'],10)
    return frame(size,p,t)


def export(path,seq,size,fps,hold,renderer=clip,soundtrack=None,stereo_pcm=None):
    frames=[max(2,round((p['duration']+hold)*fps)) for p in seq]
    total=round(48000*sum(frames)/fps)
    if stereo_pcm is not None:
        if len(stereo_pcm)!=4*total:
            raise ValueError('Invalid stereo PCM length')
        channels,pcm=2,stereo_pcm
    else:
        audio=np.zeros(round(48000*sum(frames)/fps))
        offset=0
        for i,(p,n) in enumerate(zip(seq,frames)):
            swoosh(audio,offset+.12*p['duration'],.6*p['duration'],.06)
            ping(audio,offset+.78*p['duration'],[440,554,659,880][i%4],.09)
            offset+=n/fps
        if soundtrack is not None:
            audio.fill(0)
            soundtrack(audio)
        audio[-960:]*=np.linspace(1,0,960)
        channels,pcm=1,(audio.clip(-1,1)*32000).astype('<i2').tobytes()
    with tempfile.TemporaryDirectory() as root:
        wav=Path(root)/'track.wav'
        with wave.open(str(wav),'wb') as sound:
            sound.setparams((channels,2,48000,0,'NONE',''))
            sound.writeframes(pcm)
        cmd=['ffmpeg','-n','-loglevel','error','-f','rawvideo','-s','%dx%d'%size,
            '-pix_fmt','rgb24','-r',str(fps),'-i','-','-i',str(wav),'-c:v','libx264',
            '-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','faststart','-c:a','aac',
            *(['-b:a','320k'] if channels==2 else []),str(path)]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
            for p,n in zip(seq,frames):
                for i in range(n):
                    t=p["duration"] if i==n-1 and not hold else i/fps
                    proc.stdin.write(renderer(p,size,fps,t).tobytes())
        if proc.returncode:
            raise RuntimeError('FFmpeg failed')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file')
    g=parser.add_mutually_exclusive_group()
    g.add_argument('--preset')
    g.add_argument('--id',choices=[*PRESETS,*EFFECTS])
    g.add_argument('--reel',choices=['camera','transitions','both'])
    parser.add_argument('--scene',default='bay',choices=['bay','city'])
    parser.add_argument('--shape',default='star',choices=list(MASKS))
    parser.add_argument('--fps',type=int,choices=[24,25,30,50,60])
    parser.add_argument('--vertical',action='store_true')
    parser.add_argument('--font',default=FONT)
    args=parser.parse_args()
    FONT=args.font
    fps_override=args.fps
    args.fps=args.fps or 30
    if args.preset:
        payload=json.loads(Path(args.preset).read_text(encoding='utf8'))
        if isinstance(payload,dict) and payload.get('id')=='MDP':
            import render_project
            render_project.render(args.file,payload,fps_override,args.vertical)
            raise SystemExit(0)
        if isinstance(payload,dict) and payload.get('id')=='MIX':
            import render_mix
            render_mix.writer.FONT=args.font
            render_mix.render(args.file,args.fps,args.vertical,preset=payload)
            raise SystemExit(0)
        seq=[settings(payload)]
    elif args.id:
        seq=[settings({'id':args.id,'scene':args.scene,'shape':args.shape})]
    elif args.reel:
        keys=[k for k in EFFECTS if args.reel=='both' or k.startswith('CAM' if args.reel=='camera' else 'TR')]
        seq=[settings(dict(id=key,duration=2.,scene='bay' if i%2==0 else 'city',caption=True)) for i,key in enumerate(keys)]
    else:
        seq=[settings({'id':key,'duration':1.5,'color':['#bdff78','#7edcfe','#fbb68c','#cbacff'][i//5]})
             for i,key in enumerate(PRESETS)]
    export(args.file,seq,(720,1280) if args.vertical else (1280,720),args.fps,.3 if len(seq)>1 else 0)
