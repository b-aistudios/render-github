import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

// Explainer 10 detik — "Kenapa langit biru?"
// Gaya explainer sederhana: latar terang, teks besar, diagram minimal.
// 3 beat, masing-masing ~3,3 detik. Tanpa aset luar, tanpa audio,
// deterministik (interpolate saja), 1080x1920, 30 fps, 300 frame.

const BEATS = [
  {
    kicker: "PERTANYAAN SEHARI-HARI",
    title: "Kenapa langit biru?",
    body: "Matahari bersinar, langit jadi biru. Kenapa bukan hijau atau merah?",
    accent: "#2563eb",
  },
  {
    kicker: "LANGKAH 1",
    title: "Cahaya itu campuran warna",
    body: "Cahaya matahari kelihatan putih, tapi isinya merah, kuning, hijau, biru.",
    accent: "#d97706",
  },
  {
    kicker: "LANGKAH 2",
    title: "Biru paling gampang nyebar",
    body: "Warna biru menyebar ke segala arah di udara. Jadi mata kita melihat biru.",
    accent: "#0284c7",
  },
];

const RAINBOW = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#3b82f6", "#8b5cf6"];

export const Explainer10s: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const beatLen = durationInFrames / 3;
  const beatIndex = Math.min(2, Math.floor(frame / beatLen));
  const beat = BEATS[beatIndex];
  const local = frame - beatIndex * beatLen;
  const u = local / beatLen;

  const titleY = interpolate(u, [0, 0.25], [40, 0], { extrapolateRight: "clamp" });
  const titleOpacity = interpolate(u, [0, 0.15], [0, 1], { extrapolateRight: "clamp" });
  const bodyOpacity = interpolate(u, [0.25, 0.45], [0, 1], { extrapolateRight: "clamp" });
  const sunX = interpolate(frame, [0, durationInFrames - 1], [140, 940]);
  const progress = (frame + 1) / durationInFrames;

  return (
    <AbsoluteFill style={{ background: "#f8fafc", fontFamily: "sans-serif" }}>
      {/* Matahari bergerak pelan */}
      <div
        style={{
          position: "absolute",
          left: sunX - 70,
          top: 120,
          width: 140,
          height: 140,
          borderRadius: "50%",
          background: "#fbbf24",
          boxShadow: "0 0 80px rgba(251,191,36,0.7)",
        }}
      />
      {/* Langit biru di bawah */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 520,
          background: "linear-gradient(180deg, #bae6fd 0%, #38bdf8 100%)",
          opacity: interpolate(u, [0.4, 0.8], [0.25, 1], { extrapolateRight: "clamp" }),
        }}
      />

      {/* Konten */}
      <div
        style={{
          position: "absolute",
          top: 360,
          left: 90,
          right: 90,
          opacity: titleOpacity,
          transform: `translateY(${titleY}px)`,
        }}
      >
        <div style={{ color: beat.accent, fontWeight: 800, fontSize: 34, letterSpacing: 4 }}>
          {beat.kicker}
        </div>
        <div style={{ marginTop: 24, color: "#0f172a", fontWeight: 900, fontSize: 88, lineHeight: 1.05 }}>
          {beat.title}
        </div>
        <div style={{ marginTop: 32, color: "#334155", fontWeight: 600, fontSize: 44, lineHeight: 1.35, opacity: bodyOpacity }}>
          {beat.body}
        </div>
      </div>

      {/* Diagram pelangi di beat 2 */}
      {beatIndex === 1 && (
        <div style={{ position: "absolute", bottom: 340, left: 90, right: 90, display: "flex", gap: 12 }}>
          {RAINBOW.map((c, i) => (
            <div
              key={c}
              style={{
                flex: 1,
                height: interpolate(u, [0.3 + i * 0.06, 0.6 + i * 0.06], [20, 160], { extrapolateRight: "clamp", extrapolateLeft: "clamp" }),
                background: c,
                borderRadius: 12,
              }}
            />
          ))}
        </div>
      )}

      {/* Partikel biru menyebar di beat 3 */}
      {beatIndex === 2 && (
        <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {Array.from({ length: 24 }).map((_, i) => {
            const x = 120 + ((i * 173) % 840);
            const y = 700 + ((i * 97) % 900);
            const s = interpolate(u, [0, 1], [0, 1 + ((i % 3) * 0.4)]);
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: x,
                  top: y,
                  width: 22 * s + 6,
                  height: 22 * s + 6,
                  borderRadius: "50%",
                  background: "rgba(2,132,199,0.55)",
                }}
              />
            );
          })}
        </div>
      )}

      {/* Progress + nomor beat */}
      <div style={{ position: "absolute", bottom: 90, left: 90, right: 90, height: 8, background: "#e2e8f0", borderRadius: 4 }}>
        <div style={{ width: `${progress * 100}%`, height: "100%", background: beat.accent, borderRadius: 4 }} />
      </div>
      <div style={{ position: "absolute", bottom: 130, left: 90, color: "#64748b", fontWeight: 700, fontSize: 30 }}>
        {beatIndex + 1} / 3 • f {String(frame).padStart(3, "0")} / {durationInFrames}
      </div>
    </AbsoluteFill>
  );
};
