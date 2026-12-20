"""Build a self-contained HTML file from Python motion samples."""
import json,base64
import sys
from pathlib import Path
root=Path(__file__).resolve().parent
skill=root.parent/'motion-design'
sys.path.insert(0,str(skill/'scripts'))
from motion import PRESETS,pose
from cinema import EFFECTS,MASKS,PLANE,DEPTH,SCENES
data=[]
for key,(group,title,note) in PRESETS.items():
    points=[[round(x,6) for x in pose(key,i/600)] for i in range(601)]
    data.append(dict(id=key,group=group,title=title,note=note,points=points))
target=skill/'references'/'catalog.html'
result=(root/'template.html').read_text(encoding='utf8').replace('/*DATA*/',json.dumps(data,ensure_ascii=False,separators=(',',':')))
images={p.stem:'data:image/png;base64,'+base64.b64encode(p.read_bytes()).decode() for p in sorted(SCENES.glob('*.png'))}
payload=dict(images=images,effects=EFFECTS,plane=PLANE,masks=MASKS,depth=DEPTH)
js=(root/'cinema.js').read_text(encoding='utf8').replace('/*CINEMA*/',json.dumps(payload,ensure_ascii=False,separators=(',',':')))
result=result.replace('/*RENDER*/',js)
for name in ["studio.html","studio.css","project.js","encode.js","studio.js","audio-panel.css","audio-panel.js","audio-panel.html","sound.js","assets.js","asset-editor.js","graphics.js","editor.js","effects.js","mixer.html","mixer.css","composer.js"]:
    result=result.replace("/*"+name+"*/",(root/name).read_text(encoding="utf8"))
if '--check'  in sys.argv:
    if not target.exists() or target.read_text(encoding='utf8')!=result:
        sys.exit('Regenerate catalog with python catalog/generate.py')
else:
    target.write_text(result,encoding='utf8')
