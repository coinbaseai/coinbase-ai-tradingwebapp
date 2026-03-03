"use client";

import { useRouter } from "next/navigation";

export default function Landing() {
  const router = useRouter();

  return (
    <main className="min-h-screen bg-black text-white flex flex-col items-center justify-center px-6">
      <h1 className="text-4xl font-bold mb-4">
        Coinbase AI
      </h1>

      <p className="text-gray-400 mb-8 text-center">
        Trade crypto with confidence.
      </p>

      <div className="flex gap-4">
        <button
          onClick={() => router.push("/login")}
          className="px-6 py-3 bg-white/10 rounded-lg"
        >
          Login
        </button>

        <button
          onClick={() => router.push("/register")}
          className="px-6 py-3 bg-gradient-to-r from-purple-500 to-indigo-500 rounded-lg"
        >
          Create Account
        </button>
      </div>
    </main>
  );
}