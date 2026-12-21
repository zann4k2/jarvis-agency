import { getSessionUser, logActivity } from "@/lib/auth";
import { sql } from "@/lib/db";
import { assertSameOrigin, error, json } from "@/lib/http";
import { newId } from "@/lib/ids";
import { isSymbol, normalizeSymbol } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return error("Sign in required.", 401);
  const watchlist = await sql(
    "select id, symbol from watchlist where workspace_id = $1 order by created_at asc",
    [user.workspaceId],
  );
  return json({ watchlist });
}

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  const user = await getSessionUser();
  if (!user) return error("Sign in required.", 401);

  let body: { symbol?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return error("Invalid request.", 400);
  }
  const symbol = normalizeSymbol(body.symbol ?? "");
  if (!isSymbol(symbol)) return error("Enter a ticker symbol.", 400);

  const count = await sql<{ n: number }>(
    "select count(*)::int as n from watchlist where workspace_id = $1",
    [user.workspaceId],
  );
  if (Number(count[0]?.n ?? 0) >= 40) return error("Watchlist limit reached.", 400);

  try {
    const id = newId();
    await sql("insert into watchlist (id, workspace_id, symbol) values ($1, $2, $3)", [
      id,
      user.workspaceId,
      symbol,
    ]);
    await logActivity(user.workspaceId, "watchlist", "Watching " + symbol);
    return json({ item: { id, symbol } }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("unique") || message.includes("duplicate")) {
      return error("That symbol is already on the watchlist.", 409);
    }
    return error("Could not update the watchlist.", 500);
  }
}

export async function DELETE(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  const user = await getSessionUser();
  if (!user) return error("Sign in required.", 401);
  const url = new URL(request.url);
  const id = url.searchParams.get("id") ?? "";
  if (!id) return error("Watchlist id required.", 400);
  const rows = await sql<{ id: string; symbol: string }>(
    "delete from watchlist where id = $1 and workspace_id = $2 returning id, symbol",
    [id, user.workspaceId],
  );
  if (!rows[0]) return error("Symbol not found.", 404);
  await logActivity(user.workspaceId, "watchlist", "Removed " + rows[0].symbol);
  return json({ ok: true });
}
