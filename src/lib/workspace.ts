import { sql } from "./db";
import { ENGINE_KEYS, type ThemeId } from "./validate";

export type WorkspaceRecord = {
  id: string;
  agencyName: string;
  theme: ThemeId;
  riskSizeUsd: number;
  stopLossPct: number;
  takeProfitPct: number;
  notes: string;
  updatedAt: string;
};

export type WalletRecord = {
  id: string;
  chain: string;
  address: string;
  label: string;
  createdAt: string;
};

export type WatchRecord = {
  id: string;
  symbol: string;
};

export type EngineRecord = {
  key: string;
  armed: boolean;
};

type WorkspaceRow = {
  id: string;
  agency_name: string;
  theme: string;
  risk_size_usd: string | number;
  stop_loss_pct: string | number;
  take_profit_pct: string | number;
  notes: string;
  updated_at: string | Date;
};

function iso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

export async function loadWorkspace(workspaceId: string): Promise<{
  workspace: WorkspaceRecord;
  wallets: WalletRecord[];
  watchlist: WatchRecord[];
  engines: EngineRecord[];
} | null> {
  const rows = await sql<WorkspaceRow>(
    `select id, agency_name, theme, risk_size_usd, stop_loss_pct, take_profit_pct, notes, updated_at
     from workspaces where id = $1`,
    [workspaceId],
  );
  const row = rows[0];
  if (!row) return null;

  const wallets = await sql<{
    id: string;
    chain: string;
    address: string;
    label: string;
    created_at: string | Date;
  }>("select id, chain, address, label, created_at from wallets where workspace_id = $1 order by created_at asc", [
    workspaceId,
  ]);

  const watchlist = await sql<{ id: string; symbol: string }>(
    "select id, symbol from watchlist where workspace_id = $1 order by created_at asc",
    [workspaceId],
  );

  const engines = await sql<{ engine_key: string; armed: boolean }>(
    "select engine_key, armed from engine_state where workspace_id = $1",
    [workspaceId],
  );
  const engineMap = new Map(engines.map((e) => [e.engine_key, Boolean(e.armed)]));

  return {
    workspace: {
      id: row.id,
      agencyName: row.agency_name,
      theme: row.theme as ThemeId,
      riskSizeUsd: Number(row.risk_size_usd),
      stopLossPct: Number(row.stop_loss_pct),
      takeProfitPct: Number(row.take_profit_pct),
      notes: row.notes,
      updatedAt: iso(row.updated_at),
    },
    wallets: wallets.map((w) => ({
      id: w.id,
      chain: w.chain,
      address: w.address,
      label: w.label,
      createdAt: iso(w.created_at),
    })),
    watchlist,
    engines: ENGINE_KEYS.map((key) => ({ key, armed: engineMap.get(key) ?? true })),
  };
}
