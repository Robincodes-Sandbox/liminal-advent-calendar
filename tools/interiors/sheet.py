# Lays crop runs out as one sheet. python3 tools/interiors/sheet.py OUT.png DAYS PREFIX:LABEL [PREFIX:LABEL ...]
# Each PREFIX:LABEL is one row, from PREFIX-dN.png for each day (crops.mjs), labelled "day N LABEL".
import sys
from PIL import Image, ImageDraw
out, days, rows = sys.argv[1], [int(d) for d in sys.argv[2].split(',')], [a.split(':', 1) for a in sys.argv[3:]]
H = 360
built = []
for prefix, label in rows:
    ims = []
    for d in days:
        try:
            im = Image.open(f'{prefix}-d{d}.png').convert('RGB')
        except FileNotFoundError:
            continue
        ims.append((im.resize((int(im.width * H / im.height), H)), f'day {d} {label}'))
    built.append(ims)
W = max(sum(i.width + 10 for i, _ in r) + 10 for r in built)
sheet = Image.new('RGB', (W, len(built) * (H + 20) + 20), (12, 12, 12)); dr = ImageDraw.Draw(sheet)
for k, ims in enumerate(built):
    x = 10
    for im, l in ims:
        sheet.paste(im, (x, 20 + k * (H + 20))); dr.text((x + 4, 22 + k * (H + 20)), l, fill=(230, 200, 120)); x += im.width + 10
sheet.save(out); print(out, sheet.size)
