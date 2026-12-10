# Scores each door's motion from the frames (whole-frame change, minus frames where the camera is moving)
# and picks the busiest 1.2 s window while its horror is present. python3 tools/video/pick.py REC
import json, sys, numpy as np
from PIL import Image
rec = sys.argv[1]
m = json.load(open(f'{rec}/frames.json')); F = m['frames']; fps = m['fps']; presses = m['presses']
diff = np.zeros(len(F)); prev = None
for k in range(len(F)):
    im = np.asarray(Image.open(f'{rec}/frames/f{k:05d}.png').convert('L').resize((240, 135), Image.BILINEAR), np.float32)
    if prev is not None: diff[k] = np.abs(im - prev).mean()
    prev = im
cam = np.array([f['cam'] for f in F]); cs = np.r_[0, np.linalg.norm(np.diff(cam, axis=0), axis=1)] * fps
np.save(f'{rec}/diff.npy', np.c_[diff, cs])
score = diff * np.where(cs > 0.15, 0.25, 1.0)
W = round(1.2 * fps)
for n, p in enumerate(presses):
    end = presses[n + 1] if n + 1 < len(presses) else p + 6
    a, b = round((p + 1.25) * fps), round(end * fps) - W
    c = np.convolve(score, np.ones(W), 'valid')
    s = a + int(np.argmax(c[a:b]))
    print(f'day {m["days"][n]}  press {p:5.1f}  best {s / fps:6.2f}  mean {c[s] / W:5.2f}  (range {c[a:b].min() / W:.2f}-{c[a:b].max() / W:.2f})')
