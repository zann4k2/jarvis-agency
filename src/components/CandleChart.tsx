"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Candle, CandleInterval, TechnicalIntel } from "@/lib/live-market";
import { HudButton } from "./HudButton";

export function fmtLivePrice(price: number): string {
  if (!Number.isFinite(price)) return "$0.00";
  if (price >= 1000) return "$" + price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 1) return "$" + price.toFixed(2);
  if (price >= 0.01) return "$" + price.toFixed(4);
  return "$" + price.toFixed(6);
}

function fmtVol(v: number): string {
  if (v >= 1_000_000_000) return (v / 1_000_000_000).toFixed(2) + "B";
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(2) + "M";
  if (v >= 1_000) return (v / 1_000).toFixed(1) + "K";
  return v.toFixed(1);
}

function fmtTime(unixSec: number, interval: CandleInterval): string {
  const d = new Date(unixSec * 1000);
  if (interval === "1m") {
    return d.toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit" });
  }
  return (
    d.toLocaleDateString("en-US", { month: "numeric", day: "numeric" }) +
    " " +
    d.toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit" })
  );
}

interface Props {
  symbol: string;
  interval: CandleInterval;
  candles: Candle[];
  intel: TechnicalIntel;
  live: boolean;
  wsConnected: boolean;
  source: string;
  tickPulse: number; // increments on every new tick to animate flash
  accent: string;
  accent2: string;
}

