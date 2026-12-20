"""Offline tests of the PCM engine, Web Audio player, time bindings and file portability."""
import base64
import json
import os
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
import wave
import numpy as np
from playwright.sync_api import sync_playwright

refs=Path(__file__).resolve().parents[1]/'motion-design'/'references'
with sync_playwright() as lib, TemporaryDirectory() as tmp:
    b=lib.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    page=b.new_page(reduced_motion='reduce',offline=True,viewport={'width':1440,'height':950})
    page.set_default_timeout(9000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content((refs/'catalog.html').read_text(encoding='utf8'))
    page.wait_for_function('loaded')
    page.click('#openCatalog')
    read=lambda:page.evaluate('preset()')
    assert read()==json.loads((refs/'thunder.json').read_text())
    assert page.locator('.sfxPlay').count()==30
    signals=page.evaluate("""()=>Sound.defs.map(d=>{
        const pcm=Sound.sample(d);let peak=0,power=0,hash=0;
        for(const x of pcm){peak=Math.max(peak,Math.abs(x));power+=x*x;hash=Math.imul(31,hash)+Math.round(x*32767)|0}
        return [pcm.length===Math.round(d.duration*48000),peak,power/pcm.length,hash]
    })""")
    assert all(ok and .8<peak<.9 and power>1e-6 for ok,peak,power,h in signals)
    assert len({row[-1] for row in signals})==30
    assert page.evaluate("""()=>{
     const p=FX.recipe(17),t=p.audio.tracks[0],l=p.layers.at(-1);
     if(Sound.starts(p,t).join()!=='0.22,1.3,2.52')return false;
     l.delay=.5;
     if(Math.abs(Sound.starts(p,t)[1]-1.8)>1e-6)return false;
     l.enabled=false;
     if(Sound.starts(p,t).length)return false;
     const storm=FX.recipe(16);storm.layers[0].speed=2;
     return Math.abs(Sound.starts(storm,storm.audio.tracks[2])[0]-(.8265/2+.09))<1e-6
    }""")
    assert page.evaluate("""()=>{
     const p=FX.recipe(16),a=p.audio=Sound.fresh();
     const x=Sound.track('SFX-11',{offset:.38,pan:-1}),y=Sound.track('SFX-02',{offset:.38,pan:1});
     a.tracks.push(x,y);
     const audio=()=>Sound.render(p),at=audio(),i=Math.round(.38*48000);
     if(at.left.slice(0,i).some(Boolean)||at.right.slice(0,i).some(Boolean)||!at.right[i+10]||!at.left[i+10])return false;
     x.mute=true;if(audio().left.some(Boolean))return false;
     x.mute=false;x.solo=true;if(audio().right.some(v=>Math.abs(v)>1e-6))return false;
     x.solo=false;x.volume=6;a.tracks=Array(24).fill(x);
     if(audio().peak>.892||!audio().limited)return false;
     a.tracks=[];return audio().peak===0
    }""")
    assert page.evaluate("""()=>{
     const p=FX.recipe(16);
     return [{sound:'oops'},{offset:Infinity},{source:'TX-01'},{event:'x'},{pan:2},{pitch:18},{length:-1},{mute:1}].every(v=>{
      try{validateMix({...p,audio:{...p.audio,tracks:[{...p.audio.tracks[0],...v}]}});return false}catch{return true}
     })
    }""")
    page.fill('#search','дождь')
    page.locator('.sfxPlay').click()
    assert page.locator('.sfxPlay').get_attribute('aria-pressed')=='true'
    page.locator('.sfxPlay').click()
    page.click('#play')
    page.wait_for_function('audioUI.seconds()>.04')
    page.click('#play')
    assert page.evaluate('!active&&audioUI.seconds()===null')
    page.fill('#seek','250')
    page.click('#clearAudio')
    page.locator('.addClip').click()
    assert read()['audio']['tracks'][0]['offset']==1
    page.click('#duplicate')
    page.select_option('#sourceAudio','ENV-09')
    page.select_option('#eventAudio','marks')
    page.fill('#snd-pan','-0.6')
    page.fill('#snd-pitch','-3')
    page.fill('#snd-volume','-12')
    page.fill('#snd-fadeIn','0.18')
    page.check('#repeatAudio')
    box=page.locator('.lane').last.bounding_box()
    x,y=box['x']+box['width']*.3,box['y']+15
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+box['width']*.1,y,steps=4);page.mouse.up()
    page.wait_for_function('mix.audio.tracks[1].offset>.3')
    tr=read()['audio']['tracks'][1]
    assert abs(tr['offset']-.4)<.02 and tr['pitch']==-3 and tr['pan']==-.6 and tr['loop']
    page.locator('.audioName').first.locator('button').nth(1).click()
    assert read()['audio']['tracks'][0]['mute']
    page.click('#dropTrack')
    audiofile=Path(tmp)/'tone.wav'
    with wave.open(str(audiofile),'wb') as f:
        f.setparams((1,2,24000,0,'NONE',''))
        f.writeframes((14000*np.sin(np.arange(12000)*.102)).astype('<i2').tobytes())
    page.set_input_files('#soundFile',audiofile)
    page.wait_for_function('mix.audio.files.length===1')
    imported=read()['audio']['files'][0]
    assert len(base64.b64decode(imported['pcm']))==48000
    assert imported['duration']==.5
    def save(selector,name):
        with page.expect_download() as ev:page.click(selector)
        path=Path(tmp)/name
        ev.value.save_as(path)
        return path
    project=save('#save','test.json')
    saved=read()
    assert json.loads(project.read_text())==saved
    stereo=save('#saveAudio','mix.wav')
    with wave.open(str(stereo)) as f:
        assert (f.getnframes(),f.getnchannels(),f.getframerate())==(192000,2,48000)
        assert max(np.abs(np.frombuffer(f.readframes(192000),dtype='<i2')))>1000
    page.select_option('#recipes','17')
    page.set_input_files('#inputMix',project)
    page.wait_for_function('mix.audio?.files.length===1')
    assert read()==saved
    assert save('#saveAudio','restored.wav').read_bytes()==stereo.read_bytes()
    for w in [360,390,768,1024,1440]:
        page.set_viewport_size({'width':w,'height':900})
        assert page.evaluate('document.body.scrollWidth')==w
    assert not errors,errors
    b.close()
print('Sound OK · 30 sources, stereo, timing, mute, solo, limiting, drag, import, WAV and JSON')
