"""Build a self-contained HTML file from Python motion samples."""
import json
import sys
from pathlib import Path
root=Path(__file__).resolve().parent
skill=root.parent/'motion-design'
sys.path.insert(0,str(skill/'scripts'))
from motion import PRESETS,pose
data=[]
for key,(group,title,note) in PRESETS.items():
    points=[[round(x,6) for x in pose(key,i/600)] for i in range(601)]
    data.append(dict(id=key,group=group,title=title,note=note,points=points))
target=skill/'references'/'catalog.html'
result=(root/'template.html').read_text(encoding='utf8').replace('/*DATA*/',json.dumps(data,ensure_ascii=False,separators=(',',':')))
if '--check' in sys.argv:
    if not target.exists() or target.read_text(encoding='utf8')!=result:
        sys.exit('Regenerate catalog with python catalog/generate.py')
else:
    target.write_text(result,encoding='utf8')
