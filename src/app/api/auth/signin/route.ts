import { sql } from "@/lib/db";
import { createSession, setSessionCookie, verifyPassword } from "@/lib/auth";
import { assertSameOrigin, clientKey, error, json, rateLimit } from "@/lib/http";
import { isEmail, isPassword, normalizeEmail } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  if (!rateLimit("signin:" + clientKey(request), 20, 15 * 60 * 1000)) {
    return error("Too many sign-in attempts. Try again later.", 429);
  }

  let body: { email?: string; password?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return error("Invalid request.", 400);
  }

  const email = normalizeEmail(body.email ?? "");
  const password = body.password ?? "";
  if (!isEmail(email) || !isPassword(password)) {
    return error("Email or password is incorrect.", 401);
  }

  const rows = await sql<{
    id: string;
    email: string;
    display_name: string;
    password_hash: string;
    is_owner: boolean;
  }>("select id, email, display_name, password_hash, is_owner from users where email = $1", [email]);
  const user = rows[0];
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return error("Email or password is incorrect.", 401);
  }

  const token = await createSession(user.id);
  await setSessionCookie(token);
  return json({
    ok: true,
    user: {
      email: user.email,
      displayName: user.display_name,
      isOwner: Boolean(user.is_owner),
    },
  });
}
