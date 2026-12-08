import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

// AEYDAM test shot — 5 detik, 1080x1920, 30 fps, 150 frame.
// Metode yang dipakai (jujur, sesuai skill):
// - Satu fokus per beat, perubahan visual tiap 1-2 detik
// - Dunia berlapis 2.5D dengan parallax (foreground/middle/background)
// - Kamera = pan lateral, bukan crop-zoom. Tinggi pejalan kaki terkunci
//   ~19% tinggi frame di semua shot, framing berubah lewat kamera.
// - Karakter di sini FIGUR UJI geometris orisinal, BUKAN Adam.
//   Master Adam tidak ada di mesin ini, jadi tidak dipalsukan.
// - Tanpa VO/audio: ini test render visual saja.
// - Deterministik, frame-pure: tanpa random / timer dinding.

const W = 1080;
const H = 1920;

const BUILDINGS = [
  { x: -40, w: 190, h: 520, c: "#1e2a4a" },
  { x: 170, w: 150, h: 680, c: "#26355e" },
  { x: 340, w: 210, h: 460, c: "#1a2440" },
  { x: 570, w: 160, h: 720, c: "#2a3a66" },
  { x: 750, w: 200, h: 540, c: "#1e2a4a" },
  { x: 970, w: 180, h: 640, c: "#26355e" },
];

const FAR_BUILDINGS = [
  { x: -20, w: 220, h: 380, c: "#2c3a5e" },
  { x: 230, w: 180, h: 480, c: "#33436b" },
  { x: 440, w: 240, h: 360, c: "#2c3a5e" },
  { x: 700, w: 190, h: 500, c: "#33436b" },
  { x: 920, w: 220, h: 400, c: "#2c3a5e" },
];

function Walker({ frame }: { frame: number }) {
  // Jalan dari kiri ke kanan, frame 45-150. Tinggi total terkunci 360px (~19% frame).
  const x = interpolate(frame, [45, 150], [120, 700], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const step = Math.sin(frame * 0.32);
  const bob = Math.abs(Math.sin(frame * 0.32)) * -8;
  const legSwing = step * 24;
  const armSwing = -step * 20;
  const shadowScale = 1 - Math.abs(step) * 0.08;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        bottom: 300,
        width: 120,
        height: 360,
        transform: `translateY(${bob}px)`,
      }}
    >
      {/* bayangan kontak */}
      <div
        style={{
          position: "absolute",
          bottom: -18,
          left: 10,
          width: 100 * shadowScale,
          height: 22,
          borderRadius: "50%",
          background: "rgba(0,0,0,0.45)",
          transform: `translateX(${(100 - 100 * shadowScale) / 2}px)`,
        }}
      />
      {/* kaki */}
      <div
        style={{
          position: "absolute",
          left: 34,
          top: 250,
          width: 24,
          height: 110,
          background: "#16233f",
          borderRadius: 10,
          transformOrigin: "top center",
          transform: `rotate(${legSwing}deg)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 62,
          top: 250,
          width: 24,
          height: 110,
          background: "#1d2c4d",
          borderRadius: 10,
          transformOrigin: "top center",
          transform: `rotate(${-legSwing}deg)`,
        }}
      />
      {/* badan */}
      <div
        style={{
          position: "absolute",
          left: 18,
          top: 120,
          width: 84,
          height: 140,
          background: "#274b8f",
          borderRadius: 22,
        }}
      />
      {/* lengan */}
      <div
        style={{
          position: "absolute",
          left: 8,
          top: 130,
          width: 20,
          height: 100,
          background: "#274b8f",
          borderRadius: 10,
          transformOrigin: "top center",
          transform: `rotate(${armSwing}deg)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 92,
          top: 130,
          width: 20,
          height: 100,
          background: "#1d3a73",
          borderRadius: 10,
          transformOrigin: "top center",
          transform: `rotate(${-armSwing}deg)`,
        }}
      />
      {/* kepala */}
      <div
        style={{
          position: "absolute",
          left: 25,
          top: 30,
          width: 70,
          height: 70,
          borderRadius: "50%",
          background: "#f2c89b",
        }}
      />
      {/* topi/aksen gold — penanda figur uji, bukan Adam */}
      <div
        style={{
          position: "absolute",
          left: 20,
          top: 18,
          width: 80,
          height: 26,
          borderRadius: 13,
          background: "#d4a437",
        }}
      />
    </div>
  );
}

