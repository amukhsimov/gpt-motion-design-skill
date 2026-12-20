"""Build the installable ZIP. Test the extracted artifact with --test."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess as sp
import sys
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo

root = Path(__file__).resolve().parent
version = (root/'VERSION').read_text().strip()
if not re.fullmatch(r'\d+\.\d+\.\d+',version):
    raise SystemExit('Expected MAJOR.MINOR.PATCH in VERSION')
if os.getenv('GITHUB_REF_TYPE')=='tag' and os.getenv('GITHUB_REF_NAME')!='v'+version:
    raise SystemExit('Tag must match VERSION')
src = root/'motion-design'
if not (src/'README.md').read_text(encoding='utf8').startswith('# Motion Design · руководство '+version+'\n'):
    raise SystemExit('Update the guide version')
if '## '+version+'\n' not in (root/'CHANGELOG.md').read_text(encoding='utf8'):
    raise SystemExit('Add a changelog entry')
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--test',action='store_true')
parser.add_argument('--with-skill', action='store_true', help='Also package the standalone skill for manual installation')
args=parser.parse_args()
dist = root/'dist'
dist.mkdir(exist_ok=True)
plugin = dist/f'motion-design-plugin-v{version}.zip'
interface = {
    'displayName': 'Motion Design',
    'shortDescription': '2D-анимация и инфографика',
    'longDescription': 'Монтируйте 2D-сцены, ключевые кадры, переходы и звук на общей шкале. Сохраняйте проекты MDP, WAV и MP4. Для экспорта с AAC нужны Python, FFmpeg, Playwright и Chromium.',
    'developerName': 'Motion Design',
    'category': 'Creativity',
    'capabilities': ['Read', 'Write']
}
identity = {
    'name': 'motion-design', 'version': version,
    'description': 'Motion Design — 2D-анимация, инфографика и экспорт MP4.'
}
manifests = {
    'plugin.json': {
        '$schema': 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json',
        **identity, 'extensions': {'com.openai': {'interface': interface}}
    },
    '.codex-plugin/plugin.json': {**identity, 'interface': interface, 'skills': './skills/'}
}
files = [src/'README.md',src/'SKILL.md',src/'references'/'styles.jpg',src/'references'/'effects.jpg',src/'references'/'catalog.html',src/'references'/'storm.json',src/'references'/'orders.json',src/'references'/'ride.json',src/'references'/'thunder.json',src/'references'/'journey.json']
files.append(src/'references'/'illustrated.svg')
files.extend(sorted((src/'references'/'scenes').glob('*.png')))
files.extend(sorted((src/'scripts').glob('*.py')))
payload = {}
for file in files:
    if file.is_symlink() or not file.resolve().is_relative_to(src.resolve()):
        raise ValueError(file)
    payload[file.relative_to(root).as_posix()] = file.read_bytes()

def pack(dest, entries):
    with ZipFile(dest,'w') as archive:
        for name,data in entries.items():
            archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
    with ZipFile(dest) as archive:
        if archive.testzip() or any(archive.read(k)!=v for k,v in entries.items()):
            raise ValueError('Failed ZIP integrity check')

pack(plugin, {**{k:json.dumps(v,ensure_ascii=False,indent=2).encode() for k,v in manifests.items()},
              **{'skills/'+name:data for name,data in payload.items()}})
with ZipFile(plugin) as archive:
    legacy = json.loads(archive.read('.codex-plugin/plugin.json'))
    portable = json.loads(archive.read('plugin.json'))
    ui = legacy['interface']
    if ui != portable['extensions']['com.openai']['interface']:
        raise ValueError('Inconsistent plugin interfaces')
    for field in ('displayName','shortDescription','longDescription','developerName','category'):
        value=ui.get(field)
        if not isinstance(value,str) or not value.strip():
            raise ValueError(f'Invalid interface.{field}')
    caps=ui.get('capabilities')
    if not isinstance(caps,list) or not all(isinstance(c,str) and c.strip() for c in caps):
        raise ValueError('Invalid interface.capabilities')
    if len(ui['shortDescription'])>30 or ui['category']!='Creativity':
        raise ValueError('Check plugin listing metadata')
    if not archive.read('skills/motion-design/SKILL.md').startswith(b'---'):
        raise ValueError('Missing skill frontmatter')
print('Для импорта через Plugins —',plugin)
if args.with_skill:
    skill = dist/f'motion-design-v{version}.zip'
    pack(skill,payload)
    print('Только для ручной установки скилла —',skill)
if args.test:
    sp.run([sys.executable,str(root/'catalog'/'generate.py'),'--check'],check=True)
    with tempfile.TemporaryDirectory() as tmp:
        with ZipFile(plugin) as archive:
            assert archive.testzip() is None
            archive.extractall(tmp)
        cwd=Path(tmp)/'skills'/'motion-design'
        def run(*cmd):
            sp.run(cmd,cwd=cwd,check=True)
        run(sys.executable,'scripts/check.py')
        run(sys.executable,'scripts/check_motion.py')
        run(sys.executable,'scripts/check_cinema.py')
        (cwd/'preset.json').write_text('{"id":"MD-06","duration":2.4,"strength":0.73,"color":"#7edcfe"}')
        for script,seconds,options in [('example',4,[]),('showcase',15,[]),
             ('render_motion',1.8,['--id','TR-12']),('card',5,['--vertical','--fps','60']),('render_motion',2.4,['--preset','preset.json'])]:
            video=script+('-transition' if '--id' in options else '')+'.mp4'
            run(sys.executable,'scripts/'+script+'.py',video,*options)
            run('ffmpeg','-v','error','-xerror','-i',video,'-f','null','-')
            probe=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',video],cwd=cwd))
            streams=probe['streams']
            assert {s['codec_name'] for s in streams}=={'h264','aac'}
            assert all(abs(float(s['duration'])-seconds)<.05 for s in streams)
        run(sys.executable,'scripts/reference.py','example.mp4','1.6','2.8','sample.png')
        times=json.loads((cwd/'sample.json').read_text())['requested_times_s']
        assert len(times)==8 and abs(times[2]-1.9)<.0001
        assert (cwd/'sample.png').read_bytes().startswith(b'\x89PNG')
