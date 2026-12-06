"""Builds the loading screen's static fallback SVG and writes it into public/index.html between the
loader markers.

The loading screen itself is a small WebGL2 shader (the inline script after #loader in index.html):
a buoy with a rusted iron tree and weak bulbs, alone on a purple night sea. This SVG is only shown
when WebGL2 is unavailable, so it is deliberately tiny and still: a few flat sea bands and the
buoy's silhouette in a faded circle.

  python3 tools/loader.py [path/to/index.html]
"""
import math, pathlib, re, sys

W = 400
WATER = 259
SCALE = 1.55   # the buoy fills the circle as it does in the shader (camera F = 5.2)

def mix(a, b, k):
    a = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x + (y - x) * k):02x}' for x, y in zip(a, b))

def f(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.')

def band(y0, L, A):
    """A filled band whose top edge is a peaked (trochoid) wave."""
    pts, u = [], -math.pi
    while u <= 2 * math.pi * (W / L + 1):
        pts.append((L / (2 * math.pi) * (u - 0.5 * math.sin(u)), y0 - A * math.cos(u)))
        u += 0.9
    return 'M' + ' L'.join(f'{round(x)} {f(y)}' for x, y in pts) + f' L{W} {W} L0 {W}Z'

sea = ''
for i in range(5):
    k = i / 4
    sea += f'<path d="{band(160 + 250 * k ** 1.3, 30 + 110 * k, 1.5 + 7 * k)}" fill="{mix("#3E3049", "#150E1A", k ** 0.7)}"/>'
sky = f'<rect width="{W}" height="170" fill="#2A2530"/><rect y="150" width="{W}" height="14" fill="#38392F" opacity=".6"/>'

IRON = '#3A2A26'
buoy = (f'<path d="M-30 -2 Q-31 14 0 16 Q31 14 30 -2Z" fill="#3B211D"/>'
        f'<path d="M-27 -18 L-27 -2 Q0 5 27 -2 L27 -18Z" fill="#5A2D24"/>'
        f'<ellipse cy="-18" rx="27" ry="5" fill="#6E3B2A"/>')
for base, wid, top, lean in [(-20, 50, -62, 0), (-46, 38, -84, -3), (-70, 26, -100, 2)]:
    buoy += (f'<path d="M{-wid / 2} {base} L{lean} {top} L{wid / 2} {base}Z" fill="none" stroke="{IRON}" stroke-width="2.4" stroke-linejoin="round"/>'
             f'<path d="M{-wid / 4} {base} L{lean * .6} {top + (base - top) * .3} L{wid / 4} {base}" fill="none" stroke="{IRON}" stroke-width="1.2"/>')
buoy += f'<path d="M2 -100 q1 -5 5 -8" stroke="{IRON}" stroke-width="2" fill="none"/><circle cx="8" cy="-110" r="3.5" fill="#6E3B2A"/>'
for (x, y), c in zip([(-17, -24), (12, -34), (-10, -50), (8, -58), (-12, -72), (11, -78), (-5, -92)],
                     ['#EFD98E', '#C4513A', '#4F9A7A', '#6C8CC0', '#EFD98E', '#C4513A', '#4F9A7A']):
    buoy += f'<circle cx="{x}" cy="{y}" r="6" fill="{c}" opacity=".12"/><circle cx="{x}" cy="{y}" r="1.8" fill="{c}" opacity=".55"/>'

svg = (f'<svg viewBox="0 0 {W} {W}" aria-hidden="true"><defs><radialGradient id="lf"><stop offset=".5" stop-color="#fff"/>'
       f'<stop offset=".78" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
       f'<mask id="lm"><rect width="{W}" height="{W}" fill="url(#lf)"/></mask></defs>'
       f'<g mask="url(#lm)">{sky}{sea}<g transform="translate(200 {WATER}) scale({SCALE})">{buoy}</g></g></svg>')

page = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent / 'public' / 'index.html'
html = page.read_text()
html, n = re.subn(r'(<!-- loader -->).*?(<!-- /loader -->)', lambda m: m.group(1) + svg + m.group(2), html, flags=re.S)
assert n == 1, 'loader markers not found'
page.write_text(html)
print(f'{len(svg)} bytes of fallback SVG')
