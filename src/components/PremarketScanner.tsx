"use client";

import { useEffect, useRef, useState } from "react";
import type { AssetType, PremarketItem } from "@/lib/live-market";
import { fmtLivePrice } from "./CandleChart";
import { HudButton } from "./HudButton";

export function PremarketScanner({
  items,
  activeSymbol,
  onSelect,
  updatedAt,
}: {
  items: PremarketItem[];
  activeSymbol: string;
  onSelect: (symbol: string, type: AssetType) => void;
  updatedAt: string;
}) {
  const [filter, setFilter] = useState<"all" | "stock" | "crypto">("all");
  const prevPrices = useRef<Map<string, number>>(new Map());
  const [flashes, setFlashes] = useState<Record<string, "up" | "down">>({});

  useEffect(() => {
    const nextFlash: Record<string, "up" | "down"> = {};
    for (const item of items) {
      const prev = prevPrices.current.get(item.symbol);
      if (prev !== undefined && prev !== item.price) {
        nextFlash[item.symbol] = item.price > prev ? "up" : "down";
      }
      prevPrices.current.set(item.symbol, item.price);
    }
    if (Object.keys(nextFlash).length > 0) {
      setFlashes(nextFlash);
      const id = window.setTimeout(() => setFlashes({}), 650);
      return () => window.clearTimeout(id);
    }
  }, [items]);

  const filtered = items.filter((i) => filter === "all" || i.type === filter);

  return (
    <section className="panel cyber-corners">
      <div className="panel-head">
        <div>
          <div className="kicker" style={{ color: "var(--gold)" }}>PREMARKET &amp; INTRADAY SCANNER</div>
          <div className="faint mono" style={{ fontSize: 10 }}>
            TAP ANY MOVER TO LOCK 1m/15m/30m CHART · {updatedAt ? new Date(updatedAt).toLocaleTimeString("en-US", { hour12: false }) : "SYNCING"}
          </div>
        </div>
        <div className="row" style={{ gap: 5 }}>
          {(["all", "stock", "crypto"] as const).map((f) => (
            <HudButton key={f} variant="chip" active={filter === f} onClick={() => setFilter(f)}>
              {f === "all" ? "ALL" : f === "stock" ? "STOCKS" : "CRYPTO"}
            </HudButton>
          ))}
        </div>
      </div>

      <div className="scanner-list">
        {filtered.length === 0 ? (
          <div className="inner muted mono">Scanning live equities &amp; crypto pairs…</div>
        ) : (
          filtered.map((item) => {
            const flash = flashes[item.symbol];
            const isSelected = item.symbol === activeSymbol;
            const pos = item.changePct >= 0;
            const momPct = Math.min(100, Math.max(8, Math.round((item.momentumScore + 100) / 2)));
            return (
              <button
                key={item.symbol}
                type="button"
                onClick={() => onSelect(item.symbol, item.type)}
                className={
                  "scanner-row" +
                  (isSelected ? " is-active" : "") +
                  (flash === "up" ? " flash-up" : flash === "down" ? " flash-down" : "")
                }
              >
                <div className="scanner-main">
                  <div className="row" style={{ gap: 6 }}>
                    <strong className="mono" style={{ fontSize: 13 }}>{item.symbol}</strong>
                    <span className="asset-badge mono">{item.type === "crypto" ? "24/7" : "EQ"}</span>
                    <span className="faint" style={{ fontSize: 11 }}>{item.name}</span>
                  </div>
                  <div className="row" style={{ gap: 6, marginTop: 4 }}>
                    {item.signalTags.map((tag) => (
                      <span
                        key={tag}
                        className={
                          "scan-tag mono " +
                          (tag.includes("UP") || tag.includes("BREAKOUT") || tag.includes("BULL")
                            ? "tag-bull"
                            : tag.includes("DOWN") || tag.includes("BEAR")
                              ? "tag-bear"
                              : "tag-warn")
                        }
                      >
                        {tag}
                      </span>
                    ))}
                    <span className="faint mono" style={{ fontSize: 10 }}>RVOL {item.relVolume}x</span>
                  </div>
                </div>

                <div className="scanner-right mono">
                  <strong style={{ fontSize: 13 }}>{fmtLivePrice(item.price)}</strong>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: pos ? "var(--pos)" : "var(--red)" }}>
                    {pos ? "+" : ""}{item.changePct.toFixed(2)}%
                  </div>
                  {item.preMarketChangePercent != null && (
                    <div className="faint" style={{ fontSize: 9.5 }}>
                      PM {item.preMarketChangePercent >= 0 ? "+" : ""}{item.preMarketChangePercent.toFixed(2)}%
                    </div>
                  )}
                  <div className="mom-track">
                    <div
                      className="mom-bar"
                      style={{
                        width: momPct + "%",
                        background: item.momentumScore >= 0 ? "var(--pos)" : "var(--red)",
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
