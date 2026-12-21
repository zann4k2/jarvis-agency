"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import {
  CRYPTO_UNIVERSE,
  STOCK_UNIVERSE,
  computeTechnicalIntel,
  inferAssetType,
  type AssetType,
  type CandleInterval,
  type LiveCandlesResponse,
  type NewsItem,
  type PremarketItem,
} from "@/lib/live-market";
import { shortAddr } from "@/lib/market";
import { THEME_META, applyTheme, type ThemeId } from "@/lib/themes";
import { AdminConsole } from "./AdminConsole";
import { CandleChart, fmtLivePrice } from "./CandleChart";
import { CyberBackdrop } from "./CyberBackdrop";
import { HiddenLogger, type StealthLogItem } from "./HiddenLogger";
import { HudButton } from "./HudButton";
import { NewsPanel, NewsTicker } from "./NewsPanel";
import { PremarketScanner } from "./PremarketScanner";
import { SwarmTerminal, type SwarmLogEntry } from "./SwarmTerminal";

export type SessionPayload = {
  user: { email: string; displayName: string; isOwner: boolean };
  workspace: {
    agencyName: string;
    theme: ThemeId;
    riskSizeUsd: number;
    stopLossPct: number;
    takeProfitPct: number;
    notes: string;
  };
  wallets: { id: string; chain: string; address: string; label: string }[];
  watchlist: { id: string; symbol: string }[];
  engines: { key: string; armed: boolean }[];
};

type Sheet = { symbol: string; type: AssetType; side: "BUY" | "SELL"; price: number };
type MobilePane = "chart" | "scanner" | "news" | "swarm" | "agency";

const ENGINE_META = [
  { key: "meme-auto", title: "Momentum Leader Bot", badge: "VOLUME LEADER", color: "#34d399", desc: "Monitors live volume surges and flags momentum breakouts." },
  { key: "copy-bot", title: "Premarket Gap Desk", badge: "GAP INTEL", color: "#fbbf24", desc: "Tracks premarket movers & gap-up setups across equities." },
  { key: "markets", title: "Stocks & Crypto Core", badge: "PREVIEW TICKETS", color: "#a78bfa", desc: "Uses workspace risk rules for non-custodial trade previews." },
];

