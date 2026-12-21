"use client";

import { useEffect, useRef } from "react";

export interface SwarmLogEntry {
  id: string;
  ts: string;
  bot: "ARCHITECT" | "MARKET-FEED" | "PREMARKET-SCAN" | "NEWS-INTEL";
  level: "info" | "bull" | "bear" | "alert";
  text: string;
  hex: string;
}

const BOT_COLORS: Record<SwarmLogEntry["bot"], string> = {
  ARCHITECT: "#38bdf8",
  "MARKET-FEED": "#34d399",
  "PREMARKET-SCAN": "#fbbf24",
  "NEWS-INTEL": "#c084fc",
};

export function SwarmTerminal({
  logs,
  tickCount,
  msClock,
  wsConnected,
  activeSymbol,
  paused,
}: {
  logs: SwarmLogEntry[];
  tickCount: number;
  msClock: string;
  wsConnected: boolean;
  activeSymbol: string;
  paused: boolean;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = 0;
  }, [logs.length]);

  return (
    <section className="panel cyber-corners swarm-panel">
      <div className="panel-head">
        <div>
          <div className="kicker glitch-text" data-text="JARVIS BOT SWARM // LIVE TELEMETRY">
            JARVIS BOT SWARM // LIVE TELEMETRY
          </div>
          <div className="faint mono" style={{ fontSize: 10 }}>
            4 AUTONOMOUS MARKET BOTS · LEGAL TELEMETRY STREAM · {activeSymbol} LOCK
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className="live-pill is-live mono">
            <span className="dot" />
            1ms SYNC · #{tickCount.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Bot Team Status Strip + Orbital Radar */}
      <div className="swarm-top">
        <div className="radar-box" aria-hidden>
          <svg viewBox="0 0 88 88" width="76" height="76">
            <circle cx="44" cy="44" r="38" fill="none" stroke="rgba(56,189,248,0.22)" strokeWidth="1" />
            <circle cx="44" cy="44" r="25" fill="none" stroke="rgba(56,189,248,0.18)" strokeWidth="1" />
            <circle cx="44" cy="44" r="12" fill="none" stroke="rgba(56,189,248,0.28)" strokeWidth="1" />
            <line x1="44" y1="6" x2="44" y2="82" stroke="rgba(56,189,248,0.15)" strokeWidth="1" />
            <line x1="6" y1="44" x2="82" y2="44" stroke="rgba(56,189,248,0.15)" strokeWidth="1" />
            <g className={paused ? "" : "radar-sweep"} style={{ transformOrigin: "44px 44px" }}>
              <path d="M44,44 L44,6 A38,38 0 0,1 76,25 Z" fill="url(#radarGrad)" />
              <line x1="44" y1="44" x2="44" y2="6" stroke="var(--accent)" strokeWidth="1.6" />
            </g>
            <circle cx="58" cy="30" r="2.4" fill="#34d399" className="blip" />
            <circle cx="29" cy="54" r="2.2" fill="#fbbf24" className="blip" />
            <circle cx="62" cy="58" r="2" fill="#c084fc" className="blip" />
            <defs>
              <linearGradient id="radarGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.45" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div className="bot-grid">
          {(["ARCHITECT", "MARKET-FEED", "PREMARKET-SCAN", "NEWS-INTEL"] as const).map((b) => (
            <div key={b} className="bot-node">
              <div className="row" style={{ gap: 6, justifyContent: "space-between" }}>
                <span className="mono" style={{ fontSize: 10.5, fontWeight: 800, color: BOT_COLORS[b] }}>
                  [{b}]
                </span>
                <span className="led" style={{ background: BOT_COLORS[b], boxShadow: `0 0 8px ${BOT_COLORS[b]}` }} />
              </div>
              <div className="faint mono" style={{ fontSize: 9.5, marginTop: 2 }}>
                {b === "ARCHITECT"
                  ? `HUD 1ms · ${msClock}`
                  : b === "MARKET-FEED"
                    ? wsConnected
                      ? "WS+REST STREAM"
                      : "REST LIVE SYNC"
                    : b === "PREMARKET-SCAN"
                      ? "22 SYMBOLS ARMED"
                      : "RSS SENTIMENT ON"}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Scrolling Hacker-Style Telemetry Log */}
      <div ref={listRef} className="swarm-log mono">
        {logs.map((entry) => (
          <div key={entry.id} className={"swarm-line level-" + entry.level}>
            <span className="faint">{entry.ts}</span>{" "}
            <span style={{ color: BOT_COLORS[entry.bot], fontWeight: 800 }}>[{entry.bot}]</span>{" "}
            <span className="swarm-hex">{entry.hex}</span>{" "}
            <span className="swarm-msg">{entry.text}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
