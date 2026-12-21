import { sql, withTransaction } from "@/lib/db";
import {
  createSession,
  hashPassword,
  logActivity,
  setSessionCookie,
  userCount,
} from "@/lib/auth";
import { assertSameOrigin, clientKey, error, json, rateLimit } from "@/lib/http";
import { newId } from "@/lib/ids";
import { ENGINE_KEYS, cleanLabel, isEmail, isPassword, normalizeEmail } from "@/lib/validate";

export const dynamic = "force-dynamic";

const DEFAULT_WATCH = ["SOL", "BTC", "ETH", "NVDA", "SPY"];

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  if (!rateLimit("signup:" + clientKey(request), 12, 15 * 60 * 1000)) {
    return error("Too many sign-up attempts. Try again later.", 429);
  }

  let body: { email?: string; password?: string; displayName?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return error("Invalid request.", 400);
  }

  const email = normalizeEmail(body.email ?? "");
  const password = body.password ?? "";
  const displayName = cleanLabel(body.displayName ?? "", 40) || email.split("@")[0] || "Operator";

  if (!isEmail(email)) return error("Enter a valid email address.", 400);
  if (!isPassword(password)) return error("Password must be 8 to 128 characters.", 400);

  const existing = await sql<{ id: string }>("select id from users where email = $1", [email]);
  if (existing[0]) return error("That email is already registered.", 409);

  const passwordHash = await hashPassword(password);
  const firstRun = (await userCount()) === 0;

  try {
    const created = await withTransaction(async (query) => {
      const owners = await query<{ n: number }>("select count(*)::int as n from users where is_owner = true");
      const isOwner = Number(owners[0]?.n ?? 0) === 0;
      const userId = newId();
      const workspaceId = newId();
      await query(
        "insert into users (id, email, display_name, password_hash, is_owner) values ($1, $2, $3, $4, $5)",
        [userId, email, displayName, passwordHash, isOwner],
      );
      await query("insert into workspaces (id, user_id, agency_name) values ($1, $2, $3)", [
        workspaceId,
        userId,
        "Jarvis Agency",
      ]);
      for (const symbol of DEFAULT_WATCH) {
        await query("insert into watchlist (id, workspace_id, symbol) values ($1, $2, $3)", [
          newId(),
          workspaceId,
          symbol,
        ]);
      }
      for (const key of ENGINE_KEYS) {
        await query("insert into engine_state (workspace_id, engine_key, armed) values ($1, $2, true)", [
          workspaceId,
          key,
        ]);
      }
      return { userId, workspaceId, isOwner };
    });

    await logActivity(
      created.workspaceId,
      "system",
      created.isOwner ? "Owner Admin workspace created." : "Workspace created.",
    );
    const token = await createSession(created.userId);
    await setSessionCookie(token);
    return json({
      ok: true,
      firstRun,
      user: {
        email,
        displayName,
        isOwner: created.isOwner,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("unique") || message.includes("duplicate")) {
      return error("That email is already registered.", 409);
    }
    return error("Could not create the account.", 500);
  }
}
