"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";

type Status = "NEW" | "READY" | "PICKED_UP" | "REVIEW";
type Item = { id: string; name: string; variation: string; quantity: string; sku: string; catalogId: string };
type Order = {
  id: string; receipt: string; paidAt: string; activityAt?: string; total: number; status: Status; statusUpdatedAt?: string;
  customer: { name: string; phone: string; email: string }; items: Item[];
};
type Mode = "orders" | "picking";
const ENDPOINT = "/api/square/shop-admin";
const labels: Record<Status, string> = { NEW: "To pick", READY: "Ready for pickup", PICKED_UP: "Picked up", REVIEW: "Payment review" };
const badges: Record<Status, string> = {
  NEW: "bg-amber-100 text-amber-900", READY: "bg-teal-100 text-teal-900",
  PICKED_UP: "bg-slate-100 text-slate-700", REVIEW: "bg-red-100 text-red-800",
};
const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
function date(value?: string) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" });
}
function orderLabel(order: Order) { return order.receipt ? "#" + order.receipt : "#" + order.id.slice(-8).toUpperCase(); }
function errorText(error: unknown) { return error instanceof Error ? error.message : "Something went wrong. Try again."; }

export default function OrderWorkspace({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [session, setSession] = useState<"checking" | "locked" | "open">("checking");
  const [password, setPassword] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [days, setDays] = useState(30);
  const [coveredDays, setCoveredDays] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | Status>("ALL");
  const [checked, setChecked] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [savingOrders, setSavingOrders] = useState<string[]>([]);
  const saveLocks = useRef(new Set<string>());
  const savingAny = savingOrders.length > 0;
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [skuWarning, setSkuWarning] = useState(false);
  const [updated, setUpdated] = useState("");
  const [lastLoadFailed, setLastLoadFailed] = useState(false);
  const picking = mode === "picking";

  const load = useCallback(async (range: number) => {
    setLoading(true);
    setError("");
    setLastLoadFailed(false);
    try {
      const res = await fetch(ENDPOINT + "?days=" + range, { cache: "no-store" });
      const data = await res.json();
      if (res.status === 401) {
        setSession("locked"); setOrders([]); setChecked({}); setCoveredDays(0); setUpdated(""); return;
      }
      if (!res.ok) throw new Error(data.error || "Unable to load orders.");
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      setCoveredDays(range);
      setSkuWarning(Boolean(data.skuWarning));
      setUpdated(new Date().toISOString());
      setSession("open");
    } catch (e) {
      setError(errorText(e));
      setLastLoadFailed(true);
      setSession(previous => previous === "checking" ? "locked" : previous);
    } finally { setLoading(false); }
  }, []);
  // The workspace stays mounted across the Orders/Picking routes. Only the
  // initial visit, an uncached larger range, or explicit Refresh loads Square.
  useEffect(() => { void load(30); }, [load]);
  function chooseDays(range: number) {
    setDays(range);
    if (range > coveredDays) void load(range);
  }
  async function action(body: Record<string, unknown>) {
    const res = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 401 && body.action !== "login") { setSession("locked"); setOrders([]); setChecked({}); setCoveredDays(0); setUpdated(""); }
      throw new Error(data.error || "Unable to complete this action.");
    }
    return data;
  }
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("login"); setError("");
    try { await action({ action: "login", password }); setPassword(""); setSession("open"); await load(days); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(""); }
  }
  async function logout() {
    setBusy("logout"); setError("");
    try { await action({ action: "logout" }); setOrders([]); setChecked({}); setCoveredDays(0); setUpdated(""); setSession("locked"); setMessage(""); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(""); }
  }
  async function backfillNotifications() {
    if (busy || loading || savingAny) return;
    if (!window.confirm("Mark all website orders paid by December 24, 2026 at 2:09 PM ET as already emailed? This will not send emails or change picking statuses.")) return;
    setBusy("backfill"); setError(""); setMessage("");
    try {
      const data = await action({ action: "backfill_notifications" });
      setMessage("Email backfill: " + data.marked + " marked, " + data.already + " already marked, " + data.skipped + " skipped (payment not verified before cutoff).");
      if (data.failed) setError(data.failed + " order(s) could not be marked. You can safely retry the backfill.");
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(""); }
  }
  async function changeOrder(order: Order, next: "ready" | "picked_up") {
    if (busy || loading || lastLoadFailed || saveLocks.current.has(order.id)) return;
    if (next === "picked_up" && !window.confirm("Confirm that the customer has collected this order?")) return;
    saveLocks.current.add(order.id);
    setSavingOrders(previous => [...previous, order.id]);
    setError(""); setMessage("");
    try {
      const saved = await action({ action: next, orderId: order.id, pickedItemIds: checked[order.id] || [] });
      // Square confirmed this one order. Update the row and counts locally;
      // never reload every payment, customer, SKU and attribute after a save.
      setOrders(previous => previous.map(row => row.id === order.id ? { ...row, status: next === "ready" ? "READY" : "PICKED_UP", statusUpdatedAt: saved.statusUpdatedAt || new Date().toISOString() } : row));
      setChecked(previous => { const updated = { ...previous }; delete updated[order.id]; return updated; });
      setMessage(orderLabel(order) + (next === "ready" ? " marked ready for pickup." : " marked picked up."));
    } catch (e) { setError(errorText(e)); }
    finally {
      saveLocks.current.delete(order.id);
      setSavingOrders(previous => previous.filter(id => id !== order.id));
    }
  }
  const rangeOrders = useMemo(() => {
    if (coveredDays <= days) return orders;
    const cutoff = (updated ? new Date(updated).getTime() : Date.now()) - days * 86400000;
    return orders.filter(order => new Date(order.activityAt || order.paidAt).getTime() >= cutoff);
  }, [orders, days, coveredDays, updated]);
  const counts = useMemo(() => rangeOrders.reduce((acc, order) => { acc[order.status]++; return acc; }, { NEW: 0, READY: 0, PICKED_UP: 0, REVIEW: 0 }), [rangeOrders]);
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rangeOrders.filter(o =>
      (picking ? o.status === "NEW" : status === "ALL" || o.status === status) &&
      (!term || [o.id, o.receipt, orderLabel(o), o.customer.name, o.customer.phone, o.customer.email, ...o.items.flatMap(item => [item.name, item.sku])].some(v => v.toLowerCase().includes(term)))
    ).sort((a, b) => picking ? a.paidAt.localeCompare(b.paidAt) : b.paidAt.localeCompare(a.paidAt));
  }, [rangeOrders, search, status, picking]);

  useEffect(() => {
    if (picking && !loading && session === "open" && window.location.hash) {
      const id = window.location.hash.slice(1);
      const match = orders.find(order => encodeURIComponent(order.id) === id || order.id === id);
      if (match) document.getElementById(match.id)?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }, [picking, loading, session, orders]);

  function toggle(orderId: string, itemId: string, isChecked: boolean) {
    setChecked(previous => {
      const values = new Set(previous[orderId] || []);
      if (isChecked) values.add(itemId); else values.delete(itemId);
      return { ...previous, [orderId]: [...values] };
    });
  }

  return (
    <main className="min-h-screen bg-[#f7efe5] px-4 py-6 text-slate-950 md:px-8 md:py-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-pink-600">Deals & Steals · Shop Admin</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight md:text-4xl">{picking ? "Order Picking" : "Online Orders"}</h1>
            <p className="mt-2 text-sm font-medium text-slate-600">{picking ? "Gather the items for each paid order and mark it ready." : "Paid website orders and pickup status."}</p>
          </div>
          {session === "open" && <div className="flex flex-wrap gap-2">
            {!picking && <button type="button" onClick={() => void backfillNotifications()} disabled={!!busy || loading || savingAny} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold disabled:opacity-50">{busy === "backfill" ? "Marking existing emails…" : "Backfill existing emails"}</button>}
            <button type="button" onClick={() => void logout()} disabled={!!busy || loading || savingAny} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold disabled:opacity-50">Sign out</button>
          </div>}
        </header>
        <nav aria-label="Shop admin" className="mb-6 flex flex-wrap gap-2 border-b border-slate-300 pb-4">
          <a href="/tvs/admin" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black hover:bg-slate-50">Inventory</a>
          <Link href="/tvs/admin/orders" aria-current={!picking ? "page" : undefined} className={"rounded-xl px-4 py-2.5 text-sm font-black " + (!picking ? "bg-teal-700 text-white" : "border border-slate-200 bg-white hover:bg-slate-50")}>Orders</Link>
          <Link href="/tvs/admin/picking" aria-current={picking ? "page" : undefined} className={"rounded-xl px-4 py-2.5 text-sm font-black " + (picking ? "bg-teal-700 text-white" : "border border-slate-200 bg-white hover:bg-slate-50")}>Picking{session === "open" && counts.NEW > 0 ? " (" + counts.NEW + ")" : ""}</Link>
        </nav>
        {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-800">{error}</div>}
        {message && session === "open" && <div role="status" className="mb-4 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm font-bold text-teal-800">{message}</div>}
        {session === "checking" ? <p className="rounded-2xl bg-white p-8 text-center font-bold">Loading online orders…</p> : session === "locked" ? (
          <form onSubmit={login} className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-black">Staff sign-in</h2>
            <p className="mt-2 text-sm text-slate-600">Customer and order information is restricted to authorized staff.</p>
            <label htmlFor="staff-password" className="mt-5 block text-sm font-bold">Staff password</label>
            <input id="staff-password" type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password"
              className="mt-2 w-full rounded-xl border-2 border-slate-200 p-3 focus:border-pink-500 focus:outline-none" />
            <button type="submit" disabled={!!busy || loading} className="mt-4 w-full rounded-xl bg-pink-600 px-4 py-3 font-black text-white hover:bg-pink-700 disabled:opacity-50">{busy === "login" ? "Signing in…" : "Sign in"}</button>
          </form>
        ) : (
          <>
            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(["NEW", "READY", "PICKED_UP", "REVIEW"] as Status[]).map(key => (
                <button key={key} type="button" disabled={picking && key === "NEW"}
                  onClick={() => { setStatus(key); if (picking) router.push("/tvs/admin/orders"); }}
                  className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm enabled:hover:border-teal-500">
                  <p className="text-xs font-black uppercase tracking-wide text-slate-500">{labels[key]}</p>
                  <p className="mt-1 text-3xl font-black">{loading && !updated ? "—" : counts[key]}</p>
                </button>
              ))}
            </div>
            <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-end gap-3">
                <label className="min-w-[190px] flex-1 text-sm font-black">Search orders
                  <input value={search} onChange={e => setSearch(e.target.value)} type="search" placeholder="Name, receipt, SKU, item…" className="mt-1.5 block w-full rounded-xl border border-slate-300 p-3 font-medium focus:outline-pink-500" />
                </label>
                <label className="text-sm font-black">Square activity
                  <select value={days} onChange={e => chooseDays(Number(e.target.value))} disabled={loading || !!busy || savingAny}
                    className="mt-1.5 block rounded-xl border border-slate-300 bg-white p-3 font-medium">
                    <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
                  </select>
                </label>
                <button type="button" onClick={() => void load(Math.max(days, coveredDays))} disabled={loading || !!busy || savingAny} className="rounded-xl bg-teal-700 px-4 py-3 text-sm font-black text-white hover:bg-teal-800 disabled:opacity-50">{loading ? "Refreshing…" : "↻ Refresh"}</button>
              </div>
              {!picking && <div className="mt-4 flex flex-wrap gap-2">
                {(["ALL", "NEW", "READY", "PICKED_UP", "REVIEW"] as const).map(key => <button key={key} type="button" aria-pressed={status === key} onClick={() => setStatus(key)}
                  className={"rounded-full border px-3 py-1.5 text-sm font-bold " + (status === key ? "border-teal-700 bg-teal-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-teal-50")}>{key === "ALL" ? "All orders" : labels[key]}</button>)}
              </div>}
              <p className="mt-3 text-xs text-slate-500">{updated ? "Last refreshed " + date(updated) + " ET" : "Loading Square orders"} · {visible.length} shown · Refresh to check for new orders or changes from other staff.</p>
            </section>
            {skuWarning && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-900">Some Square SKUs could not be loaded. Verify the item in Square before picking.</p>}
            {picking && <p className="mb-4 text-sm font-medium text-slate-600">Confirm all quantities for an order, then mark it ready. Checkmarks remain on this screen until you save the order as ready.</p>}
            {lastLoadFailed && <p className="mb-4 font-bold text-red-700">The list may be out of date. Refresh before preparing or releasing an order.</p>}
            {loading && !updated ? <p className="rounded-2xl bg-white p-10 text-center font-bold">Loading paid orders…</p> : visible.length === 0 ? (
              <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center font-bold text-slate-600">{picking ? "No orders waiting to be picked in this view." : "No paid orders match these filters."}</p>
            ) : <div className="space-y-4">
              {visible.map(order => {
                const selected = checked[order.id] || [];
                const saving = savingOrders.includes(order.id);
                const allPicked = order.items.length > 0 && order.items.every(item => selected.includes(item.id));
                return <article key={order.id} id={order.id} className="scroll-mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-4 sm:p-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-black">{order.customer.name || "Name not provided"}</h2>
                        <span className={"rounded-full px-3 py-1 text-xs font-black " + badges[order.status]}>{labels[order.status]}</span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-600">{orderLabel(order)} · {date(order.paidAt)} ET</p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
                        <span>{order.customer.phone || "No phone provided"}</span>
                        {order.customer.email && <span className="break-all">{order.customer.email}</span>}
                      </div>
                      {order.statusUpdatedAt && order.status !== "REVIEW" && <p className="mt-1 text-xs text-slate-500">Status updated {date(order.statusUpdatedAt)} ET</p>}
                    </div>
                    <div className="text-right"><p className="text-xl font-black text-teal-800">{money(order.total)}</p><p className="text-xs font-bold text-slate-500">{order.items.length} line item(s)</p></div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {order.items.map(item => <label key={item.id} className={"flex items-center gap-3 p-4 sm:px-5 " + (picking ? "cursor-pointer hover:bg-teal-50" : "") + (picking && selected.includes(item.id) ? " bg-teal-50" : "")}>
                      {picking && <input type="checkbox" checked={selected.includes(item.id)} onChange={e => toggle(order.id, item.id, e.target.checked)} disabled={saving || !!busy || loading || lastLoadFailed} className="h-6 w-6 shrink-0 accent-teal-700" />}
                      <div className="min-w-0 flex-1">
                        <p className="font-black leading-tight">{item.name}{item.variation && item.variation !== "Regular" ? " · " + item.variation : ""}</p>
                        <p className="mt-1 break-all text-sm font-semibold text-slate-600">{item.sku ? "SKU: " + item.sku : "No SKU available"}</p>
                        {!item.sku && item.catalogId && <p className="mt-1 break-all text-xs text-slate-400">Catalog ID: {item.catalogId}</p>}
                      </div>
                      <span className="shrink-0 rounded-lg bg-slate-100 px-3 py-2 text-base font-black">Qty {item.quantity}</span>
                    </label>)}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 p-4 sm:px-5">
                    {picking ? <>
                      <span className="text-sm font-bold text-slate-600">{selected.filter(id => order.items.some(item => item.id === id)).length} / {order.items.length} confirmed</span>
                      <button type="button" onClick={() => void changeOrder(order, "ready")} disabled={!allPicked || saving || !!busy || loading || lastLoadFailed}
                        className="rounded-xl bg-teal-700 px-5 py-3 font-black text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40">{saving ? "Saving…" : "Mark Ready"}</button>
                    </> : order.status === "NEW" ? <Link href={"/tvs/admin/picking#" + encodeURIComponent(order.id)} className="rounded-xl bg-pink-600 px-4 py-2.5 text-sm font-black text-white hover:bg-pink-700">Pick order</Link> :
                    order.status === "READY" ? <button type="button" onClick={() => void changeOrder(order, "picked_up")} disabled={saving || !!busy || loading || lastLoadFailed}
                      className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-black text-white hover:bg-teal-800 disabled:opacity-50">{saving ? "Saving…" : "Mark Picked Up"}</button> :
                    <p className="text-sm font-bold text-slate-600">{order.status === "REVIEW" ? "A refund is recorded or pending. Review in Square before releasing merchandise." : "Pickup recorded."}</p>}
                    <span className="break-all text-xs text-slate-500">Square order: {order.id}</span>
                  </div>
                </article>;
              })}
            </div>}
            <p className="mt-5 text-xs text-slate-500">Only completed payments for the online storefront appear. Use the Square receipt to verify pickup. Status is saved for staff in this admin area; marking ready does not send a customer notification.</p>
          </>
        )}
      </div>
    </main>
  );
}
