#!/bin/bash
# Build 7.00s seamless loops from raw stock clips.
# Window: 8s starting at offset S; scale/crop to 1080x1920 @24fps;
# xfade the last 1s of the first 7s into the first 1s -> exactly 7.00s.
set -e
RAW=~/workspace/vivian-reels/batch-27-32/backgrounds/raw
OUT=~/workspace/vivian-reels/batch-27-32/backgrounds
mkdir -p "$OUT"

build() {
  local ep="$1" src="$2" start="$3"
  echo "== $ep : $src @ ${start}s =="
  ffmpeg -v error -y -ss "$start" -t 8 -i "$RAW/$src" -filter_complex \
    "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=24,split[a][b];[a]trim=0:7,setpts=PTS-STARTPTS[v1];[b]trim=0:1,setpts=PTS-STARTPTS[v2];[v1][v2]xfade=transition=fade:duration=1:offset=6,format=yuv420p[out]" \
    -map "[out]" -c:v libx264 -crf 18 -preset medium -an -t 7 "$OUT/$ep.mp4"
  ffprobe -v error -show_entries format=duration -show_entries stream=width,height,r_frame_rate,codec_name -of default=noprint_wrappers=1 "$OUT/$ep.mp4"
}

build ep27 ep27-rainy-city.mp4 2
build ep28 ep28-coastal-sunset.mp4 1
build ep29 ep29-autumn-forest.mp4 2
build ep30 ep30-desert-highway.mp4 2
build ep31 ep31-snowy-pass.mp4 0.5
build ep32 ep32-tropical-palms.mp4 2
ls -la "$OUT"/*.mp4
