import { clearSessionCookie, destroySession, readSessionToken } from "@/lib/auth";
import { assertSameOrigin, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  const token = await readSessionToken();
  await destroySession(token);
  await clearSessionCookie();
  return json({ ok: true });
}
