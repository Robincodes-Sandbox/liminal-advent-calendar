"""Measure a motifs.mjs run (D90 to D94): per day, the timed motif against the entity's effects and the bed,
how close its note onsets fall to the entity's cues, clipping, and for a cut how much of the day's motif still
sounds 0.2 s after the cut.
    python3 tools/audio/motifs.py /tmp/sound/<name>
Onsets: 5 ms frames of the motif stem, a rise of 10 dB over the quietest of the three frames before, within 20 dB of
the day's loudest frame (quieter rises are decay tails and the room). The grid an onset is matched against: the
day's cue times, its start (t = 0) and settle (presentFor), and the figure offsets the scores use (score.js).
Levels: L90, the 90th percentile of 10 ms frame levels in dBFS over the frames where the part sounds (above -70),
so a sparse day is not read as quiet because of its gaps; 'mean' is the energy mean over the same frames."""
import json, sys, wave, collections
import numpy as np

base = sys.argv[1]
def wav(f):
    w = wave.open(f); sr = w.getframerate(); n = w.getnframes(); ch = w.getnchannels(); sw = w.getsampwidth()
    x = np.frombuffer(w.readframes(n), dtype={2: np.int16, 4: np.int32}[sw]).astype(np.float64) / (2 ** (8 * sw - 1))
    return x.reshape(-1, ch).mean(axis=1) if ch > 1 else x, sr, x.reshape(-1, ch)
mix, sr, mixc = wav(base + '.wav'); mot, _, _ = wav(base + '-motif.wav'); fx, _, _ = wav(base + '-fx.wav')
try: bed, _, _ = wav(base + '-bed.wav')
except FileNotFoundError: bed = None
tape = json.load(open(base + '.tape.json')); log = json.load(open(base + '.log.json'))
H = int(0.01 * sr)
def frames(x): n = len(x) // H; return 10 * np.log10((x[: n * H].reshape(n, H) ** 2).mean(axis=1) + 1e-12)
FM, FF, FX = frames(mot), frames(fx), frames(mix)
FB = frames(bed) if bed is not None else None
def lvl(F, a, b, floor=-70, q=90):
    s = F[int(a * 100): int(b * 100)]; s = s[s > floor]
    if not len(s): return float('-inf')
    return float(np.percentile(s, q)) if q else 10 * np.log10(np.mean(10 ** (s / 10)))
H5 = int(0.005 * sr)
def frames5(x): n = len(x) // H5; return 10 * np.log10((x[: n * H5].reshape(n, H5) ** 2).mean(axis=1) + 1e-12)
F5 = frames5(mot)
def peak(x, a, b): s = np.abs(x[int(a * sr): int(b * sr)]); return 20 * np.log10(s.max() + 1e-12) if len(s) else float('-inf')

# each day's frames from the log: (tape time, entity t, phase, frozen, cut)
per = collections.defaultdict(list)
for e in log:
    for d in e['doors']: per[d[0]].append((e['at'], d[3], d[4], d[5], d[6] if len(d) > 6 else 0))
FIG = {2: [0.33], 7: [0.18, 0.54, 0.025], 10: [0.22, 0.015], 3: [0.04], 5: [0.03], 6: [0.07], 8: [0.02], 9: [0.02], 13: [0.03]}
cues = collections.defaultdict(list)
for c in tape:
    if c[0] == 'cue' and isinstance(c[4], dict) and c[4].get('day'): cues[c[4]['day']].append(c[1])
perf = collections.defaultdict(list)
for c in tape:
    if c[0] == 'perform': perf[c[3]].append((c[1], c[4], c[5], c[6]))
