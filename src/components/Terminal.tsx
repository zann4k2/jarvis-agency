"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  BONDING,
  CITIES,
  SOCIAL,
  SYMBOLS,
  TRADERS,
  fmtPrice,
  sampleHoldings,
  shortAddr,
  type SymbolGroup,
  type Timeframe,
} from "@/lib/market";
import { THEME_META, applyTheme, type ThemeId } from "@/lib/themes";
import { AdminConsole } from "./AdminConsole";
import { CandleChart } from "./CandleChart";
import { DeskWheel } from "./DeskWheel";
import { EarthGlobe } from "./EarthGlobe";
import { HudButton } from "./HudButton";
import { SpaceBackdrop } from "./SpaceBackdrop";

type SessionPayload = {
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

type Sheet = { symbol: string; group: SymbolGroup; side: "BUY" | "SELL"; price: number };

const ENGINE_META = [
  { key: "meme-auto", title: "Meme Leader Autopilot", badge: "SAMPLE LEADER", color: "#34d399", rules: ["Tracks the sample 1h meme volume leader.", "Preview tickets use the workspace fixed size.", "Kill switch is stored on this workspace only."], symbol: "PENGU", group: "memes" as SymbolGroup, price: 0.0318 },
  { key: "copy-bot", title: "Copy Trade Desk", badge: "TIMING ONLY", color: "#f472b6", rules: ["Uses the public trader tape for timing context.", "Never signs or copies live orders.", "Kill switch is stored on this workspace only."], symbol: "WIF", group: "memes" as SymbolGroup, price: 2.14 },
  { key: "markets", title: "Stocks & Crypto Autopilot", badge: "PREVIEW TICKETS", color: "#a78bfa", rules: ["Stocks and major crypto only.", "Default risk: $50 size, -25% stop, +75% target.", "Kill switch is stored on this workspace only."], symbol: "TQQQ", group: "stocks" as SymbolGroup, price: 82.45 },
];

export function Terminal({ initial, onSignOut }: { initial: SessionPayload; onSignOut: () => void }) {
  const [data, setData] = useState(initial);
  const [paused, setPaused] = useState(false);
  const [clock, setClock] = useState("--:--:--");
  const [tab, setTab] = useState<"terminal" | "admin" | "settings">("terminal");
  const [agentId, setAgentId] = useState("controller");
  const [group, setGroup] = useState<SymbolGroup>("crypto");
  const [symbolCode, setSymbolCode] = useState("SOL");
  const [tf, setTf] = useState<Timeframe>("5m");
  const [cityName, setCityName] = useState("New York");
  const [jarvisInput, setJarvisInput] = useState("");
  const [jarvisReply, setJarvisReply] = useState("Jarvis online. Sample tape loaded. Public wallets only. Execution stays outside this terminal.");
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

  const theme = data.workspace.theme;
  const accent = THEME_META[theme]?.accent ?? "#38bdf8";

  useEffect(() => {
    applyTheme(theme);
    document.title = data.workspace.agencyName;
  }, [theme, data.workspace.agencyName]);

  useEffect(() => {
    const tick = () => {
      setClock(new Date().toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" }) + " UTC");
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSheet(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const refresh = useCallback(async () => {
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

  const activeSymbol = useMemo(() => SYMBOLS.find((s) => s.symbol === symbolCode) ?? SYMBOLS[0], [symbolCode]);
  const groupSymbols = useMemo(() => SYMBOLS.filter((s) => s.group === group), [group]);
  const timeframes: Timeframe[] = group === "memes" ? ["1s", "5s", "15s", "30s", "1m"] : ["1m", "5m", "15m"];
  const city = CITIES.find((c) => c.city === cityName) ?? CITIES[0];
  const cityTime = new Date().toLocaleTimeString("en-US", { timeZone: city.tz, hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const engines = Object.fromEntries(data.engines.map((e) => [e.key, e.armed]));

  const saveWorkspace = async (patch: Record<string, unknown>) => {
    const next = await api<SessionPayload>("/api/workspace", { method: "PATCH", body: JSON.stringify(patch) });
    setData((prev) => ({ ...prev, workspace: next.workspace }));
    setStatus("Saved.");
  };

  const addWallet = async () => {
    try {
      await api("/api/wallets", { method: "POST", body: JSON.stringify({ chain: walletChain, address: walletAddr, label: walletLabel }) });
      setWalletAddr("");
      setWalletLabel("");
      await refresh();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Wallet rejected.");
    }
  };

  const addWatch = async () => {
    try {
      await api("/api/watchlist", { method: "POST", body: JSON.stringify({ symbol: watchInput }) });
      setWatchInput("");
      await refresh();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Watchlist rejected.");
    }
  };

  const toggleEngine = async (key: string, armed: boolean) => {
    await api("/api/engines", { method: "PATCH", body: JSON.stringify({ key, armed }) });
    await refresh();
  };

  const runJarvis = (q: string) => {
    const text = q.trim().toLowerCase();
    if (!text) return;
    if (text.includes("weather") || text.includes("earth")) {
      setJarvisReply(city.city + " " + city.tempF + "°F " + city.condition + " · local time " + cityTime + ". Sample weather snapshot.");
    } else if (text.includes("wallet")) {
      setJarvisReply("Tracking " + data.wallets.length + " public wallet" + (data.wallets.length === 1 ? "" : "s") + ". Private keys are never accepted.");
    } else if (text.includes("risk")) {
      setJarvisReply("Risk rules: $" + data.workspace.riskSizeUsd + " size, -" + data.workspace.stopLossPct + "% stop, +" + data.workspace.takeProfitPct + "% target.");
    } else if (text.includes("watch")) {
      setJarvisReply("Watchlist: " + data.watchlist.map((w) => w.symbol).join(", "));
    } else {
      setJarvisReply(data.workspace.agencyName + " acknowledged '" + q + "'. Sample candles, desk wheel, and kill switches are live in this workspace.");
    }
    setJarvisInput("");
  };

  const sheetAmount = Math.max(1, Number(sheetUsd) || data.workspace.riskSizeUsd);
  const stopPct = data.workspace.stopLossPct / 100;
  const takePct = data.workspace.takeProfitPct / 100;
  const sheetStop = sheet ? sheet.price * (sheet.side === "BUY" ? 1 - stopPct : 1 + stopPct) : 0;
  const sheetTarget = sheet ? sheet.price * (sheet.side === "BUY" ? 1 + takePct : 1 - takePct) : 0;
  const sheetQty = sheet && sheet.price > 0 ? sheetAmount / sheet.price : 0;

  return (
    <>
      <SpaceBackdrop paused={paused} accent={accent} />
      <div className="shell">
        <header className="panel" style={{ background: "linear-gradient(135deg, rgba(16, 12, 38, 0.92), rgba(10, 17, 40, 0.88))" }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div className="row">
              <div style={{ width: 40, height: 40, borderRadius: 12, background: "linear-gradient(135deg, var(--accent), var(--accent-2))", display: "grid", placeItems: "center", fontWeight: 900, color: "#021018" }}>
                {data.workspace.agencyName.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <div className="row">
                  <strong style={{ fontSize: 20, letterSpacing: "0.04em" }}>{data.workspace.agencyName.toUpperCase()}</strong>
                  <span className="chip active">{data.workspace.agencyName} · HUD</span>
                  {data.user.isOwner && <span className="chip active">OWNER ADMIN</span>}
                </div>
                <div className="muted">Callsign {data.workspace.agencyName} · {data.user.displayName} · sample market tape</div>
              </div>
            </div>
            <div className="row">
              <span className="led" />
              <div className="bars" aria-hidden><span /><span /><span /><span /></div>
              <span className="mono chip">{clock}</span>
              <HudButton variant="chip" onClick={() => setPaused((p) => !p)}>{paused ? "Play Motion" : "Pause Motion"}</HudButton>
              <HudButton variant="ghost" onClick={onSignOut}>Sign out</HudButton>
            </div>
          </div>
          <div className="tabs" style={{ marginTop: 12 }}>
            <HudButton variant="chip" active={tab === "terminal"} onClick={() => setTab("terminal")}>Terminal</HudButton>
            <HudButton variant="chip" active={tab === "settings"} onClick={() => setTab("settings")}>Workspace</HudButton>
            {data.user.isOwner && <HudButton variant="chip" active={tab === "admin"} onClick={() => setTab("admin")}>Admin Console</HudButton>}
          </div>
        </header>

        {tab === "admin" && data.user.isOwner && <AdminConsole />}

        {tab === "settings" && (
          <section className="panel">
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
                <span className="faint">Risk rules</span>
                <input className="field" value={riskDraft.size} onChange={(e) => setRiskDraft({ ...riskDraft, size: e.target.value })} placeholder="Size USD" />
                <input className="field" value={riskDraft.stop} onChange={(e) => setRiskDraft({ ...riskDraft, stop: e.target.value })} placeholder="Stop %" />
                <input className="field" value={riskDraft.take} onChange={(e) => setRiskDraft({ ...riskDraft, take: e.target.value })} placeholder="Take profit %" />
                <HudButton onClick={() => saveWorkspace({ riskSizeUsd: Number(riskDraft.size), stopLossPct: Number(riskDraft.stop), takeProfitPct: Number(riskDraft.take) })}>Save risk rules</HudButton>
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
          <>
            <div className="grid-3">
              <div className="stack">
                <section id="sec-earth" className="panel">
                  <div className="panel-head">
                    <span className="kicker">EARTH & WORLD TIME</span>
                    <span className="faint">Sample weather</span>
                  </div>
                  <EarthGlobe selected={city} paused={paused} />
                  <div className="row" style={{ margin: "8px 0" }}>
                    {CITIES.map((c) => (
                      <HudButton key={c.city} variant="chip" active={c.city === city.city} onClick={() => setCityName(c.city)}>
                        {c.city} {c.tempF}°
                      </HudButton>
                    ))}
                  </div>
                  <div className="inner row" style={{ justifyContent: "space-between" }}>
                    <div>
                      <strong>{city.city}</strong> <span className="faint">{city.region}</span>
                      <div className="muted">{city.condition} · Feels {city.feelsF}°F · Wind {city.windMph} mph</div>
                      <div className="mono faint">Local {cityTime} · H {city.highF}° / L {city.lowF}°</div>
                    </div>
                    <div className="mono" style={{ fontSize: 28, fontWeight: 800, color: "var(--accent)" }}>{city.tempF}°F</div>
                  </div>
                </section>

                <section id="sec-scout" className="panel">
                  <div className="panel-head">
                    <span className="kicker" style={{ color: "var(--pos)" }}>BONDING-CURVE SCOUT</span>
                    <span className="faint">Sample curves</span>
                  </div>
                  <div className="stack" style={{ gap: 8 }}>
                    {BONDING.map((b) => (
                      <div key={b.ticker} className="inner card-hit">
                        <div className="row" style={{ justifyContent: "space-between" }}>
                          <strong>{b.ticker} <span className="faint">{b.name}</span></strong>
                          <HudButton variant="ok" onClick={() => setSheet({ symbol: b.ticker, group: "memes", side: "BUY", price: b.price })}>BUY</HudButton>
                        </div>
                        <div style={{ marginTop: 6, height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)" }}>
                          <div style={{ width: b.progress + "%", height: "100%", background: "linear-gradient(90deg, var(--accent), var(--pos))" }} />
                        </div>
                        <div className="faint mono" style={{ marginTop: 4 }}>{b.progress}% · MC {b.mcap} · {b.buzz}</div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <div className="stack">
                <section id="sec-desk" className="panel" style={{ background: "linear-gradient(155deg, rgba(28, 14, 58, 0.92), rgba(7, 10, 26, 0.94))" }}>
                  <div className="panel-head">
                    <div>
                      <div className="kicker" style={{ color: "var(--accent-2)" }}>{data.workspace.agencyName.toUpperCase()} DESK · 10-AGENT WHEEL</div>
                      <div className="muted">Tap an agent node to inspect status</div>
                    </div>
                    <span className="chip active">VERDICT {activeSymbol.verdict}</span>
                  </div>
                  <DeskWheel selectedId={agentId} symbol={activeSymbol.symbol} verdict={activeSymbol.verdict} paused={paused} onSelect={setAgentId} />
                </section>

                <section id="sec-charts" className="panel">
                  <div className="panel-head">
                    <div className="row">
                      {(["crypto", "stocks", "memes"] as SymbolGroup[]).map((g) => (
                        <HudButton key={g} variant="chip" active={group === g} onClick={() => {
                          setGroup(g);
                          const first = SYMBOLS.find((s) => s.group === g);
                          if (first) setSymbolCode(first.symbol);
                          setTf(g === "memes" ? "1m" : "5m");
                        }}>{g}</HudButton>
                      ))}
                    </div>
                    <div className="row">
                      {timeframes.map((item) => (
                        <HudButton key={item} variant="chip" active={tf === item} onClick={() => setTf(item)}>{item}</HudButton>
                      ))}
                    </div>
                  </div>
                  <div className="row" style={{ marginBottom: 8 }}>
                    {groupSymbols.map((s) => (
                      <HudButton key={s.symbol} variant="chip" active={s.symbol === activeSymbol.symbol} onClick={() => setSymbolCode(s.symbol)}>
                        {s.symbol} {s.change24h >= 0 ? "+" : ""}{s.change24h.toFixed(1)}%
                      </HudButton>
                    ))}
                  </div>
                  <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                    <div>
                      <strong style={{ fontSize: 18 }}>{activeSymbol.symbol}</strong>
                      <span className="muted"> {activeSymbol.name}</span>
                    </div>
                    <div className="row">
                      <HudButton variant="ok" onClick={() => setSheet({ symbol: activeSymbol.symbol, group: activeSymbol.group, side: "BUY", price: activeSymbol.price })}>BUY</HudButton>
                      <HudButton variant="danger" onClick={() => setSheet({ symbol: activeSymbol.symbol, group: activeSymbol.group, side: "SELL", price: activeSymbol.price })}>SELL</HudButton>
                    </div>
                  </div>
                  <CandleChart symbol={activeSymbol} tf={tf} />
                </section>
              </div>

              <div className="stack">
                <section className="panel">
                  <div className="panel-head">
                    <div className="row"><span className="led" /><span className="kicker">JARVIS TACTICAL CONSOLE</span></div>
                    <span className="mono faint">ONLINE</span>
                  </div>
                  <div className="inner" style={{ minHeight: 72 }}>{jarvisReply}</div>
                  <div className="row" style={{ marginTop: 10 }}>
                    {["Weather", "Wallets", "Risk", "Watchlist"].map((cmd) => (
                      <HudButton key={cmd} variant="chip" onClick={() => runJarvis(cmd)}>{cmd}</HudButton>
                    ))}
                  </div>
                  <div className="row" style={{ marginTop: 10 }}>
                    <input className="field" value={jarvisInput} onChange={(e) => setJarvisInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") runJarvis(jarvisInput); }} placeholder="Ask Jarvis…" />
                    <HudButton onClick={() => runJarvis(jarvisInput)}>Run</HudButton>
                  </div>
                </section>

                <section id="sec-traders" className="panel">
                  <div className="panel-head">
                    <span className="kicker" style={{ color: "var(--red)" }}>PUBLIC FLOW WATCH</span>
                    <span className="faint">Sample tape</span>
                  </div>
                  <div className="stack" style={{ gap: 8 }}>
                    {TRADERS.map((tr) => (
                      <div key={tr.name} className="inner">
                        <div className="row" style={{ justifyContent: "space-between" }}>
                          <strong>{tr.name}</strong>
                          <span className="mono" style={{ color: "var(--pos)" }}>{tr.pnl7d}</span>
                        </div>
                        <div className="faint mono">{tr.addr} · {tr.usd} · Win {tr.winRate}</div>
                        <div className="muted">{tr.lastAction}</div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>

            <section id="sec-engines" className="panel">
              <div className="panel-head">
                <div>
                  <div className="kicker" style={{ color: "var(--pos)" }}>TRADING ENGINES</div>
                  <div className="muted">Kill switches persist per workspace. Tickets are calculators only.</div>
                </div>
              </div>
              <div className="grid-3">
                {ENGINE_META.map((eng) => {
                  const armed = engines[eng.key] !== false;
                  return (
                    <div key={eng.key} className="inner" style={{ borderColor: armed ? eng.color + "55" : "rgba(251,113,133,0.45)" }}>
                      <div className="row" style={{ justifyContent: "space-between" }}>
                        <strong style={{ color: eng.color }}>{eng.title}</strong>
                        <span className="chip">{eng.badge}</span>
                      </div>
                      <ul className="muted" style={{ paddingLeft: 16 }}>
                        {eng.rules.map((rule) => <li key={rule}>{rule}</li>)}
                      </ul>
                      <div className="row" style={{ justifyContent: "space-between" }}>
                        <HudButton variant="kill" active={!armed} onClick={() => toggleEngine(eng.key, !armed)}>
                          {armed ? "Kill Switch" : "Re-Arm Engine"}
                        </HudButton>
                        <HudButton variant="ok" onClick={() => setSheet({ symbol: eng.symbol, group: eng.group, side: "BUY", price: eng.price })}>Preview ticket</HudButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="grid-3">
              <section id="sec-wallets" className="panel">
                <div className="panel-head">
                  <span className="kicker" style={{ color: "#2dd4bf" }}>PUBLIC WALLETS & HOLDINGS</span>
                  <span className="faint">Read-only · sample holdings</span>
                </div>
                <div className="stack" style={{ gap: 8 }}>
                  {data.wallets.map((w) => (
                    <div key={w.id} className="inner">
                      <div className="row" style={{ justifyContent: "space-between" }}>
                        <strong>{w.label}</strong>
                        <HudButton variant="danger" onClick={async () => { await api("/api/wallets?id=" + w.id, { method: "DELETE" }); await refresh(); }}>Remove</HudButton>
                      </div>
                      <div className="faint mono">{w.chain} · {shortAddr(w.address)}</div>
                      {sampleHoldings(w.address, w.chain).map((h) => (
                        <div key={h.asset} className="muted">{h.asset} {h.qty} · {h.usd} sample</div>
                      ))}
                    </div>
                  ))}
                  {data.wallets.length === 0 && <div className="muted">No public wallets tracked yet.</div>}
                </div>
                <div className="stack" style={{ gap: 6, marginTop: 10 }}>
                  <select className="field" value={walletChain} onChange={(e) => setWalletChain(e.target.value)}>
                    <option value="solana">Solana</option>
                    <option value="evm">EVM</option>
                    <option value="btc">Bitcoin</option>
                  </select>
                  <input className="field" value={walletLabel} onChange={(e) => setWalletLabel(e.target.value)} placeholder="Label" />
                  <input className="field" value={walletAddr} onChange={(e) => setWalletAddr(e.target.value)} placeholder="Public address only" />
                  <HudButton onClick={addWallet}>Track public wallet</HudButton>
                </div>
              </section>

              <section className="panel">
                <div className="panel-head">
                  <span className="kicker">WATCHLIST</span>
                  <span className="faint">{data.watchlist.length} symbols</span>
                </div>
                <div className="row">
                  {data.watchlist.map((item) => (
                    <HudButton key={item.id} variant="chip" onClick={async () => { await api("/api/watchlist?id=" + item.id, { method: "DELETE" }); await refresh(); }}>
                      {item.symbol} ×
                    </HudButton>
                  ))}
                </div>
                <div className="row" style={{ marginTop: 10 }}>
                  <input className="field" value={watchInput} onChange={(e) => setWatchInput(e.target.value)} placeholder="Add symbol" />
                  <HudButton onClick={addWatch}>Add</HudButton>
                </div>
              </section>

              <section id="sec-social" className="panel">
                <div className="panel-head">
                  <span className="kicker" style={{ color: "var(--pink)" }}>SOCIAL SCOUT</span>
                  <span className="faint">Sample scores</span>
                </div>
                <div className="stack" style={{ gap: 8 }}>
                  {SOCIAL.map((s) => (
                    <div key={s.token} className="inner">
                      <div className="row" style={{ justifyContent: "space-between" }}>
                        <strong>${s.token}</strong>
                        <span className="mono">{s.score}/100</span>
                      </div>
                      <div className="muted">{s.detail}</div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}
      </div>

      {sheet && (
        <div className="modal-back" onClick={() => setSheet(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong style={{ color: sheet.side === "BUY" ? "var(--pos)" : "var(--red)" }}>{sheet.side} {sheet.symbol} @ {fmtPrice(sheet.price)}</strong>
              <HudButton variant="chip" onClick={() => setSheet(null)}>Close</HudButton>
            </div>
            <div className="faint" style={{ marginTop: 8 }}>Workspace rules · ${data.workspace.riskSizeUsd} default · -{data.workspace.stopLossPct}% / +{data.workspace.takeProfitPct}%</div>
            <input className="field" style={{ marginTop: 10 }} value={sheetUsd} onChange={(e) => setSheetUsd(e.target.value)} />
            <div className="inner mono" style={{ marginTop: 10 }}>
              <div className="row" style={{ justifyContent: "space-between" }}><span>Qty</span><span>{sheetQty.toFixed(4)} {sheet.symbol}</span></div>
              <div className="row" style={{ justifyContent: "space-between" }}><span>Stop</span><span>{fmtPrice(sheetStop)}</span></div>
              <div className="row" style={{ justifyContent: "space-between" }}><span>Target</span><span>{fmtPrice(sheetTarget)}</span></div>
            </div>
            <p className="faint">Calculator only. This terminal never signs or places orders.</p>
          </div>
        </div>
      )}
    </>
  );
}

export type { SessionPayload };
