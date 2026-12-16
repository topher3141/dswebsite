"use client";

import { useEffect, useMemo, useState } from "react";

type RecentLink = {
  id: string;
  url: string;
  orderId: string | null;
  name: string;
  amount: number;
  createdAt: string;
};
const STORAGE_KEY = "ds-tvs-quick-claim-recent-v1";
const FB_GROUP = "https://www.facebook.com/groups/1956095674576022";

function money(amount: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);
}

export default function QuickClaimCreator() {
  const [name, setName] = useState("");
  const [discount, setDiscount] = useState<"30" | "50">("30");
  const [retail, setRetail] = useState("");
  const [sku, setSku] = useState("");
  const [details, setDetails] = useState("");
  const [condition, setCondition] = useState("");
  const [otherCondition, setOtherCondition] = useState("");
  const [remote, setRemote] = useState(false);
  const [powerCord, setPowerCord] = useState(false);
  const [legs, setLegs] = useState(false);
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

  const numericRetail = Number(retail);
  const validRetail = /^\d+(?:\.\d{1,2})?$/.test(retail.trim()) && numericRetail >= 1 && numericRetail <= 100000;
  const numericPrice = validRetail ? Math.round(numericRetail * (100 - Number(discount))) / 100 : 0;
  const validPrice = validRetail && numericPrice >= 1 && numericPrice <= 100000;
  const price = numericPrice.toFixed(2);
  const conditionLabel = condition === "Other" ? otherCondition.trim() : condition;
  const ready = validPrice && name.trim().length >= 3 && Boolean(conditionLabel);
  function updateField(setter: (value: string) => void, value: string) {
    setter(value);
    setCreated(null);
    setCopied("");
    setError("");
  }
  const post = useMemo(() => {
    const heading = name.trim() || "TV";
    const lines = [`📺 ${heading} Smart TV`, ""];
    if (validPrice) {
      lines.push(`🔥 OUR PRICE: ${money(numericPrice)} (${discount}% OFF RETAIL!)`);
      lines.push(`🏷️ Retail: ${money(numericRetail)}`);
    }
    if (conditionLabel) lines.push(`📦 Condition: ${conditionLabel}`);
    const included = [remote && "Remote", powerCord && "Power Cord", legs && "Legs / Stand"].filter(Boolean);
    lines.push(`✅ Includes: ${included.length ? included.join(", ") : "No accessories included"}`);
    if (sku.trim()) lines.push(`SKU: ${sku.trim()}`);
    if (details.trim()) lines.push("", details.trim());
    lines.push("", "🛒 FIRST TO PAY CLAIMS IT!",
      created ? `👉 PAY HERE: ${created.url}` : "Generate the payment link to complete your post.",
      "Only 1 available — link accepts one successful payment.",
      "📍 Local pickup at Deals & Steals.");
    return lines.join("\n");
  }, [name, retail, discount, sku, details, conditionLabel, remote, powerCord, legs, numericPrice, numericRetail, validPrice, created]);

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
    if (!ready) {
      setError("Enter the TV, retail price, condition, and included accessories before generating a link.");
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
          price,
          reference: sku.trim(),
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
            <p className="mt-2 text-sm text-slate-600">Create one Square payment link, then post it with your TV photos on Facebook. First successful payment gets the TV.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="/tvs/admin" className="rounded-xl border bg-white px-4 py-3 text-sm font-black text-slate-800">← Inventory Admin</a>
            <a href={FB_GROUP} target="_blank" rel="noreferrer" className="rounded-xl bg-sky-700 px-4 py-3 text-sm font-black text-white">Facebook Group ↗</a>
          </div>
        </header>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <h2 className="text-xl font-black">1. Enter your TV details</h2>
            <p className="mt-1 text-sm text-slate-500">Choose the discount and condition; we calculate your price. No Square catalog item or photo upload needed.</p>
            <div className="mt-5 space-y-4">
              <label className="block text-sm font-black">Item name / description
                <input value={name} onChange={e => { setName(e.target.value); setCreated(null); }} maxLength={180}
                  placeholder='Samsung 65" QLED TV' className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-black">Retail price
                  <input value={retail} onChange={e => updateField(setRetail, e.target.value)} inputMode="decimal"
                    placeholder="499.99" className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
                </label>
                <label className="block text-sm font-black">Discount off retail
                  <select value={discount} onChange={e => { setDiscount(e.target.value as "30" | "50"); setCreated(null); setCopied(""); }}
                    className="mt-2 w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 font-medium outline-none focus:border-pink-400">
                    <option value="30">30% off</option>
                    <option value="50">50% off</option>
                  </select>
                </label>
              </div>
              <div className="rounded-xl border border-pink-100 bg-[#fff8ef] p-4">
                <p className="text-xs font-black uppercase tracking-wider text-pink-600">Calculated selling price</p>
                <p className="mt-1 text-3xl font-black">{validPrice ? money(numericPrice) : "Enter retail price"}</p>
              </div>
              <label className="block text-sm font-black">Condition
                <select value={condition} onChange={e => updateField(setCondition, e.target.value)}
                  className="mt-2 w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 font-medium outline-none focus:border-pink-400">
                  <option value="">Select condition…</option>
                  <option value="New In Box">New In Box</option>
                  <option value="Open Box Tested">Open Box Tested</option>
                  <option value="Tested No Box">Tested No Box</option>
                  <option value="Other">Other — enter details</option>
                </select>
              </label>
              {condition === "Other" && (
                <label className="block text-sm font-black">Condition details (required)
                  <textarea value={otherCondition} rows={2} onChange={e => updateField(setOtherCondition, e.target.value)}
                    placeholder="Describe the condition clearly"
                    className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
                </label>
              )}
              <div>
                <p className="text-sm font-black">Includes (check all that apply)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {([
                    ["Remote", remote, setRemote],
                    ["Power Cord", powerCord, setPowerCord],
                    ["Legs / Stand", legs, setLegs],
                  ] as const).map(([label, checked, setter]) => (
                    <label key={label} className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-bold transition ${checked ? "border-teal-600 bg-teal-50 text-teal-900" : "border-slate-200 bg-white text-slate-700"}`}>
                      <input type="checkbox" checked={checked} onChange={e => { setter(e.target.checked); setCreated(null); setCopied(""); }}
                        className="h-4 w-4 accent-teal-700" />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
              <label className="block text-sm font-black">Item code (optional)
                <input value={sku} onChange={e => { setSku(e.target.value); setCreated(null); }} maxLength={60}
                  placeholder="TV-101" className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
              </label>
              <label className="block text-sm font-black">Additional details (optional)
                <textarea rows={3} value={details} onChange={e => { setDetails(e.target.value); setCreated(null); }}
                  placeholder="Model number, features, blemishes, or other important notes."
                  className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
              </label>
            </div>
          </section>
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-black">Facebook post preview</h2>
              <button type="button" disabled={!created} onClick={() => void copy(post, "post") }
                className="rounded-xl bg-pink-600 px-4 py-2.5 text-sm font-black text-white hover:bg-pink-700 disabled:cursor-not-allowed disabled:opacity-50">
                {copied === "post" ? "✓ Copied" : "Copy Facebook Post"}
              </button>
            </div>
            <div className="mt-4 whitespace-pre-wrap rounded-2xl bg-[#fff8ef] p-5 text-sm leading-7 text-slate-800">{post}</div>
            <p className="mt-4 text-xs text-slate-500">The generated Square payment link is part of the post. Copy the post and add photos on Facebook.</p>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <h2 className="text-xl font-black">2. Create one-use payment link</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Square creates a single-use checkout for this TV. Only the first completed payment succeeds; no Square catalog item is needed.</p>
            <label className="mt-4 block text-sm font-black">Staff key
              <input type="password" autoComplete="off" value={staffKey} onChange={e => changeKey(e.target.value)}
                placeholder="Staff access key for payment link creation"
                className="mt-2 w-full rounded-xl border-2 border-slate-200 px-4 py-3 font-medium outline-none focus:border-pink-400" />
            </label>
            <p className="mt-2 text-xs text-slate-500">Set TVS_QUICK_LINK_ADMIN_KEY in Vercel once. This key is remembered in this browser tab session, not saved with your listings.</p>
            <button type="button" disabled={submitting || !ready}
              onClick={() => void generateLink()}
              className="mt-5 w-full rounded-xl bg-teal-700 px-5 py-4 text-base font-black text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50">
              {submitting ? "Creating in Square..." : "Generate Facebook Post + Payment Link"}
            </button>
            {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">{error}</p>}
            <p className="mt-3 text-xs leading-5 text-slate-500">Each generated link is for one successful Square checkout. If you generate multiple links for the same TV, they are separate orders and could allow multiple sales.</p>
          </section>
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <h2 className="text-xl font-black">3. Copy and post on Facebook</h2>
            {created ? (
              <>
                <p className="mt-3 text-sm font-semibold text-teal-700">Your one-use Square payment link is ready.</p>
                <p className="mt-2 break-all rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{created.url}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => void copy(post, "post")}
                    className="rounded-xl bg-pink-600 px-4 py-3 text-sm font-black text-white">
                    {copied === "post" ? "✓ Copied" : "Copy Full Facebook Post"}
                  </button>
                  <button type="button" onClick={() => void copy(created.url, "link")}
                    className="rounded-xl bg-teal-700 px-4 py-3 text-sm font-black text-white">
                    {copied === "link" ? "✓ Copied" : "Copy Payment Link"}
                  </button>
                  <a href={created.url} target="_blank" rel="noreferrer" className="rounded-xl border px-4 py-3 text-sm font-bold">Open Square ↗</a>
                </div>
                <p className="mt-4 text-xs leading-5 text-slate-500">Add the TV photos in Facebook. Square accepts only one successful purchase with this link. Staff can verify the payment in Square.</p>
              </>
            ) : (
              <p className="mt-4 rounded-2xl bg-slate-50 p-6 text-sm leading-6 text-slate-500">
                Generate the payment link first, then copy your finished Facebook post including the link.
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
                    <p className="text-xs text-slate-500">Created {new Date(row.createdAt).toLocaleString()}</p>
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
