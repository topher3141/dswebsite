"use client";

import { useEffect, useMemo, useState } from "react";

type RecentLink = {
  id: string;
  url: string;
  orderId: string | null;
  name: string;
  amount: number;
  claimant: string;
  createdAt: string;
};
const STORAGE_KEY = "ds-tvs-quick-claim-recent-v1";
const FB_GROUP = "https://www.facebook.com/groups/1956095674576022";

function money(amount: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);
}
function oneHourAfter(iso: string) {
  return new Date(new Date(iso).getTime() + 60 * 60 * 1000);
}

export default function QuickClaimCreator() {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [retail, setRetail] = useState("");
  const [sku, setSku] = useState("");
  const [details, setDetails] = useState("");
  const [claimant, setClaimant] = useState("");
  const [staffKey, setStaffKey] = useState("");
  const [recent, setRecent] = useState<RecentLink[]>([]);
  const [created, setCreated] = useState<RecentLink | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(saved)) setRecent(saved.filter(row => row?.id && row?.url).slice(0, 20));
    } catch {}
    try { setStaffKey(sessionStorage.getItem("ds-tvs-quick-staff-key") || ""); } catch {}
  }, []);

  function changeKey(value: string) {
    setStaffKey(value);
    try { sessionStorage.setItem("ds-tvs-quick-staff-key", value); } catch {}
  }

  const numericPrice = Number(price);
  const numericRetail = Number(retail);
  const validPrice = /^\d+(?:\.\d{1,2})?$/.test(price.trim()) && numericPrice >= 1 && numericPrice <= 100000;
  const post = useMemo(() => {
    const lines = [`📺 ${name.trim() || "TV / Electronics Item"}`, ""];
    if (validPrice) lines.push(`🔥 Our Price: ${money(numericPrice)}`);
    if (retail.trim() && Number.isFinite(numericRetail) && numericRetail > numericPrice && validPrice) {
      lines.push(`🏷️ Retails: ${money(numericRetail)} • Save ${Math.round((1 - numericPrice / numericRetail) * 100)}%!`);
    }
    if (sku.trim()) lines.push(`SKU: ${sku.trim()}`);
    if (details.trim()) lines.push("", details.trim());
    lines.push("", "💬 First to comment CLAIM gets first opportunity to purchase!",
      "You will receive a unique payment link and have 1 hour to pay.",
      "If payment is not received, we move to the next claim.",
      "📍 Local pickup at Deals & Steals.");
    return lines.join("\n");
  }, [name, price, retail, sku, details, numericPrice, numericRetail, validPrice]);

  const claimReply = created
    ? `Thanks for claiming ${created.name}! 🎉\n\nPlease complete payment within 1 hour using your unique Square link:\n${created.url}\n\nPayment deadline: ${oneHourAfter(created.createdAt).toLocaleString(undefined, { hour: "numeric", minute: "2-digit", month: "short", day: "numeric" })}. If unpaid by then, we'll move to the next claim.`
    : "";

  async function copy(value: string, kind: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
    } catch {
      window.prompt("Copy text:", value);
    }
  }

  async function generateLink() {
    if (submitting) return;
    setError("");
    setCreated(null);
    if (!validPrice || name.trim().length < 3) {
      setError("Enter an item description and valid selling price first.");
      return;
    }
    if (!claimant.trim()) {
      setError("Enter the Facebook claimant's name before issuing their payment link.");
      return;
    }
    if (!staffKey.trim()) {
      setError("Enter the staff key to authorize creating a Square payment link.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/square/quick-claim-link", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-tvs-admin-key": staffKey },
        body: JSON.stringify({
          name: name.trim(),
          price: price.trim(),
          reference: sku.trim(),
          claimant: claimant.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to create payment link.");
      const entry: RecentLink = {
        id: data.paymentLinkId,
        url: data.url,
        orderId: data.orderId || null,
        name: data.name,
        amount: data.amount,
        claimant: data.claimant,
        createdAt: data.createdAt,
      };
      const updated = [entry, ...recent].slice(0, 20);
      setRecent(updated);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(updated)); } catch {}
      setCreated(entry);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to create payment link.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7efe5] px-4 py-8 text-slate-950 md:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-pink-600">Deals & Steals · Facebook Claims</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight md:text-4xl">Post & Payment Link Creator</h1>
            <p className="mt-2 text-sm text-slate-600">Post the photos directly on Facebook, then send a one-use payment link to your selected claimant.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="/tvs/admin" className="rounded-xl border bg-white px-4 py-3 text-sm font-black text-slate-800">← Inventory Admin</a>
            <a href={FB_GROUP} target="_blank" rel="noreferrer" className="rounded-xl bg-sky-700 px-4 py-3 text-sm font-black text-white">Facebook Group ↗</a>
          </div>
        </header>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <h2 className="text-xl font-black">1. Draft your Facebook post</h2>
            <p className="mt-1 text-sm text-slate-500">No Square catalog item or photo upload needed.</p>
            <div className="mt-5 space-y-4">
              <label className="block text-sm font-black">Item name / description
                <input value={name} onChange={e => { setName(e.target.value); setCreated(null); }} maxLength={180}
                  placeholder='Samsung 65" QLED TV' className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-black">Selling price
                  <input value={price} onChange={e => { setPrice(e.target.value); setCreated(null); }}
                    inputMode="decimal" placeholder="240.00"
                    className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
                </label>
                <label className="block text-sm font-black">Original retail (optional)
                  <input value={retail} onChange={e => setRetail(e.target.value)} inputMode="decimal" placeholder="499.99"
                    className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
                </label>
              </div>
              <label className="block text-sm font-black">Item code (optional)
                <input value={sku} onChange={e => { setSku(e.target.value); setCreated(null); }} maxLength={60}
                  placeholder="TV-101" className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
              </label>
              <label className="block text-sm font-black">Additional details (optional)
                <textarea rows={3} value={details} onChange={e => setDetails(e.target.value)}
                  placeholder="Size, condition, model, or anything customers should know."
                  className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
              </label>
            </div>
          </section>
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-black">Facebook post preview</h2>
              <button type="button" onClick={() => void copy(post, "post")}
                className="rounded-xl bg-pink-600 px-4 py-2.5 text-sm font-black text-white hover:bg-pink-700">
                {copied === "post" ? "✓ Copied" : "Copy Facebook Post"}
              </button>
            </div>
            <div className="mt-4 whitespace-pre-wrap rounded-2xl bg-[#fff8ef] p-5 text-sm leading-7 text-slate-800">{post}</div>
            <p className="mt-4 text-xs text-slate-500">Attach your photos in Facebook. The payment link is intentionally not included in the public post.</p>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <h2 className="text-xl font-black">2. Generate link after a claim</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Only create a link when you choose who gets the TV. Square creates a one-use checkout for the price entered above.</p>
            <label className="mt-5 block text-sm font-black">Facebook claimant
              <input value={claimant} onChange={e => setClaimant(e.target.value)} maxLength={100}
                placeholder="Customer's Facebook name"
                className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
            </label>
            <label className="mt-4 block text-sm font-black">Staff key
              <input type="password" autoComplete="off" value={staffKey} onChange={e => changeKey(e.target.value)}
                placeholder="Staff access key for payment link creation"
                className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
            </label>
            <p className="mt-2 text-xs text-slate-500">Set TVS_QUICK_LINK_ADMIN_KEY in Vercel once. This key is remembered in this browser tab session, not saved with your listings.</p>
            <button type="button" disabled={submitting || !validPrice || name.trim().length < 3 || !claimant.trim()}
              onClick={() => void generateLink()}
              className="mt-5 w-full rounded-xl bg-teal-700 px-5 py-4 text-base font-black text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50">
              {submitting ? "Creating in Square..." : "Generate One-Use Square Payment Link"}
            </button>
            {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">{error}</p>}
            <p className="mt-3 text-xs leading-5 text-slate-500">One-hour deadline is staff-managed. Creating a link does not automatically expire or cancel it after an hour.</p>
          </section>
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <h2 className="text-xl font-black">3. Reply to the claimant</h2>
            {created ? (
              <>
                <p className="mt-3 text-sm font-semibold text-teal-700">Square checkout link created successfully.</p>
                <p className="mt-2 break-all rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{created.url}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={() => void copy(created.url, "link")}
                    className="rounded-xl bg-teal-700 px-4 py-3 text-sm font-black text-white">
                    {copied === "link" ? "✓ Copied" : "Copy Payment Link"}
                  </button>
                  <button onClick={() => void copy(claimReply, "reply")}
                    className="rounded-xl bg-pink-600 px-4 py-3 text-sm font-black text-white">
                    {copied === "reply" ? "✓ Copied" : "Copy Claim Reply"}
                  </button>
                  <a href={created.url} target="_blank" rel="noreferrer" className="rounded-xl border px-4 py-3 text-sm font-bold">Open Square ↗</a>
                </div>
                <div className="mt-4 whitespace-pre-wrap rounded-xl bg-[#fff8ef] p-4 text-sm leading-7">{claimReply}</div>
                <p className="mt-3 text-xs font-semibold text-amber-700">Verify payment in Square before treating the TV as sold. An unpaid link must be canceled before passing the item to the next claimant.</p>
              </>
            ) : (
              <p className="mt-4 rounded-2xl bg-slate-50 p-6 text-sm leading-6 text-slate-500">
                Generate a link to see the checkout URL and a ready-to-copy Facebook claim reply.
              </p>
            )}
          </section>
        </div>

        {recent.length > 0 && (
          <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <h2 className="text-xl font-black">Recently created links</h2>
            <p className="mt-1 text-xs text-slate-500">Saved in this browser only. These are records of link creation, not verified payment statuses.</p>
            <div className="mt-4 divide-y">
              {recent.map(row => (
                <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-black">{row.name} · {money(row.amount / 100)}</p>
                    <p className="text-xs text-slate-500">Claimant: {row.claimant} · Created {new Date(row.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => void copy(row.url, `recent-${row.id}`)}
                      className="rounded-lg border border-teal-700 px-3 py-2 text-sm font-black text-teal-800">
                      {copied === `recent-${row.id}` ? "✓ Copied" : "Copy Link"}
                    </button>
                    <a href={row.url} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold">Open ↗</a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
