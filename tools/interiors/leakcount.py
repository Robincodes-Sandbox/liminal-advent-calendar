# Counts magenta pixels inside each opening, within 3 px of its edge, and outside. Run by leak.mjs.
import json, sys
from PIL import Image, ImageDraw
Q = json.load(open(sys.argv[1]))
for f, quads in Q.items():
    im = Image.open(f).convert('RGB'); W, H = im.size
    mask = Image.new('L', (W, H), 0); d = ImageDraw.Draw(mask)
    grown = Image.new('L', (W, H), 0); g = ImageDraw.Draw(grown)
    for q in quads:
        d.polygon([tuple(p) for p in q], fill=255)
        g.polygon([tuple(p) for p in q], fill=255, outline=255, width=5)
    px, m, gm = im.load(), mask.load(), grown.load()
    inn = out = edge = 0
    for y in range(H):
        for x in range(W):
            r, gg, b = px[x, y]
            if r > 170 and b > 170 and gg < 100:
                if m[x, y]: inn += 1
                elif gm[x, y]: edge += 1
                else: out += 1
    print(f.split('/')[-1], 'inside', inn, 'edge(<=3px)', edge, 'outside', out)
