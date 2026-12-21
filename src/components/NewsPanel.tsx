"use client";

import { useState } from "react";
import type { AssetType, NewsItem } from "@/lib/live-market";
import { KNOWN_CRYPTO } from "@/lib/live-market";
import { HudButton } from "./HudButton";

function relTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return diffSec + "s ago";
  if (diffSec < 3600) return Math.floor(diffSec / 60) + "m ago";
  if (diffSec < 86400) return Math.floor(diffSec / 3600) + "h ago";
  return Math.floor(diffSec / 86400) + "d ago";
}

export function NewsTicker({ items, paused }: { items: NewsItem[]; paused: boolean }) {
  if (items.length === 0) return null;
  const loop = [...items.slice(0, 14), ...items.slice(0, 14)];
  return (
    <div className="ticker-wrap" aria-label="Breaking market news ticker">
      <div className="ticker-label mono">LIVE INTEL</div>
      <div className="ticker-viewport">
        <div className={"ticker-track" + (paused ? " is-paused" : "")}>
          {loop.map((item, i) => (
            <a
              key={item.id + "-" + i}
              href={item.link}
              target="_blank"
              rel="noreferrer"
              className="ticker-item"
            >
              <span className={"sent-dot sent-" + item.sentiment.toLowerCase()} />
              <span className="mono" style={{ color: "var(--accent)", fontWeight: 800, fontSize: 10 }}>
                [{item.category.toUpperCase()}]
              </span>
              <span>{item.title}</span>
              <span className="faint mono" style={{ fontSize: 10 }}>· {item.source}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

export function NewsPanel({
  items,
  live,
  onSelectTicker,
}: {
  items: NewsItem[];
  live: boolean;
  onSelectTicker: (symbol: string, type: AssetType) => void;
}) {
  const [filter, setFilter] = useState<"all" | "stock" | "crypto">("all");
  const filtered = items.filter((n) => filter === "all" || n.category === filter);

  return (
    <section className="panel cyber-corners">
      <div className="panel-head">
        <div>
          <div className="kicker" style={{ color: "var(--accent-2)" }}>LIVE NEWS &amp; SENTIMENT INTEL</div>
          <div className="faint mono" style={{ fontSize: 10 }}>
            {live ? "LIVE RSS AGGREGATOR · YAHOO + COINTELEGRAPH + CNBC" : "SYNCING LIVE HEADLINES"}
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

      <div className="news-list">
        {filtered.map((item, idx) => (
          <article
            key={item.id + "-" + idx}
            className="news-card"
            style={{ animationDelay: Math.min(idx * 35, 320) + "ms" }}
          >
            <div className="row" style={{ justifyContent: "space-between", gap: 6, marginBottom: 4 }}>
              <div className="row" style={{ gap: 5 }}>
                <span className={"sent-pill mono sent-" + item.sentiment.toLowerCase()}>
                  {item.sentiment}
                </span>
                <span className="faint mono" style={{ fontSize: 10 }}>
                  {item.source} · {relTime(item.publishedAt)}
                </span>
              </div>
              <span className="asset-badge mono">{item.category.toUpperCase()}</span>
            </div>
            <a href={item.link} target="_blank" rel="noreferrer" className="news-title">
              {item.title}
            </a>
            {item.tickers.length > 0 && (
              <div className="row" style={{ gap: 5, marginTop: 6 }}>
                {item.tickers.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="ticker-pill mono"
                    onClick={() => onSelectTicker(t, KNOWN_CRYPTO.has(t) ? "crypto" : "stock")}
                  >
                    {"$" + t}
                  </button>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
