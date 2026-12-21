"use client";

import { DESK_AGENTS, type DeskAgent } from "@/lib/market";

export function DeskWheel({
  selectedId,
  symbol,
  verdict,
  paused,
  onSelect,
}: {
  selectedId: string;
  symbol: string;
  verdict: string;
  paused: boolean;
  onSelect: (id: string) => void;
}) {
  const verdictColor = verdict === "BUY" ? "#34d399" : verdict === "SELL" ? "#fb7185" : "#fbbf24";
  const active = DESK_AGENTS.find((a) => a.id === selectedId) ?? DESK_AGENTS[0];

  return (
    <div>
      <svg viewBox="0 0 360 270" style={{ width: "100%", maxWidth: 380, height: "auto", display: "block", margin: "0 auto" }}>
        <defs>
          <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(167, 139, 250, 0.35)" />
            <stop offset="100%" stopColor="rgba(167, 139, 250, 0)" />
          </radialGradient>
        </defs>
        <circle cx="180" cy="135" r="108" fill="none" stroke="rgba(167,139,250,0.22)" strokeDasharray="4 4" />
        <circle cx="180" cy="135" r="74" fill="none" stroke="rgba(56,189,248,0.18)" />
        <circle cx="180" cy="135" r="56" fill="url(#coreGlow)" />
        <g className={"desk-orbit" + (paused ? " paused" : "")}>
          {DESK_AGENTS.map((ag, idx) => {
            const angle = (idx / DESK_AGENTS.length) * Math.PI * 2 - Math.PI / 2;
            const nx = 180 + Math.cos(angle) * 106;
            const ny = 135 + Math.sin(angle) * 106;
            const isSel = ag.id === active.id;
            return (
              <g key={ag.id} onClick={() => onSelect(ag.id)} style={{ cursor: "pointer" }}>
                <line x1="180" y1="135" x2={nx} y2={ny} stroke={isSel ? ag.color : "rgba(148, 163, 184, 0.22)"} strokeWidth={isSel ? 2 : 1} />
                <circle cx={nx} cy={ny} r={isSel ? 21 : 17} fill={isSel ? "rgba(14, 23, 52, 0.98)" : "rgba(10, 17, 40, 0.92)"} stroke={ag.color} strokeWidth={isSel ? 2.4 : 1.3} />
                <text x={nx} y={ny - 1} textAnchor="middle" fill={ag.color} fontSize="11" fontWeight="700">{ag.glyph}</text>
                <text x={nx} y={ny + 11} textAnchor="middle" fill="#e9eefc" fontSize="7.5" fontWeight="700" fontFamily="ui-monospace, monospace">{ag.short}</text>
              </g>
            );
          })}
        </g>
        <circle cx="180" cy="135" r="40" fill="#090d24" stroke={verdictColor} strokeWidth="2.5" />
        <text x="180" y="128" textAnchor="middle" fill="#a3b3d1" fontSize="9" fontFamily="ui-monospace, monospace">{symbol}</text>
        <text x="180" y="145" textAnchor="middle" fill={verdictColor} fontSize="15" fontWeight="900">{verdict}</text>
      </svg>
      <AgentCard agent={active} />
    </div>
  );
}

function AgentCard({ agent }: { agent: DeskAgent }) {
  return (
    <div className="inner" style={{ marginTop: 8, borderColor: agent.color + "55" }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong style={{ color: agent.color }}>{agent.glyph} {agent.name}</strong>
        <span className="mono faint">{agent.status}</span>
      </div>
      <div className="muted" style={{ marginTop: 4, lineHeight: 1.45 }}>{agent.detail}</div>
    </div>
  );
}
