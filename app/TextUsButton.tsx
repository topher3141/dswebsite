"use client";

import { usePathname } from "next/navigation";

export default function TextUsButton() {
  const pathname = usePathname();

  // Keep customer contact controls out of staff tools.
  if (/^\/(?:shop|tvs)\/admin(?:\/|$)/.test(pathname ?? "")) return null;

  // The home page has its own bottom shortcut bar on mobile.
  const bottomPosition = pathname === "/" ? "bottom-24 md:bottom-6" : "bottom-4 md:bottom-6";

  return (
    <a
      href="sms:+14104538879"
      aria-label="Text us at 410-453-8879"
      title="Text us at 410-453-8879"
      className={`fixed ${bottomPosition} right-4 z-20 inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-white bg-pink-600 px-4 py-3 text-sm font-black text-white shadow-lg transition hover:bg-pink-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600 md:right-6`}
      style={{ marginBottom: "env(safe-area-inset-bottom, 0px)", marginRight: "env(safe-area-inset-right, 0px)" }}
    >
      <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.6-.8L3 21l1.8-5.4a8.5 8.5 0 1 1 16.2-4.1Z" />
        <path d="M8 12h8" />
      </svg>
      Text Us
    </a>
  );
}
