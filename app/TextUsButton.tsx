"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Turnstile = {
  render: (container: HTMLElement, options: {
    sitekey: string;
    action: string;
    appearance: "interaction-only";
    theme: "light";
    callback: (token: string) => void;
    "error-callback": () => void;
    "expired-callback": () => void;
  }) => string;
  remove: (id: string) => void;
};

function getTurnstile() {
  return (window as Window & { turnstile?: Turnstile }).turnstile;
}

function TextVerification({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [smsHref, setSmsHref] = useState("");
  const [error, setError] = useState("");
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    let active = true;
    let widgetId: string | undefined;
    let submitted = false;
    let completed = false;
    const controller = new AbortController();
    const started = Date.now();

    function fail(message: string) {
      if (active && !completed) {
        setError(message);
      }
    }

    async function verify(token: string) {
      if (!active || submitted) return;
      submitted = true;
      try {
        const response = await fetch("/api/text-us", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok || typeof data.smsHref !== "string" || !/^sms:\+[1-9]\d{7,14}$/.test(data.smsHref)) {
          throw new Error("Verification could not be completed. Please try again.");
        }
        if (active) {
          completed = true;
          setError("");
          setSmsHref(data.smsHref);
        }
      } catch {
        fail("Verification could not be completed. Please try again.");
      }
    }

    // Share the existing Turnstile script with the job interest form.
    if (!getTurnstile() && !document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]')) {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
      script.async = true;
      script.defer = true;
      script.dataset.turnstileScript = "true";
      document.head.appendChild(script);
    }

    function mountWidget() {
      const turnstile = getTurnstile();
      if (!active || widgetId !== undefined || !container.current) return;
      if (!siteKey) {
        clearInterval(timer);
        fail("Texting is temporarily unavailable. Please try again later.");
        return;
      }
      if (!turnstile?.render) {
        if (Date.now() - started > 15000) {
          clearInterval(timer);
          fail("Verification could not load. Please refresh the page and try again.");
        }
        return;
      }
      clearInterval(timer);
      try {
        widgetId = turnstile.render(container.current, {
          sitekey: siteKey,
          action: "text_us",
          appearance: "interaction-only",
          theme: "light",
          callback: verify,
          "error-callback": () => fail("Verification could not be completed. Please try again."),
          "expired-callback": () => fail("Verification expired. Please try again."),
        });
      } catch {
        fail("Verification could not load. Please try again.");
      }
    }

    const timer = window.setInterval(mountWidget, 100);
    mountWidget();

    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
      if (widgetId !== undefined) getTurnstile()?.remove(widgetId);
    };
  }, [attempt, siteKey]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-white p-5 text-slate-950 shadow-2xl backdrop:bg-slate-950/60"
      aria-labelledby="text-us-heading"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="text-us-heading" className="text-xl font-black">Text Us</h2>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 font-bold hover:bg-slate-200">✕</button>
      </div>
      <p className="mt-3 text-sm text-slate-600">{smsHref ? "You’re ready to start a text conversation with Deals & Steals." : "A quick security check helps protect our phone number from spam bots."}</p>
      <div ref={container} className={smsHref || error ? "hidden" : "mt-4 min-h-1"} />
      {smsHref ? (
        <a href={smsHref} className="mt-5 flex w-full items-center justify-center rounded-xl bg-pink-600 px-4 py-3 font-black text-white hover:bg-pink-700">Open Messages</a>
      ) : error ? (
        <>
          <p role="alert" className="mt-4 text-sm font-semibold text-red-700">{error}</p>
          <button type="button" onClick={() => { setError(""); setAttempt((value) => value + 1); }} className="mt-4 w-full rounded-xl bg-pink-600 px-4 py-3 font-black text-white hover:bg-pink-700">Try Again</button>
        </>
      ) : (
        <p role="status" className="mt-3 text-sm font-semibold text-slate-600">Verifying…</p>
      )}
    </dialog>
  );
}

export default function TextUsButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Keep customer contact controls out of staff tools.
  if (/^\/(?:shop|tvs)\/admin(?:\/|$)/.test(pathname ?? "")) return null;

  const bottomPosition = pathname === "/" ? "bottom-24 md:bottom-6" : "bottom-4 md:bottom-6";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Text us"
        className={`fixed ${bottomPosition} right-4 z-20 inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-white bg-pink-600 px-4 py-3 text-sm font-black text-white shadow-lg transition hover:bg-pink-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600 md:right-6`}
        style={{ marginBottom: "env(safe-area-inset-bottom, 0px)", marginRight: "env(safe-area-inset-right, 0px)" }}
      >
        <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.6-.8L3 21l1.8-5.4a8.5 8.5 0 1 1 16.2-4.1Z" />
          <path d="M8 12h8" />
        </svg>
        Text Us
      </button>
      {open && <TextVerification key={pathname ?? ""} onClose={() => setOpen(false)} />}
    </>
  );
}
