"use client";

import { useEffect, useState } from "react";
import { HudButton } from "./HudButton";

export interface StealthLogItem {
  id: string;
  ts: string;
  kind: "SIGNAL" | "TICK" | "ALERT" | "SYNC";
  symbol?: string;
  side?: "LONG" | "SHORT" | "BUY" | "SELL";
  message: string;
}

export function HiddenLogger({
  entries,
  onClear,
}: {
  entries: StealthLogItem[];
  onClear: () => void;
}) {
  // Hidden by default so the main HUD stays ultra-clean
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "SIGNAL" | "TICK" | "ALERT">("ALL");

  // Hotkey: Ctrl+Shift+L or 'L' when not typing in a field
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if ((e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "l") || (!isInput && !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === "l")) {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const filtered = entries.filter((e) => filter === "ALL" || e.kind === filter);

  const exportLogs = () => {
    const payload = JSON.stringify(entries, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "jarvis-telemetry-log-" + Date.now() + ".json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      {/* Subtle stealth corner toggle button */}
      <button
        type="button"
        className={"stealth-log-btn cyber-btn mono" + (open ? " is-open" : "")}
        onClick={() => setOpen((v) => !v)}
        title="Toggle Hidden Signal & Telemetry Logger (Hotkey: L or Ctrl+Shift+L)"
        aria-label="Toggle hidden signal logger"
      >
        <span className="stealth-dot" />
        <span>LOG</span>
        <span className="stealth-count">{entries.length}</span>
      </button>

      {/* Slide-out Stealth Logger Drawer */}
      <aside className={"stealth-drawer panel cyber-corners" + (open ? " is-open" : "")} aria-hidden={!open}>
        <div className="panel-head" style={{ marginBottom: 8 }}>
          <div>
            <div className="kicker">STEALTH SIGNAL &amp; TELEMETRY LOGGER</div>
            <div className="faint mono" style={{ fontSize: 9.5 }}>
              HOTKEY: L / CTRL+SHIFT+L · {entries.length} EVENTS CAPTURED
            </div>
          </div>
          <div className="row" style={{ gap: 5 }}>
            <HudButton variant="ghost" onClick={exportLogs}>Export</HudButton>
            <HudButton variant="danger" onClick={onClear}>Clear</HudButton>
            <HudButton variant="chip" onClick={() => setOpen(false)}>Hide</HudButton>
          </div>
        </div>

        <div className="row" style={{ gap: 5, marginBottom: 8 }}>
          {(["ALL", "SIGNAL", "TICK", "ALERT"] as const).map((f) => (
            <HudButton key={f} variant="chip" active={filter === f} onClick={() => setFilter(f)}>
              {f}
            </HudButton>
          ))}
        </div>

        <div className="stealth-list mono">
          {filtered.length === 0 ? (
            <div className="faint" style={{ padding: 10 }}>No events in this filter yet.</div>
          ) : (
            filtered.map((item) => (
              <div key={item.id} className="stealth-row">
                <span className="faint">{item.ts}</span>{" "}
                <span className={"stealth-kind kind-" + item.kind.toLowerCase()}>[{item.kind}]</span>{" "}
                {item.side && (
                  <span
                    className={
                      "stealth-side " +
                      (item.side === "LONG" || item.side === "BUY" ? "is-bull" : "is-bear")
                    }
                  >
                    {item.side}
                  </span>
                )}{" "}
                {item.symbol && <b style={{ color: "var(--accent)" }}>{item.symbol}</b>}{" "}
                <span>{item.message}</span>
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
