import { ImageResponse } from "next/og";
import { fetchSquareItemImage } from "../squareImage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const alt = "Deals & Steals TV and electronics product";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type Props = { params: Promise<{ id: string }> };

async function getItemName(id: string) {
  const token = process.env.SQUARE_ACCESS_TOKEN;
  if (!token) return "TVs & More";
  try {
    const response = await fetch(
      `https://connect.squareup.com/v2/catalog/object/${encodeURIComponent(id)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Square-Version": process.env.SQUARE_API_VERSION || "2026-05-20",
        },
        cache: "no-store",
      }
    );
    if (!response.ok) return "TVs & More";
    const payload = await response.json();
    return String(payload.object?.item_data?.name || "TVs & More").slice(0, 120);
  } catch {
    return "TVs & More";
  }
}

export default async function ProductSocialImage({ params }: Props) {
  const { id } = await params;
  const [name, image] = await Promise.all([
    getItemName(id),
    fetchSquareItemImage(id).catch(() => null),
  ]);

  let imageSource: string | null = null;
  if (image) {
    try {
      const response = await fetch(image.url, { cache: "no-store" });
      const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() || "";
      if (response.ok && ["image/png", "image/jpeg", "image/webp"].includes(type)) {
        const data = Buffer.from(await response.arrayBuffer());
        if (data.length > 0 && data.length < 8_000_000) {
          imageSource = `data:${type};base64,${data.toString("base64")}`;
        }
      }
    } catch (error) {
      console.error("Square OG product image could not be fetched", error);
    }
  }

  // Always emit a shareable PNG with consistent dimensions. If Square's photo
  // is missing, the branded preview avoids omitting og:image entirely.
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", backgroundColor: "#fff8ef", color: "#101827", padding: 42, alignItems: "center", gap: 36, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", width: 575, height: 546, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff", overflow: "hidden" }}>
          {imageSource ? (
            <img src={imageSource} width={550} height={520} alt="" style={{ objectFit: "contain" }} />
          ) : (
            <div style={{ display: "flex", fontSize: 64, fontWeight: 900, color: "#db2777" }}>TVs & More</div>
          )}
        </div>
        <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", gap: 22 }}>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 900, color: "#db2777" }}>DEALS & STEALS</div>
          <div style={{ display: "flex", fontSize: name.length > 75 ? 34 : name.length > 45 ? 43 : 53, lineHeight: 1.12, fontWeight: 900, overflowWrap: "break-word" }}>{name}</div>
          <div style={{ display: "flex", fontSize: 25, fontWeight: 700, color: "#0f766e" }}>Order online · Local pickup</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
