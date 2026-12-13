"""Sample a short local video interval into a timed contact sheet and JSON."""
import argparse
import io
import json
from pathlib import Path
import subprocess
import math
from PIL import Image, ImageDraw, ImageFont


def sheet(source, start, end, target, count=8):
    source = Path(source).resolve(strict=True)
    target = Path(target)
    meta_path = target.with_suffix('.json')
    if target.suffix.lower() != '.png' or target.exists() or meta_path.exists():
        raise ValueError('Choose a new .png name with a free .json sidecar name')
    if not source.is_file() or not (2 <= count <= 24 and 0 <= start < end and math.isfinite(end)):
        raise ValueError('Expected a local file, 2..24 frames and a positive interval')
    raw = subprocess.check_output([
        'ffprobe', '-v', 'error', '-protocol_whitelist', 'file', '-show_entries',
        'format=duration:stream=codec_type,avg_frame_rate,width,height', '-of', 'json', str(source)])
    info = json.loads(raw)
    if end > float(info['format']['duration']) + .001:
        raise ValueError('Interval extends beyond the source')
    stream = next((s for s in info['streams'] if s['codec_type'] == 'video'), None)
    if not stream:
        raise ValueError('No video stream')
    times = [start + i*(end-start)/count for i in range(count)]
    cols = min(count, 4 if stream['width'] >= stream['height'] else 6)
    w, h = (320,180) if stream['width'] >= stream['height'] else (180,320)
    board = Image.new('RGB', (cols*w, math.ceil(count/cols)*(h+32)), '#101729')
    pen = ImageDraw.Draw(board)
    font = ImageFont.load_default(size=17)
    for i,t in enumerate(times):
        data = subprocess.check_output([
            'ffmpeg','-nostdin','-v','error','-protocol_whitelist','file','-ss',str(t),
            '-i',str(source),'-map','0:v:0','-frames:v','1','-vf',
            f'scale={w-4}:{h-4}:force_original_aspect_ratio=decrease',
            '-c:v','png','-f','image2pipe','-'])
        if not data:
            raise ValueError('No frame at sample time. Shorten the selected interval.')
        im = Image.open(io.BytesIO(data))
        x,y = i%cols*w, i//cols*(h+32)
        board.paste(im,(x+(w-im.width)//2,y+(h-im.height)//2))
        pen.text((x+9,y+h+4),f'{i+1:02}    {t:.3f} s',font=font,fill='#91efd7')
    info.update(requested_times_s=times, interval_s=[start,end])
    with target.open('xb') as out:
        board.save(out,format='PNG')
    with meta_path.open('x') as out:
        json.dump(info,out,indent=2)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('source')
    p.add_argument('start',type=float)
    p.add_argument('end',type=float)
    p.add_argument('output')
    p.add_argument('--count', type=int, default=8)
    a = p.parse_args()
    sheet(a.source,a.start,a.end,a.output,a.count)
