"""Offline checks of vector layers, rig attachment points and MIX editing."""
from pathlib import Path
import os
import json
import shutil
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]/'motion-design'/'references'
with sync_playwright() as lib, TemporaryDirectory() as tmp:
    browser=lib.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    page=browser.new_page(reduced_motion='reduce',offline=True,viewport={'width':1420,'height':960})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content((root/'catalog.html').read_text(encoding='utf8'))
    page.wait_for_function('loaded')
    page.click('#openCatalog')
    read=lambda:page.evaluate('preset()')
    page.locator('#tabs button').nth(9).click()
    page.select_option('#recipes','10')
    assert page.locator('#items canvas').count()==6
    assert page.evaluate('Assets.defs.length')==24
    assert page.evaluate('FX.recipe(12)')==json.loads((root/'ride.json').read_text())
    hashes=page.evaluate("""()=>{
     const result=[];
     for(const [w,h] of [[960,540],[540,960]]){
      const c=makeCanvas(w,h).getContext('2d',{willReadFrequently:true});
      const frame=(l,t)=>{
       c.clearRect(0,0,w,h);Assets.draw(c,l,t);
       const a=new Uint32Array(c.getImageData(0,0,w,h).data.buffer);
       let hash=0;
       for(let i=0;i<a.length;i++)hash=Math.imul(hash,31)+a[i]|0;
       return hash
      };
      for(const {id} of Assets.defs){
       const l=FX.layer(id);
       for(const action of Object.keys(Assets.modes(id))){
        l.action=action;
        const a=frame(l,0),b=frame(l,.48),d=frame(l,2.27);
        result.push([id,action,w,a,b,d,frame(l,.48)]);
        const pose=Assets.pose(l,.48,4,w,h);
        for(const key of Object.keys(Assets.sockets(id)))
         if(!pose.anchor(key).every(Number.isFinite))throw Error(id+key);
       }
      }
     }
     return result
    }""")
    assert len(hashes)==120
    for key,action,w,a,b,d,again in hashes:
        assert a and b and d and b==again,(key,action,w,a,b,d,again)
        assert (len({a,b,d})==1)==(action=='still'),(key,action,w,a,b,d)
    assert page.evaluate("""()=>{
      const p=FX.recipe(12),car=p.layers[1];
      for(const [w,h] of [[960,540],[540,960]]){
       for(const t of [0,1,2,3,4]){
        const pose=Assets.pose(car,t,p.duration,w,h);
        const [x,y]=pose.anchor('tip'),light=Assets.resolve(p,t,w,h)[2];
        const X=w===540?(light.x-cropLeft(p))*w/303.75:light.x;
        if(Math.abs(X-x)>.01||Math.abs(light.y*h/540-y)>.01)return false;
       }
      }
      car.enabled=false;
      if(Assets.resolve(p,2,960,540)[2].enabled)return false;
      const hero={...FX.layer('CH-01'),path:'arc',endX:800,angle:23,flip:true};
      const mid=Assets.pose(hero,2,4,960,540);
      if(mid.x!==640||mid.y>=270)return false;
      const bad=[{action:'bad'},{angle:400},{scale:-1},{path:'bad'},{delay:4},{flip:'yes'},{endY:541},{accent:'red'}];
      return bad.every(v=>{try{validateMix({...p,layers:[{...hero,...v}]});return false}catch{return true}})&&
        ['bad','CH-01'].every(id=>{try{validateMix({...p,layers:[hero,{...FX.layer('TX-07'),bind:{id,point:'oops'}}]});return false}catch{return true}})
    }""")
    page.click('#clear')
    page.locator('#tabs button').nth(8).click()
    assert page.locator('#items canvas').count()==18
    page.fill('#search','транспорт')
    assert page.locator('#items canvas').count()==3
    page.locator('#items button').first.click()
    page.check('#groundInput')
    page.select_option('#pathSelect','line')
    page.click('#view',position={'x':380,'y':172})
    assert read()['layers'][0]['ground'] and read()['layers'][0]['endX']!=750
    page.locator('#tabs button').nth(9).click()
    page.locator('#items button').nth(1).click()
    page.select_option('#actionSelect','wave')
    page.check('#flipInput')
    page.fill('#assetScale','73')
    page.fill('#assetAngle','15')
    page.click('#callout')
    assert read()['layers'][-1]['bind']==dict(id='CH-02',point='tip')
    page.select_option('#bindPoint','head')
    page.select_option('#aspect','tall')
    with page.expect_download() as download:
        page.click('#save')
    path=Path(tmp)/'assets.json'
    download.value.save_as(path)
    saved=json.loads(path.read_text())
    assert saved==read() and saved['layers'][1]['flip'] and saved['layers'][1]['scale']==.73
    page.click('#clear')
    page.set_input_files('#inputMix',path)
    page.wait_for_function('mix.layers.length===3')
    assert read()==saved
    page.get_by_title('Удалить · Исследователь',exact=True).click()
    assert 'bind' not in read()['layers'][-1]
    for width in (360,390,768,1024,1440):
        page.set_viewport_size({'width':width,'height':840})
        for i in range(10,16):
            page.select_option('#recipes',str(i))
            page.select_option('#aspect','tall' if i%2 else 'wide')
            assert page.evaluate('document.body.scrollWidth')==width,(width,i)
        if width<730:
            page.locator('#tabs button').nth(9).click()
            page.select_option('#mobile','5')
            assert read()['layers'][-1]['id']=='CH-06'
    assert not errors,errors
    browser.close()
print('Assets OK · 24 designs, 120 action/format checks, bindings, legacy layers, JSON and responsive controls')
