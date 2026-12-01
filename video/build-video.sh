#!/usr/bin/env bash
# Assemble the Little Moon, Big Sky entry video (1920x1080, 25s, 30fps):
#   frames 0-329  : scene A (prompt typed) + scene B (agent writes the game)
#                   rendered by video/frames.py — ONLY the first 330 of its
#                   750 frames; its gameplay frames are NOT used, the real
#                   browser capture below replaces them
#   frames 330-749: scene C (the game running) — real headless-Chrome
#                   screenshots of game/index.html, one per sim step
# then lay make.fun's official 16:9 referral end card over the last 2.5s
# (press-kit guide) with bos's referral code typed into its field.
set -euo pipefail
cd "$(dirname "$0")"

CODE="zbjspkgk"
FONT="/tmp/JetBrainsMono-Bold.ttf"
CARD="../assets/makefun-card-16x9-transparent.webm"

# 1. one numbered sequence for ffmpeg
rm -rf clip-frames && mkdir -p clip-frames
i=0
for f in $(ls frames/f*.png | head -330); do
  cp "$f" "clip-frames/f$(printf %04d $i).png"
  i=$((i + 1))
done
for f in frames-game/g*.png; do
  cp "$f" "clip-frames/f$(printf %04d $i).png"
  i=$((i + 1))
done
echo "clip frames: $i (expect 750 = 25.0s at 30fps)"

# 2. frames -> clip (silent audio track so X sees a normal video)
ffmpeg -y -v error -framerate 30 -i clip-frames/f%04d.png \
  -f lavfi -i anullsrc=channel_layout=stereo:sample_rate=44100 \
  -c:v libx264 -pix_fmt yuv420p -crf 18 -c:a aac -shortest clip.mp4

D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 clip.mp4)
echo "clip duration: ${D}s"

# 3. end card over the last 2.5s, code typed in once the field rests
#    (16:9 numbers from https://make.fun/press/llms.txt)
W=1920 H=1080 LEN=2.5 REST=1.433 CX=432 CY=694 CW=5 CH=77 MID=733 SIZE=62 HOLD=0
T=$(awk "BEGIN{print $D + $HOLD - $LEN}")
ffmpeg -y -v error -i clip.mp4 -c:v libvpx-vp9 -i "$CARD" -filter_complex "
[0:v]scale=$W:$H:force_original_aspect_ratio=increase,crop=$W:$H,setsar=1,fps=60,tpad=stop_mode=clone:stop_duration=$HOLD,format=yuva420p,split[clip][soft];
[soft]gblur=sigma=28,eq=saturation=0.35,fade=t=in:st=$T:d=0.8:alpha=1[soft];
[clip][soft]overlay[bg];
[1:v]format=yuva420p,setpts=PTS-STARTPTS+$T/TB[card];
[bg][card]overlay=eof_action=pass,
drawbox=x=$CX-2:y=$CY-2:w=$CW+4:h=$CH+4:color=white:t=fill:enable='gte(t,$T+$REST)',
drawtext=fontfile=$FONT:text=$CODE:fontsize=$SIZE:fontcolor=0x191419:x=$CX:y=$MID-(ascent-descent)/2:enable='gte(t,$T+$REST)'[v]" \
  -map '[v]' -map '0:a?' -c:v libx264 -pix_fmt yuv420p -crf 18 -c:a aac -movflags +faststart video-for-x.mp4

ffprobe -v error -show_entries format=duration,size -show_entries stream=width,height,codec_name -of default=nw=1 video-for-x.mp4
echo "built: video-for-x.mp4"
