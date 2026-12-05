# Check a cut (tools/video/cut.mjs) by measurement: door thuds against the frames where each door lands,
# a waveform image with those frames marked, and a contact sheet of the MP4.
#   python3 tools/video/check.py REC OUT.mp4 [--from 0]
# A door "lands" on the first frame its fold reaches 1 (frames.json, from the director). The thud's
# onset is where the low band (< 250 Hz) envelope first passes half its peak within 0.15 s of that frame, walking back from the peak.
# Writes OUT-wave.png and OUT-sheet.png beside the MP4 and prints the offsets.
import sys, json, wave, subprocess, os
import numpy as np

rec, mp4 = sys.argv[1], sys.argv[2]
frm = float(sys.argv[sys.argv.index('--from') + 1]) if '--from' in sys.argv else 0.0
meta = json.load(open(os.path.join(rec, 'frames.json')))
fps = meta['fps']; first = round(frm * fps)
base = mp4[:-4]
FONT = '/System/Library/Fonts/Supplemental/Arial.ttf'

w = wave.open(base + '.wav'); sr = w.getframerate(); ch = w.getnchannels()
x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64).reshape(-1, ch) / 32768
mono = x.mean(axis=1)
# low band: a one-pole low-pass at 250 Hz, run both ways
a = np.exp(-2 * np.pi * 250 / sr)
def lp(s):
    y = np.empty_like(s); acc = 0.0
    for i, v in enumerate(s): acc = a * acc + (1 - a) * v; y[i] = acc
    return y
# the loop in python is slow at 48 kHz; decimate by 4 first (fine below 250 Hz)
dec = mono[: len(mono) // 4 * 4].reshape(-1, 4).mean(axis=1); dsr = sr / 4
a = np.exp(-2 * np.pi * 250 / dsr)
low = lp(lp(dec)[::-1])[::-1]
env = np.sqrt(np.convolve(low ** 2, np.ones(int(dsr * 0.004)) / int(dsr * 0.004), 'same'))

frames = meta['frames']
events = []
for day in sorted({d['day'] for f in frames for d in f['doors']}):
    press = next((f['i'] for f in frames if f.get('press') == day), None)
    fold = next((f['i'] for f in frames for d in f['doors'] if d['day'] == day and d['door'] > 0), None)
    land = next((f['i'] for f in frames for d in f['doors'] if d['day'] == day and d['door'] >= 0.999), None)
    if land is None: continue
    tl = (land - first) / fps
    if tl < 0 or tl * dsr >= len(env): continue
    lo, hi = int(max(0, tl - 0.15) * dsr), int(min(len(env) / dsr, tl + 0.15) * dsr)
    seg = env[lo:hi]; pk = seg.argmax()
    # walk back from the peak to where the rise into it passes half the peak (the creak before it is not the thud)
    j = pk
    while j > 0 and seg[j - 1] > seg[pk] * 0.5: j -= 1
    on = lo + j
    events.append({'day': day, 'press_s': round((press - first) / fps, 3) if press is not None else None,
                   'fold_s': round((fold - first) / fps, 3), 'land_frame': land - first, 'land_s': round(tl, 3),
                   'thud_onset_s': round(on / dsr, 4), 'thud_peak_s': round((lo + pk) / dsr, 4),
                   'onset_minus_land_ms': round((on / dsr - tl) * 1000, 1), 'peak_dbfs': round(20 * np.log10(np.abs(mono[int((lo + pk) / dsr * sr) - 2400: int((lo + pk) / dsr * sr) + 2400]).max() + 1e-9), 1)})
print(json.dumps(events, indent=1))

# waveform: min/max per column, presses in grey, landings in red, thud onsets in green
W, H = 2400, 420
n = len(mono); col = n // W
mx = np.array([mono[i * col:(i + 1) * col].max() for i in range(W)]); mn = np.array([mono[i * col:(i + 1) * col].min() for i in range(W)])
img = np.full((H, W, 3), 16, np.uint8)
mid = H // 2
for i in range(W):
    y0, y1 = int(mid - mx[i] * (mid - 10)), int(mid - mn[i] * (mid - 10))
    img[y0:y1 + 1, i] = (150, 170, 200)
for db in (-1, -6, -12):
    y = int(mid - 10 ** (db / 20) * (mid - 10)); img[y, ::6] = (70, 70, 70); img[H - y, ::6] = (70, 70, 70)
def vline(t, c, dash=1):
    xx = int(t / (n / sr) * W)
    if 0 <= xx < W: img[::dash, xx] = c
for s in range(int(n / sr) + 1):
    if int(s * sr / col) < W: img[H - 8:, int(s * sr / col)] = (90, 90, 90)
for e in events:
    if e['press_s'] is not None: vline(e['press_s'], (110, 110, 110), 3)
    vline(e['land_s'], (230, 60, 60))
    vline(e['thud_onset_s'], (60, 220, 90), 2)
ppm = base + '-wave.ppm'
with open(ppm, 'wb') as f: f.write(b'P6 %d %d 255\n' % (W, H)); f.write(img.tobytes())
labels = []
for e in events:
    labels += ['-fill', '#e05050', '-annotate', '+%d+18' % (int(e['land_s'] / (n / sr) * W) + 4), 'door %d lands %+.0f ms' % (e['day'], e['onset_minus_land_ms'])]
subprocess.run(['magick', ppm, '-font', FONT, '-pointsize', '15', *labels,
                '-fill', '#aaaaaa', '-annotate', '+8+%d' % (H - 14), 'grey dashed: press   red: door lands (frame)   green: thud onset (low band)   ticks: 1 s',
                base + '-wave.png'], check=True)
os.remove(ppm)

# contact sheet: one frame a second from the MP4 itself (the fades included), labelled with its time
import tempfile, glob, shutil
td = tempfile.mkdtemp(prefix='video-sheet-')
subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', mp4, '-vf', 'fps=1:start_time=0.5,scale=480:-2', os.path.join(td, 's%03d.png')], check=True)
shots = sorted(glob.glob(os.path.join(td, 's*.png')))
lab = []
for k, f in enumerate(shots): lab += ['-label', '%.1f s' % (k + 0.5), f]
subprocess.run(['magick', 'montage', '-font', FONT, '-pointsize', '16', '-fill', '#dddddd', '-background', '#111111', *lab,
                '-tile', '5x', '-geometry', '+4+4', base + '-sheet.png'], check=True)
shutil.rmtree(td)
print('file://' + os.path.abspath(base + '-wave.png'))
print('file://' + os.path.abspath(base + '-sheet.png'))
