"""Check the offline compositor, layer editing and JSON round trips in Chromium."""
import json
import os
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent.parent
with sync_playwright() as lib, TemporaryDirectory() as tmp:
    browser=lib.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    page=browser.new_page(reduced_motion='reduce',offline=True,viewport={'width':1380,'height':900})
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_content((root/'motion-design/references/catalog.html').read_text(encoding='utf8'))
    page.wait_for_function('loaded')
    page.click('#openCatalog')
    page.locator('#tabs button').nth(5).click()
    read=lambda:page.evaluate('preset()')
    page.select_option('#recipes','0')
    assert read()['id']=='MIX' and len(read()['layers'])==3
    # Test every layer at a fixed scene time and then evaluate out of order.
    results=page.evaluate("""()=>{
      const c=makeCanvas().getContext('2d',{willReadFrequently:true});
      const frame=(layers,t=.78)=>{
       const p={...FX.recipe(3),layers};
       renderMix(c,validateMix(p),t);
       return c.getImageData(0,0,960,540).data
      };
      const base=frame([]),diff=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0);
      return FX.defs.filter(d=>!d.kind).map(({id})=>{
        const l=FX.layer(id),a=frame([l]);
        frame([l],.2);
        return [id,diff(a,base),diff(a,frame([l])),diff(base,frame([{...l,enabled:false}]))]
      })
    }""")
    assert len(results)==27
    for key,amount,drift,hidden in results:
        assert amount>10000 and drift<500 and hidden==0,(key,amount,drift,hidden)
    page.click('#clear')
    for tab,idx in [(3,0),(4,3),(5,0)]:
        page.locator('#tabs button').nth(tab).click()
        items=page.locator('#items button')
        assert items.count()==9
        items.nth(idx).click()
        items.nth(idx).click()
    assert [l['id'] for l in read()['layers']]==['LT-01','PT-04','ENV-01']
    page.locator('.layer input').first.uncheck()
    page.locator('.layer').first.get_by_title('Ниже · Дождь').click()
    assert not read()['layers'][1]['enabled']
    page.locator('.pick').first.click()
    page.fill('#opacity','44')
    page.fill('#speed','123')
    page.fill('#length','3.5')
    page.select_option('#mixCamera','CAM-07')
    page.select_option('#scene','bay')
    page.click('#view',position={'x':35,'y':52})
    saved=read()
    last=saved['layers'][-1]
    assert last['x']<200 and last['y']<200 and last['strength']==.44 and last['speed']==1.23
    page.click('#bypass')
    assert saved==read()
    with page.expect_download() as ev:
        page.click('#save')
    path=Path(tmp)/'MIX.json'
    ev.value.save_as(path)
    assert json.loads(path.read_text())==saved
    page.click('#clear')
    assert read()['layers']==[]
    page.set_input_files('#inputMix',path)
    page.wait_for_function('mix.layers.length===3')
    assert read()==saved
    page.locator('.layer').first.get_by_title('Удалить · Энергетические волны').click()
    assert len(read()['layers'])==2
    assert page.evaluate("""()=>[ {id:'MD-01'}, {duration:125}, {scene:'???'},
      {layers:[{...mix.layers[0],speed:-1}]},{layers:[{...mix.layers[0],color:'bad'}]},
      {layers:[mix.layers[0],mix.layers[0]]} ].every(v=>{
       try{validateMix({...mix,...v});return false}catch{return true}
    })""")
    for width in (360,390,768,1024,1340):
        page.set_viewport_size({'width':width,'height':830})
        for i in range(5):
            page.select_option('#recipes',str(i))
            assert page.evaluate('document.body.scrollWidth')==width,(width,i)
        if width<730:
            page.locator('#tabs button').nth(4).click()
            page.select_option('#mobile','3')
            assert read()['layers'][-1]['id']=='PT-04'
    for i in range(10):
        page.select_option('#mixCamera',f'CAM-{i+1:02d}')
        page.fill('#seek','470')
    page.locator('#tabs button').nth(1).click()
    page.locator('#tabs button').nth(5).click()
    assert read()['camera']=='CAM-10'
    assert not errors,errors
    browser.close()
print('MIX OK · 27 layers, 5 recipes, 10 cameras, 5 widths, JSON')
