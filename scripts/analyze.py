"""Measure the stereo WAV exports. Requires numpy, scipy and ffmpeg on PATH."""
from pathlib import Path
import subprocess, sys, json, re
import numpy as np
from scipy import signal
from scipy.io import wavfile

def measure(path):
    rate, wave = wavfile.read(path, mmap=True)
    x = wave[:rate*180].astype(float)/32768
    mono = x.mean(axis=1)
    def db(x):
        return np.round(10*np.log10(1e-16+x),2)
    f, psd = signal.welch(mono,rate,nperseg=8192)
    bands = [0,100,400,2000,8000,20000]
    spectral = {str(lo):db(psd[(f>=lo)&(f<hi)].sum()/psd.sum()) for lo,hi in zip(bands,bands[1:])}
    envelopes = {}
    for key, y in [('mix',mono),('high',signal.sosfilt(signal.butter(2,350,'highpass',fs=rate,output='sos'),mono))]:
        env = np.sqrt((y.reshape(-1,rate//100)**2).mean(axis=1))
        freq, p = signal.welch(env,100,nperseg=min(2000,len(env)))
        peaks = signal.find_peaks(p)[0]
        peaks = peaks[(freq[peaks]>=.5)&(freq[peaks]<=32)]
        envelopes[key] = {'top_hz':freq[peaks[np.argsort(-p[peaks])[:6]]].round(2).tolist(),
                          '9hz_dB':db(p[np.argmin(abs(freq-9))]/env.mean()**2)}
    report = subprocess.run(['ffmpeg','-nostats','-i',str(path),'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True,check=True).stderr.split('Summary:')[-1]
    return dict(file=path.name, LUFS=float(re.search(r'I:\s+(\S+) LUFS',report)[1]),
                LRA=float(re.search(r'LRA:\s+(\S+) LU',report)[1]),
                true_peak=float(re.search(r'Peak:\s+(\S+) dBFS',report)[1]),
                clip_samples=int((abs(x)>=.99996).sum()),bands_dB=spectral,
                stereo_correlation=round(float(np.corrcoef(x.T)[0,1]),3),envelope=envelopes)

for path in map(Path,sys.argv[1:]):
    print(json.dumps(measure(path)),flush=True)
