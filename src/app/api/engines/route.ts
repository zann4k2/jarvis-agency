import { getSessionUser, logActivity } from "@/lib/auth";
import { sql } from "@/lib/db";
import { assertSameOrigin, error, json } from "@/lib/http";
import { isEngineKey } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  const user = await getSessionUser();
  if (!user) return error("Sign in required.", 401);

  let body: { key?: string; armed?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return error("Invalid request.", 400);
  }
  const key = body.key ?? "";
  if (!isEngineKey(key) || typeof body.armed !== "boolean") {
    return error("Engine key and armed flag required.", 400);
  }

  await sql(
    `insert into engine_state (workspace_id, engine_key, armed, updated_at)
     values ($1, $2, $3, now())
     on conflict (workspace_id, engine_key)
     do update set armed = excluded.armed, updated_at = now()`,
    [user.workspaceId, key, body.armed],
  );
  await logActivity(
    user.workspaceId,
    "engine",
    (body.armed ? "Re-armed " : "Kill switch engaged for ") + key,
  );
  return json({ key, armed: body.armed });
}
