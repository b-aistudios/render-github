#!/usr/bin/env python3
"""Parametrized build for Vivian Storytelling Jokes episodes 21-26 (GitHub Actions).
Same template as episode 20 (local v2, frame-QC passed):
  90.00s, 1080x1920, 24fps, H.264+AAC, Aria VO in 7 segments, running-text ASS
  boxes slide-up+fade, punchlines YELLOW (&H0000FFFF - v1 bug was cyan &H00F2E13C),
  badge top WITHOUT any Vivian watermark, joke counter top, Twemoji 1F602 emoji
  (pre-rendered transparent PNGs - PIL convert('RGBA'); ffmpeg scale flattens
  palette transparency to a green square, v1 bug).
Revisions vs ep20:
  - Badge reads only "STORYTELLING JOKES (NN)" - no "VIVIAN" anywhere.
  - Remotion "triggered" meme SFX at each joke-to-joke transition (4 per video),
    placed in the 0.7s gaps between VO segments, volume 0.5.
Usage:
  python3 build_episode.py --ep 21 --work vivian-batch --out out/ep21.mp4
Layout under --work:
  manifest.json, vo/epNN/vo-*.mp3, backgrounds/epNN.mp4,
  assets/music.m4a, assets/triggered.wav, assets/emoji-300.png, assets/emoji-170.png
"""
import argparse, json, os, subprocess, sys

TOTAL = 90.0
JOKE_GAP = 0.7  # gap after j1..j4 (joke-to-joke transitions, holds the triggered SFX)
SEG_ORDER = ["hook", "j1", "j2", "j3", "j4", "j5", "cta"]

