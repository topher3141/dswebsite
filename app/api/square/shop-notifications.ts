import { createHmac } from "node:crypto";

export const LEGACY_NOTIFICATION_CUTOFF = "2026-12-24T19:09:35.000Z";
export const FIRST_TAGGED_ORDER = "2026-12-19T00:00:00.000Z";
const cutoff = Date.parse(LEGACY_NOTIFICATION_CUTOFF);
const NOTIFICATION_KEY = "ds_shop_order_email_sent_v1";
const STRING_SCHEMA = "https://developer-production-s.squarecdn.com/schemas/v1/common.json#squareup.common.String";
const LEGACY_NOTIFIED = new Set([
  "8FyknEinxc3ulFwp9WgNgVZacNEZY",
  "8pEim004NjcwSJ3OroQrpS1fSyAZY",
]);
type SquareRequest = (path: string, body?: unknown) => Promise<any>;
let definitionVerifiedAt = 0;

function beforeCutoff(value: unknown) {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) && Date.parse(value) <= cutoff;
}
export function knownNotified(orderId: string) { return LEGACY_NOTIFIED.has(orderId); }

// Require evidence that payment had completed by the fixed migration cutoff,
// not merely that a payment link or an unpaid order existed before it.
export function paymentWasCompletedBeforeCutoff(order: any, payment: any, earlierEvent?: any) {
  if (payment?.status !== "COMPLETED") return false;
  if (!beforeCutoff(payment.created_at)) return false;
  if (order?.state === "COMPLETED" && beforeCutoff(order.closed_at)) return true;
  if (beforeCutoff(payment.card_details?.card_payment_timeline?.captured_at)) return true;
  if (beforeCutoff(payment.updated_at)) return true;
  const eventPayment = earlierEvent?.data?.object?.payment;
  return eventPayment?.id === payment.id && eventPayment?.status === "COMPLETED" &&
    beforeCutoff(earlierEvent?.created_at);
}
function ownNotificationKey(attribute: any) {
  return attribute?.key === NOTIFICATION_KEY ||
    (typeof attribute?.key === "string" && attribute.key.endsWith(":" + NOTIFICATION_KEY) && attribute.visibility === "VISIBILITY_HIDDEN");
}

async function listAttributes(square: SquareRequest, path: string, field: "custom_attributes" | "custom_attribute_definitions") {
  let cursor = "";
  const values: any[] = [];
  do {
    const result = await square(path + "?visibility_filter=ALL" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""));
    if (Array.isArray(result[field])) values.push(...result[field]);
    cursor = result.cursor || "";
  } while (cursor);
  return values;
}

function attributePath(orderId: string) {
  return "/v2/orders/" + encodeURIComponent(orderId) + "/custom-attributes";
}

export async function hasNotificationMarker(square: SquareRequest, orderId: string) {
  const attributes = await listAttributes(square, attributePath(orderId), "custom_attributes");
  // The marker is written after Resend accepts an email or staff authorize a backfill, and is never
  // cleared by picking, collection, or future payment updates.
  return attributes.some(a => ownNotificationKey(a) && typeof a.value === "string" && a.value.startsWith("SENT:"));
}

export async function ensureNotificationDefinition(square: SquareRequest) {
  if (Date.now() - definitionVerifiedAt < 10 * 60 * 1000) return;
  const path = "/v2/orders/custom-attribute-definitions";
  const exists = async () => (await listAttributes(square, path, "custom_attribute_definitions")).some(ownNotificationKey);
  if (!(await exists())) {
    try {
      await square(path, {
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

export async function markNotified(square: SquareRequest, orderId: string) {
  // Square and Resend are separate services. Resend's stable idempotency
  // key handles simultaneous requests and retries if this marker write fails.
  await square(attributePath(orderId) + "/" + NOTIFICATION_KEY, {
    idempotency_key: createHmac("sha256", NOTIFICATION_KEY).update(orderId).digest("hex").slice(0, 40),
    custom_attribute: { value: "SENT:accepted" },
  });
}
