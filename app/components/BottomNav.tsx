"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function BottomNav() {
  const pathname = usePathname();

  const tabs = [
    { label: "Home", href: "/dashboard" }, // ✅ Coin List
    { label: "Trading", href: "/trading" },
    { label: "Convert", href: "/convert" },
    { label: "Assets", href: "/assets" },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-black border-t border-white/10">
      <div className="grid grid-cols-4 text-center py-3">
        {tabs.map((tab) => {
          const active = pathname === tab.href;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`text-sm ${
                active ? "text-purple-400" : "text-gray-400"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}