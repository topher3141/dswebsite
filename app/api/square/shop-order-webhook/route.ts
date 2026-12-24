import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SQUARE_API_VERSION = process.env.SQUARE_API_VERSION || "2026-05-20";
const NOTIFICATION_KEY = "ds_shop_order_email_sent_v1";
const STRING_SCHEMA = "https://developer-production-s.squarecdn.com/schemas/v1/common.json#squareup.common.String";
// These orders were confirmed by staff to have already generated email.
// A late Square event must not send another notification for them.
const LEGACY_NOTIFIED = new Set([
  "8FyknEinxc3ulFwp9WgNgVZacNEZY",
  "8pEim004NjcwSJ3OroQrpS1fSyAZY",
]);
let definitionVerifiedAt = 0;

function verifySquareSignature(body: string, received: string | null) {
  const key = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY;
  const url = process.env.SQUARE_WEBHOOK_NOTIFICATION_URL;
  if (!key || !url || !received) return false;

  // Square signs the exact notification URL followed by the raw request body.
  const expected = createHmac("sha256", key).update(url + body).digest();
  let actual: Buffer;
  try { actual = Buffer.from(received, "base64"); } catch { return false; }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function squareRequest(path: string, body?: unknown) {
  const token = process.env.SQUARE_ACCESS_TOKEN;
  if (!token) throw new Error("Square access token is not configured.");
  const response = await fetch(`https://connect.squareup.com${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Square-Version": SQUARE_API_VERSION,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    cache: "no-store",
  });
  if (!response.ok) {
    const error = new Error(`Square request failed (${response.status}).`) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return response.json();
}

const squareGet = (path: string) => squareRequest(path);

function ownNotificationKey(attribute: any) {
  return attribute?.key === NOTIFICATION_KEY ||
    (typeof attribute?.key === "string" && attribute.key.endsWith(":" + NOTIFICATION_KEY) && attribute.visibility === "VISIBILITY_HIDDEN");
}

async function listAttributes(path: string, field: "custom_attributes" | "custom_attribute_definitions") {
  let cursor = "";
  const values: any[] = [];
  do {
    const result = await squareGet(path + "?visibility_filter=ALL" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""));
    if (Array.isArray(result[field])) values.push(...result[field]);
    cursor = result.cursor || "";
  } while (cursor);
  return values;
}

function attributePath(orderId: string) {
  return "/v2/orders/" + encodeURIComponent(orderId) + "/custom-attributes";
}

async function wasNotified(orderId: string) {
  if (LEGACY_NOTIFIED.has(orderId)) return true;
  const attributes = await listAttributes(attributePath(orderId), "custom_attributes");
  // The marker is written only after Resend accepts an email, and is never
  // cleared by picking, collection, or future payment updates.
  return attributes.some(a => ownNotificationKey(a) && typeof a.value === "string" && a.value.startsWith("SENT:"));
}

async function ensureNotificationDefinition() {
  if (Date.now() - definitionVerifiedAt < 10 * 60 * 1000) return;
  const path = "/v2/orders/custom-attribute-definitions";
  const exists = async () => (await listAttributes(path, "custom_attribute_definitions")).some(ownNotificationKey);
  if (!(await exists())) {
    try {
      await squareRequest(path, {
        idempotency_key: NOTIFICATION_KEY,
        custom_attribute_definition: {
          key: NOTIFICATION_KEY, name: "DS Online Order Email Sent", description: "Internal staff order notification delivery marker",
          visibility: "VISIBILITY_HIDDEN", schema: { "$ref": STRING_SCHEMA },
        },
      });
    } catch (error) {
      // Another invocation may have created the same definition concurrently.
      if (!(await exists())) throw error;
    }
  }
  definitionVerifiedAt = Date.now();
}

async function markNotified(orderId: string) {
  // Square and Resend are separate services. Resend's stable idempotency
  // key handles simultaneous requests and retries if this marker write fails.
  await squareRequest(attributePath(orderId) + "/" + NOTIFICATION_KEY, {
    idempotency_key: createHmac("sha256", NOTIFICATION_KEY).update(orderId).digest("hex").slice(0, 40),
    custom_attribute: { value: "SENT:accepted" },
  });
}

function dollars(amount: number | undefined | null) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "Not available";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount / 100);
}

function safeText(value: unknown) {
  return String(value ?? "").replace(/[\r\n]+/g, " ").trim();
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!verifySquareSignature(rawBody, request.headers.get("x-square-hmacsha256-signature"))) {
    return NextResponse.json({ error: "Invalid Square webhook signature." }, { status: 401 });
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }
  if (!["payment.created", "payment.updated"].includes(event?.type)) {
    return NextResponse.json({ ok: true, ignored: "event type" });
  }

  const paymentId = event?.data?.object?.payment?.id;
  if (typeof paymentId !== "string" || !paymentId) {
    return NextResponse.json({ ok: true, ignored: "no payment id" });
  }

  try {
    // Re-read Square's authoritative payment and order. Never trust email
    // content, amount, or payment status solely from an incoming webhook.
    let payment: any;
    try { ({ payment } = await squareGet(`/v2/payments/${encodeURIComponent(paymentId)}`)); }
    catch (error) {
      if (error instanceof Error && "status" in error && error.status === 404) {
        return NextResponse.json({ ok: true, ignored: "payment not found (possibly a Square test event)" });
      }
      throw error;
    }
    if (payment?.status !== "COMPLETED" || !payment?.order_id) {
      return NextResponse.json({ ok: true, ignored: "not a completed order payment" });
    }

    const { order } = await squareGet(`/v2/orders/${encodeURIComponent(payment.order_id)}`);
    if (!order || !String(order.reference_id || "").startsWith("DS-SHOP-")) {
      // Ignore POS, invoices, and ad-hoc TV claims; only notify on website cart orders.
      return NextResponse.json({ ok: true, ignored: "not a shop order" });
    }

    const orderId = safeText(order.id);
    if (!orderId) throw new Error("Square order has no id.");
    // Check before looking up customer information or calling Resend.
    // A failed marker lookup is retried; it is never treated as unsent.
    if (await wasNotified(orderId)) {
      return NextResponse.json({ ok: true, ignored: "order notification already sent" });
    }

    if (!Array.isArray(order.line_items) || order.line_items.length === 0) {
      // An incomplete order can be retried on a subsequent Square event.
      return NextResponse.json({ error: "Order has no items." }, { status: 503 });
    }

    const items = order.line_items.map((item: any) =>
      `• ${safeText(item.name) || "Item"} — Qty ${safeText(item.quantity) || "1"}${item.variation_name && item.variation_name !== "Regular" ? ` (${safeText(item.variation_name)})` : ""}`
    );

    // Square-hosted checkout doesn't always attach a buyer profile. Use
    // pickup details first, then the Square Customer Directory if linked.
    const pickupRecipient = order.fulfillments?.find((f: any) => f.type === "PICKUP")
      ?.pickup_details?.recipient;
    const customerId = payment.customer_id || order.customer_id || pickupRecipient?.customer_id;
    let customerRecord: any = null;
    if (customerId) {
      try {
        const customerResponse = await squareGet(`/v2/customers/${encodeURIComponent(customerId)}`);
        customerRecord = customerResponse.customer || null;
      } catch (error) {
        // Missing customer-directory permission or an unlinked profile must
        // never prevent the order-preparation email from being sent.
        console.warn("Optional Square customer lookup failed", error);
      }
    }

    const customerName = safeText(pickupRecipient?.display_name) ||
      [customerRecord?.given_name, customerRecord?.family_name].map(safeText).filter(Boolean).join(" ") ||
      safeText(payment.card_details?.card?.cardholder_name) ||
      "Not provided by Square";
    const customerPhone = safeText(pickupRecipient?.phone_number) ||
      safeText(customerRecord?.phone_number) ||
      safeText(payment.buyer_phone_number) ||
      "Not provided by Square";
    const customerEmail = safeText(pickupRecipient?.email_address) ||
      safeText(customerRecord?.email_address) ||
      safeText(payment.buyer_email_address) ||
      "Not provided by Square";
    const receiptNumber = safeText(payment.receipt_number) || "Not available";
    const total = dollars(order.total_money?.amount ?? payment.total_money?.amount ?? payment.amount_money?.amount);
    const message = [
      "NEW ONLINE ORDER — PREPARE FOR PICKUP",
      "",
      "Payment: Confirmed",
      `Order: ${orderId}`,
      `Square receipt #: ${receiptNumber}`,
      `Customer name: ${customerName}`,
      `Phone: ${customerPhone}`,
      `Email: ${customerEmail}`,
      `Total paid: ${total}`,
      "",
      "ITEMS TO GATHER",
      ...items,
      "",
      "PICKUP",
      "510 McCormick Drive, Suite B, Glen Burnie, MD 21061",
      "Thursday & Friday 1–7 PM; Saturday 11 AM–3 PM",
      "",
      "Find and set aside these items. Use the customer's Square receipt to confirm pickup.",
      "Verify payment and order details in Square before releasing merchandise.",
    ].join("\n");

    const recipient = process.env.SHOP_ORDER_NOTIFICATION_EMAIL?.trim();
    const resendKey = process.env.RESEND_API_KEY;
    if (!recipient || !resendKey) {
      console.error("Shop order notification is not configured: verify SHOP_ORDER_NOTIFICATION_EMAIL and RESEND_API_KEY.");
      return NextResponse.json({ error: "Order notification is not configured." }, { status: 503 });
    }

    const recipients = [...new Map(recipient.split(",").map(address => address.trim()).filter(Boolean).map(address => [address.toLowerCase(), address])).values()];
    if (!recipients.length || recipients.some(address => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))) {
      throw new Error("Invalid SHOP_ORDER_NOTIFICATION_EMAIL recipient.");
    }
    const from = process.env.SHOP_ORDER_FROM_EMAIL?.trim() || "Deals & Steals Orders <orders@dealsandstealsmd.com>";
    // Confirm that the persistent deduplication field can be written before
    // sending. The order-specific Resend key stays unchanged across deploys.
    await ensureNotificationDefinition();
    // Recheck after definition setup and customer reads, which may take time.
    if (await wasNotified(orderId)) return NextResponse.json({ ok: true, ignored: "order notification already sent" });
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `ds-shop-order-${order.id}`,
      },
      body: JSON.stringify({
        from,
        to: recipients,
        subject: `New Online Order — ${items.length} ${items.length === 1 ? "Item" : "Items"} to Prepare`,
        text: message,
      }),
      cache: "no-store",
    });
    const delivery = await result.json().catch(() => ({}));
    if (!result.ok) {
      // Another webhook can see updated buyer information and construct a
      // different email with the same key. Resend confirms that this key
      // was already used, so preserve that send instead of inventing a new key.
      if (result.status === 409 && delivery?.name === "invalid_idempotent_request") {
        await markNotified(orderId);
        return NextResponse.json({ ok: true, ignored: "order notification already accepted by Resend" });
      }
      // In-flight concurrent requests or delivery failures need a retry.
      console.error("Resend order notification failed", result.status, delivery?.name);
      throw new Error(`Resend returned ${result.status}`);
    }
    if (!delivery?.id) throw new Error("Resend did not return a delivery id.");
    await markNotified(orderId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Unable to process Square shop notification", error);
    // Square retries webhook delivery on non-2xx responses; Resend's
    // idempotency key covers short-term retries and the saved Square marker covers future updates.
    return NextResponse.json({ error: "Unable to process notification." }, { status: 503 });
  }
}
