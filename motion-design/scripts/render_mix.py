"""Render offline Motion Design MIX compositions using the catalog's own Canvas engine."""
import argparse
import base64
import io
import json
import os
from pathlib import Path
import shutil

import numpy as np
from PIL import Image, ImageDraw
from fx import impact, ping, swoosh
import render_motion as writer

CATALOG = Path(__file__).resolve().parents[1] / 'references' / 'catalog.html'


def sound(track, sequence, fps):
    sr, start = 48000, 0
    rng = np.random.default_rng(542)
    for i, p in enumerate(sequence):
        n = round(p['duration'] * fps)
        a = track[round(start*sr/fps):round((start+n)*sr/fps)]
        start += n
        seconds = len(a)/sr
        t = np.arange(len(a))/sr
        swoosh(a, 0, min(seconds, .72), .048)
        ping(a, .06, [329.63, 440, 493.88, 659.25, 554.37][i%5], .07)
        for l in p['layers']:
            if not l['enabled'] or not l['strength']:
                continue
            key, v, k = l['id'], l['strength'], l['speed']
            if key.startswith(('TX-', 'DG-')):
                if 'cues' in l:
                    count=len(l['text'].split())
                    offsets=l['cues'] or [i*2.45/count/k for i in range(count)]
                elif key=='TX-03':
                    count=len(l['text'])
                    offsets=[2.1*(i+1)/count/k for i in range(count)]
                elif key in ('DG-07','DG-08','DG-01','DG-09'):
                    count=len(l['rows'])
                    offsets=[(.19+1.98*i/(count-1))/k for i in range(count)]
                elif key in ('DG-02','DG-03','DG-06'):
                    count=len(l['rows'])
                    offsets=[(.22+1.28*i/count)/k for i in range(count)]
                else:
                    offsets=[.08/k, (2.35 if key=='TX-08' else .89)/k]
                for j, offset in enumerate(offsets):
                    at=l['delay']+offset
                    if at>=seconds:
                        continue
                    pitch=[440,554.37,659.25,739.99,880,987.77][j%6]
                    ping(a,at,pitch,.018*v if key=='TX-03' else .06*v)
                    swoosh(a,at,.09,.024*v)
            if key in ('ENV-01','ENV-05','ENV-06','ENV-08'):
                noise = rng.standard_normal(len(a))
                size = {'ENV-01':4,'ENV-05':11,'ENV-06':96,'ENV-08':47}[key]
                a += np.convolve(noise,np.ones(size)/np.sqrt(size),'same')*v*.029*(.7+.3*np.cos(t*4*k))
                if key=='ENV-05':
                    for x in rng.uniform(0, seconds, int(seconds*14)):
                        ping(a,x,rng.uniform(700,2300),.015*v)
            if key in ('ENV-09','PT-02'):
                delay, step = (.90, 2.9) if key=='ENV-09' else (0, 2.1)
                for x in np.arange(delay/k,seconds,step/k):
                    impact(a,x,.34*v)
                    swoosh(a,x,.83,.17*v)
            if key=='PT-06':
                a += .045*v*np.sin(t*753*k)*(1+.29*np.sin(83*t)) + .011*v*rng.standard_normal(len(a))
            if key in ('PT-09','PT-03','PT-05','ENV-02'):
                for x in np.arange(.34,seconds,.48/k):
                    ping(a,x,rng.choice([660,880,990,1320]),.03*v)
        a *= np.clip(np.minimum(t,seconds-t)/.045,0,1)


def render(file, fps=30, vertical=False, preset=None, effect=None, reel=None, scene=None):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as lib:
        exe = os.getenv('CHROMIUM') or shutil.which('chromium') or shutil.which('google-chrome')
        browser = lib.chromium.launch(executable_path=exe)
        page = browser.new_page(reduced_motion='reduce', offline=True)
        page.set_content(CATALOG.read_text(encoding='utf8'))
        page.wait_for_function('loaded')
        defs = {d['id']: d for d in page.evaluate('FX.defs')}
        if preset is not None:
            seq = [page.evaluate('p=>validateMix(p)',preset)]
        elif reel == 'scenes':
            seq = page.evaluate('FX.recipes.slice(0,5).map((r,i)=>({...FX.recipe(i),caption:r[0]}))')
        elif reel == 'stories':
            seq = page.evaluate('Graphics.recipes.map((r,i)=>FX.recipe(i+5))')
        else:
            keys = [effect] if effect else [key for key,d in defs.items() if bool(d.get('kind'))==(reel=='graphics')]
            seq = []
            for key in keys:
                if key not in defs:
                    raise ValueError(f'Unknown effect {key}')
                p = page.evaluate('id=>({...FX.recipe(3),layers:[FX.layer(id)]})', key)
                p['scene'] = scene or ('studio' if defs[key].get('kind') else 'city')
                if reel:
                    p.update(duration=3 if reel=='graphics' else 2, caption=defs[key]['title'])
                    if key=='TX-07':
                        p['scene']='bay'
                    if key=='TX-06':
                        p['layers'][0]['y']=320
                    if key=='TX-09':
                        p['layers'][0]['y']=300
                    if key in ('LT-03','LT-04','LT-05','PT-08','ENV-06','ENV-07'):
                        p['scene']='bay'
                seq.append(p)

        vertical = vertical or bool(seq[0].get('vertical'))
        for item in seq:
            item['vertical']=vertical

        def frame(p, size, fps, t):
            data = page.evaluate("""([p,t])=>{
              return mixFrame(p,t).toDataURL('image/png').split(',')[1]
            }""",[p,t])
            im = Image.open(io.BytesIO(base64.b64decode(data))).convert('RGB')
            if 'caption' in p:
                title = p['caption']
                label = p['layers'][0]['id'] if reel in ('effects','graphics') else 'MIX  /  '+str(len(p['layers']))
                d = ImageDraw.Draw(im, 'RGBA')
                f = writer.font(18 if vertical else 21)
                tag = writer.font(13)
                w = d.textlength(label,font=tag)
                h = (size[1]-31 if reel=='graphics' else size[1]-44)
                d.rounded_rectangle((20,h-24,76+w+d.textlength(title,font=f),h+24),radius=12,fill=(13,17,27,226))
                d.text((36,h),label,font=tag,fill='#bdfb75',anchor='lm')
                d.text((58+w,h),title,font=f,fill='white',anchor='lm')
            return im

        size = (540,960) if vertical else (960,540)
        writer.export(file, seq, size, fps, 0, renderer=frame, soundtrack=lambda a:sound(a,seq,fps))
        browser.close()


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('file')
    group=ap.add_mutually_exclusive_group(required=True)
    group.add_argument('--id')
    group.add_argument('--preset',type=Path)
    group.add_argument('--reel',choices=['scenes','effects','graphics','stories'])
    ap.add_argument('--scene',choices=['city','bay','studio'])
    ap.add_argument('--fps',choices=[24,25,30,50,60],type=int,default=30)
    ap.add_argument('--vertical',action='store_true')
    args=ap.parse_args()
    payload=json.loads(args.preset.read_text(encoding='utf8')) if args.preset else None
    if args.preset and not isinstance(payload,dict):
        ap.error('Expected a MIX object')
    render(args.file,args.fps,args.vertical,payload,args.id,args.reel,args.scene)
