"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { shortAddr } from "@/lib/market";

type AdminWorkspace = {
  id: string;
  agencyName: string;
  theme: string;
  operator: string;
  wallets: { chain: string; address: string; label: string }[];
  watchlist: string[];
  activityCount: number;
  recentActivity: { kind: string; summary: string; created_at: string }[];
};

export function AdminConsole() {
  const [rows, setRows] = useState<AdminWorkspace[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ workspaces: AdminWorkspace[] }>("/api/admin/workspaces")
      .then((data) => setRows(data.workspaces))
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) return <section className="panel"><div className="banner">{error}</div></section>;

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <div className="kicker">OWNER ADMIN CONSOLE</div>
          <div className="muted">Workspace summaries only. Regular users never see this tab or each other.</div>
        </div>
        <span className="chip active">{rows.length} workspaces</span>
      </div>
      <div className="stack">
        {rows.map((row) => (
          <article key={row.id} className="inner">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>{row.agencyName}</strong>
              <span className="faint">{row.operator} · {row.theme}</span>
            </div>
            <div className="muted" style={{ marginTop: 6 }}>
              Watchlist: {row.watchlist.join(", ") || "none"}
            </div>
            <div className="muted" style={{ marginTop: 4 }}>
              Public wallets: {row.wallets.length === 0 ? "none" : row.wallets.map((w) => w.label + " " + w.chain + " " + shortAddr(w.address)).join(" · ")}
            </div>
            <div className="faint" style={{ marginTop: 6 }}>
              Activity {row.activityCount} · {row.recentActivity[0]?.summary ?? "No recent events"}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
