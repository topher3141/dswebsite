import { ImageResponse } from "next/og";

export const alt = "Deals & Steals Shop Online — Big Screens. Bigger Steals.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Fully self-contained image so Facebook gets the same preview every time.
export default function ShopOpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#fff8ef", color: "#1e293b", fontFamily: "sans-serif", flexDirection: "column", overflow: "hidden" }}>
      <div style={{ display: "flex", height: 18, width: "100%", background: "#db2777" }} />
      <div style={{ display: "flex", padding: "27px 54px 0", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", fontSize: 42, fontWeight: 900, letterSpacing: -1, color: "#db2777" }}>DEALS & STEALS</div>
        <div style={{ display: "flex", fontSize: 21, fontWeight: 900, color: "#0f766e" }}>shop small, SAVE BIG.</div>
      </div>
      <div style={{ display: "flex", flex: 1, padding: "16px 52px 8px", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", width: 638, flexDirection: "column", alignItems: "flex-start" }}>
          <div style={{ display: "flex", padding: "9px 18px", background: "#fce7f3", borderRadius: 22, color: "#be185d", fontSize: 19, fontWeight: 900, letterSpacing: 1.2 }}>
            ONLINE EXCLUSIVES
          </div>
          <div style={{ display: "flex", marginTop: 18, fontSize: 75, fontWeight: 900, lineHeight: 0.99, letterSpacing: -2.5 }}>
            BIG SCREENS.
          </div>
          <div style={{ display: "flex", fontSize: 75, fontWeight: 900, lineHeight: 1.05, letterSpacing: -2.5, color: "#db2777" }}>
            BIGGER STEALS.
          </div>
          <div style={{ display: "flex", marginTop: 23, fontSize: 30, fontWeight: 800 }}>
            Shop TVs & More Online
          </div>
          <div style={{ display: "flex", marginTop: 12, fontSize: 23, fontWeight: 600, color: "#475569" }}>
            Great prices. Easy local pickup.
          </div>
        </div>
        <div style={{ display: "flex", width: 430, height: 370, position: "relative", alignItems: "center", justifyContent: "center" }}>
          <div style={{ display: "flex", position: "absolute", width: 340, height: 340, borderRadius: 170, background: "#fbcfe8", top: 0, right: 18 }} />
          <div style={{ display: "flex", width: 405, height: 260, padding: 11, borderRadius: 23, background: "#162137", position: "absolute", top: 35, left: 10, boxShadow: "0 20px 30px rgba(15,23,42,.18)" }}>
            <div style={{ display: "flex", width: "100%", height: "100%", borderRadius: 13, background: "linear-gradient(150deg, #0e7490 0%, #38bdf8 27%, #f472b6 65%, #f59e0b 100%)", alignItems: "flex-end", overflow: "hidden" }}>
              <div style={{ display: "flex", height: 90, width: "100%", background: "linear-gradient(0deg, #0f766e, rgba(15,118,110,0))" }} />
            </div>
          </div>
          <div style={{ display: "flex", position: "absolute", width: 19, height: 43, background: "#162137", top: 294, left: 203 }} />
          <div style={{ display: "flex", position: "absolute", width: 145, height: 12, background: "#162137", top: 335, left: 140, borderRadius: 8 }} />
          <div style={{ display: "flex", position: "absolute", top: 266, right: -3, padding: "13px 19px", background: "#db2777", color: "#ffffff", fontSize: 21, fontWeight: 900, borderRadius: 12, transform: "rotate(-8deg)" }}>
            SAVE BIG!
          </div>
        </div>
      </div>
      <div style={{ display: "flex", height: 69, padding: "0 54px", justifyContent: "space-between", alignItems: "center", background: "#0f766e", color: "#ffffff" }}>
        <div style={{ display: "flex", fontSize: 22, fontWeight: 900 }}>SHOP ONLINE · PICK UP LOCALLY</div>
        <div style={{ display: "flex", fontSize: 19, fontWeight: 700 }}>dealsandstealsmd.com/shop</div>
      </div>
    </div>,
    size
  );
}
