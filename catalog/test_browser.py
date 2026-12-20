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
from cinema import EFFECTS, cinema
import base64, io
from PIL import Image, ImageStat, ImageChops

def check_illustrations(browser):
    """Both columns cut together. Only the second can move inside a shot."""
    svg = (root / 'motion-design/references/illustrated.svg').read_text(encoding='utf8')
    page = browser.new_page(viewport={'width': 960, 'height': 604})
    page.set_content('<style>body{margin:0}svg{display:block}</style>' + svg)
    stage = page.locator('svg')
    stage.evaluate('svg => svg.pauseAnimations()')

    def panels(seconds):
        stage.evaluate('(svg,t) => svg.setCurrentTime(t)', seconds)
        with Image.open(io.BytesIO(page.screenshot())) as im:
            return [im.crop((x, 88, x + 444, 578)).tobytes() for x in (24, 492)]

    previous = None
    for start, end in [(0, 1.5), (1.5, 3.2), (3.2, 5.2)]:
        times = (start + .01, (start + end) / 2, end - .01)
        first, middle, last = map(panels, times)
        assert first[0] == middle[0] == last[0], start
        assert first[1] != middle[1] or middle[1] != last[1], start
        if previous:
            assert all(previous[i] != first[i] for i in (0, 1)), start
        previous = last
    page.close()


with sync_playwright() as lib, tempfile.TemporaryDirectory() as tmp:
    browser=lib.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    page=browser.new_page(viewport={'width':1380,'height':900},reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content((root/'motion-design'/'references'/'catalog.html').read_text(encoding='utf8'))
    page.wait_for_function('loaded')
    page.click('#openCatalog')
    for tab, prefix in [(1,'CAM'),(2,'TR')]:
        page.locator('#tabs button').nth(tab).click()
        ids=[key for key in EFFECTS if key.startswith(prefix)]
        assert page.locator('#items button').count()==len(ids)
        for i,key in enumerate(ids):
            page.locator('#items button').nth(i).click()
            page.locator('#seek').fill('438')
            settings=page.evaluate('preset()')
            assert settings['id']==key
            sample=page.evaluate('scratch.toDataURL()')
            canvas=Image.open(io.BytesIO(base64.b64decode(sample.split(',')[1]))).convert('RGB')
            ref=cinema(settings,(960,540),30,.438*settings['duration'])
            error=max(ImageStat.Stat(ImageChops.difference(canvas,ref)).mean)
            assert error<8,(key,error)
        page.locator('#other').select_option('0')
        page.locator('#scenes button').last.click()
        assert page.evaluate('preset().scene')=='city'
        page.locator('#other').select_option('-1')
        page.locator('#scenes button').first.click()
    page.locator('#items button').nth(4).click()
    page.locator('#maskfile').set_input_files(str(root/'motion-design/references/styles.jpg'))
    page.wait_for_function('customMask !== null')
    page.locator('#seek').fill('500')
    preset=page.evaluate('preset()')
    assert len(preset['mask'])==14400 and preset['shape']=='custom'
    ref=cinema(preset,(960,540),30,preset['duration']/2)
    sample=page.evaluate('scratch.toDataURL()')
    canvas=Image.open(io.BytesIO(base64.b64decode(sample.split(',')[1]))).convert('RGB')
    assert max(ImageStat.Stat(ImageChops.difference(canvas,ref)).mean)<8
    page.set_viewport_size({'width':390,'height':850})
    for i in range(12):
        page.locator('#mobile').select_option(str(i))
        assert page.evaluate('document.body.scrollWidth')==390
    page.set_viewport_size({'width':1380,'height':900})
    page.locator('#tabs button').first.click()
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
    check_illustrations(browser)
    browser.close()
print('Catalog OK')
