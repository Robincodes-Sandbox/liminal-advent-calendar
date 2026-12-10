#!/bin/sh
# build.sh MONTAGE_REC MUSIC OUT.mp4 LEN : frames to H.264, the music alone under it (no game sound), fades
set -e
rec=$1 music=$2 out=$3 len=$4
fo=$(python3 -c "print($len-1.0)")
ffmpeg -hide_banner -v error -y -framerate 60 -i "$rec/frames/f%05d.png" -i "$music" \
  -filter_complex "[0:v]fade=t=in:st=0:d=0.25,fade=t=out:st=$fo:d=1.0,format=yuv420p[v];[1:a]atrim=0:$len,asetpts=PTS-STARTPTS,afade=t=out:st=$fo:d=1.0,loudnorm=I=-18:TP=-2:LRA=7[a]" \
  -map "[v]" -map "[a]" -t "$len" -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$out"
