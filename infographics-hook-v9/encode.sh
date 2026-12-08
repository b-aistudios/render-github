#!/bin/bash
# Encode the exported frames + the 26-input SFX mix into the final MP4.
# Same mix as local: amix duration=longest (NOT first — v5's bug silenced
# everything after 4.6s), limiter 0.85, volume 0.9.
set -e
ffmpeg -y -framerate 30 -i frames/f%05d.png \
  -i sfx/bed.wav -i sfx/click.wav -i sfx/whoosh.wav -i sfx/whoosh.wav \
  -i sfx/clank.wav -i sfx/slam.wav -i sfx/creak.wav -i sfx/whoosh.wav \
  -i sfx/slide.wav -i sfx/pop.wav -i sfx/pop.wav -i sfx/pop.wav \
  -i sfx/pop.wav -i sfx/pop.wav -i sfx/pop.wav -i sfx/pop.wav \
  -i sfx/pop.wav -i sfx/pop.wav -i sfx/pop.wav -i sfx/whoosh.wav \
  -i sfx/cascade.wav -i sfx/flutter.wav -i sfx/flutter.wav \
  -i sfx/sparkle.wav -i sfx/sparkle.wav -i sfx/room.wav \
  -filter_complex "[1:a]volume=0.5,adelay=0[bed];[2:a]volume=1.0,adelay=800[clk];[3:a]volume=1.2,adelay=1000[w1];[4:a]volume=1.2,adelay=2500[w2];[5:a]volume=1.0,adelay=3850[cl];[6:a]volume=1.0,adelay=4050[s];[7:a]volume=0.9,adelay=4100[cr];[8:a]volume=1.2,adelay=4850[w5];[9:a]volume=0.8,adelay=5150[sl];[10:a]volume=1.0,adelay=5350[p1];[11:a]volume=1.0,adelay=5440[p2];[12:a]volume=1.0,adelay=5530[p3];[13:a]volume=1.0,adelay=5620[p4];[14:a]volume=1.0,adelay=6450[p5];[15:a]volume=1.0,adelay=7650[q1];[16:a]volume=1.0,adelay=7730[q2];[17:a]volume=1.0,adelay=7810[q3];[18:a]volume=1.0,adelay=7890[q4];[19:a]volume=1.0,adelay=7970[q5];[20:a]volume=1.2,adelay=8850[w9];[21:a]volume=1.0,adelay=9100[ca];[22:a]volume=0.9,adelay=9200[f1];[23:a]volume=0.9,adelay=9400[f2];[24:a]volume=0.8,adelay=9350[sp1];[25:a]volume=0.8,adelay=9650[sp2];[26:a]volume=0.6,adelay=4600[rm];[bed][clk][w1][w2][cl][s][cr][w5][sl][p1][p2][p3][p4][p5][q1][q2][q3][q4][q5][w9][ca][f1][f2][sp1][sp2][rm]amix=inputs=26:normalize=0:duration=longest:dropout_transition=0,alimiter=limit=0.85,volume=0.9,apad,atrim=0:10[mix]" \
  -map 0:v -map "[mix]" -c:v libx264 -pix_fmt yuv420p -crf 18 \
  -movflags +faststart -c:a aac -b:a 128k -t 10 hook-10s-v9.mp4
