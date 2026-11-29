import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "GILTEXWEARS — Dress Bold. Live Premium.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#080808", color: "#f3efe5", padding: 76, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", right: -90, top: -140, width: 650, height: 850, border: "2px solid #c8a45b", transform: "rotate(28deg)", opacity: 0.22 }} />
        <div style={{ position: "absolute", right: 80, top: -120, width: 430, height: 850, border: "2px solid #c8a45b", transform: "rotate(28deg)", opacity: 0.15 }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: "100%", zIndex: 1 }}>
          <div style={{ color: "#c8a45b", fontSize: 23, fontWeight: 700, letterSpacing: 8, marginBottom: 38 }}>PREMIUM FASHION · IBADAN, NIGERIA</div>
          <div style={{ fontSize: 92, fontWeight: 800, letterSpacing: -4, lineHeight: 1.05 }}>GILTEXWEARS</div>
          <div style={{ color: "#c8a45b", fontSize: 34, fontWeight: 700, letterSpacing: 7, marginTop: 26 }}>DRESS BOLD. LIVE PREMIUM.</div>
          <div style={{ color: "#c5c0b4", fontSize: 23, marginTop: 42, maxWidth: 850 }}>Streetwear, elevated essentials and statement pieces. Explore the collection and shop online.</div>
        </div>
        <div style={{ position: "absolute", right: 82, bottom: 58, width: 130, height: 130, border: "3px solid #c8a45b", borderRadius: 65, display: "flex", alignItems: "center", justifyContent: "center", color: "#c8a45b", fontSize: 92, fontWeight: 800 }}>G</div>
      </div>
    ),
    { ...size }
  );
}