export function CandleChart({
  symbol,
  interval,
  candles,
  intel,
  live,
  wsConnected,
  source,
  tickPulse,
  accent,
  accent2,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [showEma, setShowEma] = useState(true);
  const [showVwap, setShowVwap] = useState(true);
  const [showSr, setShowSr] = useState(true);
  const [size, setSize] = useState({ w: 680, h: 310 });
  const flashRef = useRef(0);

  useEffect(() => {
    flashRef.current = 1;
  }, [tickPulse]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const w = Math.max(280, Math.floor(rect.width));
      const h = w < 480 ? 255 : 320;
      setSize({ w, h });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const visible = useMemo(() => candles.slice(-64), [candles]);
  const offset = Math.max(0, candles.length - visible.length);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size.w * dpr;
    canvas.height = size.h * dpr;
    canvas.style.width = size.w + "px";
    canvas.style.height = size.h + "px";

    const render = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size.w, size.h);

      const padL = 8;
      const padR = size.w < 440 ? 58 : 70;
      const padT = 16;
      const padB = 24;
      const plotW = size.w - padL - padR;
      const plotH = size.h - padT - padB;
      const volH = Math.floor(plotH * 0.22);
      const priceH = plotH - volH - 8;

      // Background subtle cyber grid
      ctx.strokeStyle = "rgba(148, 163, 184, 0.09)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const y = padT + (priceH * i) / 4;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();
      }

      if (visible.length === 0) {
        ctx.fillStyle = "rgba(148, 163, 184, 0.7)";
        ctx.font = "12px ui-monospace, monospace";
        ctx.fillText("SYNCHRONIZING LIVE CANDLE STREAM...", padL + 16, padT + 40);
        return;
      }

      let lo = Infinity;
      let hi = -Infinity;
      let maxVol = 1;
      for (let i = 0; i < visible.length; i++) {
        const c = visible[i];
        if (c.low < lo) lo = c.low;
        if (c.high > hi) hi = c.high;
        if (c.volume > maxVol) maxVol = c.volume;
      }
      const pad = (hi - lo) * 0.09 || hi * 0.004 || 1;
      const minP = lo - pad;
      const maxP = hi + pad;
      const yOf = (p: number) => padT + ((maxP - p) / Math.max(1e-9, maxP - minP)) * priceH;
      const step = plotW / visible.length;
      const bodyW = Math.max(2.5, Math.min(11, step * 0.64));

      // Price axis labels
      ctx.fillStyle = "rgba(148, 163, 184, 0.75)";
      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      for (let i = 0; i <= 4; i++) {
        const p = maxP - ((maxP - minP) * i) / 4;
        const y = padT + (priceH * i) / 4;
        ctx.fillText(fmtLivePrice(p), padL + plotW + 5, y + 3);
      }

      // Support & Resistance dashed lines
      if (showSr && intel.support > 0 && intel.resistance > 0) {
        const drawSr = (val: number, color: string, label: string) => {
          const y = yOf(val);
          if (y < padT || y > padT + priceH) return;
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + plotW, y);
          ctx.stroke();
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.85;
          ctx.font = "9px ui-monospace, monospace";
          ctx.fillText(label, padL + 4, y - 3);
          ctx.restore();
        };
        drawSr(intel.resistance, "#fb7185", "RES " + fmtLivePrice(intel.resistance));
        drawSr(intel.support, "#34d399", "SUP " + fmtLivePrice(intel.support));
      }

      // Volume histogram
      const volBaseY = padT + plotH;
      for (let i = 0; i < visible.length; i++) {
        const c = visible[i];
        const x = padL + i * step + step / 2;
        const h = Math.max(1.5, (c.volume / maxVol) * volH);
        const up = c.close >= c.open;
        ctx.fillStyle = up ? "rgba(52, 211, 153, 0.28)" : "rgba(251, 113, 133, 0.28)";
        ctx.fillRect(x - bodyW / 2, volBaseY - h, bodyW, h);
      }

      // Candlesticks
      for (let i = 0; i < visible.length; i++) {
        const c = visible[i];
        const x = padL + i * step + step / 2;
        const up = c.close >= c.open;
        const col = up ? "#34d399" : "#fb7185";
        const yH = yOf(c.high);
        const yL = yOf(c.low);
        const yO = yOf(c.open);
        const yC = yOf(c.close);
        const top = Math.min(yO, yC);
        const bh = Math.max(1.5, Math.abs(yO - yC));

        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, yH);
        ctx.lineTo(x, yL);
        ctx.stroke();

        ctx.fillStyle = col;
        if (i === visible.length - 1 && flashRef.current > 0.05) {
          ctx.save();
          ctx.shadowColor = col;
          ctx.shadowBlur = 14 * flashRef.current;
          ctx.fillRect(x - bodyW / 2, top, bodyW, bh);
          ctx.restore();
        } else {
          ctx.fillRect(x - bodyW / 2, top, bodyW, bh);
        }
      }

      // Indicator line helper
      const drawLine = (series: number[], color: string, width = 1.6) => {
        if (series.length < candles.length) return;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.shadowColor = color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < visible.length; i++) {
          const val = series[offset + i];
          if (!Number.isFinite(val)) continue;
          const x = padL + i * step + step / 2;
          const y = yOf(val);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
        ctx.restore();
      };

      if (showEma) {
        drawLine(intel.ema9, accent, 1.5);
        drawLine(intel.ema21, accent2, 1.4);
      }
      if (showVwap) {
        drawLine(intel.vwap, "#fbbf24", 1.35);
      }

      // Live pulsing current-price horizontal line + pill
      const last = visible[visible.length - 1];
      const lastY = yOf(last.close);
      const lastUp = last.close >= last.open;
      const lastCol = lastUp ? "#34d399" : "#fb7185";
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = lastCol;
      ctx.globalAlpha = 0.78 + flashRef.current * 0.22;
      ctx.beginPath();
      ctx.moveTo(padL, lastY);
      ctx.lineTo(padL + plotW, lastY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Price badge on right axis
      ctx.fillStyle = lastCol;
      ctx.fillRect(padL + plotW + 2, lastY - 9, padR - 4, 18);
      ctx.fillStyle = "#021018";
      ctx.font = "bold 10px ui-monospace, monospace";
      ctx.fillText(fmtLivePrice(last.close), padL + plotW + 5, lastY + 3.5);
      ctx.restore();

      // Time axis labels
      ctx.fillStyle = "rgba(148, 163, 184, 0.7)";
      ctx.font = "9.5px ui-monospace, monospace";
      const labelCount = size.w < 440 ? 4 : 6;
      for (let k = 0; k < labelCount; k++) {
        const idx = Math.min(visible.length - 1, Math.floor((k * (visible.length - 1)) / (labelCount - 1)));
        const x = padL + idx * step + step / 2;
        ctx.fillText(fmtTime(visible[idx].time, interval), Math.max(padL, x - 18), size.h - 6);
      }

      // Crosshair on hover/touch
      if (hoverIdx !== null && visible[hoverIdx]) {
        const x = padL + hoverIdx * step + step / 2;
        const c = visible[hoverIdx];
        const y = yOf(c.close);
        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();
        ctx.restore();
      }

      if (flashRef.current > 0.02) {
        flashRef.current *= 0.88;
        raf = requestAnimationFrame(render);
      }
    };

    render();
    return () => cancelAnimationFrame(raf);
  }, [visible, candles.length, offset, intel, size, hoverIdx, showEma, showVwap, showSr, accent, accent2, interval, tickPulse]);

  const handlePointer = (clientX: number) => {
    const el = canvasRef.current;
    if (!el || visible.length === 0) return;
    const rect = el.getBoundingClientRect();
    const padL = 8;
    const padR = size.w < 440 ? 58 : 70;
    const plotW = size.w - padL - padR;
    const x = clientX - rect.left - padL;
    const idx = Math.max(0, Math.min(visible.length - 1, Math.floor((x / plotW) * visible.length)));
    setHoverIdx(idx);
  };

  const active = hoverIdx !== null && visible[hoverIdx] ? visible[hoverIdx] : visible[visible.length - 1];
  const biasColor =
    intel.trendBias === "BULLISH" ? "var(--pos)" : intel.trendBias === "BEARISH" ? "var(--red)" : "var(--gold)";

  return (
    <div className="chart-module">
      {/* Overlay toggles + Live Source status */}
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 8, gap: 6 }}>
        <div className="row" style={{ gap: 6 }}>
          <HudButton variant="chip" active={showEma} onClick={() => setShowEma((v) => !v)}>
            EMA 9/21
          </HudButton>
          <HudButton variant="chip" active={showVwap} onClick={() => setShowVwap((v) => !v)}>
            VWAP
          </HudButton>
          <HudButton variant="chip" active={showSr} onClick={() => setShowSr((v) => !v)}>
            S/R
          </HudButton>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <span className={"live-pill " + (live ? "is-live" : "is-sim")}>
            <span className="dot" />
            {live ? (wsConnected ? "WS LIVE" : "LIVE") : "CACHED/SIM"} · {source}
          </span>
        </div>
      </div>

      {/* OHLCV Readout Strip */}
      {active && (
        <div className="ohlc-strip mono">
          <span><b style={{ color: "var(--accent)" }}>{symbol}</b> {interval.toUpperCase()}</span>
          <span>O <b>{fmtLivePrice(active.open)}</b></span>
          <span>H <b style={{ color: "var(--pos)" }}>{fmtLivePrice(active.high)}</b></span>
          <span>L <b style={{ color: "var(--red)" }}>{fmtLivePrice(active.low)}</b></span>
          <span>C <b style={{ color: active.close >= active.open ? "var(--pos)" : "var(--red)" }}>{fmtLivePrice(active.close)}</b></span>
          <span>V <b>{fmtVol(active.volume)}</b></span>
          <span className="faint">{fmtTime(active.time, interval)}</span>
        </div>
      )}

      {/* High-DPI Canvas */}
      <div ref={wrapRef} className="chart-canvas-wrap">
        <canvas
          ref={canvasRef}
          onMouseMove={(e) => handlePointer(e.clientX)}
          onMouseLeave={() => setHoverIdx(null)}
          onTouchStart={(e) => e.touches[0] && handlePointer(e.touches[0].clientX)}
          onTouchMove={(e) => e.touches[0] && handlePointer(e.touches[0].clientX)}
          onTouchEnd={() => setHoverIdx(null)}
          style={{ display: "block", width: "100%", cursor: "crosshair", touchAction: "pan-y" }}
        />
      </div>

      {/* Tactical Intel HUD Bar */}
      <div className="intel-hud">
        <div className="intel-cell">
          <span className="intel-label">TREND BIAS</span>
          <strong className="mono" style={{ color: biasColor, fontSize: 13 }}>{intel.trendBias}</strong>
          <span className="faint mono">CONF {intel.confidence}%</span>
        </div>
        <div className="intel-cell">
          <span className="intel-label">RSI (14)</span>
          <strong
            className="mono"
            style={{
              fontSize: 13,
              color: intel.rsi14 >= 68 ? "var(--red)" : intel.rsi14 <= 32 ? "var(--pos)" : "var(--accent)",
            }}
          >
            {intel.rsi14.toFixed(1)}
          </strong>
          <div className="rsi-bar">
            <div className="rsi-fill" style={{ width: Math.min(100, Math.max(4, intel.rsi14)) + "%" }} />
          </div>
        </div>
        <div className="intel-cell">
          <span className="intel-label">VOLATILITY</span>
          <strong className="mono" style={{ fontSize: 13 }}>{intel.volatilityPct.toFixed(2)}%</strong>
          <span className="faint mono">ATR-14</span>
        </div>
        <div className="intel-cell">
          <span className="intel-label">VOL DELTA</span>
          <strong
            className="mono"
            style={{ fontSize: 13, color: intel.volumeDeltaPct >= 0 ? "var(--pos)" : "var(--red)" }}
          >
            {intel.volumeDeltaPct >= 0 ? "+" : ""}{intel.volumeDeltaPct.toFixed(1)}%
          </strong>
          <span className="faint mono">BUY/SELL</span>
        </div>
        <div className="intel-cell">
          <span className="intel-label">SUP / RES</span>
          <strong className="mono" style={{ fontSize: 11, color: "var(--pos)" }}>{fmtLivePrice(intel.support)}</strong>
          <span className="mono" style={{ fontSize: 11, color: "var(--red)" }}>{fmtLivePrice(intel.resistance)}</span>
        </div>
      </div>

      {/* Live Signal Tags */}
      <div className="row" style={{ marginTop: 8, gap: 6 }}>
        {intel.signals.map((sig) => (
          <span key={sig} className="sig-tag mono">{sig}</span>
        ))}
        <span className="faint mono" style={{ marginLeft: "auto", fontSize: 10 }}>
          EMA9 {fmtLivePrice(intel.lastEma9)} · EMA21 {fmtLivePrice(intel.lastEma21)} · VWAP {fmtLivePrice(intel.lastVwap)}
        </span>
      </div>
    </div>
  );
}
