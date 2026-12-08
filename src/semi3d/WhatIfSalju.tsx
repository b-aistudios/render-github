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

// What If Salju 30 detik — "Indonesia Tiba-Tiba Bersalju?"
// Referensi: AEYDAM What If Ep 02 (70 dtk, full 3D). Versi ini semi-3D:
// kota mesh XYZ yang sama, tapi musim salju — langit pucat, salju
// jatuh di ruang dunia, gedung/jalan ketutup salju (fog putih),
// boneka salju + pohon kelapa bersalju + mobil selip sebagai objek
// 3D terproyeksi, Adam host, caption per beat, poll A/B di akhir.
// TIDAK ada tulisan "AEYDAM EXPLAINER" — hanya "WHAT IF • EP 02".
// 1080x1920, 30 fps, 900 frame, 6 beat x 150f (5 dtk).
// VO Aria (Muse) terpisah, di-mux lokal setelah render — file:
// out/salju-vo-aria.mp3 (27,83 dtk, speed 130).

const W = 1080;
const H = 1920;
const FOV = 48;
const MESH = buildMesh();
const SUN: Vec3 = [-0.4, 0.75, 0.5];
const SUN_LEN = Math.hypot(SUN[0], SUN[1], SUN[2]);
const SUN_DIR: Vec3 = [SUN[0] / SUN_LEN, SUN[1] / SUN_LEN, SUN[2] / SUN_LEN];

type Shot = {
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
    eye0: [4.5, 3.0, 14], eye1: [3.8, 2.8, 12],
    look0: [0, 1.5, -2], look1: [0, 1.4, -4],
    adam: [0, 0, 4], expr: "characters/Adam_expr_surprised.svg",
    kicker: "WHAT IF • EP 02", title: "JAKARTA\nBERSALJU?",
    caption: "Bayangkan bangun pagi, kota jadi putih",
  },
  {
    eye0: [3.5, 3.2, 13], eye1: [3.0, 3.0, 11.5],
    look0: [0, 2.0, -6], look1: [0, 2.2, -8],
    adam: [0, 0, 4], expr: "characters/Adam_expr_surprised.svg",
    kicker: "WHAT IF • EP 02", title: "SUHU\nMINUS 3°",
    caption: "Dalam semalam, semua ketutup salju",
  },
  {
    eye0: [3.2, 2.6, 11], eye1: [2.4, 2.4, 9.5],
    look0: [0, 1.6, 2], look1: [0, 1.4, 4],
    adam: [0.8, 0, 5], expr: "characters/Adam_expr_happy.svg",
    kicker: "WHAT IF • EP 02", title: "BONEKA SALJU\n& BALI PUTIH",
    caption: "Pantai Bali pun ketutup salju",
  },
  {
    eye0: [4.0, 2.8, 12], eye1: [3.0, 2.6, 10],
    look0: [0, 1.2, 0], look1: [0, 1.0, 2],
    adam: [0.5, 0, 4], expr: "characters/Adam_expr_surprised.svg",
    kicker: "WHAT IF • EP 02", title: "JALAN\nLICIN!",
    caption: "Mobil gampang selip",
  },
  {
    eye0: [2.5, 2.4, 11], eye1: [1.8, 2.2, 9],
    look0: [0, 1.4, 2], look1: [0, 1.2, 4],
    adam: [0, 0, 4], expr: "characters/Adam_expr_surprised.svg",
    kicker: "WHAT IF • EP 02", title: "TANPA\nPEMANAS",
    caption: "Pipa beku, tanaman mati kedinginan",
  },
  {
    eye0: [2.0, 2.2, 10], eye1: [1.5, 2.0, 8.5],
    look0: [0, 1.4, 4], look1: [0, 1.2, 4],
    adam: [0, 0, 4], expr: "characters/Adam_front.svg",
    kicker: "WHAT IF • EP 02", title: "KAMU PILIH\nYANG MANA?",
    caption: "Tulis di komentar • Follow buat What If berikutnya",
  },
];

