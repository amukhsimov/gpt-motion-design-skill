"""Compare a decoded stereo MP4 with its WAV reference for the thunder fixture."""
import argparse
import subprocess
import wave
import numpy as np

ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('wav')
ap.add_argument('video')
args=ap.parse_args()
with wave.open(args.wav,'rb') as f:
    assert (f.getnchannels(),f.getframerate(),f.getsampwidth())==(2,48000,2)
    ref=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').reshape(-1,2).astype(float)
raw=subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',args.video,
                             '-map','0:a:0','-f','s16le','-'])
data=np.frombuffer(raw,dtype='<i2').reshape(-1,2).astype(float)
assert len(ref)<=len(data)<len(ref)+1024, (len(ref),len(data))
for ch in range(2):
    x,y=ref[:,ch],data[:len(ref),ch]
    corr=np.corrcoef(x,y)[0,1]
    shift=np.argmax(np.fft.irfft(np.fft.rfft(x)*np.conj(np.fft.rfft(y))))
    print('Channel',ch,'correlation',round(corr,5),'shift',shift)
    assert shift==0 and corr>.94
