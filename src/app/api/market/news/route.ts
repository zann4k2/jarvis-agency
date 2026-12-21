import { NextResponse } from "next/server";
import { getLiveNews } from "@/lib/live-market";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getLiveNews();
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load news" },
      { status: 500 }
    );
  }
}
