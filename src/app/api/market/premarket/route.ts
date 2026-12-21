import { NextResponse } from "next/server";
import { getPremarketScan } from "@/lib/live-market";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getPremarketScan();
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run premarket scan" },
      { status: 500 }
    );
  }
}