def fmt(t):
    t = max(0.0, t)
    h = int(t // 3600); m = int((t % 3600) // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", type=int, required=True)
    ap.add_argument("--work", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    ep = a.ep
    W = a.work
    with open(os.path.join(W, "manifest.json")) as f:
        manifest = json.load(f)
    eps_list = manifest["episodes"] if isinstance(manifest, dict) else manifest
    eps = {e["ep"]: e for e in eps_list}
    if ep not in eps:
        print(f"ERROR: episode {ep} not in manifest")
        sys.exit(1)
    info = eps[ep]
    segs = {s["name"]: s for s in info["segments"]}
    vo_total = sum(segs[n]["duration"] for n in SEG_ORDER)
    print(f"ep{ep} theme={info['theme']} words={info['word_count']} vo_total={vo_total:.2f}s")

    # ---- timeline: intro + segments + gaps; joke gaps fixed 0.7s, others adaptive ----
    intro, gap_hook, gap_cta = 1.0, 0.7, 0.7
    outro = TOTAL - (intro + vo_total + gap_hook + gap_cta + 4 * JOKE_GAP)
    if outro < 0.3:
        intro, gap_hook, gap_cta = 0.5, 0.3, 0.3
        outro = TOTAL - (intro + vo_total + gap_hook + gap_cta + 4 * JOKE_GAP)
    if outro < 0.2:
        outro = 0.2
        total = intro + vo_total + gap_hook + gap_cta + 4 * JOKE_GAP + outro
        print(f"WARNING: VO too long for 90.0s (vo_total={vo_total:.2f}); total extended to {total:.2f}s")
    else:
        total = TOTAL
    gaps = {"hook": gap_hook, "j1": JOKE_GAP, "j2": JOKE_GAP, "j3": JOKE_GAP,
            "j4": JOKE_GAP, "j5": gap_cta, "cta": 0.0}
    timeline = []
    t = intro
    for name in SEG_ORDER:
        s = segs[name]
        timeline.append((name, t, s["duration"], s["phrases"]))
        t += s["duration"] + gaps[name]
    print(f"timeline ends {t - gaps['cta']:.2f}s, total {total:.2f}s, outro {outro:.2f}s")

    bg = os.path.join(W, "backgrounds", f"ep{ep}.mp4")
    music = os.path.join(W, "assets", "music.m4a")
    trig = os.path.join(W, "assets", "triggered.wav")
    emoji300 = os.path.join(W, "assets", "emoji-300.png")
    emoji170 = os.path.join(W, "assets", "emoji-170.png")
    ass_path = os.path.join(os.path.dirname(a.out) or ".", f"ep{ep}.ass")
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)

    # ---- ASS ----
    header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Hook,DejaVu Sans,64,&H00FFFFFF,&H00FFFFFF,&H00000000,&HE6000000,-1,0,0,0,100,100,0,0,4,0,0,5,60,60,60,1
Style: Normal,DejaVu Sans,58,&H00FFFFFF,&H00FFFFFF,&H00000000,&HE6000000,-1,0,0,0,100,100,0,0,4,0,0,5,60,60,60,1
Style: Punch,DejaVu Sans,62,&H00000000,&H00000000,&H00000000,&H0000FFFF,-1,0,0,0,100,100,0,0,4,0,0,5,60,60,60,1
Style: CTA,DejaVu Sans,60,&H00FFFFFF,&H00FFFFFF,&H00000000,&HE6000000,-1,0,0,0,100,100,0,0,4,0,0,5,60,60,60,1
Style: Badge,DejaVu Sans,34,&H00000000,&H00000000,&H00000000,&H00FFFFFF,-1,0,0,0,100,100,0,0,4,0,0,8,60,60,70,1
Style: Count,DejaVu Sans,36,&H00FFFFFF,&H00FFFFFF,&H00000000,&HE6000000,-1,0,0,0,100,100,0,0,4,0,0,8,60,60,150,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []
    events.append(f"Dialogue: 0,0:00:00.00,{fmt(total)},Badge,,0,0,0,,{{\\fad(300,300)}}STORYTELLING JOKES ({ep})")
    labels = {"hook": "HOOK", "j1": "JOKE 1 / 5", "j2": "JOKE 2 / 5", "j3": "JOKE 3 / 5",
              "j4": "JOKE 4 / 5", "j5": "JOKE 5 / 5", "cta": "YOUR TURN"}
    for name, start, dur, phrases in timeline:
        events.append(f"Dialogue: 0,{fmt(start)},{fmt(start+dur)},Count,,0,0,0,,{{\\fad(200,200)}}{labels[name]}")
        words = [len(p[0].split()) for p in phrases]
        total_w = sum(words) or 1
        pt = start
        for (text, kind), w in zip(phrases, words):
            pdur = dur * w / total_w
            style = {"hook": "Hook", "normal": "Normal", "punch": "Punch", "cta": "CTA"}[kind]
            events.append(f"Dialogue: 0,{fmt(pt)},{fmt(pt+pdur)},{style},,0,0,0,,"
                          f"{{\\move(540,1060,540,1020,0,250)\\fad(180,180)}}{text}")
            pt += pdur
    with open(ass_path, "w") as f:
        f.write(header + "\n".join(events) + "\n")
    print(f"ASS written: {len(events)} events -> {ass_path}")

    # ---- punchline pop times + triggered SFX times (joke gaps: end of j1..j4) ----
    punch_times = []
    for name, start, dur, phrases in timeline:
        words = [len(p[0].split()) for p in phrases]
        total_w = sum(words) or 1
        pt = start
        for (text, kind), w in zip(phrases, words):
            pdur = dur * w / total_w
            if kind == "punch":
                punch_times.append(pt)
                break
            pt += pdur
    seg_start = {n: s for n, s, _, _ in timeline}
    seg_dur = {n: d for n, _, d, _ in timeline}
    trig_times = [seg_start[n] + seg_dur[n] for n in ("j1", "j2", "j3", "j4")]
    print("punchline pops at:", [round(x, 2) for x in punch_times])
    print("triggered SFX at:", [round(x, 2) for x in trig_times])

    # ---- ffmpeg ----
    # inputs: 0=bg, 1..7=VO, 8=music, 9..12=triggered, 13=emoji300, 14..=emoji170
    cmd = ["ffmpeg", "-y", "-stream_loop", "13", "-i", bg]
    for n in SEG_ORDER:
        cmd += ["-i", os.path.join(W, "vo", f"ep{ep}", segs[n]["file"].split("/")[-1])]
    cmd += ["-i", music]
    for _ in range(4):
        cmd += ["-i", trig]
    cmd += ["-i", emoji300]
    for _ in punch_times:
        cmd += ["-i", emoji170]

    nseg = len(SEG_ORDER)
    mi = 1 + nseg            # music input index
    ti = mi + 1              # first triggered input index
    ei = ti + 4              # emoji300 input index

    # VO mix
    adelay = [f"[{i+1}:a]adelay={int(seg_start[n]*1000)}|{int(seg_start[n]*1000)}[vo{i}]"
              for i, n in enumerate(SEG_ORDER)]
    vo_mix = ";".join(adelay) + ";" + "".join(f"[vo{i}]" for i in range(nseg)) + \
        f"amix=inputs={nseg}:normalize=0,volume=1.0[vo]"
    # triggered SFX mix (0.697s each, in the 0.7s joke gaps, volume 0.5)
    tdelay = [f"[{ti+k}:a]adelay={int(tt*1000)}|{int(tt*1000)},volume=0.5[tr{k}]"
              for k, tt in enumerate(trig_times)]
    tr_mix = ";".join(tdelay) + ";" + "".join(f"[tr{k}]" for k in range(4)) + \
        "amix=inputs=4:normalize=0[tr]"
    music_chain = (f"[{mi}:a]aloop=loop=-1:size=2e+09,atrim=0:{total},"
                   f"volume=0.30,afade=t=in:st=0:d=1,afade=t=out:st={total-2}:d=2[mus]")
    audio_mix = "[vo][tr][mus]amix=inputs=3:normalize=0[aout]"

    steps = [f"[0:v]trim=0:{total},setpts=PTS-STARTPTS,fps=24,format=yuv420p[v0]"]
    steps.append(f"[v0]subtitles={ass_path}[vsub]")
    vlabel = "vsub"
    steps.append(f"[{vlabel}][{ei}:v]overlay=x=(W-w)/2:y='240-26*abs(sin(2*PI*t*1.6))':enable='between(t,0,6)'[vhook]")
    vlabel = "vhook"
    for k, pt in enumerate(punch_times):
        ein = ei + 1 + k
        steps.append(f"[{vlabel}][{ein}:v]overlay=x=W-w-60:y=1450:enable='between(t,{pt:.2f},{pt+1.4:.2f})'[vp{k}]")
        vlabel = f"vp{k}"
    filter_complex = ";".join(steps) + ";" + vo_mix + ";" + tr_mix + ";" + music_chain + ";" + audio_mix

    cmd += ["-filter_complex", filter_complex,
            "-map", f"[{vlabel}]", "-map", "[aout]",
            "-t", str(total),
            "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart",
            a.out]
    print("running ffmpeg...")
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print(r.stdout[-2000:])
        print(r.stderr[-4000:])
        sys.exit(1)
    print("ffmpeg OK")
    print("done:", a.out)

if __name__ == "__main__":
    main()
