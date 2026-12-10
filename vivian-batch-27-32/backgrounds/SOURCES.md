# Vivian batch 27-32 backgrounds — SOURCES

## IMPORTANT: these are REAL STOCK FOOTAGE, not AI-generated video

The built-in AI video generator is region-blocked for this account
(`media.generate_video` returns 403 video_not_available), so the planned
AI-generated moving backgrounds could not be produced. These 6 backgrounds
are real driving footage downloaded free from Pexels (Pexels License, free
for commercial use, no attribution required, no login, no payment).
Do NOT present them as AI-generated. The user did not explicitly approve
this fallback; it is documented here so the parent agent / user can decide.

## Loop method (all 6)

`build-loops.sh`: 8s window from the raw clip, scaled to cover and
center-cropped to 1080x1920, 24fps, then ffmpeg `xfade=fade` duration 1s
at offset 6s: the last 1s of the first 7s crossfades into the first 1s.
Output: exactly 7.00s, H.264, no audio, 0 black frames (blackdetect).
Seam metric = mean absolute per-pixel difference (0-255) between the
first frame (t=0.05) and the last frame (t=6.95); motion metric = same
between t=1s and t=5s. The 1s crossfade dissolves the seam, so a seam
value close to the motion value is expected and fine for fast driving
footage (the two compared frames are ~0.9s apart in the source).

## Per episode

### ep27 — rainy city street at night
- Source: Pexels, "Dashcam Footage of a Wet Road" by ANTONIS KARAMPALIS
  https://www.pexels.com/video/dashcam-footage-of-a-wet-road-13858526/
- Raw: `raw/ep27-rainy-city.mp4`, 1920x1080, 120.00s, 50fps, 86.7 MB
- Window: 2s-10s (green highway signs + wet-asphalt neon reflections)
- Loop: `ep27.mp4`, 10.4 MB. Seam 24.74, motion 31.53
- Visual verdict: PASS. Dashcam night drive, wet road, neon reflections,
  road centered. Dashboard strip at bottom of frame.

### ep28 — coastal cliff road at sunset
- Source: Pexels, "A Man Driving His Motorcycle" by ROMAN ODINTSOV
  https://www.pexels.com/video/a-man-driving-his-motorcycle-6664273/
- Raw: `raw/ep28-coastal-sunset.mp4`, 2160x3744, 16.85s, 29.97fps, 33.0 MB
- Window: 1s-9s
- Loop: `ep28.mp4`, 6.7 MB. Seam 17.32, motion 33.32
- Visual verdict: PASS. Follow-shot from a car behind a motorcycle:
  ocean on the left, cliff on the right, golden late-afternoon light,
  road centered, continuous forward motion. NOT a pure POV shot and
  the light is golden-hour rather than a low sunset, but it is the
  closest real coastal-cliff driving clip found. Rejected alternates:
  32391975 (side tracking shot of a car, daylight, no ocean in frame),
  4434242 (POV but mountain road, no ocean), 15341707 (overcast bay
  bridge, no cliff, no sunset).

### ep29 — autumn forest road
- Source: Pexels, "A car driving down a road in the fall" by Anna Chip
  https://www.pexels.com/video/a-car-driving-down-a-road-in-the-fall-19807320/
- Raw: `raw/ep29-autumn-forest.mp4`, 1080x1920, 32.43s, 60fps, 23.5 MB
- Window: 2s-10s
- Loop: `ep29.mp4`, 27.1 MB. Seam 41.06, motion 51.41
- Visual verdict: PASS. POV drive, road centered, orange/yellow/green
  autumn canopy, car hood at bottom. Seam value is high because
  dappled forest light changes fast over 0.9s, but first/last frames
  show the same stretch of road and the 1s dissolve hides the change.

### ep30 — desert highway at midday
- Source: Pexels, "Dash Camera Footage Of Traveling A Road Built On A Desert"
  by Ricky Esquivel
  https://www.pexels.com/video/dash-camera-footage-of-traveling-a-road-built-on-a-desert-3059073/
- Raw: `raw/ep30-desert-highway.mp4`, 1920x1080, 19.90s, 23.98fps, 14.9 MB
- Window: 2s-10s
- Loop: `ep30.mp4`, 4.4 MB. Seam 5.76, motion 10.77
- Visual verdict: PASS. POV desert highway, open road, distant mesas/
  mountains, bright midday. Cleanest seam of the batch. Motion value is
  lower because the distant landscape moves slowly, but the road
  markings and foreground move clearly.

### ep31 — snowy mountain pass, snow-covered pines
- Source: Pexels, "Scenic Winter Drive Through Snowy Forest" by Cemrecan Yurtman
  https://www.pexels.com/video/scenic-winter-drive-through-snowy-forest-30829392/
- Raw: `raw/ep31-snowy-pass.mp4`, 2160x3840, 10.00s, 30fps, 73.3 MB
- Window: 0.5s-8.5s
- Loop: `ep31.mp4`, 25.7 MB. Seam 35.89, motion 28.77
- Visual verdict: PASS. Forward drive on a snow-covered road lined with
  snow-covered pines on both sides, road centered. Note: it is a forest
  pass rather than a high rocky mountain pass; the first alternate
  (Rohtang Pass, 35058290) had dramatic snowy peaks but no pines at all,
  so the pine-lined forest clip was chosen as the closer match to the
  brief.

### ep32 — tropical palm-lined road, bright sun
- Source: Pexels, "POV Motorcycle Ride on Palm-Lined Street" by Jade Dragon
  https://www.pexels.com/video/pov-motorcycle-ride-on-palm-lined-street-37667010/
- Raw: `raw/ep32-tropical-palms.mp4`, 1080x1920, 27.83s, 30fps, 27.1 MB
- Window: 2s-10s
- Loop: `ep32.mp4`, 8.3 MB. Seam 34.27, motion 40.82
- Visual verdict: PASS. True POV motorcycle ride down a palm-lined
  street, bright sun, road centered. Handlebars/speedometer occupy the
  bottom ~25% of the frame (same as the dashcam hoods in ep27/ep29).
  Rejected alternate: 32524945 Las Terrenas beach road (camera creeps
  behind a parked car the whole clip, almost no motion, visible license
  plate) and 4802526 (side-window view, road not centered, overcast).

## Rejected / deleted
The 6 JSON error files from the failed AI-generation attempt were deleted
from `raw/` first. Rejected stock alternates were also deleted after
visual checks (see notes above); only the 6 chosen raw clips remain in
`raw/`.
