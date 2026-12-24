import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const VERSION = process.env.SQUARE_API_VERSION || "2026-05-20";
const COOKIE = "ds_shop_staff";
const KEY = "ds_shop_pick_status_v1";
const COOKIE_PATH = "/api/square/shop-admin";
const TTL = 12 * 60 * 60;
const SCHEMA = "https://developer-production-s.squarecdn.com/schemas/v1/common.json#squareup.common.String";
type PickStatus = "NEW" | "READY" | "PICKED_UP";
type OrderStatus = PickStatus | "REVIEW";
type SquareObject = Record<string, any>;

class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
function json(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });
}
function password() { return process.env.SHOP_ADMIN_PASSWORD || ""; }
function equal(a: string, b: string) {
  return timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
}
function sessionKey() {
  // The shared staff PIN can be short; it must not be the only signing secret.
  // Derive a separate, domain-scoped key from the server-only Square token.
  const token = process.env.SQUARE_ACCESS_TOKEN;
  if (!token) throw new ApiError("Square access is not configured.", 503);
  return createHmac("sha256", token).update("ds-shop-staff-session-v2").digest();
}
function signature(expiration: string) {
  return createHmac("sha256", sessionKey()).update(JSON.stringify([password(), expiration])).digest("hex");
}

// Best-effort protection on a warm server instance; use Vercel Firewall
// rate limiting for a durable limit across serverless instances.
const LOGIN_WINDOW = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const loginAttempts = new Map<string, { count: number; until: number }>();
function loginBucket(request: NextRequest) {
  const ip = (request.headers.get("x-vercel-forwarded-for") || request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim().slice(0, 128);
  const now = Date.now();
  for (const [key, value] of loginAttempts) {
    if (value.until <= now) loginAttempts.delete(key);
  }
  // Cap memory use even if many distinct IPs are presented.
  const key = loginAttempts.has(ip) || loginAttempts.size < 2048 ? ip : "overflow";
  const entry = loginAttempts.get(key) || { count: 0, until: now + LOGIN_WINDOW };
  if (entry.count >= MAX_ATTEMPTS) throw new ApiError("Too many sign-in attempts. Please try again in 15 minutes.", 429);
  return { key, entry };
}
function authenticated(request: NextRequest) {
  if (password().length < 4) return false;
  const [expiration, mac, extra] = (request.cookies.get(COOKIE)?.value || "").split(".");
  const expires = Number(expiration);
  return !extra && !!mac && Number.isSafeInteger(expires) &&
    expires > Math.floor(Date.now() / 1000) && equal(mac, signature(expiration));
}
function requireStaff(request: NextRequest) {
  if (password().length < 4) throw new ApiError("Set SHOP_ADMIN_PASSWORD (at least 4 characters) in Vercel to enable staff access.", 503);
  if (!authenticated(request)) throw new ApiError("Staff sign-in required.", 401);
}
function cookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: COOKIE_PATH };
}
function locationId() {
  const location = process.env.SQUARE_LOCATION_ID;
  if (!location) throw new ApiError("Square location is not configured.", 503);
  return location;
}
async function square(path: string, body?: unknown): Promise<SquareObject> {
  const token = process.env.SQUARE_ACCESS_TOKEN;
  if (!token) throw new ApiError("Square access is not configured.", 503);
  const response = await fetch("https://connect.squareup.com" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: "Bearer " + token, "Square-Version": VERSION, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status !== 404) console.error("Shop admin Square request failed", response.status, data?.errors?.[0]?.code);
    throw new ApiError("Square request failed (" + response.status + "). Check the integration permissions or retry.", response.status === 404 ? 404 : 502);
  }
  return data;
}
function isShop(order: SquareObject) {
  return order.location_id === locationId() && typeof order.reference_id === "string" &&
    order.reference_id.startsWith("DS-SHOP-") && ["OPEN", "COMPLETED"].includes(order.state);
}
function safe(value: unknown) { return typeof value === "string" ? value.trim() : ""; }
function amount(value: unknown) { return typeof value === "number" && Number.isFinite(value) ? value : 0; }
async function getPaid(order: SquareObject) {
  const ids: string[] = Array.from(new Set<string>((order.tenders || []).map((t: SquareObject) => safe(t.payment_id) || safe(t.id)).filter(Boolean)));
  if (!ids.length) return null;
  const payments = await Promise.all(ids.map(async id => (await square("/v2/payments/" + encodeURIComponent(id))).payment));
  const completed = payments.filter(p => p?.status === "COMPLETED" && p.order_id === order.id);
  const paid = completed.reduce((sum, p) => sum + amount(p.total_money?.amount ?? p.amount_money?.amount), 0);
  if (!completed.length || paid < amount(order.total_money?.amount)) return null;
  const refunded = completed.some(p => amount(p.refunded_money?.amount) > 0 || (p.refund_ids || []).length > 0) ||
    (order.returns || []).length > 0;
  return { payment: completed[0], paid, refunded };
}
function attrPath(id: string) { return "/v2/orders/" + encodeURIComponent(id) + "/custom-attributes/" + KEY; }
async function getPick(id: string): Promise<{ status: PickStatus; version?: number; updatedAt?: string }> {
  try {
    const { custom_attribute: attr } = await square(attrPath(id));
    if (!attr || !["NEW", "READY", "PICKED_UP"].includes(attr.value)) throw new ApiError("Unknown picking status. Contact an administrator.", 502);
    return { status: attr.value, version: attr.version, updatedAt: attr.updated_at };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return { status: "NEW" };
    throw e;
  }
}
async function ensureDefinition() {
  const path = "/v2/orders/custom-attribute-definitions";
  try { await square(path + "/" + KEY); return; }
  catch (e) { if (!(e instanceof ApiError) || e.status !== 404) throw e; }
  try {
    await square(path, { idempotency_key: KEY, custom_attribute_definition: {
      key: KEY, name: "DS Online Picking Status", description: "Internal online order pickup workflow", visibility: "VISIBILITY_HIDDEN",
      schema: { "$ref": SCHEMA },
    } });
  } catch (e) {
    // A simultaneous staff request may have created the definition first.
    try { await square(path + "/" + KEY); } catch { throw e; }
  }
}
async function customerDetails(order: SquareObject, payment: SquareObject) {
  const recipient = (order.fulfillments || []).find((f: SquareObject) => f.type === "PICKUP")?.pickup_details?.recipient ||
    (order.fulfillments || []).find((f: SquareObject) => f.type === "SHIPMENT")?.shipment_details?.recipient || {};
  const id = safe(payment.customer_id || order.customer_id || recipient.customer_id);
  let customer: SquareObject = {};
  if (id) {
    try { customer = (await square("/v2/customers/" + encodeURIComponent(id))).customer || {}; }
    catch { /* Optional customer directory permission/profile. */ }
  }
  return {
    name: safe(recipient.display_name) || [safe(customer.given_name), safe(customer.family_name)].filter(Boolean).join(" ") ||
      safe(payment.card_details?.card?.cardholder_name),
    phone: safe(recipient.phone_number) || safe(customer.phone_number) || safe(payment.buyer_phone_number),
    email: safe(recipient.email_address) || safe(customer.email_address) || safe(payment.buyer_email_address),
  };
}
async function batch<T, U>(items: T[], handler: (item: T) => Promise<U>, concurrency = 6): Promise<U[]> {
  const results: U[] = [];
  for (let i = 0; i < items.length; i += concurrency) results.push(...await Promise.all(items.slice(i, i + concurrency).map(handler)));
  return results;
}
async function searchOrders(days: number) {
  const start = new Date(Date.now() - days * 86400000).toISOString();
  const request = {
    location_ids: [locationId()], limit: 500, return_entries: false,
    query: { filter: { state_filter: { states: ["OPEN", "COMPLETED"] }, date_time_filter: { updated_at: { start_at: start } } },
      sort: { sort_field: "UPDATED_AT", sort_order: "DESC" } },
  };
  let cursor: string | undefined;
  const orders = new Map<string, SquareObject>();
  let pages = 0;
  do {
    const result = await square("/v2/orders/search", { ...request, ...(cursor ? { cursor } : {}) });
    for (const order of result.orders || []) if (isShop(order)) orders.set(order.id, order);
    cursor = result.cursor || undefined;
    if (++pages >= 100 && cursor) throw new ApiError("Too many Square orders for this period. Choose a shorter date range.", 503);
  } while (cursor);
  return [...orders.values()];
}
async function lookupSkus(orders: SquareObject[]) {
  const ids: string[] = Array.from(new Set<string>(orders.flatMap(o => (o.line_items || []).map((l: SquareObject) => safe(l.catalog_object_id))).filter(Boolean)));
  const sku = new Map<string, string>();
  let warning = false;
  for (let i = 0; i < ids.length; i += 100) {
    try {
      const result = await square("/v2/catalog/batch-retrieve", { object_ids: ids.slice(i, i + 100) });
      for (const obj of result.objects || []) if (obj.type === "ITEM_VARIATION") sku.set(obj.id, safe(obj.item_variation_data?.sku));
    } catch { warning = true; }
  }
  return { sku, warning };
}
function lineId(item: SquareObject, index: number) { return safe(item.uid) || String(index); }