export const AeydamTest: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Kamera: pan lateral sepanjang shot. Lapisan jauh bergerak paling lambat.
  const camX = interpolate(frame, [0, 150], [0, -140]);
  const farX = camX * 0.25;
  const midX = camX * 0.55;
  const nearX = camX * 1;

  // Beat 1 (0-45): judul kinetik masuk
  const titleSpring = spring({ frame, fps, config: { damping: 14 } });
  const titleOpacity = interpolate(frame, [0, 12], [0, 1]);
  const titleY = interpolate(titleSpring, [0, 1], [40, 0]);

  // Beat 2 (45-90): dunia terbuka, matahari naik sedikit
  const sunY = interpolate(frame, [45, 90], [420, 360]);

  // Beat 3 (90-120): spotlight pada pejalan kaki
  const spotOpacity = interpolate(frame, [90, 100], [0, 0.55]);
  const spotOff = interpolate(frame, [115, 125], [0.55, 0]);

  // Beat 4 (120-150): kartu akhir
  const endOpacity = interpolate(frame, [120, 132], [0, 1]);

  const caption =
    frame < 45
      ? "Hook — judul kinetik"
      : frame < 90
        ? "Dunia 2.5D — parallax berlapis"
        : frame < 120
          ? "Fokus: pejalan kaki • bayangan kontak"
          : "Render Remotion native";

  return (
    <AbsoluteFill style={{ background: "#0b1026", overflow: "hidden" }}>
      {/* langit */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, #0b1026 0%, #1c2a52 45%, #e8823a 78%, #f2b25c 100%)",
        }}
      />
      {/* matahari */}
      <div
        style={{
          position: "absolute",
          left: 700,
          top: sunY,
          width: 180,
          height: 180,
          borderRadius: "50%",
          background: "#ffd97a",
          boxShadow: "0 0 120px 60px rgba(255, 200, 100, 0.55)",
        }}
      />

      {/* lapisan jauh */}
      <div
        style={{
          position: "absolute",
          left: farX,
          bottom: 560,
          width: W + 200,
          height: 520,
        }}
      >
        {FAR_BUILDINGS.map((b, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: b.x,
              bottom: 0,
              width: b.w,
              height: b.h,
              background: b.c,
            }}
          />
        ))}
      </div>

      {/* lapisan tengah */}
      <div
        style={{
          position: "absolute",
          left: midX,
          bottom: 340,
          width: W + 200,
          height: 760,
        }}
      >
        {BUILDINGS.map((b, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: b.x,
              bottom: 0,
              width: b.w,
              height: b.h,
              background: b.c,
            }}
          >
            {Array.from({ length: 12 }).map((_, r) => (
              <div
                key={r}
                style={{
                  position: "absolute",
                  left: 18 + (r % 3) * 52,
                  top: 30 + Math.floor(r / 3) * 90,
                  width: 26,
                  height: 36,
                  background: r % 2 === 0 ? "#ffd97a" : "#3a4a75",
                  opacity: r % 2 === 0 ? 0.9 : 0.6,
                }}
              />
            ))}
          </div>
        ))}
      </div>

      {/* tanah / jalan */}
      <div
        style={{
          position: "absolute",
          left: nearX,
          bottom: 0,
          width: W + 200,
          height: 360,
          background: "#141b33",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 6,
            background: "#d4a437",
          }}
        />
        {/* garis jalan perspektif */}
        <div
          style={{
            position: "absolute",
            left: 540,
            top: 60,
            width: 8,
            height: 260,
            background: "#f5f5f5",
            opacity: 0.85,
            transform: "rotate(12deg)",
            transformOrigin: "top center",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 340,
            top: 120,
            width: 8,
            height: 200,
            background: "#f5f5f5",
            opacity: 0.5,
            transform: "rotate(-18deg)",
            transformOrigin: "top center",
          }}
        />
      </div>

      {/* spotlight beat 3 — mengikuti pejalan kaki */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: W,
          height: H,
          background:
            "radial-gradient(circle at 55% 72%, rgba(255,217,122,0.35) 0%, rgba(0,0,0,0.55) 78%)",
          opacity: Math.max(spotOpacity, spotOff) === 0 ? 0 : spotOpacity + spotOff,
        }}
      />

      <Walker frame={frame} />

      {/* vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.45) 100%)",
        }}
      />

      {/* HUD atas: pill + judul */}
      <div
        style={{
          position: "absolute",
          top: 120,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          opacity: titleOpacity,
          transform: `translateY(${titleY}px)`,
        }}
      >
        <div
          style={{
            background: "#d4a437",
            color: "#0b1026",
            fontFamily: "sans-serif",
            fontWeight: 800,
            fontSize: 34,
            letterSpacing: 4,
            padding: "14px 32px",
            borderRadius: 999,
          }}
        >
          AEYDAM • TEST 5 DETIK
        </div>
        <div
          style={{
            marginTop: 36,
            color: "white",
            fontFamily: "sans-serif",
            fontWeight: 900,
            fontSize: 150,
            lineHeight: 1,
            textShadow: "0 8px 40px rgba(0,0,0,0.6)",
          }}
        >
          TEST
        </div>
        <div
          style={{
            marginTop: 12,
            color: "#ffd97a",
            fontFamily: "sans-serif",
            fontWeight: 700,
            fontSize: 44,
            letterSpacing: 2,
          }}
        >
          1080 × 1920 • 30 FPS
        </div>
      </div>

      {/* caption bawah, rata tengah */}
      <div
        style={{
          position: "absolute",
          bottom: 110,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            background: "rgba(0,0,0,0.65)",
            color: "white",
            fontFamily: "sans-serif",
            fontWeight: 600,
            fontSize: 36,
            padding: "18px 36px",
            borderRadius: 16,
          }}
        >
          {caption}
        </div>
      </div>

      {/* kartu akhir */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(11,16,38,0.88)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          opacity: endOpacity,
        }}
      >
        <div
          style={{
            color: "white",
            fontFamily: "sans-serif",
            fontWeight: 900,
            fontSize: 96,
            textAlign: "center",
          }}
        >
          RENDER
          <br />
          REMOTION
        </div>
        <div
          style={{
            marginTop: 24,
            color: "#ffd97a",
            fontFamily: "sans-serif",
            fontWeight: 700,
            fontSize: 40,
          }}
        >
          5 detik • 150 frame • native
        </div>
      </div>

      {/* frame counter untuk QC */}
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
        f {String(frame).padStart(3, "0")} / 150
      </div>
    </AbsoluteFill>
  );
};
