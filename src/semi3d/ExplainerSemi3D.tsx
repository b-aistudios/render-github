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

// Explainer Semi-3D 10 detik — "Kenapa langit biru?"
// Desain dari analisa hook 3 detik: gerakan dulu, kontras biru vs
// matahari kuning, satu pertanyaan besar, Adam natap kamera.
// Lingkungan ikut didesain + dianimasikan, bukan latar diam:
// kota mesh XYZ siang hari, sinar matahari jalan dari langit ke
// tanah (beat 1), pecah jadi spektrum di udara (beat 2), partikel
// biru menyebar ke segala arah di ruang 3D (beat 3). Kamera dolly,
// bukan zoom crop. 1080x1920, 30 fps, 300 frame, 3 beat x 100f.
// VO Aria (Muse) terpisah, di-mux lokal setelah render — file:
// out/langit-biru-vo-aria.mp3 (7,42 dtk).

const W = 1080;
const H = 1920;
const FOV = 48;
const MESH = buildMesh();
const SUN: Vec3 = [-0.4, 0.75, 0.5];
const SUN_LEN = Math.hypot(SUN[0], SUN[1], SUN[2]);
const SUN_DIR: Vec3 = [SUN[0] / SUN_LEN, SUN[1] / SUN_LEN, SUN[2] / SUN_LEN];
const RAINBOW = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#3b82f6", "#8b5cf6"];

type Shot = {
  start: number;
  end: number;
  eye0: Vec3;
  eye1: Vec3;
  look0: Vec3;
  look1: Vec3;
  adam: Vec3;
  expr: string;
  kicker: string;
  title: string;
  caption: string;
};

const SHOTS: Shot[] = [
  {
    // Beat 1 — hook: wide kota siang, sinar turun, pertanyaan besar.
    start: 0,
    end: 100,
    eye0: [4.5, 3.0, 14],
    eye1: [3.8, 2.8, 12],
    look0: [0, 1.5, -2],
    look1: [0, 1.4, -4],
    adam: [0, 0, 4],
    expr: "characters/Adam_expr_surprised.svg",
    kicker: "PERTANYAAN SEHARI-HARI",
    title: "KENAPA\nLANGIT BIRU?",
    caption: "Matahari bersinar — langit jadi biru",
  },
  {
    // Beat 2 — kamera menengadah ke sinar: putih pecah jadi spektrum.
    start: 100,
    end: 200,
    eye0: [4.0, 3.0, 13],
    eye1: [3.2, 2.8, 11.5],
    look0: [0, 2.5, -6],
    look1: [0, 2.8, -8],
    adam: [1.2, 0, 5],
    expr: "characters/Adam_expr_happy.svg",
    kicker: "LANGKAH 1",
    title: "CAHAYA ITU\nCAMPURAN WARNA",
    caption: "Putih itu isinya banyak warna",
  },
  {
    // Beat 3 — dolly ke Adam, partikel biru menyebar di ruang 3D.
    start: 200,
    end: 300,
    eye0: [2.0, 2.2, 10],
    eye1: [1.5, 2.0, 8.5],
    look0: [0, 1.4, 4],
    look1: [0, 1.2, 4],
    adam: [0, 0, 4],
    expr: "characters/Adam_expr_happy.svg",
    kicker: "LANGKAH 2",
    title: "BIRU PALING\nGAMPANG NYEBAR",
    caption: "Biru menyebar ke segala arah",
  },
];

const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

