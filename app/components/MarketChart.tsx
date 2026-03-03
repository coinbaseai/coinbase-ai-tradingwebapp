"use client";

import { useEffect, useMemo, useRef } from "react";

declare global {
  interface Window {
    TradingView?: any;
  }
}

let tvScriptLoadingPromise: Promise<void> | null = null;

function loadTradingViewScript() {
  if (typeof window === "undefined") return Promise.resolve();

  // already loaded
  if (window.TradingView) return Promise.resolve();

  // already loading
  if (tvScriptLoadingPromise) return tvScriptLoadingPromise;

  tvScriptLoadingPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://s3.tradingview.com/tv.js"]');
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Failed to load TradingView script")));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/tv.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load TradingView script"));
    document.head.appendChild(script);
  });

  return tvScriptLoadingPromise;
}

type Props = {
  symbol: string; // e.g. "BINANCE:BTCUSDT"
  height?: number;
};

export default function MarketChart({ symbol, height = 420 }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  const containerId = useMemo(() => {
    // unique id per symbol so widget can mount cleanly
    return `tv_chart_${symbol.replace(/[^a-zA-Z0-9_]/g, "_")}`;
  }, [symbol]);

  useEffect(() => {
    let cancelled = false;

    async function mount() {
      if (!containerRef.current) return;

      // clean previous widget
      containerRef.current.innerHTML = `<div id="${containerId}" style="width:100%;height:${height}px;"></div>`;

      try {
        await loadTradingViewScript();
        if (cancelled) return;

        if (!window.TradingView) return;

        // eslint-disable-next-line no-new
        new window.TradingView.widget({
          container_id: containerId,
          symbol,
          interval: "15",
          theme: "dark",
          style: "1",
          locale: "en",
          width: "100%",
          height,
          hide_top_toolbar: false,
          hide_legend: false,
          allow_symbol_change: false,
          autosize: false,
        });
      } catch (e) {
        if (!containerRef.current) return;
        containerRef.current.innerHTML = `
          <div style="padding:16px;border:1px solid rgba(255,255,255,.1);border-radius:16px;background:rgba(255,255,255,.04);color:rgba(255,255,255,.7)">
            Chart load error. Please refresh.
          </div>
        `;
      }
    }

    mount();

    return () => {
      cancelled = true;
      if (containerRef.current) containerRef.current.innerHTML = "";
    };
  }, [symbol, height, containerId]);

  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-3 shadow-[0_30px_100px_rgba(0,0,0,0.55)]">
      <div ref={containerRef} />
    </div>
  );
}