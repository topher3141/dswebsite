"use client";

import { useRef, useState } from "react";
import { accessories, buildPost, describeCondition, formatPostPrice, retailCents } from "./postDescription";
import type { Condition, Included } from "./postDescription";

const initialIncluded: Included = { cord: true, remote: true, legs: true };
const field = "w-full rounded-xl border-2 border-slate-200 bg-white p-3 text-sm outline-none focus:border-pink-500";

export default function TVPostGenerator() {
  const [model, setModel] = useState("");
  const [condition, setCondition] = useState<Condition>("boxed");
  const [included, setIncluded] = useState<Included>(initialIncluded);
  const [retail, setRetail] = useState("");
  const [copied, setCopied] = useState(false);
  const modelInput = useRef<HTMLInputElement>(null);
  const cents = retailCents(retail);
  const valid = model.trim().length > 0 && cents !== null;
  const post = valid && cents !== null ? buildPost(model, condition, included, cents) :
    ["Model: " + (model.trim() || "—"), "Condition: " + describeCondition(condition, included), "Retail: " + (cents === null ? "—" : formatPostPrice(cents))].join("\n");

  async function copyPost() {
    if (!valid) return;
    try {
      await navigator.clipboard.writeText(post);
      setCopied(true);
    } catch {
      window.prompt("Copy the post text:", post);
    }
  }
  function reset() {
    setModel("");
    setCondition("boxed");
    setIncluded(initialIncluded);
    setRetail("");
    setCopied(false);
    modelInput.current?.focus();
  }

  return (
    <section className="mb-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6" aria-labelledby="tv-post-heading">
      <h2 id="tv-post-heading" className="text-xl font-black tracking-tight">TV Post Generator</h2>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-bold text-slate-700">
              Model
              <input ref={modelInput} value={model} onChange={e => { setModel(e.target.value); setCopied(false); }} placeholder="VQD50X-1012" className={field + " mt-1.5 font-medium"} />
            </label>
            <label className="block text-sm font-bold text-slate-700">
              Condition
              <select value={condition} onChange={e => { setCondition(e.target.value as Condition); setCopied(false); }} className={field + " mt-1.5 font-medium"}>
                <option value="boxed">Tested in box</option>
                <option value="unboxed">Tested no box</option>
                <option value="sealed">New in Box (sealed)</option>
              </select>
            </label>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-slate-700">Included accessories</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-3">
              {accessories.map(item => (
                <label key={item.key} className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
                  <input type="checkbox" checked={included[item.key]} onChange={e => { setIncluded(previous => ({ ...previous, [item.key]: e.target.checked })); setCopied(false); }} className="h-5 w-5 accent-teal-700" />
                  {item.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid items-stretch gap-3 sm:grid-cols-2">
            <label className="block text-sm font-bold text-slate-700">
              Retail price ($)
              <input inputMode="decimal" value={retail} onChange={e => { setRetail(e.target.value); setCopied(false); }} placeholder="230" className={field + " mt-1.5 font-medium"} aria-invalid={retail.trim() !== "" && cents === null} />
              {retail.trim() !== "" && cents === null && <span className="mt-1 block text-xs text-red-700">Enter a positive price with up to two decimal places.</span>}
            </label>
            <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5">
              <p className="text-xs font-bold text-teal-800">Suggested price · 50% off retail</p>
              <p className="mt-0.5 text-2xl font-black text-teal-900">{cents === null ? "—" : formatPostPrice(Math.round(cents / 2))}</p>
              <p className="text-xs text-teal-800">Admin only · not copied</p>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="tv-post-preview" className="text-sm font-bold text-slate-700">Post preview</label>
          <textarea id="tv-post-preview" readOnly value={post} rows={5} className="min-h-32 w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-800" />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!valid} onClick={() => void copyPost()} className="flex-1 rounded-xl bg-pink-600 px-4 py-3 text-sm font-black text-white hover:bg-pink-700 disabled:cursor-not-allowed disabled:opacity-40">{copied ? "Copied!" : "Copy post"}</button>
            <button type="button" onClick={reset} className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Clear for next TV</button>
          </div>
        </div>
      </div>
    </section>
  );
}