const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t),
];

function shadeColor(hex: string, normal: Vec3, depth: number, emissive: boolean): string {
  const [r, g, b] = hexRgb(hex);
  if (emissive) return hex;
  const bright =
    0.68 + 0.32 * Math.max(0, normal[0] * SUN_DIR[0] + normal[1] * SUN_DIR[1] + normal[2] * SUN_DIR[2]);
  // Fog putih salju — lebih kuat dari versi hujan.
  const haze = clamp(depth * 0.022, 0, 0.5);
  const hz: [number, number, number] = [225, 235, 245];
  const rr = Math.round(mix(r * bright, hz[0], haze));
  const gg = Math.round(mix(g * bright, hz[1], haze));
  const bb = Math.round(mix(b * bright, hz[2], haze));
  return `rgb(${clamp(rr, 0, 255)},${clamp(gg, 0, 255)},${clamp(bb, 0, 255)})`;
}

function drawWorld(ctx: CanvasRenderingContext2D, cam: Camera, frame: number, t: number, beatIndex: number, u: number) {
  // Langit salju pucat.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#cfe4f7");
  sky.addColorStop(0.6, "#e6f1fb");
  sky.addColorStop(1, "#f4f8fd");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Matahari pucat di balik awan salju.
  const sunP = project(cam, [-9, 13, -28]);
  if (sunP) {
    const g = ctx.createRadialGradient(sunP[0], sunP[1], 0, sunP[0], sunP[1], 260);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(0.3, "rgba(255,250,230,0.35)");
    g.addColorStop(1, "rgba(255,250,230,0)");
    ctx.fillStyle = g;
    ctx.fillRect(sunP[0] - 260, sunP[1] - 260, 520, 520);
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath();
    ctx.arc(sunP[0], sunP[1], 52, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mesh kota.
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
    draw.push({ pts: [[pa[0], pa[1]], [pb[0], pb[1]], [pc[0], pc[1]]], depth, fill: shadeColor(tri.color, n, depth, !!tri.emissive) });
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

  // Salju di tanah: bidang putih tipis di atas jalan (proyeksi).
  const snowGround = project(cam, [0, 0.05, -4]);
  if (snowGround) {
    // Lapisan putih transparan di separuh bawah frame = tanah bersalju.
    ctx.fillStyle = "rgba(244,248,253,0.35)";
    ctx.fillRect(0, H * 0.55, W, H * 0.45);
  }

  // Boneka salju (beat 2-3): 3 bola bertumpuk di ruang dunia.
  if (beatIndex === 2 || beatIndex === 3) {
    const parts: Array<[Vec3, number, string]> = [
      [[-0.2, 0.45, 5.5], 0.45, "#f8fafc"],
      [[-0.2, 1.05, 5.5], 0.32, "#ffffff"],
      [[-0.2, 1.55, 5.5], 0.24, "#ffffff"],
    ];
    for (const [c, r, col] of parts) {
      const p = project(cam, c);
      if (!p) continue;
      const rr = clamp((cam.focal * r) / p[2], 6, 120);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p[0], p[1], rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(148,163,184,0.5)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Mata + wortel (titik di kepala).
    const head = project(cam, [-0.2, 1.55, 5.5]);
    if (head) {
      const rr = clamp((cam.focal * 0.4) / head[2], 6, 120);
      ctx.fillStyle = "#0f172a";
      ctx.beginPath(); ctx.arc(head[0] - rr * 0.35, head[1] - rr * 0.2, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(head[0] + rr * 0.35, head[1] - rr * 0.2, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(head[0], head[1] + rr * 0.1);
      ctx.lineTo(head[0] + rr * 0.9, head[1] + rr * 0.25);
      ctx.lineTo(head[0], head[1] + rr * 0.4);
      ctx.closePath(); ctx.fill();
    }
  }

  // Pohon kelapa dihapus — di FOV sempit ini pelepahnya malah jadi
  // garis hijau nyebrang frame. Boneka salju + salju jatuh sudah
  // cukup untuk beat ini.
  // Mobil selip (beat 3): kotak meluncur + jejak ban.
  if (beatIndex === 3) {
    const cx = -1.2 + u * 2.4;
    const cz = -1;
    const corners: Vec3[] = [[cx - 0.8, 0.3, cz], [cx + 0.8, 0.3, cz], [cx + 0.8, 0.75, cz], [cx - 0.8, 0.75, cz]];
    const pts = corners.map((c) => project(cam, c)).filter(Boolean) as Array<[number, number, number]>;
    if (pts.length === 4) {
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath(); ctx.fill();
      // Roda.
      for (const wx of [cx - 0.5, cx + 0.5]) {
        const wp = project(cam, [wx, 0.22, cz]);
        if (!wp) continue;
        const wr = clamp((cam.focal * 0.14) / wp[2], 4, 22);
        ctx.fillStyle = "#0f172a";
        ctx.beginPath(); ctx.arc(wp[0], wp[1], wr, 0, Math.PI * 2); ctx.fill();
      }
      // Jejak selip (garis zigzag di belakang mobil).
      ctx.strokeStyle = "rgba(15,23,42,0.45)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      const s0 = project(cam, [cx - 1.5, 0.06, cz]);
      const s1 = project(cam, [cx - 3.5, 0.06, cz]);
      if (s0 && s1) { ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke(); }
    }
  }

  // Butiran salju jatuh di ruang dunia — sepanjang video.
  for (let i = 0; i < 420; i++) {
    const fall = 1.2 + rnd(i * 3 + 11) * 1.8;
    let y = rnd(i * 3 + 2) * 12 - t * fall;
    y = ((y % 12) + 12) % 12;
    const x = -16 + rnd(i * 3 + 1) * 32 + 0.4 * Math.sin(t * 1.5 + i);
    const z = -26 + rnd(i * 3 + 3) * 36;
    const p = project(cam, [x, y, z]);
    if (!p || p[2] < 0.3) continue;
    const r = clamp((cam.focal * 0.045) / p[2], 2, 12);
    ctx.fillStyle = `rgba(255,255,255,${clamp(0.5 + rnd(i) * 0.4 - p[2] * 0.008, 0.25, 0.9)})`;
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fill();
  }
  void frame;
}

export const WhatIfSalju: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);

  const beatLen = Math.floor(durationInFrames / 6);
  const beatIndex = Math.min(5, Math.floor(frame / beatLen));
  const shotStart = beatIndex * beatLen;
  const shotEnd = beatIndex === 5 ? durationInFrames : (beatIndex + 1) * beatLen;
  const shot = SHOTS[beatIndex];
  const u = (frame - shotStart) / Math.max(1, shotEnd - shotStart - 1);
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
  const adamY = adamGround ? adamGround[1] - adamHeightPx + Math.sin(t * 3.2) * 4 : H - adamHeightPx;
  const shadowRx = Math.max(14, adamHeightPx * 0.21);

  useLayoutEffect(() => {
    const handle = delayRender(`WhatIfSalju frame ${frame}`, { timeoutInMilliseconds: 180000 });
    try {
      const canvas = ref.current;
      if (!canvas) throw new Error("Missing canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Missing 2d context");
      drawWorld(ctx, cam, frame, t, beatIndex, u);
      continueRender(handle);
    } catch (e) {
      cancelRender(e instanceof Error ? e : new Error(String(e)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame]);

  const titleOpacity = clamp((frame - shotStart + 1) / 7);
  const lines = shot.title.split("\n");

  return (
    <AbsoluteFill style={{ background: "#dfeefc" }}>
      <canvas ref={ref} width={W} height={H} style={{ width: "100%", height: "100%" }} />

      {adamGround && (
        <div style={{ position: "absolute", left: adamGround[0] - shadowRx + shadowRx * 0.16, top: adamGround[1] - shadowRx * 0.2, width: shadowRx * 2, height: shadowRx * 0.4, borderRadius: "50%", background: "radial-gradient(ellipse, rgba(16,36,56,0.3) 0%, rgba(16,36,56,0) 70%)" }} />
      )}
      {adamGround && (
        <div style={{ position: "absolute", left: adamX, top: adamY, width: adamWidthPx, height: adamHeightPx }}>
          <Img src={staticFile(shot.expr)} style={{ width: "100%", height: "100%" }} />
        </div>
      )}

      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center, transparent 62%, rgba(9,29,37,0.18) 100%)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 420, background: "linear-gradient(180deg, rgba(8,21,37,0.45) 0%, rgba(8,21,37,0) 100%)" }} />
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 480, background: "linear-gradient(180deg, rgba(8,21,37,0) 0%, rgba(8,21,37,0.65) 100%)" }} />

      {/* Header — tanpa "AEYDAM EXPLAINER", hanya WHAT IF • EP 02 */}
      <div style={{ position: "absolute", top: 99, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", opacity: titleOpacity }}>
        <div style={{ color: "#f4d398", fontFamily: "sans-serif", fontWeight: 800, fontSize: 36, letterSpacing: 4 }}>
          {shot.kicker}
        </div>
        <div style={{ marginTop: 18, color: "white", fontFamily: "sans-serif", fontWeight: 900, fontSize: 96, lineHeight: 1.02, textAlign: "center", textShadow: "0 8px 40px rgba(0,0,0,0.6)" }}>
          {lines.map((ln) => (<div key={ln}>{ln}</div>))}
        </div>
      </div>

      {/* Poll A/B di beat terakhir */}
      {beatIndex === 5 && (
        <div style={{ position: "absolute", top: 680, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 40 }}>
          <div style={{ background: "#2563eb", color: "white", fontFamily: "sans-serif", fontWeight: 900, fontSize: 52, padding: "24px 48px", borderRadius: 24, textAlign: "center" }}>
            A<br /><span style={{ fontSize: 32, fontWeight: 700 }}>Main salju</span>
          </div>
          <div style={{ background: "#dc2626", color: "white", fontFamily: "sans-serif", fontWeight: 900, fontSize: 52, padding: "24px 48px", borderRadius: 24, textAlign: "center" }}>
            B<br /><span style={{ fontSize: 32, fontWeight: 700 }}>Selimut</span>
          </div>
        </div>
      )}

      <div style={{ position: "absolute", bottom: 150, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ background: "rgba(8,23,40,0.74)", color: "white", fontFamily: "sans-serif", fontWeight: 600, fontSize: 38, padding: "20px 36px", borderRadius: 20, textAlign: "center", maxWidth: 900 }}>
          {shot.caption}
        </div>
      </div>

      <div style={{ position: "absolute", bottom: 90, left: 120, right: 120, height: 5, background: "rgba(211,228,237,0.28)", borderRadius: 3 }}>
        <div style={{ width: `${((frame + 1) / durationInFrames) * 100}%`, height: "100%", background: "#7dd3fc", borderRadius: 3 }} />
      </div>
      <div style={{ position: "absolute", top: 48, right: 48, color: "rgba(255,255,255,0.85)", fontFamily: "monospace", fontSize: 30 }}>
        f {String(frame).padStart(3, "0")} / {durationInFrames}
      </div>
      <div style={{ position: "absolute", top: 48, left: 48, color: "rgba(255,255,255,0.85)", fontFamily: "sans-serif", fontWeight: 700, fontSize: 22, letterSpacing: 2 }}>
        SIMULASI
      </div>
    </AbsoluteFill>
  );
};
