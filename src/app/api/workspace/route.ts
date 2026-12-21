import { getSessionUser, logActivity } from "@/lib/auth";
import { sql } from "@/lib/db";
import { assertSameOrigin, error, json } from "@/lib/http";
import { cleanAgencyName, clampNumber, isTheme } from "@/lib/validate";
import { loadWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return error("Sign in required.", 401);
  const data = await loadWorkspace(user.workspaceId);
  if (!data) return error("Workspace missing.", 404);
  return json(data);
}

export async function PATCH(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  const user = await getSessionUser();
  if (!user) return error("Sign in required.", 401);

  let body: {
    agencyName?: string;
    theme?: string;
    riskSizeUsd?: number;
    stopLossPct?: number;
    takeProfitPct?: number;
    notes?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return error("Invalid request.", 400);
  }

  const current = await loadWorkspace(user.workspaceId);
  if (!current) return error("Workspace missing.", 404);

  const agencyName =
    body.agencyName !== undefined ? cleanAgencyName(body.agencyName) : current.workspace.agencyName;
  const theme = body.theme !== undefined ? body.theme : current.workspace.theme;
  if (!isTheme(theme)) return error("Unknown theme.", 400);
  const riskSizeUsd =
    body.riskSizeUsd !== undefined
      ? clampNumber(body.riskSizeUsd, 1, 100000, current.workspace.riskSizeUsd)
      : current.workspace.riskSizeUsd;
  const stopLossPct =
    body.stopLossPct !== undefined
      ? clampNumber(body.stopLossPct, 1, 90, current.workspace.stopLossPct)
      : current.workspace.stopLossPct;
  const takeProfitPct =
    body.takeProfitPct !== undefined
      ? clampNumber(body.takeProfitPct, 1, 500, current.workspace.takeProfitPct)
      : current.workspace.takeProfitPct;
  const notes =
    body.notes !== undefined ? String(body.notes).slice(0, 2000) : current.workspace.notes;

  await sql(
    `update workspaces
     set agency_name = $1, theme = $2, risk_size_usd = $3, stop_loss_pct = $4,
         take_profit_pct = $5, notes = $6, updated_at = now()
     where id = $7 and user_id = $8`,
    [agencyName, theme, riskSizeUsd, stopLossPct, takeProfitPct, notes, user.workspaceId, user.id],
  );

  if (agencyName !== current.workspace.agencyName) {
    await logActivity(user.workspaceId, "settings", "Agency renamed to " + agencyName);
  } else if (theme !== current.workspace.theme) {
    await logActivity(user.workspaceId, "settings", "Theme set to " + theme);
  } else {
    await logActivity(user.workspaceId, "settings", "Workspace settings updated.");
  }

  const data = await loadWorkspace(user.workspaceId);
  return json(data);
}
