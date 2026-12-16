import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const SQUARE_BASE_URL = "https://connect.squareup.com";
const SQUARE_API_VERSION = process.env.SQUARE_API_VERSION || "2026-05-20";

export async function POST(request: Request) {
  try {
    const accessToken = process.env.SQUARE_ACCESS_TOKEN;
    const locationId = process.env.SQUARE_LOCATION_ID;
    const adminKey = process.env.TVS_QUICK_LINK_ADMIN_KEY;

    if (!accessToken || !locationId) {
      return NextResponse.json({ error: "Square checkout is not configured." }, { status: 503 });
    }
    // This action creates payment requests against a live Square account.
    // Do not permit arbitrary unauthenticated callers from the public dashboard.
    if (!adminKey) {
      return NextResponse.json({
        error: "Set TVS_QUICK_LINK_ADMIN_KEY in Vercel to enable payment link creation.",
      }, { status: 503 });
    }
    const providedKey = request.headers.get("x-tvs-admin-key");
    if (!providedKey || providedKey !== adminKey) {
      return NextResponse.json({ error: "Invalid staff key." }, { status: 403 });
    }

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const price = typeof body.price === "string" || typeof body.price === "number"
      ? String(body.price).trim() : "";
    const claimant = typeof body.claimant === "string" ? body.claimant.trim() : "";
    // Generate a short, high-entropy TV code per checkout, without a catalog SKU.
    const reference = `TV-${parseInt(crypto.randomUUID().replace(/-/g, "").slice(0, 12), 16).toString(36).toUpperCase().slice(-5).padStart(5, "0")}`;

    if (name.length < 3 || name.length > 180) {
      return NextResponse.json({ error: "Item name must be between 3 and 180 characters." }, { status: 400 });
    }
    if (!/^(?:0|[1-9]\d{0,5})(?:\.\d{1,2})?$/.test(price)) {
      return NextResponse.json({ error: "Enter a valid price with up to two decimal places." }, { status: 400 });
    }
    const [dollars, cents = ""] = price.split(".");
    const amount = Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
    if (!Number.isSafeInteger(amount) || amount < 100 || amount > 10000000) {
      return NextResponse.json({ error: "Price must be between $1 and $100,000." }, { status: 400 });
    }
    if (claimant.length > 100 || reference.length > 60) {
      return NextResponse.json({ error: "Claimant or reference is too long." }, { status: 400 });
    }

    // Create a single-use Square payment link for an ad-hoc order item.
    // Unlike Quick Pay, an Order lets us use the existing location's tax rules.
    const feePercentage = Number(process.env.SQUARE_SERVICE_FEE_PERCENTAGE || "0");
    const serviceCharges =
      Number.isFinite(feePercentage) && feePercentage > 0 && feePercentage <= 100
        ? [{
            name: process.env.SQUARE_SERVICE_FEE_NAME || "Online Checkout Service Fee",
            percentage: String(feePercentage),
            scope: "ORDER",
            taxable: false,
            calculation_phase: "TOTAL_PHASE",
          }]
        : undefined;
    const requestBody = {
      idempotency_key: crypto.randomUUID(),
      order: {
        location_id: locationId,
        line_items: [{
          name: reference ? `${name} [${reference}]` : name,
          quantity: "1",
          base_price_money: { amount, currency: "USD" },
        }],
        pricing_options: { auto_apply_taxes: true },
        ...(serviceCharges ? { service_charges: serviceCharges } : {}),
      },
      payment_note: claimant ? `Facebook claim for ${claimant}` : "Deals & Steals Facebook claim",
      checkout_options: {
        ask_for_shipping_address: false,
        redirect_url: `${process.env.NEXT_PUBLIC_SITE_URL || "https://www.dealsandstealsmd.com"}/tvs/claim-success`,
      },
    };
    const response = await fetch(`${SQUARE_BASE_URL}/v2/online-checkout/payment-links`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Square-Version": SQUARE_API_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok) {
      console.error("Square Quick Pay create error:", result);
      return NextResponse.json({ error: result?.errors?.[0]?.detail || "Square could not create the payment link." }, { status: 502 });
    }
    const link = result?.payment_link;
    if (!link?.url || !link?.id) {
      return NextResponse.json({ error: "Square did not return a payment link." }, { status: 502 });
    }
    return NextResponse.json({
      url: link.url,
      paymentLinkId: link.id,
      orderId: link.order_id || null,
      createdAt: link.created_at || new Date().toISOString(),
      name,
      amount,
      claimant,
      reference,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Unable to create quick claim link", error);
    return NextResponse.json({ error: "Unable to create payment link." }, { status: 500 });
  }
}
