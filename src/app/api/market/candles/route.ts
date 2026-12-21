import { NextRequest, NextResponse } from "next/server";
import { getLiveCandles, type CandleInterval } from "@/lib/live-market";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get("symbol") ?? "BTC";
  const rawInterval = searchParams.get("interval") ?? "1m";
  const interval: CandleInterval =
    rawInterval === "15m" || rawInterval === "30m" ? rawInterval : "1m";
  const type = searchParams.get("type");

  try {
    const data = await getLiveCandles(symbol, interval, type);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load candles" },
      { status: 500 }
    );
  }
}
