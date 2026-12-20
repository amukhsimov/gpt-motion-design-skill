"""Export the built-in WAV library to ZIP or the stereo mix of a MIX or MDP file to WAV."""
import argparse
import base64
import json
from pathlib import Path
import os
import shutil
import zipfile

from playwright.sync_api import sync_playwright
from render_mix import CATALOG


def export(output,preset=None):
    if preset:
        data=json.loads(preset.read_text(encoding='utf8'))
        if data.get('id')=='MDP':
            from render_project import render
            return render(output,data)
    with sync_playwright() as lib:
        exe=os.getenv('CHROMIUM') or shutil.which('chromium') or shutil.which('google-chrome')
        browser=lib.chromium.launch(executable_path=exe)
        page=browser.new_page(reduced_motion='reduce',offline=True)
        page.set_content(CATALOG.read_text(encoding='utf8'))
        page.wait_for_function('loaded')
        if preset:
            result=page.evaluate('p=>Sound.bytes64(Sound.wav(Sound.render(validateMix(p))))',data)
            with output.open('xb') as f:
                f.write(base64.b64decode(result))
        else:
            with zipfile.ZipFile(output,'x',compression=zipfile.ZIP_DEFLATED) as z:
                entries=page.evaluate('Sound.defs')
                for entry in entries:
                    result=page.evaluate("""id=>{
                     const data=Sound.sample(Sound.bank.get(id));
                     return Sound.bytes64(Sound.wav({left:data,right:data}))
                    }""",entry['id'])
                    name=entry['group']+'/'+entry['id']+' '+entry['title']+'.wav'
                    z.writestr(name,base64.b64decode(result))
                z.writestr('catalog.json',json.dumps(entries,indent=2,ensure_ascii=False))
        browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output',type=Path)
    parser.add_argument('--preset',type=Path)
    args=parser.parse_args()
    if args.output.suffix.lower()!=('.wav' if args.preset else '.zip'):
        parser.error('Use .wav with --preset or .zip for the full library')
    export(args.output,args.preset)
