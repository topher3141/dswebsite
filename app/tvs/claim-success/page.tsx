export default function ClaimSuccessPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7efe5] px-5 py-14 text-slate-950">
      <div className="w-full max-w-xl rounded-3xl bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-black uppercase tracking-widest text-pink-600">Deals & Steals · TV Claims</p>
        <h1 className="mt-3 text-3xl font-black md:text-4xl">This checkout is now closed.</h1>
        <p className="mt-4 leading-7 text-slate-700">
          This TV may have already been claimed. A visit to this page does not confirm that
          you purchased the item.
        </p>
        <div className="mt-6 rounded-2xl bg-[#fff8ef] p-5 text-left">
          <h2 className="text-base font-black">Did you just complete payment?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-700">
            Check your Square receipt or payment confirmation. If your payment was successful,
            your TV will be ready for pickup the next day we are open. Keep the receipt for pickup.
          </p>
          <p className="mt-4 text-sm font-bold text-slate-700">
            Didn&apos;t pay? This link is no longer available. Check our group for more deals.
          </p>
        </div>
        <p className="mt-6 text-sm font-bold text-slate-700">
          510 McCormick Drive, Suite B · Glen Burnie, MD 21061
        </p>
        <p className="mt-2 text-sm text-slate-600">
          Thursday & Friday 1–7 PM · Saturday 11 AM–3 PM
        </p>
        <a href="https://www.facebook.com/groups/1956095674576022"
          className="mt-7 inline-block rounded-xl bg-pink-600 px-6 py-3 font-black text-white hover:bg-pink-700">
          See More Facebook Deals
        </a>
      </div>
    </main>
  );
}
