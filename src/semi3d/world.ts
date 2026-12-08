// Dunia semi-3D orisinal — teknik dipelajari dari contoh AEYDAM
// whatif-ep03 (docs 02-03 + cinematic benchmark), kode ditulis sendiri.
// Satu dunia XYZ dalam meter: X lateral, Y atas, Z menuju kamera.
// Kamera = posisi mata + target look-at + FOV vertikal tetap 48°.
// Ukuran shot berubah karena kamera bergerak, bukan zoom crop.
// Deterministik: seed terkunci, tanpa random / timer dinding.

export type Vec3 = [number, number, number];

export const clamp = (v: number, a = 0, b = 1) =>
  Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
// smootherstep: kecepatan & akselerasi nol di ujung (docs 03)
export const ease = (t: number) => {
  const x = clamp(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
export const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export type Camera = {
  w: number;
  h: number;
  focal: number;
  eye: Vec3;
  f: Vec3;
  r: Vec3;
  u: Vec3;
};

export function cameraBasis(
  eye: Vec3,
  look: Vec3,
  w: number,
  h: number,
  fovDeg: number,
): Camera {
  const f = norm(sub(look, eye));
  const r = norm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  const focal = h / 2 / Math.tan(((fovDeg * Math.PI) / 180 / 2));
  return { w, h, focal, eye, f, r, u };
}

// Proyeksi titik dunia ke layar. null = di belakang near-plane (0.3 m).
export function project(
  cam: Camera,
  p: Vec3,
): [number, number, number] | null {
  const rel = sub(p, cam.eye);
  const depth = dot(rel, cam.f);
  if (depth < 0.3) return null;
  const xc = dot(rel, cam.r);
  const yc = dot(rel, cam.u);
  return [
    cam.w / 2 + (cam.focal * xc) / depth,
    cam.h / 2 - (cam.focal * yc) / depth,
    depth,
  ];
}

export type Tri = {
  a: Vec3;
  b: Vec3;
  c: Vec3;
  color: string;
  emissive?: boolean;
};

const quad = (
  out: Tri[],
  a: Vec3,
  b: Vec3,
  c: Vec3,
  d: Vec3,
  color: string,
  emissive = false,
) => {
  out.push({ a, b, c, color, emissive });
  out.push({ a, b: c, c: d, color, emissive });
};

// Kotak bangunan: 6 wajah, culling dilakukan saat gambar.
function box(
  out: Tri[],
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  color: string,
) {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const z0 = cz - d / 2;
  const z1 = cz + d / 2;
  // depan (menghadap kamera, +Z)
  quad(out, [x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], color);
  // belakang
  quad(out, [x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0], color);
  // kiri / kanan
  quad(out, [x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], color);
  quad(out, [x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1], color);
  // atas
  quad(out, [x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], "#5a6b80");
  // bawah (tidak terlihat, tetap ada untuk kelengkapan mesh)
  quad(out, [x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], color);
}

export function buildMesh(): Tri[] {
  const tris: Tri[] = [];

  // Tanah basah: bidang besar, dibagi grid agar fog/shading bergradasi.
  // PERBAIKAN QC: quad horizontal harus dililit berlawanan arah agar
  // normalnya +Y (ke atas). Urutan lama memberi normal -Y sehingga
  // seluruh tanah/jalan/trotoar ter-cull dan yang terlihat hanya langit.
  for (let gx = 0; gx < 8; gx++) {
    for (let gz = 0; gz < 10; gz++) {
      const x0 = -25 + gx * (50 / 8);
      const x1 = -25 + (gx + 1) * (50 / 8);
      const z0 = -30 + gz * (42 / 10);
      const z1 = -30 + (gz + 1) * (42 / 10);
      const shade = (gx + gz) % 2 === 0 ? "#2b3648" : "#2a3446";
      quad(tris, [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], shade);
    }
  }

  // Genangan (puddle) reflektif di jalan — bidang datar di atas tanah.
  const puddles: Array<[number, number, number, number]> = [
    [-1.8, -6, 2.4, 1.4],
    [1.2, -14, 1.8, 1.1],
    [-2.2, -20, 3.0, 1.6],
  ];
  for (const [px, pz, pw, pd] of puddles) {
    quad(
      tris,
      [px - pw / 2, 0.02, pz + pd / 2],
      [px + pw / 2, 0.02, pz + pd / 2],
      [px + pw / 2, 0.02, pz - pd / 2],
      [px - pw / 2, 0.02, pz - pd / 2],
      "#3d5a74",
    );
  }

  // Jalan + marka lajur (bidang di atas tanah, mengikuti perspektif mesh).
  quad(
    tris,
    [-4, 0.01, 12],
    [4, 0.01, 12],
    [4, 0.01, -30],
    [-4, 0.01, -30],
    "#1d2637",
  );
  // Marka hanya di kejauhan (z < 0): yang dekat kamera jadi papan raksasa.
  for (let i = 0; i < 6; i++) {
    const z = -28 + i * 5;
    quad(
      tris,
      [-0.15, 0.03, z + 2.2],
      [0.15, 0.03, z + 2.2],
      [0.15, 0.03, z],
      [-0.15, 0.03, z],
      "#d8e6ee",
    );
  }

  // Trotoar kiri/kanan (naik 0.08 m).
  quad(tris, [-7, 0.08, 12], [-4, 0.08, 12], [-4, 0.08, -30], [-7, 0.08, -30], "#3a475c");
  quad(tris, [4, 0.08, 12], [7, 0.08, 12], [7, 0.08, -30], [4, 0.08, -30], "#3a475c");

  // Gedung kiri & kanan jalan — dijauhkan ke x ±11 agar tidak memenuhi
  // frame vertikal (FOV horizontal hanya ~28° di 1080x1920).
  const buildings: Array<[number, number, number, number, number, string]> = [
    // cx, cz, w, h, d, warna
    [-11, -6, 6, 9, 5, "#33415e"],
    [-11, -14, 6, 12, 5, "#2b3a55"],
    [-11, -22, 6, 7, 5, "#3a4a68"],
    [11, -8, 6, 10, 5, "#2e3d5c"],
    [11, -16, 6, 8, 5, "#36465f"],
    [11, -24, 6, 13, 5, "#2b3a55"],
  ];
  for (const [cx, cz, w, h, d, color] of buildings) {
    box(tris, cx, cz, w, h, d, color);
    // Jendela menyala di fasad depan (z+), state cerita: kota hidup ~0.6.
    const zf = cz + d / 2 + 0.03;
    const rows = Math.max(2, Math.floor(h / 2.2));
    const cols = Math.max(2, Math.floor(w / 1.6));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rnd(r * 17 + c * 7 + cx) < 0.4) continue; // ~60% menyala
        const wx = cx - w / 2 + 0.7 + c * ((w - 1.4) / cols);
        const wy = 1.2 + r * 2.2;
        quad(
          tris,
          [wx, wy, zf],
          [wx + 0.7, wy, zf],
          [wx + 0.7, wy + 1.1, zf],
          [wx, wy + 1.1, zf],
          "#ffd97a",
          true,
        );
      }
    }
  }

  // Obelisk jauh (penanda kedalaman, seperti Monas di contoh).
  const ox = 0;
  const oz = -26;
  quad(tris, [-1.6, 0, oz + 1.6], [1.6, 0, oz + 1.6], [1.6, 14, oz + 1.6], [-1.6, 14, oz + 1.6], "#c8d6de");
  quad(tris, [1.6, 0, oz - 1.6], [-1.6, 0, oz - 1.6], [-1.6, 14, oz - 1.6], [1.6, 14, oz - 1.6], "#9fb2c0");
  quad(tris, [-1.6, 0, oz - 1.6], [-1.6, 0, oz + 1.6], [-1.6, 14, oz + 1.6], [-1.6, 14, oz - 1.6], "#b7c8d4");
  quad(tris, [1.6, 0, oz + 1.6], [1.6, 0, oz - 1.6], [1.6, 14, oz - 1.6], [1.6, 14, oz + 1.6], "#b7c8d4");
  // Ujung emas obelisk.
  quad(tris, [-0.5, 14, oz + 0.5], [0.5, 14, oz + 0.5], [0, 16.5, oz], [-0.5, 14, oz + 0.5], "#e6b965", true);
  void ox;

  // Pohon: piramida sederhana di tepi jalan.
  // PERBAIKAN QC: tiap sisi dibuat dua arah (double-sided) agar tidak
  // ter-cull dari sudut kamera mana pun.
  const trees: Array<[number, number, number]> = [
    [-8.2, -8, 3.2],
    [8.2, -18, 3.8],
    [-8.2, -24, 3.0],
  ];
  for (const [tx, tz, th] of trees) {
    const top: Vec3 = [tx, th, tz];
    const s = 1.1;
    const faces: Array<[Vec3, Vec3, Vec3, string]> = [
      [[tx - s, 0.1, tz - s], [tx + s, 0.1, tz - s], top, "#2e5d4f"],
      [[tx + s, 0.1, tz - s], [tx + s, 0.1, tz + s], top, "#356b5a"],
      [[tx + s, 0.1, tz + s], [tx - s, 0.1, tz + s], top, "#2e5d4f"],
      [[tx - s, 0.1, tz + s], [tx - s, 0.1, tz - s], top, "#274f44"],
    ];
    for (const [a, b, c, color] of faces) {
      tris.push({ a, b, c, color });
      tris.push({ a: c, b, c: a, color });
    }
  }

  return tris;
}

export type RainDrop = { x: number; y: number; z: number; seed: number };

export function buildRain(n = 650): RainDrop[] {
  const drops: RainDrop[] = [];
  for (let i = 0; i < n; i++) {
    drops.push({
      x: -18 + rnd(i * 3 + 1) * 36,
      y: rnd(i * 3 + 2) * 16,
      z: -28 + rnd(i * 3 + 3) * 38,
      seed: i,
    });
  }
  return drops;
}

export function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}