function hexPacket(): string {
  return "0x" + Math.floor(Math.random() * 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

function nowMsStr(): string {
  const d = new Date();
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  const s = String(d.getSeconds()).padStart(2, "0");
  const ms = String(d.getMilliseconds()).padStart(3, "0");
  return `${h}:${m}:${s}.${ms}`;
}

export function Terminal({ initial, onSignOut }: { initial: SessionPayload; onSignOut: () => void }) {
  const [data, setData] = useState(initial);
  const [paused, setPaused] = useState(false);
  const [tab, setTab] = useState<"terminal" | "settings" | "admin">("terminal");
  const [mobilePane, setMobilePane] = useState<MobilePane>("chart");

  // Live Market State
  const [assetType, setAssetType] = useState<AssetType>("crypto");
  const [symbol, setSymbol] = useState("BTC");
  const [customInput, setCustomInput] = useState("");
  const [interval, setIntervalTf] = useState<CandleInterval>("1m");
  const [candleData, setCandleData] = useState<LiveCandlesResponse | null>(null);
  const [scannerItems, setScannerItems] = useState<PremarketItem[]>([]);
  const [scannerUpdated, setScannerUpdated] = useState("");
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [newsLive, setNewsLive] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const [tickPulse, setTickPulse] = useState(0);

  // 1ms High-Precision Telemetry Clock & Counter
  const [msClock, setMsClock] = useState("00:00:00.000");
  const [tickCount, setTickCount] = useState(1024);

  // Bot Swarm Live Log Stream
  const [logs, setLogs] = useState<SwarmLogEntry[]>([
    {
      id: "boot-1",
      ts: nowMsStr(),
      bot: "ARCHITECT",
      level: "info",
      hex: "0xA10F",
      text: "JARVIS COMMAND HUD ACTIVE · 1ms TELEMETRY SYNC ENGAGED",
    },
    {
      id: "boot-2",
      ts: nowMsStr(),
      bot: "MARKET-FEED",
      level: "bull",
      hex: "0xB42C",
      text: "SUBSCRIBING LIVE 1m/15m/30m CANDLE STREAMS (STOCKS + CRYPTO)",
    },
  ]);

  // Hidden Stealth Logger state (hidden by default, hotkey L / Ctrl+Shift+L)
  const [stealthLogs, setStealthLogs] = useState<StealthLogItem[]>([
    {
      id: "init-stealth",
      ts: nowMsStr(),
      kind: "SYNC",
      message: "Stealth telemetry logger initialized (hidden by default)",
    },
  ]);

  const pushStealth = useCallback((item: Omit<StealthLogItem, "id" | "ts">) => {
    setStealthLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ts: nowMsStr(),
        ...item,
      },
      ...prev.slice(0, 149),
    ]);
  }, []);

  // Workspace controls
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [sheetUsd, setSheetUsd] = useState(String(initial.workspace.riskSizeUsd));
  const [walletChain, setWalletChain] = useState("solana");
  const [walletAddr, setWalletAddr] = useState("");
  const [walletLabel, setWalletLabel] = useState("");
  const [watchInput, setWatchInput] = useState("");
  const [agencyDraft, setAgencyDraft] = useState(initial.workspace.agencyName);
  const [notesDraft, setNotesDraft] = useState(initial.workspace.notes);
  const [riskDraft, setRiskDraft] = useState({
    size: String(initial.workspace.riskSizeUsd),
    stop: String(initial.workspace.stopLossPct),
    take: String(initial.workspace.takeProfitPct),
  });
  const [status, setStatus] = useState("");

  const pushLog = useCallback(
    (bot: SwarmLogEntry["bot"], level: SwarmLogEntry["level"], text: string) => {
      setLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          ts: nowMsStr(),
          bot,
          level,
          hex: hexPacket(),
          text,
        },
        ...prev.slice(0, 48),
      ]);
    },
    []
  );

  const theme = data.workspace.theme;
  const themeMeta = THEME_META[theme] ?? THEME_META["quantum-cyan"];
  const accent = themeMeta.accent;
  const accent2 = themeMeta.accent2;

  useEffect(() => {
    applyTheme(theme);
    document.title = data.workspace.agencyName + " // Live Market Terminal";
  }, [theme, data.workspace.agencyName]);

  // Smooth 1ms-resolution telemetry clock via requestAnimationFrame
  useEffect(() => {
    if (paused) return;
    let raf = 0;
    let lastUpdate = performance.now();
    const step = (now: number) => {
      const dt = Math.max(1, Math.round(now - lastUpdate));
      if (dt >= 33) {
        setMsClock(nowMsStr());
        setTickCount((c) => c + dt);
        lastUpdate = now;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [paused]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSheet(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Poll Live Candles (1m / 15m / 30m) every 2.5s
  const lastPriceRef = useRef<number | null>(null);
  useEffect(() => {
    let alive = true;
    const loadCandles = async () => {
      try {
        const res = await fetch(
          `/api/market/candles?symbol=${encodeURIComponent(symbol)}&interval=${interval}&type=${assetType}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const json = (await res.json()) as LiveCandlesResponse;
        if (!alive) return;
        setCandleData(json);
        setTickPulse((p) => p + 1);

        const prev = lastPriceRef.current;
        if (prev === null || Math.abs(json.price - prev) / Math.max(0.0001, prev) > 0.0002) {
          const dir = prev !== null && json.price < prev ? "bear" : "bull";
          pushLog(
            "MARKET-FEED",
            dir,
            `${json.symbol} [${interval}] ${fmtLivePrice(json.price)} (${json.changePct >= 0 ? "+" : ""}${json.changePct.toFixed(2)}%) · RSI ${json.intel.rsi14} · ${json.intel.trendBias} (${json.intel.confidence}%)`
          );
          lastPriceRef.current = json.price;
          pushStealth({
            kind: "SIGNAL",
            symbol: json.symbol,
            side: json.intel.activeSetup.side,
            message: `[${interval}] ${fmtLivePrice(json.price)} · TP1 ${fmtLivePrice(json.intel.activeSetup.tp1)} · SL ${fmtLivePrice(json.intel.activeSetup.stopLoss)} · R:R 1:${json.intel.activeSetup.rrRatio}`,
          });
        }
      } catch {
        // silent retry on next poll
      }
    };

    lastPriceRef.current = null;
    void loadCandles();
    const id = window.setInterval(loadCandles, 2800);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [symbol, interval, assetType, pushLog]);

  // Sub-second Live Crypto WebSocket (Coinbase Exchange public ticker feed)
  useEffect(() => {
    if (assetType !== "crypto" || paused) {
      setWsConnected(false);
      return;
    }
    let closed = false;
    let ws: WebSocket | null = null;
    const productId = `${symbol}-USD`;

    try {
      ws = new WebSocket("wss://ws-feed.exchange.coinbase.com");
      ws.onopen = () => {
        if (closed || !ws) return;
        setWsConnected(true);
        ws.send(
          JSON.stringify({
            type: "subscribe",
            product_ids: [productId],
            channels: ["ticker"],
          })
        );
        pushLog("MARKET-FEED", "info", `WS STREAM LOCKED → ${productId} SUB-SECOND TICKS`);
      };
      ws.onmessage = (evt) => {
        if (closed) return;
        try {
          const msg = JSON.parse(evt.data) as { type?: string; price?: string; last_size?: string };
          if (msg.type === "ticker" && msg.price) {
            const p = Number(msg.price);
            const sz = Number(msg.last_size ?? 0);
            if (!Number.isFinite(p) || p <= 0) return;
            setCandleData((prev) => {
              if (!prev || prev.symbol !== symbol || prev.candles.length === 0) return prev;
              const nextCandles = prev.candles.slice();
              const last = { ...nextCandles[nextCandles.length - 1] };
              last.close = p;
              if (p > last.high) last.high = p;
              if (p < last.low) last.low = p;
              last.volume += Number.isFinite(sz) ? sz : 0;
              nextCandles[nextCandles.length - 1] = last;
              const first = nextCandles[0];
              const changePct =
                first && first.open > 0
                  ? Number((((p - first.open) / first.open) * 100).toFixed(2))
                  : prev.changePct;
              return {
                ...prev,
                price: p,
                changePct,
                live: true,
                candles: nextCandles,
                intel: computeTechnicalIntel(nextCandles),
              };
            });
            setTickPulse((t) => t + 1);
          }
        } catch {
          // ignore malformed frames
        }
      };
      ws.onerror = () => setWsConnected(false);
      ws.onclose = () => setWsConnected(false);
    } catch {
      setWsConnected(false);
    }

    return () => {
      closed = true;
      setWsConnected(false);
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  }, [symbol, assetType, paused, pushLog]);

  // Poll Premarket & Intraday Scanner every 8s
  useEffect(() => {
    let alive = true;
    const loadScan = async () => {
      try {
        const res = await fetch("/api/market/premarket", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { updatedAt: string; liveCount: number; items: PremarketItem[] };
        if (!alive) return;
        setScannerItems(json.items);
        setScannerUpdated(json.updatedAt);
        const top = json.items[0];
        if (top) {
          pushLog(
            "PREMARKET-SCAN",
            top.changePct >= 0 ? "bull" : "bear",
            `TOP MOVER ${top.symbol} ${top.changePct >= 0 ? "+" : ""}${top.changePct.toFixed(2)}% · ${top.signalTags.join(" / ")} · RVOL ${top.relVolume}x`
          );
        }
      } catch {
        // retry next cycle
      }
    };
    void loadScan();
    const id = window.setInterval(loadScan, 8000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [pushLog]);

  // Poll Live News every 35s
  useEffect(() => {
    let alive = true;
    const loadNews = async () => {
      try {
        const res = await fetch("/api/market/news", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { live: boolean; items: NewsItem[] };
        if (!alive) return;
        setNewsItems(json.items);
        setNewsLive(json.live);
        if (json.items[0]) {
          const h = json.items[0];
          pushLog(
            "NEWS-INTEL",
            h.sentiment === "BULLISH" ? "bull" : h.sentiment === "BEARISH" ? "bear" : "alert",
            `[${h.sentiment}] ${h.title.slice(0, 88)}${h.title.length > 88 ? "…" : ""}`
          );
        }
      } catch {
        // retry next cycle
      }
    };
    void loadNews();
    const id = window.setInterval(loadNews, 35000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [pushLog]);

  const selectSymbol = useCallback((nextSym: string, nextType?: AssetType) => {
    const clean = nextSym.toUpperCase().replace(/[^A-Z0-9.-]/g, "").slice(0, 12);
    if (!clean) return;
    const resolvedType = nextType ?? inferAssetType(clean);
    setSymbol(clean);
    setAssetType(resolvedType);
    setMobilePane("chart");
  }, []);

  // Workspace Postgres CRUD (preserved 100%)
  const refreshWorkspace = useCallback(async () => {
    const next = await api<SessionPayload>("/api/auth/me");
    setData(next);
    setAgencyDraft(next.workspace.agencyName);
    setNotesDraft(next.workspace.notes);
    setRiskDraft({
      size: String(next.workspace.riskSizeUsd),
      stop: String(next.workspace.stopLossPct),
      take: String(next.workspace.takeProfitPct),
    });
  }, []);

  const saveWorkspace = async (patch: Record<string, unknown>) => {
    const next = await api<SessionPayload>("/api/workspace", { method: "PATCH", body: JSON.stringify(patch) });
    setData((prev) => ({ ...prev, workspace: next.workspace }));
    setStatus("Workspace saved.");
    pushLog("ARCHITECT", "info", "WORKSPACE CONFIG SYNCED TO POSTGRES");
  };

  const addWallet = async () => {
    try {
      await api("/api/wallets", { method: "POST", body: JSON.stringify({ chain: walletChain, address: walletAddr, label: walletLabel }) });
      setWalletAddr("");
      setWalletLabel("");
      await refreshWorkspace();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Wallet rejected.");
    }
  };

  const addWatch = async () => {
    try {
      await api("/api/watchlist", { method: "POST", body: JSON.stringify({ symbol: watchInput }) });
      setWatchInput("");
      await refreshWorkspace();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Watchlist rejected.");
    }
  };

  const toggleEngine = async (key: string, armed: boolean) => {
    await api("/api/engines", { method: "PATCH", body: JSON.stringify({ key, armed }) });
    await refreshWorkspace();
    pushLog("ARCHITECT", armed ? "bull" : "alert", `ENGINE [${key.toUpperCase()}] ${armed ? "ARMED" : "DISARMED"}`);
  };

  const engines = useMemo(() => Object.fromEntries(data.engines.map((e) => [e.key, e.armed])), [data.engines]);

  const sheetAmount = Math.max(1, Number(sheetUsd) || data.workspace.riskSizeUsd);
  const stopPct = data.workspace.stopLossPct / 100;
  const takePct = data.workspace.takeProfitPct / 100;
  const sheetStop = sheet ? sheet.price * (sheet.side === "BUY" ? 1 - stopPct : 1 + stopPct) : 0;
  const sheetTarget = sheet ? sheet.price * (sheet.side === "BUY" ? 1 + takePct : 1 - takePct) : 0;
  const sheetQty = sheet && sheet.price > 0 ? sheetAmount / sheet.price : 0;

  const activePrice = candleData?.price ?? 0;
  const activeChange = candleData?.changePct ?? 0;
  const quickTickers = assetType === "crypto" ? CRYPTO_UNIVERSE : STOCK_UNIVERSE.slice(0, 10);

  return (
    <>
      <CyberBackdrop paused={paused} accent={accent} />

      <div className="shell">
        {/* Top Holographic Command Header */}
        <header className="panel cyber-corners top-hud">
          <div className="row" style={{ justifyContent: "space-between", gap: 10 }}>
            <div className="row" style={{ gap: 10 }}>
              <div className="brand-orb mono">
                {data.workspace.agencyName.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <div className="row" style={{ gap: 8 }}>
                  <strong className="brand-title glitch-text" data-text={data.workspace.agencyName.toUpperCase()}>
                    {data.workspace.agencyName.toUpperCase()}
                  </strong>
                  <span className="live-pill is-live mono">
                    <span className="dot" />
                    1ms TICK
                  </span>
                  {data.user.isOwner && <span className="chip active mono">OWNER</span>}
                </div>
                <div className="faint mono" style={{ fontSize: 10.5 }}>
                  OPERATOR {data.user.displayName.toUpperCase()} · QUANTUM LIVE MARKET HUD
                </div>
              </div>
            </div>

            <div className="row" style={{ gap: 8 }}>
              <div className="bars" aria-hidden><span /><span /><span /><span /></div>
              <span className="mono chip clock-chip">{msClock}</span>
              <HudButton variant="chip" onClick={() => setPaused((p) => !p)}>
                {paused ? "PLAY FX" : "PAUSE FX"}
              </HudButton>
              <HudButton variant="ghost" onClick={onSignOut}>Sign out</HudButton>
            </div>
          </div>

          <div className="row" style={{ justifyContent: "space-between", marginTop: 10, gap: 8 }}>
            <div className="tabs">
              <HudButton variant="chip" active={tab === "terminal"} onClick={() => setTab("terminal")}>
                Command Terminal
              </HudButton>
              <HudButton variant="chip" active={tab === "settings"} onClick={() => setTab("settings")}>
                Workspace &amp; Theme
              </HudButton>
              {data.user.isOwner && (
                <HudButton variant="chip" active={tab === "admin"} onClick={() => setTab("admin")}>
                  Admin Console
                </HudButton>
              )}
            </div>
            <div className="faint mono hide-mobile" style={{ fontSize: 10 }}>
              PACKETS SYNCED: {tickCount.toLocaleString()} · 4 BOTS ONLINE
            </div>
          </div>
        </header>

        {/* Live Scrolling Breaking News Ticker */}
        <NewsTicker items={newsItems} paused={paused} />

        {tab === "admin" && data.user.isOwner && <AdminConsole />}

        {tab === "settings" && (
          <section className="panel cyber-corners">
            <div className="kicker">WORKSPACE SETTINGS</div>
            <div className="grid-3" style={{ marginTop: 12 }}>
              <label className="stack" style={{ gap: 6 }}>
                <span className="faint">Agency name</span>
                <input className="field" value={agencyDraft} onChange={(e) => setAgencyDraft(e.target.value)} />
                <HudButton onClick={() => saveWorkspace({ agencyName: agencyDraft })}>Rename agency</HudButton>
              </label>
              <div>
                <div className="faint" style={{ marginBottom: 6 }}>Accent theme</div>
                <div className="row">
                  {(Object.keys(THEME_META) as ThemeId[]).map((id) => (
                    <HudButton key={id} variant="chip" active={theme === id} onClick={() => saveWorkspace({ theme: id })}>
                      {THEME_META[id].label}
                    </HudButton>
                  ))}
                </div>
              </div>
              <div className="stack" style={{ gap: 6 }}>
                <span className="faint">Risk rules (Size USD / Stop % / Take %)</span>
                <input className="field" value={riskDraft.size} onChange={(e) => setRiskDraft({ ...riskDraft, size: e.target.value })} placeholder="Size USD" />
                <input className="field" value={riskDraft.stop} onChange={(e) => setRiskDraft({ ...riskDraft, stop: e.target.value })} placeholder="Stop %" />
                <input className="field" value={riskDraft.take} onChange={(e) => setRiskDraft({ ...riskDraft, take: e.target.value })} placeholder="Take profit %" />
                <HudButton
                  onClick={() =>
                    saveWorkspace({
                      riskSizeUsd: Number(riskDraft.size),
                      stopLossPct: Number(riskDraft.stop),
                      takeProfitPct: Number(riskDraft.take),
                    })
                  }
                >
                  Save risk rules
                </HudButton>
              </div>
            </div>
            <label className="stack" style={{ gap: 6, marginTop: 12 }}>
              <span className="faint">Private notes</span>
              <textarea className="field" rows={4} value={notesDraft} onChange={(e) => setNotesDraft(e.target.value)} />
              <HudButton variant="ghost" onClick={() => saveWorkspace({ notes: notesDraft })}>Save notes</HudButton>
            </label>
            {status && <div className="muted" style={{ marginTop: 8 }}>{status}</div>}
          </section>
        )}

        {tab === "terminal" && (
          <div className="cmd-grid">
            {/* LEFT PANE: Premarket Scanner + Watchlist */}
            <div className={"stack pane-col" + (mobilePane === "scanner" ? " mobile-show" : " mobile-hide")}>
              <PremarketScanner
                items={scannerItems}
                activeSymbol={symbol}
                onSelect={(s, t) => selectSymbol(s, t)}
                updatedAt={scannerUpdated}
              />

              <section className="panel cyber-corners">
                <div className="panel-head">
                  <span className="kicker">SAVED WATCHLIST</span>
                  <span className="faint mono">{data.watchlist.length} SYMBOLS</span>
                </div>
                <div className="row" style={{ gap: 6, marginBottom: 8 }}>
                  <input
                    className="field"
                    style={{ flex: 1 }}
                    placeholder="Add ticker (NVDA, SOL…)"
                    value={watchInput}
                    onChange={(e) => setWatchInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") void addWatch(); }}
                  />
                  <HudButton onClick={() => void addWatch()}>Add</HudButton>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  {data.watchlist.map((w) => (
                    <div key={w.id} className="watch-pill">
                      <button
                        type="button"
                        className="watch-go mono"
                        onClick={() => selectSymbol(w.symbol)}
                      >
                        {w.symbol}
                      </button>
                      <button
                        type="button"
                        className="watch-del"
                        aria-label={"Remove " + w.symbol}
                        onClick={async () => {
                          await api("/api/watchlist?id=" + encodeURIComponent(w.id), { method: "DELETE" });
                          await refreshWorkspace();
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* CENTER PANE: Live 1m/15m/30m Candlestick Chart + Bot Swarm Terminal */}
            <div className={"stack pane-col" + (mobilePane === "chart" || mobilePane === "swarm" ? " mobile-show" : " mobile-hide")}>
              <section className={"panel cyber-corners" + (mobilePane === "swarm" ? " mobile-only-hide" : "")}>
                {/* Asset Class + Custom Ticker + 1m / 15m / 30m Controls */}
                <div className="panel-head" style={{ gap: 8 }}>
                  <div className="row" style={{ gap: 6 }}>
                    <HudButton
                      variant="chip"
                      active={assetType === "crypto"}
                      onClick={() => {
                        setAssetType("crypto");
                        setSymbol("BTC");
                      }}
                    >
                      CRYPTO 24/7
                    </HudButton>
                    <HudButton
                      variant="chip"
                      active={assetType === "stock"}
                      onClick={() => {
                        setAssetType("stock");
                        setSymbol("NVDA");
                      }}
                    >
                      STOCKS + PM
                    </HudButton>
                  </div>

                  {/* Animated 1m / 15m / 30m Interval Switcher */}
                  <div className="row" style={{ gap: 5 }}>
                    {(["1m", "15m", "30m"] as CandleInterval[]).map((tf) => (
                      <HudButton key={tf} variant="chip" active={interval === tf} onClick={() => setIntervalTf(tf)}>
                        {tf}
                      </HudButton>
                    ))}
                  </div>
                </div>

                {/* Live Price Banner + Buy/Sell Preview */}
                <div className="price-hero">
                  <div>
                    <div className="row" style={{ gap: 8 }}>
                      <strong className="mono" style={{ fontSize: 22, letterSpacing: "0.04em" }}>{symbol}</strong>
                      <span className="asset-badge mono">{assetType === "crypto" ? "CRYPTO" : candleData?.marketState ?? "EQUITY"}</span>
                    </div>
                    <div className="row" style={{ gap: 10, marginTop: 2 }}>
                      <span className="mono" style={{ fontSize: 26, fontWeight: 900, color: "var(--text)" }}>
                        {activePrice > 0 ? fmtLivePrice(activePrice) : "SYNCING…"}
                      </span>
                      <span
                        className="mono"
                        style={{
                          fontSize: 13,
                          fontWeight: 800,
                          color: activeChange >= 0 ? "var(--pos)" : "var(--red)",
                        }}
                      >
                        {activeChange >= 0 ? "+" : ""}{activeChange.toFixed(2)}%
                      </span>
                      {candleData?.preMarketPrice != null && (
                        <span className="faint mono" style={{ fontSize: 11 }}>
                          PRE {fmtLivePrice(candleData.preMarketPrice)} (
                          {(candleData.preMarketChangePercent ?? 0) >= 0 ? "+" : ""}
                          {(candleData.preMarketChangePercent ?? 0).toFixed(2)}%)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="row" style={{ gap: 6 }}>
                    <HudButton
                      variant="ok"
                      onClick={() => setSheet({ symbol, type: assetType, side: "BUY", price: activePrice })}
                    >
                      BUY PREVIEW
                    </HudButton>
                    <HudButton
                      variant="danger"
                      onClick={() => setSheet({ symbol, type: assetType, side: "SELL", price: activePrice })}
                    >
                      SELL PREVIEW
                    </HudButton>
                  </div>
                </div>

                {/* Quick Ticker Strip + Custom Ticker Search */}
                <div className="ticker-selector">
                  <div className="row" style={{ gap: 5, flexWrap: "wrap", flex: 1 }}>
                    {quickTickers.map((t) => (
                      <HudButton
                        key={t.symbol}
                        variant="chip"
                        active={symbol === t.symbol}
                        onClick={() => selectSymbol(t.symbol, assetType)}
                      >
                        {t.symbol}
                      </HudButton>
                    ))}
                  </div>
                  <form
                    className="row"
                    style={{ gap: 5 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (customInput.trim()) {
                        selectSymbol(customInput.trim());
                        setCustomInput("");
                      }
                    }}
                  >
                    <input
                      className="field custom-sym"
                      placeholder="Any ticker…"
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                    />
                    <HudButton type="submit" variant="ghost">GO</HudButton>
                  </form>
                </div>

                {/* Live Interactive Canvas Candlestick Chart + Tactical Intel HUD */}
                <CandleChart
                  symbol={symbol}
                  interval={interval}
                  candles={candleData?.candles ?? []}
                  intel={candleData?.intel ?? computeTechnicalIntel([])}
                  live={candleData?.live ?? false}
                  wsConnected={wsConnected}
                  source={candleData?.source ?? "SYNC"}
                  tickPulse={tickPulse}
                  accent={accent}
                  accent2={accent2}
                  onQuickPreview={(side, price) => setSheet({ symbol, type: assetType, side, price })}
                />
              </section>

              {/* Bot Swarm Live Telemetry Terminal */}
              <div className={mobilePane === "chart" ? "mobile-only-hide" : ""}>
                <SwarmTerminal
                  logs={logs}
                  tickCount={tickCount}
                  msClock={msClock}
                  wsConnected={wsConnected}
                  activeSymbol={symbol}
                  paused={paused}
                />
              </div>
            </div>

            {/* RIGHT PANE: Live News & Intel + Autopilot Engines + Wallets */}
            <div className={"stack pane-col" + (mobilePane === "news" || mobilePane === "agency" ? " mobile-show" : " mobile-hide")}>
              <div className={mobilePane === "agency" ? "mobile-only-hide" : ""}>
                <NewsPanel
                  items={newsItems}
                  live={newsLive}
                  onSelectTicker={(s, t) => selectSymbol(s, t)}
                />
              </div>

              <div className={"stack" + (mobilePane === "news" ? " mobile-only-hide" : "")}>
                <section className="panel cyber-corners">
                  <div className="panel-head">
                    <span className="kicker">AUTOPILOT ENGINES</span>
                    <span className="faint mono">WORKSPACE KILL SWITCHES</span>
                  </div>
                  <div className="stack" style={{ gap: 8 }}>
                    {ENGINE_META.map((e) => {
                      const armed = Boolean(engines[e.key]);
                      return (
                        <div key={e.key} className="inner">
                          <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
                            <div>
                              <strong style={{ color: e.color, fontSize: 13 }}>{e.title}</strong>
                              <div className="faint" style={{ fontSize: 11 }}>{e.desc}</div>
                            </div>
                            <HudButton
                              variant="kill"
                              active={armed}
                              onClick={() => void toggleEngine(e.key, !armed)}
                            >
                              {armed ? "ARMED" : "OFF"}
                            </HudButton>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="panel cyber-corners">
                  <div className="panel-head">
                    <span className="kicker">READ-ONLY WALLETS</span>
                    <span className="faint mono">{data.wallets.length} TRACKED</span>
                  </div>
                  <div className="stack" style={{ gap: 6, marginBottom: 8 }}>
                    <div className="row" style={{ gap: 6 }}>
                      <select
                        className="field"
                        style={{ width: 110 }}
                        value={walletChain}
                        onChange={(e) => setWalletChain(e.target.value)}
                      >
                        <option value="solana">Solana</option>
                        <option value="ethereum">Ethereum</option>
                        <option value="base">Base</option>
                      </select>
                      <input
                        className="field"
                        style={{ flex: 1 }}
                        placeholder="Label"
                        value={walletLabel}
                        onChange={(e) => setWalletLabel(e.target.value)}
                      />
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      <input
                        className="field"
                        style={{ flex: 1 }}
                        placeholder="Public wallet address"
                        value={walletAddr}
                        onChange={(e) => setWalletAddr(e.target.value)}
                      />
                      <HudButton onClick={() => void addWallet()}>Add</HudButton>
                    </div>
                  </div>
                  <div className="stack" style={{ gap: 6 }}>
                    {data.wallets.length === 0 ? (
                      <div className="faint" style={{ fontSize: 11 }}>No public wallets tracked yet.</div>
                    ) : (
                      data.wallets.map((w) => (
                        <div key={w.id} className="inner row" style={{ justifyContent: "space-between" }}>
                          <div>
                            <strong style={{ fontSize: 12 }}>{w.label || w.chain.toUpperCase()}</strong>
                            <div className="faint mono" style={{ fontSize: 10.5 }}>
                              {w.chain} · {shortAddr(w.address)}
                            </div>
                          </div>
                          <HudButton
                            variant="ghost"
                            onClick={async () => {
                              await api("/api/wallets?id=" + encodeURIComponent(w.id), { method: "DELETE" });
                              await refreshWorkspace();
                            }}
                          >
                            Remove
                          </HudButton>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Fixed Bottom Cyber Tab Navigation */}
      {tab === "terminal" && (
        <nav className="mobile-nav" aria-label="Mobile terminal navigation">
          {(
            [
              { id: "chart", label: "Chart", icon: "◈" },
              { id: "scanner", label: "Scanner", icon: "⚡" },
              { id: "news", label: "News", icon: "◉" },
              { id: "swarm", label: "Swarm", icon: "⌘" },
              { id: "agency", label: "Agency", icon: "⬡" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={"mobile-tab cyber-btn" + (mobilePane === item.id ? " active" : "")}
              onClick={() => setMobilePane(item.id)}
            >
              <span className="mobile-tab-icon">{item.icon}</span>
              <span className="mono">{item.label}</span>
            </button>
          ))}
        </nav>
      )}

      {/* Non-Custodial Trade Preview Modal */}
      {sheet && (
        <div className="modal-bg" onClick={() => setSheet(null)}>
          <div className="panel cyber-corners modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <span className="kicker">
                {sheet.side} PREVIEW · {sheet.symbol}
              </span>
              <HudButton variant="ghost" onClick={() => setSheet(null)}>Close</HudButton>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              <label className="stack" style={{ gap: 4 }}>
                <span className="faint">Position Size (USD)</span>
                <input className="field" value={sheetUsd} onChange={(e) => setSheetUsd(e.target.value)} />
              </label>
              <div className="inner mono" style={{ fontSize: 12, lineHeight: 1.7 }}>
                <div>Live Entry: <b>{fmtLivePrice(sheet.price)}</b></div>
                <div>Est. Quantity: <b>{sheetQty.toFixed(4)} {sheet.symbol}</b></div>
                <div style={{ color: "var(--red)" }}>
                  Stop Loss (-{data.workspace.stopLossPct}%): <b>{fmtLivePrice(sheetStop)}</b>
                </div>
                <div style={{ color: "var(--pos)" }}>
                  Take Profit (+{data.workspace.takeProfitPct}%): <b>{fmtLivePrice(sheetTarget)}</b>
                </div>
              </div>
              <div className="faint" style={{ fontSize: 11 }}>
                Preview only — execution stays outside this terminal.
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Hidden-by-default Stealth Signal & Telemetry Logger */}
      <HiddenLogger entries={stealthLogs} onClear={() => setStealthLogs([])} />
    </>
  );
}
