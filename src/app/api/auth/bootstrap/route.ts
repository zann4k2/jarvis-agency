import { userCount } from "@/lib/auth";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const count = await userCount();
  return json({ firstRun: count === 0, userCount: count });
}
