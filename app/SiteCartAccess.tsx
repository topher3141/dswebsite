"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { useElectronicsCart } from "./tvs/useElectronicsCart";

// The catalog and product pages already have their own full cart controls.
// Show the same persisted cart on all the site's other pages.
export default function SiteCartAccess() {
  const pathname = usePathname();
  if (pathname.startsWith("/shop") || pathname.startsWith("/tvs")) return null;
  return <SiteCartDrawer />;
}

function formatCents(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value / 100);
}

function SiteCartDrawer() {
  const [open, setOpen] = useState(false);
  const {
    cartItems, hydrated, addToCart, decreaseCartQuantity, removeFromCart,
    checkoutCart, checkoutError, isCheckingOutCart,
  } = useElectronicsCart();
  const count = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) =>
    sum + (item.product.dealsAmount ?? item.product.priceAmount ?? 0) * item.quantity, 0);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-teal-700 px-5 py-3 text-sm font-black text-white shadow-xl transition hover:bg-teal-800"
        aria-label={`Open shopping cart, ${count} items`}
      >
        <span aria-hidden="true">🛒</span>
        Cart
        {hydrated && count > 0 && (
          <span className="flex min-w-6 items-center justify-center rounded-full bg-pink-600 px-1.5 py-0.5 text-xs font-black">
            {count}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-0 z-[100]">
          <button type="button" onClick={() => setOpen(false)}
            className="absolute inset-0 bg-slate-950/60" aria-label="Close shopping cart" />
          <aside role="dialog" aria-modal="true" aria-label="Shopping cart"
            className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white text-slate-950 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-pink-600">Deals & Steals</p>
                <h2 className="text-2xl font-black">Your Cart ({hydrated ? count : "…" })</h2>
              </div>
              <button type="button" onClick={() => setOpen(false)}
                className="rounded-full bg-slate-100 px-4 py-2 font-black hover:bg-slate-200"
                aria-label="Close cart">✕</button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {!hydrated ? (
                <p className="text-sm text-slate-500">Loading cart…</p>
              ) : cartItems.length === 0 ? (
                <div className="rounded-2xl bg-[#fff8ef] p-6 text-center">
                  <p className="text-lg font-black">Your cart is empty</p>
                  <p className="mt-2 text-sm text-slate-600">Find deals in our online shop.</p>
                  <a href="/shop" className="mt-4 inline-flex rounded-xl bg-pink-600 px-5 py-3 font-black text-white">Shop Online</a>
                </div>
              ) : cartItems.map(({ product, quantity }) => (
                <div key={product.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex gap-3">
                    {product.image && <img src={product.image} alt={product.name}
                      className="h-20 w-20 shrink-0 rounded-xl object-contain" />}
                    <div className="min-w-0 flex-1">
                      <a href={`/shop/${encodeURIComponent(product.id)}`}
                        className="line-clamp-2 text-sm font-black hover:text-pink-600">{product.name}</a>
                      <p className="mt-1 font-black text-pink-600">{product.dealsPrice || product.price}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <div className="inline-flex items-center rounded-full border">
                          <button type="button" onClick={() => decreaseCartQuantity(product)}
                            className="px-3 py-1.5 font-black" aria-label="Decrease quantity">−</button>
                          <span className="min-w-7 text-center text-sm font-black">{quantity}</span>
                          <button type="button" onClick={() => addToCart(product)}
                            disabled={Boolean(product.stockCount && quantity >= product.stockCount)}
                            className="px-3 py-1.5 font-black disabled:opacity-30" aria-label="Increase quantity">+</button>
                        </div>
                        <button type="button" onClick={() => removeFromCart(product)}
                          className="text-xs font-black text-slate-500 hover:text-pink-600">Remove</button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-slate-200 p-5">
              <div className="mb-3 flex items-center justify-between text-lg font-black">
                <span>Subtotal</span><span>{formatCents(subtotal)}</span>
              </div>
              <p className="mb-4 text-xs text-slate-500">Taxes and checkout fees are calculated in Square. Local pickup only.</p>
              {checkoutError && <p role="alert" className="mb-3 text-sm font-bold text-red-600">{checkoutError}</p>}
              <button type="button" onClick={() => void checkoutCart()}
                disabled={!hydrated || !cartItems.length || isCheckingOutCart}
                className="w-full rounded-xl bg-pink-600 px-5 py-4 font-black text-white hover:bg-pink-700 disabled:cursor-not-allowed disabled:opacity-50">
                {isCheckingOutCart ? "Opening Checkout…" : "Checkout with Square"}
              </button>
              <a href="/shop" className="mt-3 block text-center text-sm font-bold text-teal-700 hover:underline">Continue Shopping</a>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
