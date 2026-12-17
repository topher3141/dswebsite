const SQUARE_BASE = "https://connect.squareup.com";
const VERSION = process.env.SQUARE_API_VERSION || "2026-05-20";

export async function fetchSquareItemImage(itemId: string): Promise<{ url: string; name: string } | null> {
  const token = process.env.SQUARE_ACCESS_TOKEN;
  if (!token) return null;
  const headers = { Authorization: `Bearer ${token}`, "Square-Version": VERSION };
  const itemResponse = await fetch(
    `${SQUARE_BASE}/v2/catalog/object/${encodeURIComponent(itemId)}?include_related_objects=true`,
    { headers, cache: "no-store" }
  );
  if (!itemResponse.ok) return null;
  const itemPayload = await itemResponse.json();
  const item = itemPayload.object;
  if (item?.type !== "ITEM") return null;

  const name = item.item_data?.name || "TVs & More";
  const imageIds: string[] = [
    ...(item.item_data?.image_ids || []),
    ...((item.item_data?.variations || []).flatMap((variation: any) =>
      variation.item_variation_data?.image_ids || []
    )),
  ].filter((id: unknown): id is string => typeof id === "string" && id.length > 0);
  const ids = [...new Set(imageIds)];
  if (!ids.length) return null;

  // Some items have a stale first image; don't discard the remaining photos.
  const fromObjects = (objects: any[]) => ids
    .map(id => objects.find((object: any) => object?.type === "IMAGE" && object.id === id)?.image_data?.url)
    .find((url: unknown): url is string => typeof url === "string" && /^https:\/\//i.test(url));

  const related = fromObjects(itemPayload.related_objects || []);
  if (related) return { url: related, name };

  for (let offset = 0; offset < ids.length; offset += 100) {
    const imageResponse = await fetch(`${SQUARE_BASE}/v2/catalog/batch-retrieve`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ object_ids: ids.slice(offset, offset + 100), include_related_objects: false }),
      cache: "no-store",
    });
    if (!imageResponse.ok) continue;
    const payload = await imageResponse.json();
    const url = fromObjects(payload.objects || []);
    if (url) return { url, name };
  }
  return null;
}