export async function GET(request: NextRequest) {
  try {
    requireStaff(request);
    const requested = Number(request.nextUrl.searchParams.get("days") || 30);
    const days = [7, 30, 90].includes(requested) ? requested : 30;
    const orders = await searchOrders(days);
    const paid = (await batch(orders, async order => {
      const confirmation = await getPaid(order);
      return confirmation ? { order, ...confirmation } : null;
    })).filter((o): o is NonNullable<typeof o> => o !== null);
    const { sku, warning } = await lookupSkus(paid.map(o => o.order));
    const rows = await batch(paid, async ({ order, payment, paid, refunded }) => {
      const [pick, customer] = await Promise.all([getPick(order.id), customerDetails(order, payment)]);
      const status: OrderStatus = refunded ? "REVIEW" : pick.status;
      return {
        id: order.id, receipt: safe(payment.receipt_number), paidAt: payment.created_at || order.created_at,
        total: paid, status, statusUpdatedAt: pick.updatedAt, customer,
        items: (order.line_items || []).map((l: SquareObject, index: number) => ({
          id: lineId(l, index), name: safe(l.name) || "Item", variation: safe(l.variation_name),
          quantity: safe(l.quantity) || "1", sku: sku.get(safe(l.catalog_object_id)) || "", catalogId: safe(l.catalog_object_id),
        })),
      };
    });
    rows.sort((a, b) => String(b.paidAt).localeCompare(String(a.paidAt)));
    return json({ orders: rows, skuWarning: warning });
  } catch (error) { return failure(error); }
}

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== request.nextUrl.origin) throw new ApiError("Request origin not allowed.", 403);
    if (!(request.headers.get("content-type") || "").includes("application/json")) throw new ApiError("JSON required.", 415);
    const body = await request.json();
    if (body.action === "login") {
      if (password().length < 4) throw new ApiError("Set SHOP_ADMIN_PASSWORD (at least 4 characters) in Vercel to enable staff access.", 503);
      const { key, entry } = loginBucket(request);
      if (typeof body.password !== "string" || body.password.length > 1024 || !equal(body.password, password())) {
        loginAttempts.set(key, { count: entry.count + 1, until: entry.until });
        throw new ApiError("Incorrect staff password.", 401);
      }
      loginAttempts.delete(key);
      const exp = String(Math.floor(Date.now() / 1000) + TTL);
      const response = json({ ok: true });
      response.cookies.set(COOKIE, exp + "." + signature(exp), { ...cookieOptions(), maxAge: TTL });
      return response;
    }
    if (body.action === "logout") {
      const response = json({ ok: true });
      response.cookies.set(COOKIE, "", { ...cookieOptions(), maxAge: 0 });
      return response;
    }
    requireStaff(request);
    if (!["ready", "picked_up"].includes(body.action) || typeof body.orderId !== "string" || !body.orderId || body.orderId.length > 192) {
      throw new ApiError("Invalid order action.", 400);
    }
    const { order } = await square("/v2/orders/" + encodeURIComponent(body.orderId));
    if (!order || !isShop(order)) throw new ApiError("Online order not found.", 404);
    const paid = await getPaid(order);
    if (!paid || paid.refunded) throw new ApiError("Payment or refund requires review in Square before pickup.", 409);
    const next: PickStatus = body.action === "ready" ? "READY" : "PICKED_UP";
    const current = await getPick(order.id);
    if (current.status === next) return json({ ok: true, status: next });
    if ((next === "READY" && current.status !== "NEW") || (next === "PICKED_UP" && current.status !== "READY")) {
      throw new ApiError("Order status changed. Refresh and try again.", 409);
    }
    if (next === "READY") {
      const items = (order.line_items || []).map(lineId);
      const checked = new Set(Array.isArray(body.pickedItemIds) ? body.pickedItemIds : []);
      if (!items.length || items.some((id: string) => !checked.has(id))) throw new ApiError("Confirm every item and quantity before marking ready.", 400);
    }
    await ensureDefinition();
    await square(attrPath(order.id), {
      idempotency_key: crypto.randomUUID(),
      custom_attribute: { value: next, ...(current.version !== undefined ? { version: current.version } : {}) },
    });
    return json({ ok: true, status: next });
  } catch (error) { return failure(error); }
}

function failure(error: unknown) {
  if (error instanceof ApiError) return json({ error: error.message }, error.status);
  console.error("Shop admin request failed", error instanceof Error ? error.name : "Unknown error");
  return json({ error: "Unable to load or update the order. Please try again." }, 503);
}
