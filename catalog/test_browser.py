"""Optional Chromium checks. Install Playwright and its Chromium first."""
import json
import os
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(root/'motion-design'/'scripts'))
from motion import pose, PRESETS

with sync_playwright() as lib, tempfile.TemporaryDirectory() as tmp:
    browser=lib.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    page=browser.new_page(viewport={'width':1380,'height':900},reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content((root/'motion-design'/'references'/'catalog.html').read_text(encoding='utf8'))
    assert page.locator('#items button').count()==len(PRESETS)
    page.locator('#other').select_option('6')
    page.locator('#duration').fill('2.4')
    page.locator('#power').fill('73')
    page.locator('#seek').fill('345')
    page.locator('.dot').nth(1).click()
    with page.expect_download() as event:
        page.locator('#save').click()
    preset=Path(tmp)/'selected.json'
    event.value.save_as(preset)
    assert json.loads(preset.read_text())==dict(id='MD-06',duration=2.4,strength=.73,color='#7edcfe')
    page.locator('#play').click()
    page.wait_for_function("document.getElementById('seek').value!=='345'")
    page.locator('#play').click()
    page.locator('#search').fill('поворот')
    page.locator('#items button').click()
    assert page.locator('#title').inner_text()=='Автоповорот'
    page.locator('#reset').click()
    page.set_viewport_size({'width':390,'height':850})
    page.locator('#other').select_option('5')
    for i,key in enumerate(PRESETS):
        page.locator('#mobile').select_option(str(i))
        assert page.evaluate('document.body.scrollWidth')==390
        pts=page.evaluate('(i)=>Array.from({length:101},(_,j)=>sample(i,j/100,.73))',i)
        error=max(abs(a-b) for j,pt in enumerate(pts) for a,b in zip(pt,pose(key,j/100,.73)))
        assert error<.001,(key,error)
    assert not errors,errors
    browser.close()
print('Catalog OK')
