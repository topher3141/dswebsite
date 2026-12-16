export default function ClaimSuccessPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7efe5] px-5 py-14 text-slate-950">
      <div className="w-full max-w-xl rounded-3xl bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-black uppercase tracking-widest text-teal-700">Thank you!</p>
        <h1 className="mt-3 text-3xl font-black md:text-4xl">Your payment is complete.</h1>
        <p className="mt-4 leading-7 text-slate-700">
          Thank you for claiming with Deals & Steals. Keep your Square receipt for pickup.
          Items ordered online will be ready for pickup the next day we are open.
        </p>
        <p className="mt-5 text-sm font-bold text-slate-700">
          510 McCormick Drive, Suite B · Glen Burnie, MD 21061
        </p>
        <p className="mt-2 text-sm text-slate-600">
          Thursday & Friday 1–7 PM · Saturday 11 AM–3 PM
        </p>
        <a href="https://www.facebook.com/groups/1956095674576022"
          className="mt-7 inline-block rounded-xl bg-pink-600 px-6 py-3 font-black text-white hover:bg-pink-700">
          Back to our Facebook group
        </a>
      </div>
    </main>
  );
}
