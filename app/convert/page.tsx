"use client";

import BottomNav from "../components/BottomNav";

export default function ConvertPage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-[#070914] to-black text-white pb-24">
      <div className="mx-auto max-w-5xl px-4 pt-8">
        <h1 className="text-3xl font-extrabold">Convert</h1>
        <p className="mt-2 text-white/60">
          Next Step မှာ Convert ကို market rate နဲ့ အလုပ်လုပ်အောင် Firebase balances နဲ့ချိတ်မယ်။
        </p>
      </div>
      <BottomNav />
    </main>
  );
}