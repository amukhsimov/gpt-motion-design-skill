"""Regression tests for text, data, portrait layout and the 0.6 exchange format."""
import json
import os
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]/'motion-design'/'references'
with sync_playwright() as lib, TemporaryDirectory() as tmp:
    b=lib.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    page=b.new_page(reduced_motion='reduce',offline=True,viewport={'width':1440,'height':960})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content((root/'catalog.html').read_text(encoding='utf8'))
    page.wait_for_function('loaded')
    page.click('#openCatalog')
    page.locator('#tabs button').nth(7).click()
    page.select_option('#recipes','5')
    assert page.evaluate('preset()')==json.loads((root/'orders.json').read_text())
    assert page.evaluate('motion.length+films.length+FX.defs.length')==108
    assert page.evaluate('Graphics.domain([-8,17])')==[-8,17]
    assert page.evaluate('Graphics.domain([0,0])')==[0,1]
    assert page.evaluate('Graphics.domain([-9,-20])')==[-20,0]
    # Render to a transparent canvas to isolate individual overlays from moving scenery.
    results=page.evaluate("""()=>{
     const results=[];
     for(const [w,h] of [[960,540],[540,960]]){
      const c=makeCanvas(w,h).getContext('2d',{willReadFrequently:true});
      function frame(l,t){
       c.clearRect(0,0,w,h);
       Graphics.draw(c,l,t);
       const d=c.getImageData(0,0,w,h).data;
       let hash=0;
       for(let i=0;i<d.length;i+=4)hash=Math.imul(hash,31)+d[i+3]+d[i]*17|0;
       return hash
      }
      for(const d of Graphics.defs){
       const l={...FX.layer(d.id),delay:.1};
       const before=frame(l,0),mid=frame(l,.52),end=frame(l,3.7);
       results.push([d.id,w,before,mid,end,frame(l,.52)])
      }
     }
     return results
    }""")
    assert len(results)==36
    for key,w,before,mid,end,again in results:
        assert not before and mid and end and mid!=end and mid==again,(key,w,before,mid,end,again)
    assert page.evaluate("""()=>{
      const invalid=[['DG-04',{rows:[['a',0],['b',0]]}],['DG-05',{rows:[['a',1],['b',-1]]}],
       ['DG-01',{rows:[['a',Infinity],['b',0]]}],['DG-02',{rows:[['a',null],['b',0]]}],
       ['DG-06',{rows:[]}],['TX-02',{cues:[0,1,1]}],['TX-09',{cues:[0,1,2,4]}],
       ['TX-03',{delay:4}],['TX-08',{value:NaN}],['DG-07',{rows:[['a',''],['b','c']]}]];
      return invalid.every(([id,a])=>{
        try{validateMix({...FX.recipe(5),layers:[{...FX.layer(id),...a}]});return false}catch{return true}
      })
    }""")
    page.fill('#titleInput','Итоги квартала')
    page.fill('#unitInput','млн ₽')
    page.fill('#dataInput','А | -1,25\nБ | 0\nВ | 13.5')
    page.select_option('#aspect','tall')
    assert page.evaluate('mixFrame(mix,1).height')==960
    page.fill('#zoomInput','84')
    page.fill('#delayInput','0.35')
    page.click('#solo')
    assert page.evaluate('previewMix().layers.length===1&&mix.layers.length===2')
    with page.expect_download() as download:
        page.click('#save')
    file=Path(tmp)/'data.json'
    download.value.save_as(file)
    saved=json.loads(file.read_text())
    layer=saved['layers'][-1]
    assert layer['text']=='Итоги квартала' and layer['unit']=='млн ₽' and saved['vertical']
    assert layer['scale']==.84 and layer['delay']==.35 and layer['rows']==[['А',-1.25],['Б',0],['В',13.5]]
    page.fill('#dataInput','А | 10\nБ | ')
    assert page.is_visible('#warning') and not page.evaluate('canExport()')
    page.click('#clear')
    page.set_input_files('#inputMix',file)
    page.wait_for_function('mix.layers.length===2')
    assert page.evaluate('preset()')==saved
    page.set_input_files('#inputMix',root/'storm.json')
    page.wait_for_function('mix.layers.length===4')
    assert page.evaluate('preset()')==json.loads((root/'storm.json').read_text())
    page.select_option('#recipes','6')
    page.locator('.pick').nth(1).click()
    page.fill('#titleInput','Время идти')
    page.fill('#cueInput','0 1,56')
    assert page.evaluate('current().cues')==[0,1.56]
    for width in (360,390,768,1024,1440):
        page.set_viewport_size({'width':width,'height':850})
        for i in range(5,10):
            page.select_option('#recipes',str(i))
            page.select_option('#aspect','tall' if i%2 else 'wide')
            assert page.evaluate('document.body.scrollWidth')==width,(width,i)
    assert not errors,errors
    b.close()
print('Graphics OK · 18 layers × 2 formats · numeric validation · editable JSON · legacy MIX')
