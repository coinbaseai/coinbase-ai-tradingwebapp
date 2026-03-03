"use client";

import { useEffect, useState } from "react";
import { auth } from "../lib/firebase";
import { onAuthStateChanged, User } from "firebase/auth";
import BottomNav from "../components/BottomNav";

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  return (
    <main className="min-h-screen bg-black text-white pb-24 p-6">
      <h1 className="text-2xl font-bold">Profile</h1>

      {user && (
        <div className="mt-6 space-y-4">
          <div>Email: {user.email}</div>
          <div>Status: UNVERIFIED</div>

          <button
            onClick={() => window.location.href = "/register"}
            className="px-4 py-2 bg-blue-600 rounded-xl"
          >
            Register (Verify Account)
          </button>
        </div>
      )}

      <BottomNav />
    </main>
  );
}