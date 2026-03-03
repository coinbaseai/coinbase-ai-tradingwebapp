"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { auth, db } from "../lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import BottomNav from "../components/BottomNav";

type Coin = {
  id: string;
  name: string;
  symbol: string;
  price: number;
  change: number;
};

export default function Dashboard() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [coins, setCoins] = useState<Coin[]>([]);
  const [verified, setVerified] = useState("unverified");

  // 🔐 Protect Dashboard
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        router.replace("/"); // 🔥 Landing
      } else {
        setUser(currentUser);

        const snap = await getDoc(doc(db, "users", currentUser.uid));
        if (snap.exists()) {
          setVerified(snap.data().verification_status || "unverified");
        }
      }
    });

    return () => unsubscribe();
  }, [router]);

  // Fetch market data
  const fetchCoins = async () => {
    try {
      const res = await fetch("/api/market");
      const data = await res.json();
      setCoins(data);
    } catch {}
  };

  useEffect(() => {
    fetchCoins();
    const interval = setInterval(fetchCoins, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = async () => {
    await signOut(auth);
    router.replace("/"); // 🔥 Landing
  };

  return (
    <main className="min-h-screen bg-black text-white pb-24 px-6 pt-8">

      {/* HEADER */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Live Market</h1>
          <p className="text-gray-400 text-sm">
            Auto updates every 15 seconds
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Profile Circle */}
          {user && (
            <button
              onClick={() => router.push("/profile")}
              className="h-10 w-10 rounded-full bg-gradient-to-r from-purple-500 to-indigo-500 flex items-center justify-center font-bold"
            >
              {user.email?.charAt(0).toUpperCase()}
            </button>
          )}

          <button
            onClick={handleLogout}
            className="bg-red-500 px-4 py-2 rounded-lg text-sm"
          >
            Logout
          </button>
        </div>
      </div>

      {/* Verification Status */}
      {user && (
        <div className="mb-6 text-sm text-gray-400">
          Logged in as: {user.email}
          <br />
          Status:{" "}
          <span
            className={
              verified === "verified"
                ? "text-green-400"
                : verified === "pending"
                ? "text-yellow-400"
                : "text-red-400"
            }
          >
            {verified.toUpperCase()}
          </span>
        </div>
      )}

      {/* Coin List */}
      <div className="space-y-4">
        {coins.map((coin) => (
          <div
            key={coin.id}
            className="flex justify-between bg-white/5 p-4 rounded-xl border border-white/10"
          >
            <div>
              <h2 className="font-semibold">{coin.name}</h2>
              <p className="text-sm text-gray-400">{coin.symbol}</p>
            </div>

            <div className="text-right">
              <p className="font-bold">
                ${coin.price?.toFixed(2)}
              </p>
              <p
                className={`text-sm ${
                  coin.change >= 0
                    ? "text-green-400"
                    : "text-red-400"
                }`}
              >
                {coin.change?.toFixed(2)}%
              </p>
            </div>
          </div>
        ))}
      </div>

      <BottomNav />
    </main>
  );
}