rows = []
print(f"{'day':>3} {'window':>13} {'motif':>6} {'mean':>6} {'fx':>6} {'bed':>6} {'m-fx':>5} {'m-bed':>5} {'mpk':>6} {'fxpk':>6} {'onsets':>6} {'<=30ms':>6} {'med ms':>6}")
for day in sorted(perf):
    p = perf[day]
    # t = 0 and the end of settle, in tape time
    z = next((a - t for a, t, ph, pf in p if t >= 0), None)
    if z is None: continue
    pf = p[-1][3] or 5
    a, b = z, min(z + pf + 1.6, len(mot) / sr)
    cut = next((fa for fa, t, ph, fr, ct in per[day] if ct), None)
    if cut: b = min(b, cut)
    m, f = lvl(FM, a, b), lvl(FF, a, b)
    bd = lvl(FB, a, b, -90) if FB is not None else float('nan')
    grid = [x for x in cues[day] if a - 0.05 <= x <= b] + [z, z + pf]
    grid += [g + o for g in list(grid) for o in FIG.get(day, [])]
    grid = np.array(sorted(grid))
    F = F5[int(a * 200): int(b * 200)]; top = F.max() if len(F) else -200
    on = [a + i / 200 for i in range(3, len(F)) if F[i] > top - 20 and F[i] - F[i - 3: i].min() > 10]
    on = [o for k, o in enumerate(on) if k == 0 or o - on[k - 1] > 0.04]
    # an onset frame can sit up to one frame after the true attack: measured from the frame start
    dev = [np.min(np.abs(grid - o)) * 1000 for o in on] if len(grid) else []
    within = sum(1 for d in dev if d <= 30)
    rows.append((day, m, f, bd))
    print(f"{day:>3} {a:6.2f}-{b:6.2f} {m:6.1f} {lvl(FM, a, b, q=0):6.1f} {f:6.1f} {bd:6.1f} {m - f:5.1f} {m - bd:5.1f} {peak(mot, a, b):6.1f} {peak(fx, a, b):6.1f} {len(on):>6} {within:>6} {np.median(dev) if dev else 0:6.0f}")
    if cut:
        pre = lvl(FM, cut - 0.5, cut, -90)
        post = FM[int((cut + 0.2) * 100): int((cut + 1.0) * 100)]
        print(f"    cut at {cut:.2f}: motif {pre:.1f} dBFS in the 0.5 s before; after +0.2 s the loudest 10 ms is {post.max():.1f} dBFS ({post.max() - pre:.1f} dB), "
              f"at +0.1 s {FM[int((cut + 0.1) * 100)]:.1f}, mix peak {peak(mix, cut, cut + 1):.1f}")
ms = [m for _, m, _, _ in rows if m > -200]
if ms: print(f"motif level across days: {min(ms):.1f} to {max(ms):.1f} dBFS (spread {max(ms) - min(ms):.1f} dB)")
print(f"mix peak {20 * np.log10(np.abs(mixc).max() + 1e-12):.2f} dBFS, samples over -0.1 dBFS: {int((np.abs(mixc) > 10 ** (-0.1 / 20)).sum())}")

# the notes the render scheduled: how late each one is heard. Struck notes only (fadeIn <= 0.03 and not one of the
# swelling instruments): the lag is from its scheduled time to where a 10 ms envelope (2.5 ms hop) first comes within
# 6 dB of the note's peak in the 120 ms after it; 'masked' when the stem was already that loud before the note.
try: notes = json.load(open(base + '.notes.json'))
except FileNotFoundError: notes = []
SWELL = ('inst-trombone', 'inst-trumpet', 'inst-vibes', 'inst-bassbow', 'inst-violinhold', 'inst-choir', 'figure-wail', 'inst-accordion')
if notes:
    W, HOP = int(0.010 * sr), int(0.0025 * sr)
    c = np.concatenate([[0], np.cumsum(mot ** 2)])
    def env(t):  # causal 10 ms RMS ending at t, in dB
        i = int(t * sr); j = max(0, i - W); return 10 * np.log10((c[i] - c[j]) / max(1, i - j) + 1e-12)
    print(f"\n{'day':>3} {'notes':>5} {'struck':>6} {'masked':>6} {'<=30ms':>6} {'med ms':>6} {'p90 ms':>6} {'max ms':>6}  stopped")
    byday = collections.defaultdict(list)
    for n in notes: byday[n['day']].append(n)
    for day in sorted(byday):
        L = byday[day]; lags = []; masked = 0; struck = 0
        for n in L:
            if n.get('stopped', 9e9) <= n['at'] + 0.01 or n['fadeIn'] > 0.03 or n['name'] in SWELL: continue
            struck += 1
            ts = [n['at'] + k * 0.0025 for k in range(-4, 49)]
            e = [env(t) for t in ts]; pk = max(e[4:])
            if e[2] > pk - 6: masked += 1; continue
            k = next(i for i in range(len(e)) if e[i] >= pk - 6)
            lags.append(max(0.0, ts[k] - n['at']) * 1000)
        stopped = sum(1 for n in L if 'stopped' in n)
        if lags: print(f"{day:>3} {len(L):>5} {struck:>6} {masked:>6} {sum(1 for x in lags if x <= 30):>6} {np.median(lags):6.0f} {np.percentile(lags, 90):6.0f} {max(lags):6.0f}  {stopped}")
        else: print(f"{day:>3} {len(L):>5} {struck:>6} {masked:>6}      -      -      -      -  {stopped}")
