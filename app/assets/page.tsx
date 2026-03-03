"use client";

import BottomNav from "../components/BottomNav";

export default function AssetsPage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-[#070914] to-black text-white pb-24">
      <div className="mx-auto max-w-5xl px-4 pt-8">
        <h1 className="text-3xl font-extrabold">Assets</h1>
        <p className="mt-2 text-white/60">
          Next Step မှာ Deposit / Withdraw / Transfer (Funding → Trading) ကို Firestore နဲ့ အလုပ်လုပ်အောင်လုပ်မယ်။
        </p>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <button className="rounded-2xl border border-white/10 bg-white/5 py-3 hover:bg-white/10 transition">
            Deposit
          </button>
          <button className="rounded-2xl border border-white/10 bg-white/5 py-3 hover:bg-white/10 transition">
            Withdraw
          </button>
          <button className="rounded-2xl border border-white/10 bg-white/5 py-3 hover:bg-white/10 transition">
            Transfer
          </button>
        </div>
      </div>

      <BottomNav />
    </main>
  );
}