import { NextResponse } from "next/server";

export async function GET() {
  try {
    const res = await fetch(
      "https://api.binance.com/api/v3/ticker/24hr",
      { cache: "no-store" }
    );

    const data = await res.json();

    // Only USDT pairs
    const usdtPairs = data
      .filter((coin: any) => coin.symbol.endsWith("USDT"))
      .sort(
        (a: any, b: any) =>
          parseFloat(b.quoteVolume) - parseFloat(a.quoteVolume)
      )
      .slice(0, 50);

    const formatted = usdtPairs.map((coin: any) => ({
      id: coin.symbol,
      name: coin.symbol.replace("USDT", ""),
      symbol: coin.symbol,
      price: parseFloat(coin.lastPrice),
      change: parseFloat(coin.priceChangePercent),
    }));

    return NextResponse.json(formatted);
  } catch (error) {
    console.error("Market API error:", error);
    return NextResponse.json(
      { error: "Market temporarily unavailable" },
      { status: 500 }
    );
  }
}