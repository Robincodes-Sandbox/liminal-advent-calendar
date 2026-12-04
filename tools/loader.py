"""Builds the loading screen's SVG and writes it into public/index.html between the loader markers.

A buoy in a faded circle of purple sea, a rusted iron tree on top with weak bulbs. Everything is
inline SVG and CSS so it paints on the first frame, before any script has loaded. Seeded, so a
rerun gives the same picture.

  python3 tools/loader.py
"""
import math, random, re, pathlib

R = random.Random(24)
W = 400
N = 14                       # wave bands, back to front
WATER = 236                  # the buoy's waterline

def mix(a, b, k):
    a = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x + (y - x) * k):02x}' for x, y in zip(a, b))

def f(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.')

def fi(v):
    return str(round(v))

def band(y0, L, A):
    """A filled band whose top edge is a peaked (trochoid) wave, wide enough to slide one wavelength."""
    pts, q = [], 0.55
    u, end = -2 * math.pi * 2, 2 * math.pi * ((W + 2 * L) / L + 1)
    while u <= end:
        x = L / (2 * math.pi) * (u - q * math.sin(u))
        pts.append((x, y0 - A * math.cos(u)))
        u += 0.42
    top = 'M' + ' L'.join(f'{fi(x)} {f(y)}' for x, y in pts)
    return top, top + f' L{f(pts[-1][0])} 420 L{f(pts[0][0])} 420Z'

bands = []
for i in range(N):
    k = i / (N - 1)
    y0 = -14 + 430 * k ** 1.32
    L = 26 + 120 * k ** 1.2
    A = 1.2 + 9 * k ** 1.6
    edge, fill = band(y0, L, A)
    # posterised steps, alternating a little so each band reads; every fourth crest a sickly green
    body = mix('#6A4F86', '#1A1022', k ** 0.8)
    if i % 2: body = mix(body, '#120A18', 0.18)
    crest = mix(body, '#7F8C5C' if i % 4 == 1 else '#B8A2CC', 0.5 - 0.22 * k)
    dur = 9 + 13 * (1 - k) + R.uniform(-1.5, 1.5)
    drift = -L if i % 3 else L          # every third row runs the other way
    heave = R.uniform(3.5, 6.5)
    bands.append((y0, f'<g class="w" style="--d:{f(drift)}px;animation-duration:{f(dur)}s">'
                      f'<g class="h" style="animation-duration:{f(heave)}s;animation-delay:-{f(R.uniform(0, heave))}s">'
                      f'<path d="{fill}" fill="{body}"/><path d="{edge}" fill="none" stroke="{crest}" '
                      f'stroke-width="{f(0.6 + 1.4 * k)}" stroke-linecap="round"/></g></g>'))

# --- the buoy, drawn about its waterline at 0, 0
RUST, RUST_D, RUST_L, IRON, IRON_D = '#8C3A2B', '#5E2A22', '#B0663F', '#6B4130', '#3E2A24'
BONE, WEED, VERD = '#CFC5AA', '#2E4436', '#5E8A78'

hull = f'''
<path d="M-38 -4 Q-40 26 0 30 Q40 26 38 -4Z" fill="{RUST_D}"/>
<path d="M-34 -24 L-34 -5 Q0 4 34 -5 L34 -24Z" fill="{RUST}"/>
<path d="M-34 -24 L-34 -5 Q-17 0 -8 0 L-8 -22Z" fill="#9E4733" opacity=".8"/>
<path d="M-34 -15 Q0 -9 34 -15 L34 -12.5 Q0 -6.5 -34 -12.5Z" fill="#A39A80" opacity=".7"/>
<path d="M-20 -14 l1.5 9 M6 -12 l-1 10 M22 -15 l1 8" stroke="{RUST_L}" stroke-width="1.6" opacity=".7"/>
<ellipse cx="0" cy="-24" rx="34" ry="7" fill="{RUST_L}"/>
<ellipse cx="2" cy="-24" rx="27" ry="5" fill="#9A5236"/>
<rect x="-3.5" y="-40" width="7" height="17" fill="{IRON_D}"/>'''
limpets = ''.join(f'<path d="M{f(x)} {f(y)} l3 -4.5 l3 4.5Z" fill="#9C9483"/><path d="M{f(x + 2)} {f(y - 1)} l1 -2.2 l1 2.2Z" fill="#9D9581"/>'
                  for x, y in [(-30, -6), (12, -3), (24, -18)])
weed = ''
for x, y, length, d in [(-33, -12, 24, 0), (-11, -4, 14, 1.3), (30, -10, 21, 2.1), (17, -4, 11, 0.6)]:
    sway = R.uniform(4.5, 7)
    weed += (f'<g class="weed" style="transform-origin:{x}px {y}px;animation-duration:{f(sway)}s;animation-delay:-{d}s">'
             f'<path d="M{x} {y} q{f(R.uniform(-3, 3))} {f(length * .5)} {f(R.uniform(-2, 2))} {length}" fill="none" stroke="{WEED}" stroke-width="3" stroke-linecap="round"/>'
             f'<circle class="drip" cx="{f(x)}" cy="{f(y + length + 2)}" r="1.4" fill="#7E9A8A" style="animation-delay:-{f(R.uniform(0, 5))}s"/></g>')

# Three tiers of riveted lattice, a little out of true: the middle one leans.
tree, bulbs = '', []
tiers = [(-38, 74, -82, 0), (-66, 56, -104, -2.5), (-92, 38, -126, 1.5)]
for n, (base, wid, top, lean) in enumerate(tiers):
    lx, rx, tx = -wid / 2, wid / 2, lean
    cid = f'lt{n}'
    tri = f'M{f(lx)} {base} L{f(tx)} {top} L{f(rx)} {base}Z'
    lines = ''
    for j in range(-6, 8):
        x = lx + j * 11
        lines += f'<path d="M{f(x)} {base} l{f(wid * .45)} {top - base}"/><path d="M{f(x + wid * .45)} {base} l{f(-wid * .45)} {top - base}"/>'
    rust = ''.join(f'<circle cx="{f(R.uniform(lx, rx) * .6 + tx * .4)}" cy="{f(R.uniform(top + 8, base))}" r="{f(R.uniform(2, 5))}" fill="{RUST_L}" opacity=".55"/>' for _ in range(3))
    verd = ''.join(f'<circle cx="{f(R.uniform(lx, rx) * .5)}" cy="{f(R.uniform(top + 12, base))}" r="{f(R.uniform(1, 2.2))}" fill="{VERD}" opacity=".7"/>' for _ in range(2))
    tree += (f'<clipPath id="{cid}"><path d="{tri}"/></clipPath>'
             f'<path d="{tri}" fill="{IRON_D}" opacity=".55"/>'
             f'<g clip-path="url(#{cid})" stroke="{IRON}" stroke-width="1.3">{lines}</g>'
             f'<g clip-path="url(#{cid})">{rust}{verd}</g>'
             f'<path d="{tri}" fill="none" stroke="#7E4A31" stroke-width="2.6" stroke-linejoin="round"/>'
             f'<path d="M{f(lx - 2)} {base} H{f(rx + 2)}" stroke="{IRON_D}" stroke-width="3.4" stroke-linecap="round"/>')
    # bulbs along both edges and the hem
    for s in (0.18, 0.5, 0.8):
        bulbs.append((lx + (tx - lx) * s, base + (top - base) * s))
        bulbs.append((rx + (tx - rx) * s, base + (top - base) * s))
    for s in (0.3, 0.7):
        bulbs.append((lx + (rx - lx) * s, base + 1))
# the finial: a bent star on a stalk
tree += (f'<path d="M1.5 -126 q1 -6 5 -9" stroke="{IRON}" stroke-width="2" fill="none"/>'
         f'<g transform="translate(7 -137) rotate(28)"><path d="M0 -7 L2 -2 L7 -2 L3 1.5 L4.5 7 L0 3.5 L-4.5 7 L-3 1.5 L-7 -2 L-2 -2Z" fill="{RUST_L}" stroke="#7E4A31" stroke-width="1"/></g>')

COLOURS = ['#EFD98E', '#C4513A', '#4F9A7A', '#6C8CC0', '#EFD98E']
light = ''
dead = {3, 9, 16}
for n, (x, y) in enumerate(bulbs):
    if n in dead:
        light += f'<circle cx="{f(x)}" cy="{f(y)}" r="2.4" fill="#5A5262"/>'
        continue
    c = COLOURS[n % len(COLOURS)]
    dur, delay = R.uniform(2.6, 6.2), R.uniform(0, 6)
    light += (f'<g class="bulb" style="animation-duration:{f(dur)}s;animation-delay:-{f(delay)}s">'
              f'<circle cx="{f(x)}" cy="{f(y)}" r="10" fill="url(#g{COLOURS.index(c)})"/>'
              f'<circle cx="{f(x)}" cy="{f(y)}" r="2.5" fill="{c}"/></g>')
glows = ''.join(f'<radialGradient id="g{i}"><stop offset="0" stop-color="{c}" stop-opacity=".55"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient>' for i, c in enumerate(COLOURS[:4]))

buoy = (f'<g transform="translate(200 {WATER}) scale(1.5)"><g class="bob">{hull}{limpets}{tree}{light}{weed}</g></g>')
# a smear of light on the water under it, as faint as the bulbs
reflect = (f'<g transform="translate(200 {WATER + 14}) scale(1.5)" class="bulb" style="animation-duration:4.7s">'
           + ''.join(f'<rect x="{f(R.uniform(-22, 12))}" y="{f(k * 7)}" width="{f(R.uniform(6, 14))}" height="1.6" rx=".8" fill="#EFD98E" opacity="{f(.32 - k * .06)}"/>' for k in range(5))
           + '</g>')

out = []
placed = False
for y0, g in bands:
    if not placed and y0 > WATER - 2:
        out.append(buoy)
        placed = True
    out.append(g)
    if placed and reflect:
        out.append(reflect)
        reflect = ''

svg = (f'<svg viewBox="0 0 {W} {W}" aria-hidden="true">'
       f'<defs>{glows}<radialGradient id="fade"><stop offset=".34" stop-color="#fff"/><stop offset=".64" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
       f'<mask id="circle"><rect width="{W}" height="{W}" fill="url(#fade)"/></mask></defs>'
       f'<g mask="url(#circle)">{"".join(out)}</g></svg>')

page = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'index.html'
html = page.read_text()
html, n = re.subn(r'(<!-- loader -->).*?(<!-- /loader -->)', lambda m: m.group(1) + svg + m.group(2), html, flags=re.S)
assert n == 1, 'loader markers not found'
page.write_text(html)
print(f'{len(svg) // 1024} KB of SVG, {len(bulbs) - len(dead)} lit bulbs')