function shadeColor(hex: string, normal: Vec3, depth: number, emissive: boolean): string {
  const [r, g, b] = hexRgb(hex);
  if (emissive) return hex;
  const bright =
    0.62 +
    0.38 *
      Math.max(0, normal[0] * SUN_DIR[0] + normal[1] * SUN_DIR[1] + normal[2] * SUN_DIR[2]);
  const haze = clamp(depth * 0.012, 0, 0.28);
  const hz: [number, number, number] = [165, 200, 235];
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
  beatIndex: number,
  u: number,
) {
  // Langit siang cerah — makin biru di beat 3.
  const blueAmt = beatIndex === 2 ? clamp(u * 1.2) : beatIndex === 1 ? 0.35 : 0;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, mix(126, 56, blueAmt) ? "#7ec8f7" : "#7ec8f7");
  sky.addColorStop(0, `rgb(${Math.round(mix(126, 56, blueAmt))},${Math.round(mix(200, 150, blueAmt))},${Math.round(mix(247, 248, blueAmt))})`);
  sky.addColorStop(0.6, `rgb(${Math.round(mix(186, 147, blueAmt))},${Math.round(mix(226, 197, blueAmt))},${Math.round(mix(245, 253, blueAmt))})`);
  sky.addColorStop(1, "#e8f4ff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Matahari + glow.
  const sunP = project(cam, [-9, 13, -28]);
  if (sunP) {
    const g = ctx.createRadialGradient(sunP[0], sunP[1], 0, sunP[0], sunP[1], 300);
    g.addColorStop(0, "rgba(255,244,200,0.95)");
    g.addColorStop(0.25, "rgba(255,220,120,0.45)");
    g.addColorStop(1, "rgba(255,220,120,0)");
    ctx.fillStyle = g;
    ctx.fillRect(sunP[0] - 300, sunP[1] - 300, 600, 600);
    ctx.fillStyle = "#ffd94a";
    ctx.beginPath();
    ctx.arc(sunP[0], sunP[1], 62, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mesh kota: proyeksi, backface culling, depth-sort.
  type DrawTri = { pts: Array<[number, number]>; depth: number; fill: string };
  const draw: DrawTri[] = [];
  for (const tri of MESH as Tri[]) {
    const pa = project(cam, tri.a);
    const pb = project(cam, tri.b);
    const pc = project(cam, tri.c);
    if (!pa || !pb || !pc) continue;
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
    const toEye: Vec3 = [cam.eye[0] - cx, cam.eye[1] - cy, cam.eye[2] - cz];
    if (n[0] * toEye[0] + n[1] * toEye[1] + n[2] * toEye[2] <= 0) continue;
    const depth = (pa[2] + pb[2] + pc[2]) / 3;
    draw.push({
      pts: [[pa[0], pa[1]], [pb[0], pb[1]], [pc[0], pc[1]]],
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

  // Sinar matahari: garis dari matahari ke tanah, tumbuh di beat 1,
  // tetap ada di beat 2 sebagai sumber spektrum.
  if (beatIndex <= 1 && sunP) {
    const groundP = project(cam, [-2, 0.5, -6]);
    if (groundP) {
      const beamLen = beatIndex === 0 ? clamp(u * 1.4) : 1;
      const ex = sunP[0] + (groundP[0] - sunP[0]) * beamLen;
      const ey = sunP[1] + (groundP[1] - sunP[1]) * beamLen;
      const grad = ctx.createLinearGradient(sunP[0], sunP[1], ex, ey);
      grad.addColorStop(0, "rgba(255,240,180,0.9)");
      grad.addColorStop(1, "rgba(255,240,180,0.15)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 26;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(sunP[0], sunP[1]);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      // Ujung sinar berdenyut — titik tumbukan di udara.
      const pulse = 18 + 6 * Math.sin(t * 6);
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath();
      ctx.arc(ex, ey, pulse, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Spektrum beat 2: 6 bola warna di ruang dunia sepanjang sinar,
  // tumbuh satu-satu, ukuran diskala kedalaman.
  if (beatIndex === 1) {
    for (let i = 0; i < 6; i++) {
      const grow = clamp((u - 0.15 - i * 0.1) / 0.3);
      if (grow <= 0) continue;
      const wx = -2.2 + i * 0.9;
      const wy = 4.2 - i * 0.55;
      const wz = -6 - i * 0.8;
      const p = project(cam, [wx, wy, wz]);
      if (!p) continue;
      const r = clamp((cam.focal * 0.32 * grow) / p[2], 8, 64);
      ctx.fillStyle = RAINBOW[i];
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.arc(p[0] - r * 0.3, p[1] - r * 0.3, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Partikel biru beat 3: menyebar ke segala arah di ruang dunia.
  if (beatIndex === 2) {
    for (let i = 0; i < 120; i++) {
      const dir = rnd(i * 3 + 1) * Math.PI * 2;
      const dist = (0.5 + rnd(i * 3 + 2) * 5) * u;
      const wx = Math.cos(dir) * dist;
      const wy = 1 + rnd(i * 3 + 3) * 6 + u * 2;
      const wz = 2 - Math.sin(dir) * dist;
      const p = project(cam, [wx, wy, wz]);
      if (!p || p[2] < 0.3) continue;
      const r = clamp((cam.focal * 0.06) / p[2], 3, 22);
      ctx.fillStyle = `rgba(37,140,220,${0.35 + 0.45 * u})`;
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  void frame;
}

export const ExplainerSemi3D: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);

  const third = Math.floor(durationInFrames / 3);
  const shotIndex = Math.min(2, Math.floor(frame / third));
  const shotStart = shotIndex * third;
  const shotEnd = shotIndex === 2 ? durationInFrames : (shotIndex + 1) * third;
  const shot = { ...SHOTS[shotIndex], start: shotStart, end: shotEnd };
  const u = (frame - shot.start) / Math.max(1, shot.end - shot.start - 1);
  const p = ease(u);
  const t = frame / fps;
  const eye = lerp3(shot.eye0, shot.eye1, p);
  eye[0] += 0.015 * Math.sin(t * 1.8);
  eye[1] += 0.008 * Math.sin(t * 2.2);
  const look = lerp3(shot.look0, shot.look1, p);
  const cam = cameraBasis(eye, look, W, H, FOV);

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
    const handle = delayRender(`ExplainerSemi3D frame ${frame}`, {
      timeoutInMilliseconds: 180000,
    });
    try {
      const canvas = ref.current;
      if (!canvas) throw new Error("Missing canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Missing 2d context");
      drawWorld(ctx, cam, frame, t, shotIndex, u);
      continueRender(handle);
    } catch (e) {
      cancelRender(e instanceof Error ? e : new Error(String(e)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame]);

  const titleOpacity = clamp((frame - shot.start + 1) / 7);
  const lines = shot.title.split("\n");

  return (
    <AbsoluteFill style={{ background: "#7ec8f7" }}>
      <canvas ref={ref} width={W} height={H} style={{ width: "100%", height: "100%" }} />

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
              "radial-gradient(ellipse, rgba(16,36,56,0.35) 0%, rgba(16,36,56,0) 70%)",
          }}
        />
      )}
      {adamGround && (
        <div style={{ position: "absolute", left: adamX, top: adamY, width: adamWidthPx, height: adamHeightPx }}>
          <Img src={staticFile(shot.expr)} style={{ width: "100%", height: "100%" }} />
        </div>
      )}

      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center, transparent 62%, rgba(9,29,37,0.22) 100%)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 420, background: "linear-gradient(180deg, rgba(8,21,37,0.55) 0%, rgba(8,21,37,0) 100%)" }} />
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 480, background: "linear-gradient(180deg, rgba(8,21,37,0) 0%, rgba(8,21,37,0.72) 100%)" }} />

      <div style={{ position: "absolute", top: 99, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", opacity: titleOpacity }}>
        <div style={{ color: "#ffe9a8", fontFamily: "sans-serif", fontWeight: 800, fontSize: 36, letterSpacing: 4 }}>
          AEYDAM • EXPLAINER
        </div>
        <div style={{ marginTop: 14, color: "#f4d398", fontFamily: "sans-serif", fontWeight: 700, fontSize: 40, letterSpacing: 2 }}>
          {shot.kicker}
        </div>
        <div style={{ marginTop: 18, color: "white", fontFamily: "sans-serif", fontWeight: 900, fontSize: 96, lineHeight: 1.02, textAlign: "center", textShadow: "0 8px 40px rgba(0,0,0,0.6)" }}>
          {lines.map((ln) => (
            <div key={ln}>{ln}</div>
          ))}
        </div>
      </div>

      <div style={{ position: "absolute", bottom: 150, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ background: "rgba(8,23,40,0.74)", color: "white", fontFamily: "sans-serif", fontWeight: 600, fontSize: 40, padding: "20px 36px", borderRadius: 20, textAlign: "center" }}>
          {shot.caption}
        </div>
      </div>

      <div style={{ position: "absolute", bottom: 90, left: 120, right: 120, height: 5, background: "rgba(211,228,237,0.28)", borderRadius: 3 }}>
        <div style={{ width: `${((frame + 1) / durationInFrames) * 100}%`, height: "100%", background: "#ffd94a", borderRadius: 3 }} />
      </div>
      <div style={{ position: "absolute", top: 48, right: 48, color: "rgba(255,255,255,0.85)", fontFamily: "monospace", fontSize: 30 }}>
        f {String(frame).padStart(3, "0")} / {durationInFrames}
      </div>
    </AbsoluteFill>
  );
};
