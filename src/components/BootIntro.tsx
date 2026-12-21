"use client";

import { useEffect, useState } from "react";

const BOOT_LINES = [
  { bot: "ARCHITECT", color: "#38bdf8", msg: "NEURAL HUD CORE ONLINE · 1ms SYNC LOCKED" },
  { bot: "MARKET-FEED", color: "#34d399", msg: "1m / 15m / 30m LIVE CANDLE STREAM SYNCED" },
  { bot: "PREMARKET-SCAN", color: "#fbbf24", msg: "22-TICKER GAP & VOLATILITY SCANNER ARMED" },
  { bot: "NEWS-INTEL", color: "#c084fc", msg: "LIVE STOCK & CRYPTO RSS SENTIMENT ACTIVE" },
];

export function BootIntro({ agencyName = "JARVIS AGENCY", onDone }: { agencyName?: string; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(6);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => { setStep(1); setProgress(32); }, 240);
    const t2 = window.setTimeout(() => { setStep(2); setProgress(58); }, 560);
    const t3 = window.setTimeout(() => { setStep(3); setProgress(84); }, 900);
    const t4 = window.setTimeout(() => { setStep(4); setProgress(100); }, 1220);
    const t5 = window.setTimeout(() => setExiting(true), 1560);
    const t6 = window.setTimeout(() => onDone(), 1960);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      window.clearTimeout(t5);
      window.clearTimeout(t6);
    };
  }, [onDone]);

  const skip = () => {
    setExiting(true);
    window.setTimeout(onDone, 220);
  };

  return (
    <div
      className={"boot-overlay" + (exiting ? " is-exiting" : "")}
      onClick={skip}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " " || e.key === "Escape") skip(); }}
      aria-label="Skip opening animation"
    >
      <div className="boot-grid-bg" aria-hidden />
      <div className="boot-scanline" aria-hidden />

      <div className="boot-core">
        <div className="boot-reticle" aria-hidden>
          <svg viewBox="0 0 180 180" width="156" height="156">
            <circle cx="90" cy="90" r="80" fill="none" stroke="rgba(56,189,248,0.18)" strokeWidth="1" strokeDasharray="6 6" className="boot-spin-slow" />
            <circle cx="90" cy="90" r="64" fill="none" stroke="var(--accent, #38bdf8)" strokeWidth="1.8" strokeDasharray="52 24 14 24" className="boot-spin-fast" />
            <circle cx="90" cy="90" r="46" fill="none" stroke="var(--accent-2, #a78bfa)" strokeWidth="1.4" strokeDasharray="28 18" className="boot-spin-rev" />
            <polygon points="90,26 96,36 84,36" fill="var(--accent, #38bdf8)" />
            <polygon points="90,154 96,144 84,144" fill="var(--accent, #38bdf8)" />
            <polygon points="26,90 36,84 36,96" fill="var(--accent-2, #a78bfa)" />
            <polygon points="154,90 144,84 144,96" fill="var(--accent-2, #a78bfa)" />
            <circle cx="90" cy="90" r="24" fill="rgba(56,189,248,0.12)" stroke="var(--accent, #38bdf8)" strokeWidth="1.5" />
          </svg>
          <div className="boot-emblem mono">{agencyName.slice(0, 1).toUpperCase()}</div>
        </div>

        <div className="boot-title glitch-text mono" data-text={agencyName.toUpperCase()}>
          {agencyName.toUpperCase()}
        </div>
        <div className="boot-sub mono">
          QUANTUM MARKET COMMAND // INITIALIZING TELEMETRY
        </div>

        <div className="boot-progress-track">
          <div className="boot-progress-fill" style={{ width: progress + "%" }} />
        </div>
        <div className="boot-progress-meta mono">
          <span>SYS.BOOT.0x{progress.toString(16).toUpperCase().padStart(2, "0")}</span>
          <span>{progress}%</span>
        </div>

        <div className="boot-logs mono">
          {BOOT_LINES.map((line, i) => (
            <div key={line.bot} className={"boot-log-line" + (step > i ? " visible" : "")}>
              <span style={{ color: line.color, fontWeight: 800 }}>[{line.bot}]</span>{" "}
              <span>{line.msg}</span>
            </div>
          ))}
        </div>

        <div className="boot-skip mono">TAP OR CLICK ANYWHERE TO SKIP</div>
      </div>
    </div>
  );
}
