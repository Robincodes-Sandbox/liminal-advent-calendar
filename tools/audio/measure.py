# Audio measurements with numpy only. Modes:
#   cand DIR          one line per candidate WAV: length, peak, level, centroid, share below 200 Hz, attack, tail
#   bed WAV           loudness-free stats for a bed render: band energy, centroid, loop-seam autocorrelation
import sys, os, wave, numpy as np

def load(p):
    w = wave.open(p); n = w.getnframes(); sr = w.getframerate(); ch = w.getnchannels(); sw = w.getsampwidth()
    raw = w.readframes(n)
    a = np.frombuffer(raw, dtype={2: np.int16, 4: np.int32}[sw]).astype(np.float64) / (2 ** (8 * sw - 1))
    return a.reshape(-1, ch).mean(axis=1), sr

def spectrum(x, sr):
    f = np.fft.rfftfreq(len(x), 1 / sr); P = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2
    return f, P

def cand(d):
    print(f"{'file':18} {'len':>5} {'peak':>6} {'rms':>6} {'centr':>6} {'<200':>5} {'atk ms':>6} {'tail':>5}")
    for fn in sorted(os.listdir(d)):
        if not fn.endswith('.wav'): continue
        x, sr = load(d + fn)
        f, P = spectrum(x, sr)
        env = np.sqrt(np.convolve(x ** 2, np.ones(441) / 441, 'same'))
        pk = env.max(); on = np.argmax(env > pk * 0.1); top = np.argmax(env)
        above = np.where(env > pk * 0.05)[0]
        print(f"{fn[:-4]:18} {len(x)/sr:5.2f} {20*np.log10(np.abs(x).max()+1e-9):6.1f} {20*np.log10(np.sqrt((x**2).mean())+1e-9):6.1f} "
              f"{(f*P).sum()/P.sum():6.0f} {P[f<200].sum()/P.sum():5.2f} {(top-on)/sr*1000:6.0f} {(above[-1]-above[0])/sr if len(above) else 0:5.2f}")

def bed(p):
    x, sr = load(p)
    f, P = spectrum(x, sr)
    bands = [(0, 30), (30, 60), (60, 120), (120, 200), (200, 500), (500, 1000), (1000, 3000), (3000, 8000), (8000, 24000)]
    tot = P.sum()
    print('band energy share:')
    for lo, hi in bands: print(f"  {lo:>5}-{hi:<5} Hz {100*P[(f>=lo)&(f<hi)].sum()/tot:6.2f} %")
    print(f"centroid {(f*P).sum()/tot:.0f} Hz, below 200 Hz {100*P[f<200].sum()/tot:.1f} %")
    # loop seams: autocorrelation of a 4 Hz-rate loudness envelope and of the 50-400 Hz band; a repeat shows as a peak
    hop = sr // 20
    env = np.array([np.sqrt((x[i:i+hop]**2).mean()) for i in range(0, len(x) - hop, hop)])
    e = (env - env.mean()) / (env.std() + 1e-12)
    ac = np.correlate(e, e, 'full')[len(e)-1:] / len(e)
    lag0 = int(3 * 20)  # ignore lags under 3 s
    k = lag0 + np.argmax(ac[lag0:len(e)//2])
    print(f"envelope autocorrelation: max {ac[k]:.3f} at lag {k/20:.2f} s (a looped bed shows a peak near 1.0)")
    # past 20 s: longer than any buffer the bed loops (noise 13.1 to 23.9 s, recorded segments up to 18 s)
    if len(e) // 2 > 20 * 20:
        k2 = 20 * 20 + np.argmax(ac[20 * 20:len(e)//2])
        print(f"envelope autocorrelation past 20 s: max {ac[k2]:.3f} at lag {k2/20:.2f} s")
    # short-time spectral repetition: cosine similarity of 0.5 s spectra against every later window
    w = sr // 2; S = []
    for i in range(0, len(x) - w, w):
        s = np.abs(np.fft.rfft(x[i:i+w] * np.hanning(w)))[:int(400 * w / sr)]; S.append(s / (np.linalg.norm(s) + 1e-12))
    S = np.nan_to_num(np.array(S)); C = S @ S.T; np.fill_diagonal(C, 0)
    for d in range(1, 6): C[np.arange(len(C)-d), np.arange(d, len(C))] = 0; C[np.arange(d, len(C)), np.arange(len(C)-d)] = 0
    print(f"spectral self-similarity (0.5 s windows, >3 s apart): max {C.max():.3f}, mean {C[C>0].mean():.3f}")

if __name__ == '__main__':
    {'cand': cand, 'bed': bed}[sys.argv[1]](*sys.argv[2:])
