import { getSessionUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { error, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return error("Sign in required.", 401);
  if (!user.isOwner) return error("Owner Admin access required.", 403);

  const workspaces = await sql<{
    id: string;
    agency_name: string;
    theme: string;
    created_at: string | Date;
    updated_at: string | Date;
    display_name: string;
  }>(
    `select w.id, w.agency_name, w.theme, w.created_at, w.updated_at, u.display_name
     from workspaces w
     join users u on u.id = w.user_id
     order by w.created_at asc`,
  );

  const result = [];
  for (const workspace of workspaces) {
    const wallets = await sql<{ chain: string; address: string; label: string }>(
      "select chain, address, label from wallets where workspace_id = $1 order by created_at asc",
      [workspace.id],
    );
    const watchlist = await sql<{ symbol: string }>(
      "select symbol from watchlist where workspace_id = $1 order by created_at asc",
      [workspace.id],
    );
    const activity = await sql<{ kind: string; summary: string; created_at: string | Date }>(
      "select kind, summary, created_at from activity where workspace_id = $1 order by created_at desc limit 8",
      [workspace.id],
    );
    const counts = await sql<{ n: number }>(
      "select count(*)::int as n from activity where workspace_id = $1",
      [workspace.id],
    );
    result.push({
      id: workspace.id,
      agencyName: workspace.agency_name,
      theme: workspace.theme,
      operator: workspace.display_name,
      createdAt: workspace.created_at,
      updatedAt: workspace.updated_at,
      wallets,
      watchlist: watchlist.map((w) => w.symbol),
      activityCount: Number(counts[0]?.n ?? 0),
      recentActivity: activity,
    });
  }

  return json({ workspaces: result });
}
