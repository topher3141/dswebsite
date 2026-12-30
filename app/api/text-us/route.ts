import { NextResponse } from "next/server";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
};

function reply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers });
}

export async function POST(request: Request) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const phone = process.env.TEXT_US_PHONE_NUMBER?.trim();

  if (!secret || !phone || !/^\+[1-9]\d{7,14}$/.test(phone)) {
    return reply({ error: "Texting is temporarily unavailable." }, 503);
  }

  let token: unknown;
  try {
    const body = await request.json();
    token = body?.token;
  } catch {
    return reply({ error: "Invalid request." }, 400);
  }
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    return reply({ error: "Verification required." }, 400);
  }

  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, response: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return reply({ error: "Verification unavailable." }, 503);
    const result = await response.json() as { success?: boolean; action?: string; hostname?: string };
    if (result.success !== true || result.action !== "text_us" || result.hostname !== new URL(request.url).hostname) {
      return reply({ error: "Verification failed." }, 403);
    }

    return reply({ smsHref: `sms:${phone}` });
  } catch {
    return reply({ error: "Verification unavailable." }, 503);
  }
}
