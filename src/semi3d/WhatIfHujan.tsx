import React, { useLayoutEffect, useRef } from "react";
import {
  AbsoluteFill,
  Img,
  cancelRender,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  buildMesh,
  buildRain,
  cameraBasis,
  clamp,
  ease,
  hexRgb,
  mix,
  project,
  rnd,
  type Camera,
  type Tri,
  type Vec3,
} from "./world";

// Semi-3D test — 5 detik, 1080x1920, 30 fps, 150 frame.
// Teknik dari contoh AEYDAM whatif-ep03, kode ditulis sendiri:
// dunia mesh XYZ, kamera eye+target FOV 48° tetap, near-plane clip,
// depth-sort + backface culling, shading normal-matahari, fog,
// hujan terproyeksi di ruang dunia, karakter Adam billboard berjangkar
// tanah dengan tinggi dunia terkunci 1,70 m, bayangan kontak, HUD tengah.
// Batasan jujur (bukan rasterizer per-pixel contoh):
// - Segitiga di-sort per wajah (painter), bukan depth per-pixel.
// - Hujan diproyeksikan di dunia & diskala kedalaman, tapi tidak
//   diuji per-pixel terhadap mesh.
// - Adam = billboard depan (SVG master dari repo contoh), tanpa rig
//   FK/IK, tanpa lip-sync / VO. Ekspresi berganti per shot.
// - Tanpa audio.

const W = 1080;
const H = 1920;
const FOV = 48;
const MESH = buildMesh();
const RAIN = buildRain(650);
const SUN: Vec3 = [-0.4, 0.75, 0.5];
const SUN_LEN = Math.hypot(SUN[0], SUN[1], SUN[2]);
const SUN_DIR: Vec3 = [SUN[0] / SUN_LEN, SUN[1] / SUN_LEN, SUN[2] / SUN_LEN];

type Shot = {
  start: number;
  end: number;
  eye0: Vec3;
  eye1: Vec3;
  look0: Vec3;
  look1: Vec3;
  adam: Vec3;
  expr: string;
  title: string;
  subtitle: string;
  caption: string;
};

const SHOTS: Shot[] = [
  {
    // Hari 1 — wide: jalan banjir, drainase meluap.
    start: 0,
    end: 100,
    eye0: [4.5, 3.0, 14],
    eye1: [3.8, 2.8, 12],
    look0: [0, 1.5, -2],
    look1: [0, 1.4, -4],
    adam: [0, 0, 4],
    expr: "characters/Adam_expr_surprised.svg",
    title: "HARI 1",
    subtitle: "JALAN BANJIR",
    caption: "Hujan deras — drainase meluap",
  },
  {
    // Hari 2 — medium dolly: tanah jenuh, listrik rawan mati.
    start: 100,
    end: 200,
    eye0: [2.0, 2.2, 10],
    eye1: [1.5, 2.0, 8.5],
    look0: [0, 1.4, 4],
    look1: [0, 1.2, 4],
    adam: [0, 0, 4],
    expr: "characters/Adam_expr_surprised.svg",
    title: "HARI 2",
    subtitle: "LISTRIK RAWAN MATI",
    caption: "Tanah jenuh — sungai naik",
  },
  {
    // Hari 3 — close: longsor, logistik putus, siap tas darurat.
    start: 200,
    end: 300,
    eye0: [1.6, 2.0, 8.5],
    eye1: [1.2, 1.8, 7.5],
    look0: [0, 1.2, 4],
    look1: [0, 1.1, 4],
    adam: [0, 0, 4],
    expr: "characters/Adam_front.svg",
    title: "HARI 3",
    subtitle: "SIAP TAS DARURAT",
    caption: "Jauhi sungai & lereng curam",
  },
];

const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

