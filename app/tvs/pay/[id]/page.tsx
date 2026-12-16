import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiVersion = process.env.SQUARE_API_VERSION || "2026-05-20";

async function squareGet(path: string) {
  const token = process.env.SQUARE_ACCESS_TOKEN;
  if (!token) throw new Error("Square is not configured.");
  const response = await fetch(`https://connect.squareup.com${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Square-Version": apiVersion,
    },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Square lookup failed: ${response.status}`);
  return response.json();
}

export default async function TvPaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let status: "sold" | "unavailable" | "error" = "error";
  if (/^[A-Za-z0-9_-]{5,80}$/.test(id)) {
    try {
      const result = await squareGet(`/v2/online-checkout/payment-links/${encodeURIComponent(id)}`);
      const link = result.payment_link;
      if (!link?.order_id || !link?.url) {
        status = "unavailable";
      } else {
        const orderResult = await squareGet(`/v2/orders/${encodeURIComponent(link.order_id)}`);
        const orderState = orderResult.order?.state;
        if (orderState === "COMPLETED") {
          status = "sold";
        } else if (orderState === "OPEN") {
          // Square is responsible for allowing only one successful payment.
          redirect(link.url);
        } else {
          status = "unavailable";
        }
      }
    } catch (error) {
      // Next.js redirect() throws an internal signal to perform the redirect.
      if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT")) {
        throw error;
      }
      console.error("Unable to verify Square TV checkout", error);
    }
  } else {
    status = "unavailable";
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7efe5] px-5 py-14 text-slate-950">
      <div className="w-full max-w-xl rounded-3xl bg-white p-8 text-center shadow-sm">
        {status === "sold" ? (
          <>
            <p className="text-sm font-black uppercase tracking-widest text-pink-600">Already Claimed</p>
            <h1 className="mt-3 text-3xl font-black md:text-4xl">Sorry, this TV has sold!</h1>
            <p className="mt-4 leading-7 text-slate-700">Someone else has already completed payment for this one. Check our Facebook group for more deals!</p>
          </>
        ) : (
          <>
            <p className="text-sm font-black uppercase tracking-widest text-pink-600">Checkout Unavailable</p>
            <h1 className="mt-3 text-3xl font-black md:text-4xl">We can't open this payment link right now.</h1>
            <p className="mt-4 leading-7 text-slate-700">{status === "error" ? "We couldn't confirm whether this TV is still available. Please try again shortly." : "This payment link is no longer available. Check our group for other deals."}</p>
          </>
        )}
        <a href="https://www.facebook.com/groups/1956095674576022"
          className="mt-7 inline-block rounded-xl bg-pink-600 px-6 py-3 font-black text-white hover:bg-pink-700">
          See More Facebook Deals
        </a>
      </div>
    </main>
  );
}
