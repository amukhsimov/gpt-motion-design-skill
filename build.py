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
args=parser.parse_args()
dest = root/'dist'/f'motion-design-v{version}.zip'
dest.parent.mkdir(exist_ok=True)
with ZipFile(dest,'w') as archive:
    files = [src/'README.md',src/'SKILL.md',src/'references'/'styles.jpg',src/'references'/'effects.jpg',src/'references'/'catalog.html']
    files.extend(sorted((src/'scripts').glob('*.py')))
    for file in files:
        if file.is_symlink() or not file.resolve().is_relative_to(src.resolve()):
            raise ValueError(file)
        archive.writestr(ZipInfo(file.relative_to(root).as_posix()),file.read_bytes(),compress_type=ZIP_DEFLATED)
if args.test:
    sp.run([sys.executable,str(root/'catalog'/'generate.py'),'--check'],check=True)
    with tempfile.TemporaryDirectory() as tmp:
        with ZipFile(dest) as archive:
            assert archive.testzip() is None
            archive.extractall(tmp)
        cwd=Path(tmp)/'motion-design'
        def run(*cmd):
            sp.run(cmd,cwd=cwd,check=True)
        run(sys.executable,'scripts/check.py')
        run(sys.executable,'scripts/check_motion.py')
        (cwd/'preset.json').write_text('{"id":"MD-06","duration":2.4,"strength":0.73,"color":"#7edcfe"}')
        for script,seconds,options in [('example',4,[]),('showcase',15,[]),
             ('card',5,['--vertical','--fps','60']),('render_motion',2.4,['--preset','preset.json'])]:
            video=script+'.mp4'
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
print(dest)
