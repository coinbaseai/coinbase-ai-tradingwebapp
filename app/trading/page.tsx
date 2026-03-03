"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import BottomNav from "../components/BottomNav";
import MarketChart from "../components/MarketChart";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth, db } from "../lib/firebase";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";

type ContractOption = {
  id: string;
  seconds: number;
  min: number;
  profitPct: number;
};

type TradeDirection = "BUY_UP" | "SELL_DOWN";

type TradeItem = {
  id: string;
  time: string;
  asset: string;
  direction: TradeDirection;
  amount: number;
  seconds: number;
  profitPct: number;
  result: "WIN" | "LOSE";
  pnl: number;
};

const CONTRACTS: ContractOption[] = [
  { id: "c40", seconds: 40, min: 100, profitPct: 30 },
  { id: "c120", seconds: 120, min: 15000, profitPct: 60 },
  { id: "c240", seconds: 240, min: 50000, profitPct: 90 },
  { id: "c600", seconds: 600, min: 300000, profitPct: 180 },
];

function fmtMoney(n: number) {
  if (!Number.isFinite(n)) return "$0.00";
  return n.toLocaleString(undefined, { style: "currency", currency: "USD" });
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function nowLabel() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

function toTvSymbol(asset: string) {
  return `BINANCE:${asset}`;
}

export default function TradingPage() {
  const [user, setUser] = useState<User | null>(null);

  // balances (Firestore sync)
  const [fundingBalance, setFundingBalance] = useState<number>(2000);
  const [tradingBalance, setTradingBalance] = useState<number>(1000);

  const [selectedAsset, setSelectedAsset] = useState<string>("BTCUSDT");
  const tvSymbol = useMemo(() => toTvSymbol(selectedAsset), [selectedAsset]);

  const [selectedContractId, setSelectedContractId] = useState<string>("c40");
  const selectedContract = useMemo(
    () => CONTRACTS.find((c) => c.id === selectedContractId) ?? CONTRACTS[0],
    [selectedContractId]
  );

  const [amount, setAmount] = useState<string>(String(selectedContract.min));

  const parsedAmount = useMemo(() => {
    const v = Number(amount);
    return Number.isFinite(v) ? v : 0;
  }, [amount]);

  // timer lock
  const [isRunning, setIsRunning] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const timerRef = useRef<number | null>(null);

  // UI notice
  const [toast, setToast] = useState<{
    title: string;
    desc?: string;
    type: "ok" | "bad";
  } | null>(null);

  // history (localStorage) - later can move to Firestore
  const [history, setHistory] = useState<TradeItem[]>([]);

  function showToast(t: { title: string; desc?: string; type: "ok" | "bad" }) {
    setToast(t);
    window.setTimeout(() => setToast(null), 3500);
  }

  // ✅ auth + firestore auto-create & load
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);

      if (!u) return;

      const userRef = doc(db, "users", u.uid);
      const snap = await getDoc(userRef);

      if (!snap.exists()) {
        // create user doc first time
        const initial = {
          email: u.email || "",
          fundingBalance: 2000,
          tradingBalance: 1000,
          // ✅ Admin-only control (true=WIN, false=LOSE)
          canWin: false,
        };

        await setDoc(userRef, initial);

        setFundingBalance(initial.fundingBalance);
        setTradingBalance(initial.tradingBalance);
      } else {
        const data = snap.data() as any;
        setFundingBalance(Number(data.fundingBalance ?? 0));
        setTradingBalance(Number(data.tradingBalance ?? 0));
      }
    });

    return () => unsub();
  }, []);

  // load history from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem("coinbase_ai_trading_history");
      if (raw) setHistory(JSON.parse(raw));
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("coinbase_ai_trading_history", JSON.stringify(history));
    } catch {}
  }, [history]);

  // keep amount synced with selected contract min
  useEffect(() => {
    setAmount(String(selectedContract.min));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedContractId]);

  // cleanup timer
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const canTrade = useMemo(() => {
    if (isRunning) return false;
    if (parsedAmount <= 0) return false;
    if (parsedAmount < selectedContract.min) return false;
    if (parsedAmount > tradingBalance) return false;
    return true;
  }, [isRunning, parsedAmount, selectedContract.min, tradingBalance]);

  function startCountdown(seconds: number, onFinish: () => void) {
    setIsRunning(true);
    setRemaining(seconds);

    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          timerRef.current = null;
          setIsRunning(false);
          onFinish();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  function runTrade(direction: TradeDirection) {
    if (!user) {
      showToast({ title: "Please login first.", type: "bad" });
      return;
    }

    const amt = parsedAmount;

    if (amt < selectedContract.min) {
      showToast({
        title: "Amount too low",
        desc: `Minimum is ${fmtMoney(selectedContract.min)} for ${selectedContract.seconds}s`,
        type: "bad",
      });
      return;
    }

    if (amt > tradingBalance) {
      showToast({
        title: "Insufficient balance",
        desc: `Available: ${fmtMoney(tradingBalance)}`,
        type: "bad",
      });
      return;
    }

    // deduct immediately
    setTradingBalance((b) => b - amt);

    startCountdown(selectedContract.seconds, async () => {
      if (!user) return;

      // ✅ Admin-only WIN/LOSE control from Firestore: users/{uid}.canWin
      const userRef = doc(db, "users", user.uid);
      const snap = await getDoc(userRef);

      let win = false;
      if (snap.exists()) {
        const data = snap.data() as any;
        win = data.canWin === true;
      }

      const pnl = win ? (amt * selectedContract.profitPct) / 100 : -amt;

      // if win -> return stake + profit, if lose -> stake already removed
      if (win) {
        setTradingBalance((b) => b + amt + (amt * selectedContract.profitPct) / 100);
      }

      // update firestore balance (source of truth)
      const snap2 = await getDoc(userRef);
      if (snap2.exists()) {
        const data = snap2.data() as any;
        const current = Number(data.tradingBalance ?? 0);

        // deduct stake first, then add back if win
        let newDbBalance = current - amt;
        if (win) newDbBalance = newDbBalance + amt + (amt * selectedContract.profitPct) / 100;

        await updateDoc(userRef, { tradingBalance: newDbBalance });
      }

      const item: TradeItem = {
        id: crypto.randomUUID(),
        time: nowLabel(),
        asset: selectedAsset,
        direction,
        amount: amt,
        seconds: selectedContract.seconds,
        profitPct: selectedContract.profitPct,
        result: win ? "WIN" : "LOSE",
        pnl,
      };

      setHistory((h) => [item, ...h].slice(0, 50));

      showToast({
        title: win ? "✅ Trade WIN" : "❌ Trade LOSE",
        desc: `P/L: ${fmtMoney(pnl)}`,
        type: win ? "ok" : "bad",
      });
    });
  }

  async function transferFundingToTrading(x: number) {
    if (!user) {
      showToast({ title: "Please login first.", type: "bad" });
      return;
    }

    if (x <= 0) return;

    if (x > fundingBalance) {
      showToast({ title: "Funding balance not enough", type: "bad" });
      return;
    }

    // local
    setFundingBalance((b) => b - x);
    setTradingBalance((b) => b + x);

    // firestore
    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as any;
      const fb = Number(data.fundingBalance ?? 0);
      const tb = Number(data.tradingBalance ?? 0);

      await updateDoc(userRef, {
        fundingBalance: fb - x,
        tradingBalance: tb + x,
      });
    }

    showToast({ title: "Transferred to Trading", desc: fmtMoney(x), type: "ok" });
  }

  const potentialProfit = useMemo(() => {
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return 0;
    return (parsedAmount * selectedContract.profitPct) / 100;
  }, [parsedAmount, selectedContract.profitPct]);

  const potentialReturn = useMemo(() => {
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return 0;
    return selectedContract.profitPct;
  }, [parsedAmount, selectedContract.profitPct]);

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#070914] via-[#040510] to-black text-white pb-24">
      <div className="mx-auto max-w-5xl px-4 pt-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 16l5-5 4 4 7-7"
                  stroke="url(#g)"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M18 8h2v2"
                  stroke="url(#g)"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <defs>
                  <linearGradient id="g" x1="4" y1="16" x2="20" y2="6" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#A855F7" />
                    <stop offset="1" stopColor="#3B82F6" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            <div>
              <div className="text-base font-bold">Trading</div>

              {/* ✅ User မမြင်စေချင်တဲ့ စာကြောင်းတွေဖျောက် */}
              <div className="text-[11px] text-white/60">
                {user ? `Logged in: ${user.email ?? "User"}` : "Not logged in"}
              </div>
            </div>
          </div>

          <button
            className="px-3 py-2 rounded-xl bg-white/10 border border-white/10 hover:bg-white/15 transition text-sm"
            onClick={() => transferFundingToTrading(100)}
            disabled={isRunning}
            title="Transfer $100 Funding → Trading"
          >
            +$100 Transfer
          </button>
        </div>

        {/* Balances */}
        <div className="mt-5 rounded-3xl border border-white/10 bg-white/5 p-5 shadow-[0_0_80px_rgba(168,85,247,0.12)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs text-white/60">Available Balance (Trading)</div>
              <div className="text-2xl font-extrabold">{fmtMoney(tradingBalance)}</div>
              <div className="text-[11px] text-white/50 mt-1">Funding: {fmtMoney(fundingBalance)}</div>
            </div>

            <div className="flex items-center gap-2">
              <div className="text-xs text-white/60">Market</div>
              <select
                value={selectedAsset}
                onChange={(e) => setSelectedAsset(e.target.value)}
                disabled={isRunning}
                className="px-3 py-2 rounded-2xl bg-black/40 border border-white/10 outline-none text-sm"
              >
                <option value="BTCUSDT">BTC / USDT</option>
                <option value="ETHUSDT">ETH / USDT</option>
                <option value="SOLUSDT">SOL / USDT</option>
                <option value="BNBUSDT">BNB / USDT</option>
                <option value="XRPUSDT">XRP / USDT</option>
              </select>
            </div>
          </div>
        </div>

        {/* Market Chart */}
        <div className="mt-6">
          <div className="text-xs tracking-[0.25em] text-white/35 font-semibold">MARKET CHART</div>
          <div className="mt-3">
            <MarketChart symbol={tvSymbol} height={420} />
          </div>
        </div>

        {/* Contract options */}
        <div className="mt-7">
          <div className="text-xs tracking-[0.25em] text-white/35 font-semibold">DURATION CYCLE</div>

          <div className="mt-4 grid grid-cols-2 gap-4">
            {CONTRACTS.map((c) => {
              const active = c.id === selectedContractId;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedContractId(c.id)}
                  disabled={isRunning}
                  className={[
                    "rounded-3xl p-5 text-left border transition shadow-inner",
                    active
                      ? "border-blue-400/60 bg-[#0b1b33]/55 shadow-[0_0_0_2px_rgba(59,130,246,0.20)]"
                      : "border-white/10 bg-white/5 hover:bg-white/7",
                  ].join(" ")}
                >
                  <div className="text-3xl font-extrabold">{c.profitPct}%</div>
                  <div className="mt-2 text-sm text-white/60 font-semibold tracking-[0.20em]">{c.seconds}s</div>
                  <div className="mt-2 text-[11px] text-white/45">
                    Min: {fmtMoney(c.min)} • Profit: {c.profitPct}%
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Capital Allocation */}
        <div className="mt-8 flex items-end justify-between">
          <div className="text-xs tracking-[0.25em] text-white/35 font-semibold">CAPITAL ALLOCATION</div>
          <div className="text-sm text-white/70 font-semibold">Min: {fmtMoney(selectedContract.min)}</div>
        </div>

        <div className="mt-4 rounded-[2.25rem] bg-gradient-to-b from-[#0a0f1f] to-[#070a14] border border-white/10 p-5 shadow-[0_30px_100px_rgba(0,0,0,0.65)]">
          <div className="flex items-center justify-between gap-3">
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={isRunning}
              inputMode="decimal"
              className="w-full bg-transparent text-4xl font-extrabold outline-none placeholder:text-white/20"
              placeholder="100"
            />
            <button
              onClick={() => setAmount(String(Math.max(selectedContract.min, Math.floor(tradingBalance))))}
              disabled={isRunning}
              className="px-6 py-4 rounded-3xl border border-blue-400/30 bg-blue-500/10 text-blue-300 font-extrabold tracking-[0.20em] hover:bg-blue-500/15 transition text-sm"
            >
              MAX
            </button>
          </div>
        </div>

        {/* Potential Profit / Return */}
        <div className="mt-6 rounded-3xl border border-white/10 bg-white/5 p-6">
          <div className="flex items-center justify-between">
            <div className="text-xl text-white/60 font-light">Potential Profit:</div>
            <div className="text-2xl font-extrabold text-green-400">{fmtMoney(potentialProfit)}</div>
          </div>
          <div className="mt-5 flex items-center justify-between">
            <div className="text-xl text-white/60 font-light">Potential Return:</div>
            <div className="text-2xl font-extrabold">{potentialReturn}%</div>
          </div>
        </div>

        {/* Buy / Sell */}
        <div className="mt-7 grid grid-cols-2 gap-5">
          <button
            onClick={() => runTrade("BUY_UP")}
            disabled={!canTrade}
            className={[
              "h-16 rounded-[2.25rem] font-extrabold text-2xl tracking-[0.15em] transition shadow-lg",
              canTrade ? "bg-emerald-500 hover:brightness-110" : "bg-emerald-500/30 cursor-not-allowed",
            ].join(" ")}
          >
            BUY / UP
          </button>

          <button
            onClick={() => runTrade("SELL_DOWN")}
            disabled={!canTrade}
            className={[
              "h-16 rounded-[2.25rem] font-extrabold text-2xl tracking-[0.15em] transition shadow-lg",
              canTrade ? "bg-red-600 hover:brightness-110" : "bg-red-600/30 cursor-not-allowed",
            ].join(" ")}
          >
            SELL / DOWN
          </button>
        </div>

        {/* History */}
        <div className="mt-10 rounded-3xl border border-white/10 bg-white/5 p-6">
          <div className="flex items-center justify-between">
            <div className="text-2xl font-extrabold">Trade History</div>
            <button
              onClick={() => setHistory([])}
              disabled={isRunning}
              className="text-white/60 hover:text-white transition text-sm"
            >
              Clear
            </button>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-white/45">
                <tr className="border-b border-white/10">
                  <th className="py-3 text-left">Time</th>
                  <th className="py-3 text-left">Asset</th>
                  <th className="py-3 text-left">Direction</th>
                  <th className="py-3 text-right">Amount</th>
                  <th className="py-3 text-right">P/L</th>
                </tr>
              </thead>
              <tbody>
                {history.length === 0 ? (
                  <tr>
                    <td className="py-6 text-white/50" colSpan={5}>
                      No trades yet.
                    </td>
                  </tr>
                ) : (
                  history.map((t) => (
                    <tr key={t.id} className="border-b border-white/5">
                      <td className="py-3 text-white/70">{t.time}</td>
                      <td className="py-3 font-semibold">{t.asset}</td>
                      <td className="py-3">
                        <span
                          className={[
                            "px-3 py-1 rounded-full text-xs font-bold",
                            t.direction === "BUY_UP"
                              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/20"
                              : "bg-red-500/15 text-red-300 border border-red-500/20",
                          ].join(" ")}
                        >
                          {t.direction === "BUY_UP" ? "BUY/UP" : "SELL/DOWN"}
                        </span>
                        <span className="ml-2 text-white/40 text-xs">
                          {t.seconds}s • {t.profitPct}%
                        </span>
                      </td>
                      <td className="py-3 text-right">{fmtMoney(t.amount)}</td>
                      <td
                        className={[
                          "py-3 text-right font-extrabold",
                          t.pnl >= 0 ? "text-green-400" : "text-red-400",
                        ].join(" ")}
                      >
                        {t.pnl >= 0 ? "+" : ""}
                        {fmtMoney(t.pnl)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Countdown overlay */}
      {isRunning && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center px-6">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-8 text-center shadow-2xl">
            <div className="text-white/60 text-xs tracking-[0.25em] font-semibold">TRADE RUNNING</div>
            <div className="mt-4 text-5xl font-extrabold">{remaining}s</div>
            <div className="mt-3 text-white/60 text-sm">Please wait… buttons are locked until time ends.</div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[70] px-4">
          <div
            className={[
              "rounded-2xl border px-5 py-4 shadow-2xl backdrop-blur",
              toast.type === "ok"
                ? "bg-emerald-500/10 border-emerald-500/25"
                : "bg-red-500/10 border-red-500/25",
            ].join(" ")}
          >
            <div className="font-extrabold text-sm">{toast.title}</div>
            {toast.desc && <div className="text-white/70 text-sm mt-1">{toast.desc}</div>}
          </div>
        </div>
      )}

      <BottomNav />
    </main>
  );
}