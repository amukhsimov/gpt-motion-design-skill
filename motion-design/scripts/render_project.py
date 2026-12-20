"""Export a Motion Design project offline to H.264/AAC MP4 or stereo WAV."""
import argparse
import base64
import io
import json
import os
from pathlib import Path
import shutil

from PIL import Image
from playwright.sync_api import sync_playwright
from render_mix import CATALOG
import render_motion as writer


def render(file, project, fps=None, vertical=False):
    project = dict(project)
    if fps:
        project['fps'] = fps
    if vertical:
        project['vertical'] = True
    with sync_playwright() as lib:
        exe = os.getenv('CHROMIUM') or shutil.which('chromium') or shutil.which('google-chrome')
        browser = lib.chromium.launch(executable_path=exe)
        page = browser.new_page(reduced_motion='reduce', offline=True)
        page.set_content(CATALOG.read_text(encoding='utf8'))
        page.wait_for_function('loaded')
        layout = page.evaluate("""p=>{
          window.reel=Project.validate(p);
          window.track=Sound.wav(Project.audio(reel));
          return {...Project.layout(reel),bytes:track.length,fps:reel.fps,vertical:reel.vertical}
        }""", project)
        block = 1024*1024
        wav = b''.join(base64.b64decode(page.evaluate(
            '([i,n])=>Sound.bytes64(track.subarray(i,i+n))', [i,block]))
            for i in range(0,layout['bytes'],block))
        if Path(file).suffix.lower() == '.wav':
            with open(file,'xb') as output:
                output.write(wav)
            return

        def frame(p, size, fps, t):
            index = min(layout['frames']-1,round(t*fps))
            data = page.evaluate("i=>Project.render(reel,i).toDataURL('image/png').split(',')[1]", index)
            return Image.open(io.BytesIO(base64.b64decode(data))).convert('RGB')

        size = (540,960) if layout['vertical'] else (960,540)
        writer.export(file,[{'duration':layout['duration']}],size,layout['fps'],0,
                      renderer=frame,stereo_pcm=wav[44:])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file')
    parser.add_argument('--preset',required=True)
    parser.add_argument('--fps',type=int,choices=[24,25,30,50,60])
    parser.add_argument('--vertical',action='store_true')
    args = parser.parse_args()
    render(args.file,json.loads(Path(args.preset).read_text(encoding='utf8')),args.fps,args.vertical)
