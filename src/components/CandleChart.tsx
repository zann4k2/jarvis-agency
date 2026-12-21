"use client";

import { useMemo, useState } from "react";
import { fmtPrice, generateCandles, type MarketSymbol, type Timeframe } from "@/lib/market";

export function CandleChart({ symbol, tf }: { symbol: MarketSymbol; tf: Timeframe }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const candles = useMemo(() => generateCandles(symbol, tf), [symbol, tf]);
  const chartW = 620;
  const chartH = 220;
  const padL = 10;
  const padR = 54;
  const padT = 14;
  const padB = 22;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const { minP, maxP } = useMemo(() => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const c of candles) {
      if (c.low < lo) lo = c.low;
      if (c.high > hi) hi = c.high;
    }
    const span = hi - lo || 1;
    return { minP: lo - span * 0.08, maxP: hi + span * 0.08 };
  }, [candles]);

  const yOf = (price: number) => padT + ((maxP - price) / (maxP - minP || 1)) * plotH;
  const xOf = (idx: number) => padL + ((idx + 0.5) / candles.length) * plotW;
  const makePath = (vals: (number | null)[]) => {
    let d = "";
    vals.forEach((v, i) => {
      if (v === null) return;
      d += (d ? " L " : "M ") + xOf(i).toFixed(1) + " " + yOf(v).toFixed(1);
    });
    return d;
  };
  const hovered = hoverIdx !== null ? candles[hoverIdx] : candles[candles.length - 1];

  return (
    <div>
      <div className="row mono faint" style={{ marginBottom: 6 }}>
        <span style={{ color: "#38bdf8" }}>EMA 9: {hovered?.ema9 ? fmtPrice(hovered.ema9) : "—"}</span>
        <span style={{ color: "#a78bfa" }}>EMA 21: {hovered?.ema21 ? fmtPrice(hovered.ema21) : "—"}</span>
        <span style={{ color: "#fbbf24" }}>VWAP: {hovered?.vwap ? fmtPrice(hovered.vwap) : "—"}</span>
        <span>Vol 24h: {symbol.vol24h}</span>
        <span>{fmtPrice(hovered?.close ?? symbol.price)}</span>
      </div>
      <svg
        viewBox={"0 0 " + chartW + " " + chartH}
        style={{ width: "100%", height: "auto", background: "rgba(2, 6, 23, 0.6)", borderRadius: 12, border: "1px solid var(--border)" }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {[0.2, 0.5, 0.8].map((frac) => {
          const y = padT + frac * plotH;
          const pVal = maxP - frac * (maxP - minP);
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
              <text x={chartW - padR + 5} y={y + 3} fill="#7286ab" fontSize="9" fontFamily="ui-monospace, monospace">{fmtPrice(pVal)}</text>
            </g>
          );
        })}
        {candles.map((c, i) => {
          const x = xOf(i);
          const up = c.close >= c.open;
          const col = up ? "#34d399" : "#fb7185";
          const topY = yOf(Math.max(c.open, c.close));
          const botY = yOf(Math.min(c.open, c.close));
          const bodyH = Math.max(1.5, botY - topY);
          const cw = Math.max(3, (plotW / candles.length) * 0.62);
          return (
            <g key={i} onMouseEnter={() => setHoverIdx(i)} style={{ cursor: "crosshair" }}>
              <rect x={x - cw} y={padT} width={cw * 2} height={plotH} fill="transparent" />
              <line x1={x} y1={yOf(c.high)} x2={x} y2={yOf(c.low)} stroke={col} strokeWidth="1" />
              <rect x={x - cw / 2} y={topY} width={cw} height={bodyH} fill={col} rx="1" />
              {c.marker && (
                <text x={x} y={c.marker === "BUY" ? yOf(c.low) + 12 : yOf(c.high) - 5} textAnchor="middle" fill={c.marker === "BUY" ? "#34d399" : "#fb7185"} fontSize="8" fontWeight="800">
                  {c.marker === "BUY" ? "▲B" : "▼S"}
                </text>
              )}
            </g>
          );
        })}
        <path d={makePath(candles.map((c) => c.ema9))} fill="none" stroke="#38bdf8" strokeWidth="1.4" />
        <path d={makePath(candles.map((c) => c.ema21))} fill="none" stroke="#a78bfa" strokeWidth="1.4" />
        <path d={makePath(candles.map((c) => c.vwap))} fill="none" stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="4 3" />
      </svg>
    </div>
  );
}
