"""End-to-end scene editing, timeline, interchange, and browser MP4 verification."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from playwright.sync_api import sync_playwright

refs = Path(__file__).resolve().parents[1]/'motion-design'/'references'
with sync_playwright() as lib, tempfile.TemporaryDirectory() as tmp:
    exe = os.getenv('CHROMIUM') or shutil.which('chromium') or shutil.which('google-chrome')
    browser = lib.chromium.launch(executable_path=exe)
    page = browser.new_page(reduced_motion='reduce',viewport={'width':1440,'height':960})
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror',lambda e:errors.append(e))
    # Local route provides a secure context without a server or network request.
    page.route('**/*',lambda r:r.fulfill(content_type='text/html',body=(refs/'catalog.html').read_text()))
    page.goto('https://editor.test/')
    page.wait_for_function('loaded && document.getElementById("dHead")')
    js = page.evaluate
    click = page.click
    def value(name,v):
        page.fill('#d'+name,str(v))
        page.press('#d'+name,'Enter')
        page.locator('#d'+name).blur()
    def drag(sel,x,y=0):
        b = page.locator(sel).first.bounding_box()
        a,c = b['x']+b['width']/2,b['y']+(2 if 'data-side' in sel else b['height']/2)
        page.mouse.move(a,c)
        page.mouse.down()
        page.mouse.move(a+x,c+y,steps=3)
        page.mouse.up()
    original = json.loads((refs/'journey.json').read_text())
    assert js('Studio.project')==original
    assert js('Project.layout(Studio.project).frames')==332
    assert js('Project.audio(Studio.project).left.length')==664000
    assert js('''()=>{
      const p=Studio.project;
      for(const v of [false,true]){
        p.vertical=v;
        for(const tr of Project.cuts){
          p.scenes[0].transition.id=tr.id;
          const c=Project.render(p,86);
          if(c.width!==(v?540:960))return false
        }
      }
      for(const m of motion){
        const keys=[Project.key(0,0,0,1,0,1,m.id),Project.key(1,100,10)];
        for(const u of [0,.1,.5,.99,1]){
          const k=Project.transform(keys,u);
          if(![k.x,k.y,k.angle,k.scale,k.opacity].every(Number.isFinite))return false
        }
      }
      const k=[Project.key(0,0,0,1,0,1,'hold'),Project.key(1,20)];
      if(Project.transform(k,.99).x!==0||Project.transform(k,1).x!==20)return false;
      const m=FX.recipe(0),id=m.layers[0].id;
      m._tracks={[id]:{start:1,end:2}};
      const tr=Sound.track('SFX-01',{source:id,event:'start'});
      return Sound.starts(m,tr)[0]===1
    }''')
    value('X',80)
    keys = 'Studio.project.scenes[0].tracks["OB-01"].keys'
    assert js(keys+'[2].x')==80
    assert js(keys+'.length')==4
    drag('.dGem.dHot',40)
    assert js(keys+'[2].time')>2
    click('#dDrop')
    assert js(keys+'.length')==3
    click('#dUndo')
    assert js(keys+'.length')==4
    click('#dRedo')
    assert js(keys+'.length')==3
    drag('#dFrame',15,8)
    assert js(keys+'[2].y')>0
    drag('.dBlock.dOn [data-side=left]',30)
    assert js('Studio.project.scenes[0].tracks["OB-01"].start')>0
    drag('.dSound',25)
    assert js('Studio.project.scenes[0].mix.audio.tracks[0].offset')!=original['scenes'][0]['mix']['audio']['tracks'][0]['offset']
    click('#dCopy')
    click('#dUp')
    assert len(js('Studio.project.scenes'))==5
    click('#dDel')
    page.select_option('#dCut','none')
    assert js('Project.layout(Studio.project).frames')==350
    click('#editSound')
    click('#dBack')
    click('#editScene')
    js("addEffect('PT-09')")
    click('#dApply')
    assert js("Studio.project.scenes[0].mix.layers.at(-1).id")=='PT-09'
    page.select_option('#dRecipes','1')
    click('#dAdd')
    assert js('Studio.project.scenes[1].name')=='Золотой час'
    value('Length',2)
    page.select_option('#dSize','v')
    page.select_option('#dRate','60')
    assert js('document.querySelector("#dFrame").width')==540
    saved = js('Studio.project')
    with page.expect_download() as download:
        click('#dSave')
    path = Path(tmp)/'test.json'
    download.value.save_as(path)
    assert json.loads(path.read_text())==saved
    click('#dNew')
    click('#editScene')
    js("addEffect('OB-01')")
    click('#dApply')
    assert js('Studio.project.scenes[0].mix.layers[0].id')=='OB-01'
    page.set_input_files('#dFile',path)
    page.wait_for_function('Studio.project.scenes.length===5')
    assert js('Studio.project')==saved
    assert not js('Studio.open({...Studio.project,scenes:[]})')
    assert js('Studio.project')==saved
    assert js('p=>Studio.open(p)',json.loads((refs/'thunder.json').read_text()))
    assert js('Studio.project.scenes.length')==1
    click('#dPlay')
    page.wait_for_function('Studio.frame>=2')
    js('Studio.stop()')
    page.set_viewport_size({'width':390,'height':840})
    assert js('document.body.scrollWidth')<=390
    page.set_viewport_size({'width':1340,'height':900})
    js('''()=>{
      const t=Project.example();t.scenes=[Project.scene(FX.recipe(1)),Project.scene(FX.recipe(0))];
      for(const s of t.scenes)s.mix.duration=1;
      Studio.open(t)
    }''')
    if js("""async()=>!!window.VideoEncoder&&!!window.AudioEncoder&&
          (await VideoEncoder.isConfigSupported({codec:'avc1.42001f',width:960,height:540,bitrate:4200000,framerate:24})).supported&&
          (await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:160000})).supported"""):
        with page.expect_download(timeout=60000) as download:
            click('#dMovie')
        movie = Path(tmp)/'web.mp4'
        download.value.save_as(movie)
        subprocess.run(['ffmpeg','-v','error','-xerror','-i',movie,'-f','null','-'],check=True)
        v,a=json.loads(subprocess.check_output(['ffprobe','-v','error','-of','json','-show_streams',movie]))['streams']
        assert v['codec_name']=='h264' and int(v['nb_frames'])==36
        assert a['codec_name']=='opus' and a['channels']==2
        assert float(a['duration'])==float(v['duration'])==1.5
        print('MP4 OK · H.264/Opus')
    else:
        print('WebCodecs unavailable in this browser. Use render_project.py.')
    assert not errors,errors
    print('Project OK · 12 transitions, 17 curves, timeline, audio, composition, history, JSON, mobile')
