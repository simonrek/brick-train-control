#!/bin/bash
# Makes the demo video on a Mac without a browser: bash docs/demo/make.sh
# Needs node, ffmpeg and swift (Xcode command line tools).
set -e; cd "$(dirname "$0")"; export APP="${APP:-$(cd ../.. && pwd)}"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
# letter shapes come from the fonts on this Mac and stay out of git
[ -s fonts.json ] || swift fonts.swift > fonts.json
node music.mjs; mv music.f32 "$T"
ALL=$((34*60)); STEP=170  # seconds and pictures a second, as in film.mjs
for ((a=0; a<ALL; a+=STEP)); do echo $a; done | xargs -P 8 -I{} bash -c 'd='"$T"'/{}; node film.mjs $d range {} $(({}+'$STEP')) && sips -s format png $d/*.svg --out '"$T"' >/dev/null 2>&1 && rm -r $d'
[ "$(ls "$T"/*.png | wc -l)" -eq $ALL ]
ffmpeg -loglevel error -y -framerate 60 -i "$T/%05d.png" -f f32le -ar 48000 -ac 2 -i "$T/music.f32" -af loudnorm=I=-15:TP=-1.5 -ar 48000 -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -shortest brick-train-control.mp4
# silent preview for the README: the station and the stop signal
ffmpeg -loglevel error -y -i brick-train-control.mp4 -vf "select='between(t,12,17.98)+between(t,23,28.98)',setpts=N/60/TB,fps=12,scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" preview.gif
