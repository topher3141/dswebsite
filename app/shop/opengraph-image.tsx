import { ImageResponse } from "next/og";

export const alt = "Deals & Steals — Shop TVs & More Online";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// A static image avoids depending on Square or external image hosts when
// Facebook scrapes the storefront URL.
export default function ShopOpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          padding: 54,
          background: "#fff8ef",
          color: "#111827",
          fontFamily: "sans-serif",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            display: "flex",
            width: 660,
            height: "100%",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "flex-start",
          }}
        >
          <div style={{ display: "flex", fontSize: 29, fontWeight: 900, letterSpacing: 2, color: "#db2777" }}>
            DEALS & STEALS
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 25, fontSize: 83, fontWeight: 900, letterSpacing: -3, lineHeight: 1.02 }}>
            <div style={{ display: "flex" }}>Shop TVs</div>
            <div style={{ display: "flex" }}>& More</div>
          </div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 29, fontWeight: 700, color: "#475569" }}>
            Big savings. Easy online shopping.
          </div>
          <div style={{ display: "flex", marginTop: 25, fontSize: 25, fontWeight: 700, color: "#0f766e" }}>
            Order online · Local pickup
          </div>
        </div>
        <div style={{ display: "flex", width: 385, height: 450, flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <div style={{ display: "flex", width: 380, height: 288, padding: 14, borderRadius: 28, background: "#171e33", boxShadow: "0 22px 38px rgba(17,24,39,0.18)" }}>
            <div style={{ display: "flex", flex: 1, borderRadius: 14, background: "linear-gradient(135deg, #ec4899 0%, #a855f7 47%, #38bdf8 100%)", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
              <div style={{ display: "flex", fontSize: 91, fontWeight: 900, color: "#ffffff" }}>$</div>
              <div style={{ display: "flex", fontSize: 23, fontWeight: 900, letterSpacing: 1, color: "#ffffff" }}>SAVE BIG</div>
            </div>
          </div>
          <div style={{ display: "flex", width: 20, height: 46, background: "#171e33" }} />
          <div style={{ display: "flex", width: 140, height: 15, borderRadius: 9, background: "#171e33" }} />
        </div>
      </div>
    ),
    size
  );
}
