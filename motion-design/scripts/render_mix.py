"""Render offline Motion Design MIX compositions using the catalog's own Canvas engine."""
import argparse
import base64
import io
import json
import os
from pathlib import Path
import shutil

from PIL import Image, ImageDraw
import render_motion as writer

CATALOG = Path(__file__).resolve().parents[1] / 'references' / 'catalog.html'


def stereo(page,seq,fps):
    """Use the catalog PCM verbatim, padding only to the frame grid."""
    samples=frames=0
    pcm=bytearray()
    for p in seq:
        encoded=page.evaluate("p=>Sound.bytes64(Sound.wav(Sound.render(p)))",p)
        wav=base64.b64decode(encoded)
        frames+=max(2,round(p['duration']*fps))
        end=round(48000*frames/fps)
        size=4*(end-samples)
        pcm.extend(wav[44:44+size].ljust(size,b'\x00'))
        samples=end
    return bytes(pcm)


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
        elif reel == 'sound':
            seq=page.evaluate('audioScenes.map((r,i)=>FX.recipe(i+16))')
        elif reel == 'scenes':
            seq = page.evaluate('FX.recipes.slice(0,5).map((r,i)=>({...FX.recipe(i),caption:r[0]}))')
        elif reel == 'showcase':
            seq=page.evaluate('Assets.recipes.map((r,i)=>FX.recipe(i+10))')
        elif reel == 'stories':
            seq = page.evaluate('Graphics.recipes.map((r,i)=>FX.recipe(i+5))')
        else:
            keys = [effect] if effect else [key for key,d in defs.items() if (
                (reel=='assets' and d.get('kind')=='asset') or
                (reel=='graphics' and d.get('kind') in ('text','data')) or
                (reel=='effects' and not d.get('kind')))]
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

        pcm=stereo(page,seq,fps)
        for item in seq:
            item.pop('audio',None)  # Embedded recordings are not needed for drawing.

        def frame(p, size, fps, t):
            data = page.evaluate("""([p,t])=>{
              return mixFrame(p,t).toDataURL('image/png').split(',')[1]
            }""",[p,t])
            im = Image.open(io.BytesIO(base64.b64decode(data))).convert('RGB')
            if 'caption' in p:
                title = p['caption']
                label = p['layers'][0]['id'] if reel in ('effects','graphics','assets') else 'MIX  /  '+str(len(p['layers']))
                d = ImageDraw.Draw(im, 'RGBA')
                f = writer.font(18 if vertical else 21)
                tag = writer.font(13)
                w = d.textlength(label,font=tag)
                h = (size[1]-31 if reel in ('graphics','assets') else size[1]-44)
                d.rounded_rectangle((20,h-24,76+w+d.textlength(title,font=f),h+24),radius=12,fill=(13,17,27,226))
                d.text((36,h),label,font=tag,fill='#bdfb75',anchor='lm')
                d.text((58+w,h),title,font=f,fill='white',anchor='lm')
            return im

        size = (540,960) if vertical else (960,540)
        writer.export(file, seq, size, fps, 0, renderer=frame, stereo_pcm=pcm)
        browser.close()


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('file')
    group=ap.add_mutually_exclusive_group(required=True)
    group.add_argument('--id')
    group.add_argument('--preset',type=Path)
    group.add_argument('--reel',choices=['scenes','effects','graphics','stories','assets','showcase','sound'])
    ap.add_argument('--scene',choices=['city','bay','studio'])
    ap.add_argument('--fps',choices=[24,25,30,50,60],type=int,default=30)
    ap.add_argument('--vertical',action='store_true')
    args=ap.parse_args()
    payload=json.loads(args.preset.read_text(encoding='utf8')) if args.preset else None
    if args.preset and not isinstance(payload,dict):
        ap.error('Expected a MIX object')
    render(args.file,args.fps,args.vertical,payload,args.id,args.reel,args.scene)
