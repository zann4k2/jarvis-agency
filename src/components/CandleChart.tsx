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
  tickPulse: number;
  accent: string;
  accent2: string;
  onQuickPreview?: (side: "BUY" | "SELL", price: number) => void;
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
  onQuickPreview,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  // Toggleable Pro Indicator Suite
  const [showEma, setShowEma] = useState(true);
  const [showVwap, setShowVwap] = useState(true);
  const [showBb, setShowBb] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [showProjector, setShowProjector] = useState(true);
  const [showSr, setShowSr] = useState(true);
  const [showOsc, setShowOsc] = useState(true);

  const [size, setSize] = useState({ w: 680, h: 380 });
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
      const baseH = w < 480 ? 275 : 335;
      setSize({ w, h: showOsc ? baseH + 64 : baseH });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [showOsc]);

  const visible = useMemo(() => candles.slice(-58), [candles]);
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
      const padR = size.w < 440 ? 60 : 74;
      const padT = 18;
      const padB = 22;
      const oscH = showOsc ? 54 : 0;
      const plotW = size.w - padL - padR;
      const totalH = size.h - padT - padB - oscH - (showOsc ? 8 : 0);
      const volH = Math.floor(totalH * 0.18);
      const priceH = totalH - volH - 8;

      // Cyber grid
      ctx.strokeStyle = "rgba(148, 163, 184, 0.085)";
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

      const projBars = showProjector ? intel.projection.points.length : 0;
      const totalSlots = visible.length + projBars;
      const step = plotW / totalSlots;
      const bodyW = Math.max(2.5, Math.min(10.5, step * 0.64));

      // Compute price range including Bollinger Bands and Projection Cone
      let lo = Infinity;
      let hi = -Infinity;
      let maxVol = 1;
      for (let i = 0; i < visible.length; i++) {
        const c = visible[i];
        if (c.low < lo) lo = c.low;
        if (c.high > hi) hi = c.high;
        if (c.volume > maxVol) maxVol = c.volume;
        if (showBb) {
          const u = intel.bbUpper[offset + i];
          const l = intel.bbLower[offset + i];
          if (Number.isFinite(u) && u > hi) hi = u;
          if (Number.isFinite(l) && l < lo) lo = l;
        }
      }
      if (showProjector && intel.projection.upper.length > 0) {
        for (const u of intel.projection.upper) if (u > hi) hi = u;
        for (const l of intel.projection.lower) if (l < lo) lo = l;
      }

      const pad = (hi - lo) * 0.09 || hi * 0.004 || 1;
      const minP = lo - pad;
      const maxP = hi + pad;
      const yOf = (p: number) => padT + ((maxP - p) / Math.max(1e-9, maxP - minP)) * priceH;

      // Price axis labels
      ctx.fillStyle = "rgba(148, 163, 184, 0.78)";
      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      for (let i = 0; i <= 4; i++) {
        const p = maxP - ((maxP - minP) * i) / 4;
        const y = padT + (priceH * i) / 4;
        ctx.fillText(fmtLivePrice(p), padL + plotW + 5, y + 3);
      }

      // Bollinger Bands translucent channel
      if (showBb && intel.bbUpper.length >= candles.length) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < visible.length; i++) {
          const x = padL + i * step + step / 2;
          const y = yOf(intel.bbUpper[offset + i]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = visible.length - 1; i >= 0; i--) {
          const x = padL + i * step + step / 2;
          const y = yOf(intel.bbLower[offset + i]);
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = "rgba(56, 189, 248, 0.065)";
        ctx.fill();

        const drawBbLine = (arr: number[]) => {
          ctx.beginPath();
          for (let i = 0; i < visible.length; i++) {
            const x = padL + i * step + step / 2;
            const y = yOf(arr[offset + i]);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = "rgba(56, 189, 248, 0.32)";
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
        };
        drawBbLine(intel.bbUpper);
        drawBbLine(intel.bbLower);
        ctx.restore();
      }

      // Support & Resistance dashed lines
      if (showSr && intel.support > 0 && intel.resistance > 0) {
        const drawSr = (val: number, color: string, label: string) => {
          const y = yOf(val);
          if (y < padT || y > padT + priceH) return;
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.5;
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
      const volBaseY = padT + totalH;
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

      // Indicator lines (EMA 9/21 + VWAP)
      const drawLine = (series: number[], color: string, width = 1.5) => {
        if (series.length < candles.length) return;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.shadowColor = color;
        ctx.shadowBlur = 5;
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < visible.length; i++) {
          const val = series[offset + i];
          if (!Number.isFinite(val)) continue;
          const x = padL + i * step + step / 2;
          const y = yOf(val);
          if (!started) { ctx.moveTo(x, y); started = true; }
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      };

      if (showEma) {
        drawLine(intel.ema9, accent, 1.5);
        drawLine(intel.ema21, accent2, 1.35);
      }
      if (showVwap) {
        drawLine(intel.vwap, "#fbbf24", 1.35);
      }

      // BUY/LONG and SELL/SHORT Candle Markers
      if (showMarkers && intel.markers.length > 0) {
        ctx.save();
        ctx.font = "bold 8.5px ui-monospace, monospace";
        ctx.textAlign = "center";
        for (const m of intel.markers) {
          const visIdx = m.index - offset;
          if (visIdx < 1 || visIdx >= visible.length) continue;
          const c = visible[visIdx];
          const x = padL + visIdx * step + step / 2;
          const isBuy = m.side === "BUY";
          const col = isBuy ? "#34d399" : "#fb7185";
          const yAnchor = isBuy ? Math.min(padT + priceH - 12, yOf(c.low) + 12) : Math.max(padT + 14, yOf(c.high) - 12);

          // Glowing triangle
          ctx.fillStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          if (isBuy) {
            ctx.moveTo(x, yAnchor - 7);
            ctx.lineTo(x - 4.5, yAnchor);
            ctx.lineTo(x + 4.5, yAnchor);
          } else {
            ctx.moveTo(x, yAnchor + 7);
            ctx.lineTo(x - 4.5, yAnchor);
            ctx.lineTo(x + 4.5, yAnchor);
          }
          ctx.closePath();
          ctx.fill();

          // Compact badge pill
          ctx.shadowBlur = 0;
          const label = isBuy ? "LONG" : "SHORT";
          const pillW = 34;
          const pillH = 12;
          const pillY = isBuy ? yAnchor + 2 : yAnchor - pillH - 2;
          ctx.fillStyle = isBuy ? "rgba(6, 78, 59, 0.92)" : "rgba(136, 19, 55, 0.92)";
          ctx.strokeStyle = col;
          ctx.lineWidth = 0.9;
          ctx.fillRect(x - pillW / 2, pillY, pillW, pillH);
          ctx.strokeRect(x - pillW / 2, pillY, pillW, pillH);
          ctx.fillStyle = "#ffffff";
          ctx.fillText(label, x, pillY + 9);
        }
        ctx.restore();
      }

      // Forward Price Projection Cone ("Projector")
      const last = visible[visible.length - 1];
      const lastX = padL + (visible.length - 1) * step + step / 2;
      const lastY = yOf(last.close);

      if (showProjector && intel.projection.points.length > 0) {
        const isLong = intel.activeSetup.side === "LONG";
        const projCol = isLong ? "#34d399" : "#fb7185";

        ctx.save();
        // Translucent ATR Volatility Cone
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        for (let k = 0; k < intel.projection.upper.length; k++) {
          const x = padL + (visible.length + k) * step + step / 2;
          ctx.lineTo(x, yOf(intel.projection.upper[k]));
        }
        for (let k = intel.projection.lower.length - 1; k >= 0; k--) {
          const x = padL + (visible.length + k) * step + step / 2;
          ctx.lineTo(x, yOf(intel.projection.lower[k]));
        }
        ctx.closePath();
        ctx.fillStyle = isLong ? "rgba(52, 211, 153, 0.13)" : "rgba(251, 113, 133, 0.13)";
        ctx.fill();

        // Projected center trajectory line
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        for (let k = 0; k < intel.projection.points.length; k++) {
          const x = padL + (visible.length + k) * step + step / 2;
          ctx.lineTo(x, yOf(intel.projection.points[k]));
        }
        ctx.strokeStyle = projCol;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.shadowColor = projCol;
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.setLineDash([]);

        // Projection end dot & label
        const endX = padL + (visible.length + intel.projection.points.length - 1) * step + step / 2;
        const endY = yOf(intel.projection.points[intel.projection.points.length - 1]);
        ctx.fillStyle = projCol;
        ctx.beginPath();
        ctx.arc(endX, endY, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // TP1 & Stop-Loss lines in the projection zone
        const tpY = yOf(intel.activeSetup.tp1);
        const slY = yOf(intel.activeSetup.stopLoss);
        if (tpY >= padT && tpY <= padT + priceH) {
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(lastX, tpY);
          ctx.lineTo(padL + plotW, tpY);
          ctx.stroke();
          ctx.fillStyle = "#34d399";
          ctx.font = "bold 8.5px ui-monospace, monospace";
          ctx.fillText("TP1", lastX + 4, tpY - 3);
        }
        if (slY >= padT && slY <= padT + priceH) {
          ctx.strokeStyle = "#fb7185";
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(lastX, slY);
          ctx.lineTo(padL + plotW, slY);
          ctx.stroke();
          ctx.fillStyle = "#fb7185";
          ctx.font = "bold 8.5px ui-monospace, monospace";
          ctx.fillText("SL", lastX + 4, slY - 3);
        }

        // Clean technical projection tag
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(148, 163, 184, 0.72)";
        ctx.font = "8.5px ui-monospace, monospace";
        ctx.fillText("PROJ", lastX + 4, padT + 9);
        ctx.restore();
      }

      // Live pulsing current-price dashed line + right axis pill
      const lastUp = last.close >= last.open;
      const lastCol = lastUp ? "#34d399" : "#fb7185";
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = lastCol;
      ctx.globalAlpha = 0.8 + flashRef.current * 0.2;
      ctx.beginPath();
      ctx.moveTo(padL, lastY);
      ctx.lineTo(padL + plotW, lastY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = lastCol;
      ctx.fillRect(padL + plotW + 2, lastY - 9, padR - 4, 18);
      ctx.fillStyle = "#021018";
      ctx.font = "bold 10px ui-monospace, monospace";
      ctx.fillText(fmtLivePrice(last.close), padL + plotW + 5, lastY + 3.5);
      ctx.restore();

      // MACD Histogram + RSI(14) Sub-pane
      if (showOsc && intel.macdHist.length >= candles.length) {
        const oscTop = padT + totalH + 8;
        const oscMid = oscTop + oscH / 2;
        ctx.save();
        ctx.fillStyle = "rgba(3, 8, 22, 0.65)";
        ctx.fillRect(padL, oscTop, plotW, oscH);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
        ctx.strokeRect(padL, oscTop, plotW, oscH);

        // Zero line
        ctx.beginPath();
        ctx.moveTo(padL, oscMid);
        ctx.lineTo(padL + plotW, oscMid);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
        ctx.stroke();

        // MACD Histogram bars
        let maxHist = 1e-6;
        for (let i = 0; i < visible.length; i++) {
          const v = Math.abs(intel.macdHist[offset + i] ?? 0);
          if (v > maxHist) maxHist = v;
        }
        for (let i = 0; i < visible.length; i++) {
          const hVal = intel.macdHist[offset + i] ?? 0;
          const x = padL + i * step + step / 2;
          const barH = (Math.abs(hVal) / maxHist) * (oscH * 0.42);
          ctx.fillStyle = hVal >= 0 ? "rgba(52, 211, 153, 0.55)" : "rgba(251, 113, 133, 0.55)";
          if (hVal >= 0) ctx.fillRect(x - bodyW / 2, oscMid - barH, bodyW, barH);
          else ctx.fillRect(x - bodyW / 2, oscMid, bodyW, barH);
        }

        // RSI(14) glowing overlay line inside sub-pane
        ctx.beginPath();
        for (let i = 0; i < visible.length; i++) {
          const rsi = intel.rsiSeries[offset + i] ?? 50;
          const x = padL + i * step + step / 2;
          const y = oscTop + ((100 - rsi) / 100) * (oscH - 4) + 2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.3;
        ctx.stroke();

        // Sub-pane label
        ctx.fillStyle = "rgba(148, 163, 184, 0.8)";
        ctx.font = "9px ui-monospace, monospace";
        ctx.fillText("MACD(12,26,9) + RSI(14)", padL + 5, oscTop + 10);
        ctx.fillStyle = accent;
        ctx.fillText("RSI " + intel.rsi14.toFixed(1), padL + plotW + 5, oscMid + 3);
        ctx.restore();
      }

      // Time axis labels
      ctx.fillStyle = "rgba(148, 163, 184, 0.72)";
      ctx.font = "9.5px ui-monospace, monospace";
      const labelCount = size.w < 440 ? 4 : 6;
      for (let k = 0; k < labelCount; k++) {
        const idx = Math.min(visible.length - 1, Math.floor((k * (visible.length - 1)) / (labelCount - 1)));
        const x = padL + idx * step + step / 2;
        ctx.fillText(fmtTime(visible[idx].time, interval), Math.max(padL, x - 18), size.h - 6);
      }

      // Hover/touch crosshair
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
        ctx.lineTo(x, padT + totalH);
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
  }, [
    visible,
    candles.length,
    offset,
    intel,
    size,
    hoverIdx,
    showEma,
    showVwap,
    showBb,
    showMarkers,
    showProjector,
    showSr,
    showOsc,
    accent,
    accent2,
    interval,
    tickPulse,
  ]);

  const handlePointer = (clientX: number) => {
    const el = canvasRef.current;
    if (!el || visible.length === 0) return;
    const rect = el.getBoundingClientRect();
    const padL = 8;
    const padR = size.w < 440 ? 60 : 74;
    const plotW = size.w - padL - padR;
    const projBars = showProjector ? intel.projection.points.length : 0;
    const totalSlots = visible.length + projBars;
    const x = clientX - rect.left - padL;
    const idx = Math.max(0, Math.min(visible.length - 1, Math.floor((x / plotW) * totalSlots)));
    setHoverIdx(idx);
  };

  const active = hoverIdx !== null && visible[hoverIdx] ? visible[hoverIdx] : visible[visible.length - 1];
  const setup = intel.activeSetup;
  const isLong = setup.side === "LONG";
  const biasColor =
    intel.trendBias === "BULLISH" ? "var(--pos)" : intel.trendBias === "BEARISH" ? "var(--red)" : "var(--gold)";

  return (
    <div className="chart-module">
      {/* Pro Indicator Suite Toggles + Live Source Status */}
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 8, gap: 5 }}>
        <div className="row" style={{ gap: 5 }}>
          <HudButton variant="chip" active={showMarkers} onClick={() => setShowMarkers((v) => !v)}>
            BUY/SELL
          </HudButton>
          <HudButton variant="chip" active={showProjector} onClick={() => setShowProjector((v) => !v)}>
            PROJECTOR
          </HudButton>
          <HudButton variant="chip" active={showEma} onClick={() => setShowEma((v) => !v)}>
            EMA 9/21
          </HudButton>
          <HudButton variant="chip" active={showBb} onClick={() => setShowBb((v) => !v)}>
            BOLLINGER
          </HudButton>
          <HudButton variant="chip" active={showVwap} onClick={() => setShowVwap((v) => !v)}>
            VWAP
          </HudButton>
          <HudButton variant="chip" active={showSr} onClick={() => setShowSr((v) => !v)}>
            S/R
          </HudButton>
          <HudButton variant="chip" active={showOsc} onClick={() => setShowOsc((v) => !v)}>
            MACD/RSI
          </HudButton>
        </div>
        <span className={"live-pill " + (live ? "is-live" : "is-sim")}>
          <span className="dot" />
          {live ? (wsConnected ? "WS LIVE" : "LIVE") : "CACHED/SIM"} · {source}
        </span>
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

      {/* High-DPI Interactive Canvas */}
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

      {/* Active LONG / SHORT Trade Setup Card */}
      {setup.entry > 0 && (
        <div className={"setup-card " + (isLong ? "setup-long" : "setup-short")}>
          <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
            <div className="row" style={{ gap: 8 }}>
              <span className={"setup-badge mono " + (isLong ? "is-long" : "is-short")}>
                {isLong ? "▲ ACTIVE LONG / BUY" : "▼ ACTIVE SHORT / SELL"}
              </span>
              <span className="mono" style={{ fontSize: 11, fontWeight: 800 }}>
                CONF {setup.confidence}% · R:R 1:{setup.rrRatio}
              </span>
            </div>
            {onQuickPreview && (
              <HudButton
                variant={isLong ? "ok" : "danger"}
                onClick={() => onQuickPreview(isLong ? "BUY" : "SELL", setup.entry)}
              >
                {isLong ? "PREVIEW LONG" : "PREVIEW SHORT"}
              </HudButton>
            )}
          </div>
          <div className="setup-levels mono">
            <div><span className="faint">ENTRY</span> <b>{fmtLivePrice(setup.entry)}</b></div>
            <div><span className="faint">TP1</span> <b style={{ color: "var(--pos)" }}>{fmtLivePrice(setup.tp1)}</b></div>
            <div><span className="faint">TP2</span> <b style={{ color: "var(--pos)" }}>{fmtLivePrice(setup.tp2)}</b></div>
            <div><span className="faint">STOP</span> <b style={{ color: "var(--red)" }}>{fmtLivePrice(setup.stopLoss)}</b></div>
          </div>
          <div className="faint mono" style={{ fontSize: 10, marginTop: 4 }}>
            TECHNICAL PROJECTION · {setup.reason} · NOT FINANCIAL ADVICE
          </div>
        </div>
      )}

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
          <span className="intel-label">MACD HIST</span>
          <strong
            className="mono"
            style={{ fontSize: 13, color: intel.lastMacdHist >= 0 ? "var(--pos)" : "var(--red)" }}
          >
            {intel.lastMacdHist >= 0 ? "+" : ""}{intel.lastMacdHist.toFixed(3)}
          </strong>
          <span className="faint mono">12/26/9</span>
        </div>
        <div className="intel-cell">
          <span className="intel-label">VOL DELTA</span>
          <strong
            className="mono"
            style={{ fontSize: 13, color: intel.volumeDeltaPct >= 0 ? "var(--pos)" : "var(--red)" }}
          >
            {intel.volumeDeltaPct >= 0 ? "+" : ""}{intel.volumeDeltaPct.toFixed(1)}%
          </strong>
          <span className="faint mono">ATR {intel.volatilityPct.toFixed(2)}%</span>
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