function shadeColor(
  hex: string,
  normal: Vec3,
  depth: number,
  emissive: boolean,
): string {
  const [r, g, b] = hexRgb(hex);
  if (emissive) return hex;
  const bright =
    0.55 +
    0.45 *
      Math.max(
        0,
        normal[0] * SUN_DIR[0] + normal[1] * SUN_DIR[1] + normal[2] * SUN_DIR[2],
      );
  const haze = clamp(depth * 0.018, 0, 0.35);
  const hz: [number, number, number] = [150, 182, 208];
  const rr = Math.round(mix(r * bright, hz[0], haze));
  const gg = Math.round(mix(g * bright, hz[1], haze));
  const bb = Math.round(mix(b * bright, hz[2], haze));
  return `rgb(${clamp(rr, 0, 255)},${clamp(gg, 0, 255)},${clamp(bb, 0, 255)})`;
}

function drawWorld(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  frame: number,
  t: number,
) {
  // Langit badai (gradien seperti contoh).
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#112942");
  sky.addColorStop(0.6, "#52758b");
  sky.addColorStop(1, "#9cb7c9");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Matahari / glow jauh.
  const sunP = project(cam, [-9, 13, -28]);
  if (sunP) {
    const g = ctx.createRadialGradient(sunP[0], sunP[1], 0, sunP[0], sunP[1], 260);
    g.addColorStop(0, "rgba(255,247,220,0.85)");
    g.addColorStop(0.25, "rgba(255,245,213,0.35)");
    g.addColorStop(1, "rgba(255,241,205,0)");
    ctx.fillStyle = g;
    ctx.fillRect(sunP[0] - 260, sunP[1] - 260, 520, 520);
  }

  // Mesh: proyeksi, backface culling, depth-sort jauh -> dekat.
  type DrawTri = { pts: Array<[number, number]>; depth: number; fill: string };
  const draw: DrawTri[] = [];
  for (const tri of MESH as Tri[]) {
    const pa = project(cam, tri.a);
    const pb = project(cam, tri.b);
    const pc = project(cam, tri.c);
    if (!pa || !pb || !pc) continue;
    // Normal wajah.
    const e1: Vec3 = [tri.b[0] - tri.a[0], tri.b[1] - tri.a[1], tri.b[2] - tri.a[2]];
    const e2: Vec3 = [tri.c[0] - tri.a[0], tri.c[1] - tri.a[1], tri.c[2] - tri.a[2]];
    let n: Vec3 = [
      e1[1] * e2[2] - e1[2] * e2[1],
      e1[2] * e2[0] - e1[0] * e2[2],
      e1[0] * e2[1] - e1[1] * e2[0],
    ];
    const nl = Math.hypot(n[0], n[1], n[2]) || 1;
    n = [n[0] / nl, n[1] / nl, n[2] / nl];
    const cx = (tri.a[0] + tri.b[0] + tri.c[0]) / 3;
    const cy = (tri.a[1] + tri.b[1] + tri.c[1]) / 3;
    const cz = (tri.a[2] + tri.b[2] + tri.c[2]) / 3;
    // Wajah membelakangi kamera -> buang.
    const toEye: Vec3 = [cam.eye[0] - cx, cam.eye[1] - cy, cam.eye[2] - cz];
    if (n[0] * toEye[0] + n[1] * toEye[1] + n[2] * toEye[2] <= 0) continue;
    const depth = (pa[2] + pb[2] + pc[2]) / 3;
    draw.push({
      pts: [
        [pa[0], pa[1]],
        [pb[0], pb[1]],
        [pc[0], pc[1]],
      ],
      depth,
      fill: shadeColor(tri.color, n, depth, !!tri.emissive),
    });
  }
  draw.sort((a, b) => b.depth - a.depth);
  for (const d of draw) {
    ctx.beginPath();
    ctx.moveTo(d.pts[0][0], d.pts[0][1]);
    ctx.lineTo(d.pts[1][0], d.pts[1][1]);
    ctx.lineTo(d.pts[2][0], d.pts[2][1]);
    ctx.closePath();
    ctx.fillStyle = d.fill;
    ctx.fill();
  }

  // Hujan: tetes di ruang dunia, jatuh, panjang & alpha diskala kedalaman.
  for (const drop of RAIN) {
    const fall = 9 + rnd(drop.seed + 11) * 5;
    let y = drop.y - t * fall;
    y = ((y % 16) + 16) % 16;
    const x = drop.x + 0.22 * Math.sin(t * 2 + drop.seed);
    const p = project(cam, [x, y, drop.z]);
    if (!p || p[2] < 0.3) continue;
    const len = clamp((cam.focal * 0.12) / p[2], 6, 42);
    const alpha = clamp(0.34 + rnd(drop.seed + 8) * 0.4 - p[2] * 0.004, 0.16, 0.72);
    ctx.strokeStyle = `rgba(190,220,245,${alpha})`;
    ctx.lineWidth = Math.max(1, (W / 1080) * 1.4);
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(p[0] - len * 0.22, p[1] + len);
    ctx.stroke();
  }

  // Splash ring di genangan (proyeksi tanah, membesar & memudar).
  for (let j = 0; j < 90; j++) {
    const i = j + 9100;
    const z = -26 + rnd(i * 3) * 36;
    const x = -14 + rnd(i) * 28;
    const ph = ((t * 2.6 + rnd(i + 5)) % 1 + 1) % 1;
    const p = project(cam, [x, 0.03, z]);
    if (!p || p[2] < 0.4) continue;
    const rr = clamp((cam.focal * 0.05 * ph) / p[2], 1, 16);
    ctx.strokeStyle = `rgba(200,230,250,${0.5 * (1 - ph)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(p[0], p[1], rr, rr * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  void frame;
}

export const WhatIfHujan: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);

  // 3 shot, masing-masing sepertiga durasi (10 detik -> 100 frame per hari).
  const third = Math.floor(durationInFrames / 3);
  const shotIndex = Math.min(2, Math.floor(frame / third));
  const shotStart = shotIndex * third;
  const shotEnd = shotIndex === 2 ? durationInFrames : (shotIndex + 1) * third;
  const shot = { ...SHOTS[shotIndex], start: shotStart, end: shotEnd };
  const mid = third;
  const u = (frame - shot.start) / Math.max(1, shot.end - shot.start - 1);
  const p = ease(u);
  const t = frame / fps;
  const eye = lerp3(shot.eye0, shot.eye1, p);
  // Handheld micro-drift deterministik, sangat kecil (docs 03).
  eye[0] += 0.015 * Math.sin(t * 1.8);
  eye[1] += 0.008 * Math.sin(t * 2.2);
  const look = lerp3(shot.look0, shot.look1, p);
  const cam = cameraBasis(eye, look, W, H, FOV);

  // Proyeksi Adam: titik tanah dunia -> layar, tinggi terkunci 1,70 m.
  const adamGround = project(cam, shot.adam);
  const adamDepth = adamGround ? adamGround[2] : 8;
  const adamHeightPx = (cam.focal * 1.7) / Math.max(0.5, adamDepth);
  const adamWidthPx = adamHeightPx * (410 / 810);
  const adamX = adamGround ? adamGround[0] - adamWidthPx / 2 : W / 2;
  const adamY = adamGround
    ? adamGround[1] - adamHeightPx + Math.sin(t * 3.2) * 4
    : H - adamHeightPx;
  const shadowRx = Math.max(14, adamHeightPx * 0.21);

  useLayoutEffect(() => {
    const handle = delayRender(`WhatIfHujan frame ${frame}`, {
      timeoutInMilliseconds: 180000,
    });
    try {
      const canvas = ref.current;
      if (!canvas) throw new Error("Missing canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Missing 2d context");
      drawWorld(ctx, cam, frame, t);
      continueRender(handle);
    } catch (e) {
      cancelRender(e instanceof Error ? e : new Error(String(e)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame]);

  // Petir sekali di ~frame 60 (t=2.0s), seperti contoh.
  const dt = t - 2.0;
  const flash =
    dt >= 0 && dt < 0.28 ? (1 - dt / 0.28) * 0.34 * (dt < 0.05 ? 1 : 0.55) : 0;

  const titleOpacity = clamp((frame - shot.start + 1) / 7);
  const titleY = shot.start === 0 && frame < mid ? 290 : 235;

  return (
    <AbsoluteFill style={{ background: "#122638" }}>
      <canvas ref={ref} width={W} height={H} style={{ width: "100%", height: "100%" }} />

      {/* Bayangan kontak Adam */}
      {adamGround && (
        <div
          style={{
            position: "absolute",
            left: adamGround[0] - shadowRx + shadowRx * 0.16,
            top: adamGround[1] - shadowRx * 0.2,
            width: shadowRx * 2,
            height: shadowRx * 0.4,
            borderRadius: "50%",
            background:
              "radial-gradient(ellipse, rgba(16,36,56,0.45) 0%, rgba(16,36,56,0) 70%)",
          }}
        />
      )}

      {/* Adam billboard — SVG master dari repo contoh */}
      {adamGround && (
        <div
          style={{
            position: "absolute",
            left: adamX,
            top: adamY,
            width: adamWidthPx,
            height: adamHeightPx,
          }}
        >
          <Img
            src={staticFile(shot.expr)}
            style={{ width: "100%", height: "100%" }}
          />
        </div>
      )}

      {/* Petir */}
      {flash > 0 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `rgba(210,230,255,${flash})`,
          }}
        />
      )}

      {/* Vignette + fade atas/bawah */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse at center, transparent 60%, rgba(9,29,37,0.32) 100%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 470,
          background:
            "linear-gradient(180deg, rgba(8,21,37,0.86) 0%, rgba(8,21,37,0) 100%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 500,
          background:
            "linear-gradient(180deg, rgba(8,21,37,0) 0%, rgba(8,21,37,0.84) 100%)",
        }}
      />

      {/* HUD */}
      <div
        style={{
          position: "absolute",
          top: 99,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          opacity: titleOpacity,
        }}
      >
        <div
          style={{
            color: "#efd09a",
            fontFamily: "sans-serif",
            fontWeight: 800,
            fontSize: 36,
            letterSpacing: 4,
          }}
        >
          AEYDAM
        </div>
        <div
          style={{
            marginTop: 18,
            color: "white",
            fontFamily: "sans-serif",
            fontWeight: 900,
            fontSize: frame < mid ? 108 : 73,
            lineHeight: 1,
            textAlign: "center",
            textShadow: "0 8px 40px rgba(0,0,0,0.6)",
          }}
        >
          {shot.title}
        </div>
        <div
          style={{
            marginTop: 14,
            color: "#f4d398",
            fontFamily: "sans-serif",
            fontWeight: 700,
            fontSize: 44,
            letterSpacing: 2,
          }}
        >
          {shot.subtitle}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: titleY + 180,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            background: "rgba(9,29,45,0.70)",
            color: "#cfe6f4",
            fontFamily: "sans-serif",
            fontWeight: 700,
            fontSize: 26,
            letterSpacing: 3,
            padding: "10px 28px",
            borderRadius: 19,
          }}
        >
          SIMULASI • BUKAN KLAIM CUACA
        </div>
      </div>

      {/* Caption bawah, rata tengah */}
      <div
        style={{
          position: "absolute",
          bottom: 150,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            background: "rgba(8,23,40,0.74)",
            color: "white",
            fontFamily: "sans-serif",
            fontWeight: 600,
            fontSize: 40,
            padding: "20px 36px",
            borderRadius: 20,
            textAlign: "center",
          }}
        >
          {shot.caption}
        </div>
      </div>

      {/* Progress + frame counter */}
      <div
        style={{
          position: "absolute",
          bottom: 90,
          left: 120,
          right: 120,
          height: 5,
          background: "rgba(211,228,237,0.28)",
          borderRadius: 3,
        }}
      >
        <div
          style={{
            width: `${((frame + 1) / durationInFrames) * 100}%`,
            height: "100%",
            background: "#eac681",
            borderRadius: 3,
          }}
        />
      </div>
      <div
        style={{
          position: "absolute",
          top: 48,
          right: 48,
          color: "rgba(255,255,255,0.85)",
          fontFamily: "monospace",
          fontSize: 30,
        }}
      >
        f {String(frame).padStart(3, "0")} / {durationInFrames}
      </div>
    </AbsoluteFill>
  );
};
