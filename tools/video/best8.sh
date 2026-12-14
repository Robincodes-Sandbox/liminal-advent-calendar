#!/bin/sh
# best8.sh REC OUT.mp4 : the eight-door showcase for X (Robin, 14 December 2026). Music only, no game sound.
# REC is one recording of doors 1, 14, 2, 17, 16, 15, 23, 13 pressed at 1, 11, 21 ... 71 s:
#   node tools/video/record.mjs REC --w 1280 --h 720 --days 1,14,2,17,16,15,23,13 --presses 1,11,21,31,41,51,61,71 \
#     --seconds 83 --close 1:2.3,14:2.7:0.05:0.7,2:2.3:-0.3,17:3.3:-0.3:0.5,16:2.6:0.5:-0.4,15:3.5:0.3:-0.4,23:3.0:0.9:-0.3,13:3.4:0.3
# Seven doors at 3 s and the last at 5.5 s (the wheel stares, is snatched back, and the room holds). The music (video/music/best8-a.mp3, 80 BPM, plan music-plan-best8.json) has
# its bars at 3.02, 6.02, 9.02 ... s, so starting it at 6.0 puts a bar's first kick 20 ms after every cut.
set -e
rec=$1 out=$2
here=$(cd "$(dirname "$0")" && pwd)
music=$here/../../video/music/best8-a.mp3
spans=${SPANS:-4.2:3,14.5:3,23.3:3,35.2:3,44.3:3,54.7:3,65.2:3,75.0:5.5}
tmp=$(mktemp -d /tmp/best8.XXXXXX)
len=$(python3 - "$rec" "$tmp" "$spans" <<'EOF'
import os, sys
rec, tmp, spans = sys.argv[1:4]
n = 0
for s in spans.split(','):
    a, l = map(float, s.split(':'))
    for i in range(round(l * 60)):
        os.link(f'{rec}/frames/f{round(a * 60) + i:05d}.png', f'{tmp}/f{n:05d}.png'); n += 1
print(n / 60)
EOF
)
fo=$(python3 -c "print($len-0.6)")
ao=$(python3 -c "print($len-1.6)")
ffmpeg -hide_banner -v error -y -framerate 60 -i "$tmp/f%05d.png" -i "$music" \
  -filter_complex "[0:v]fade=t=in:st=0:d=0.2,fade=t=out:st=$fo:d=0.6,format=yuv420p[v];[1:a]aresample=48000,atrim=6.0:$(python3 -c "print(6.0+$len)"),asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st=$ao:d=1.6,loudnorm=I=-18:TP=-2:LRA=7[a]" \
  -map "[v]" -map "[a]" -t "$len" -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$out"
rm -rf "$tmp"
echo "$out $len s"
