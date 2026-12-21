// Server & client shared types + server-side live market data engine with short TTL caching

export type CandleInterval = "1m" | "15m" | "30m";
export type AssetType = "stock" | "crypto";

export interface Candle {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ChartMarker {
  index: number;
  time: number;
  price: number;
  side: "BUY" | "SELL";
  setup: "LONG" | "SHORT";
  reason: string;
}

export interface ActiveSetup {
  side: "LONG" | "SHORT";
  entry: number;
  tp1: number;
  tp2: number;
  stopLoss: number;
  rrRatio: number;
  confidence: number;
  reason: string;
}

export interface PriceProjection {
  points: number[]; // 8 forward projected closes
  upper: number[];  // upper ATR cone
  lower: number[];  // lower ATR cone
  targetPrice: number;
  stopPrice: number;
}

export interface TechnicalIntel {
  ema9: number[];
  ema21: number[];
  vwap: number[];
  bbUpper: number[];
  bbMiddle: number[];
  bbLower: number[];
  macdLine: number[];
  macdSignal: number[];
  macdHist: number[];
  rsiSeries: number[];
  lastEma9: number;
  lastEma21: number;
  lastVwap: number;
  lastMacd: number;
  lastMacdSignal: number;
  lastMacdHist: number;
  rsi14: number;
  volatilityPct: number;
  support: number;
  resistance: number;
  volumeDeltaPct: number;
  momentumScore: number;
  trendBias: "BULLISH" | "BEARISH" | "CONSOLIDATION";
  confidence: number;
  signals: string[];
  markers: ChartMarker[];
  activeSetup: ActiveSetup;
  projection: PriceProjection;
}

export interface LiveCandlesResponse {
  symbol: string;
  type: AssetType;
  interval: CandleInterval;
  live: boolean;
  source: string;
  updatedAt: string;
  price: number;
  changePct: number;
  preMarketPrice?: number | null;
  preMarketChangePercent?: number | null;
  postMarketPrice?: number | null;
  postMarketChangePercent?: number | null;
  marketState?: string;
  candles: Candle[];
  intel: TechnicalIntel;
}

export interface QuoteItem {
  symbol: string;
  name: string;
  type: AssetType;
  price: number;
  changePct: number;
  preMarketPrice?: number | null;
  preMarketChangePercent?: number | null;
  volume: number;
  live: boolean;
  source: string;
}

export interface PremarketItem {
  symbol: string;
  name: string;
  type: AssetType;
  price: number;
  changePct: number;
  preMarketPrice?: number | null;
  preMarketChangePercent?: number | null;
  gapPct: number;
  volume: number;
  relVolume: number;
  momentumScore: number;
  signalTags: string[];
  live: boolean;
  source: string;
}

export interface NewsItem {
  id: string;
  title: string;
  link: string;
  source: string;
  publishedAt: string;
  category: "stock" | "crypto";
  sentiment: "BULLISH" | "BEARISH" | "NEUTRAL";
  tickers: string[];
}

export const STOCK_UNIVERSE: { symbol: string; name: string }[] = [
  { symbol: "SPY", name: "S&P 500 ETF" },
  { symbol: "QQQ", name: "Nasdaq-100 ETF" },
  { symbol: "NVDA", name: "NVIDIA Corp" },
  { symbol: "TSLA", name: "Tesla Inc" },
  { symbol: "PLTR", name: "Palantir Tech" },
  { symbol: "AMD", name: "AMD" },
  { symbol: "AAPL", name: "Apple Inc" },
  { symbol: "MSFT", name: "Microsoft" },
  { symbol: "META", name: "Meta Platforms" },
  { symbol: "COIN", name: "Coinbase Global" },
  { symbol: "MSTR", name: "Strategy Inc" },
  { symbol: "SMCI", name: "Super Micro" },
  { symbol: "SOFI", name: "SoFi Tech" },
  { symbol: "OKLO", name: "Oklo Inc" },
];

export const CRYPTO_UNIVERSE: { symbol: string; name: string }[] = [
  { symbol: "BTC", name: "Bitcoin" },
  { symbol: "ETH", name: "Ethereum" },
  { symbol: "SOL", name: "Solana" },
  { symbol: "XRP", name: "XRP" },
  { symbol: "DOGE", name: "Dogecoin" },
  { symbol: "SUI", name: "Sui" },
  { symbol: "AVAX", name: "Avalanche" },
  { symbol: "LINK", name: "Chainlink" },
];

export const KNOWN_CRYPTO = new Set(CRYPTO_UNIVERSE.map((c) => c.symbol));

export function inferAssetType(symbol: string, explicit?: string | null): AssetType {
  if (explicit === "crypto" || explicit === "stock") return explicit;
  const clean = symbol.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (clean.endsWith("-USD") || clean.endsWith("USDT") || KNOWN_CRYPTO.has(clean)) {
    return "crypto";
  }
  return "stock";
}

// ─── Pro Technical Intel Calculator (shared server + client) ─────────────────

function calcEma(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const out: number[] = [values[0]];
  for (let i = 1; i < values.length; i++) {
    out.push(values[i] * k + out[i - 1] * (1 - k));
  }
  return out;
}

function calcVwap(candles: Candle[]): number[] {
  let cumPV = 0;
  let cumV = 0;
  return candles.map((c) => {
    const typical = (c.high + c.low + c.close) / 3;
    const vol = c.volume > 0 ? c.volume : 1;
    cumPV += typical * vol;
    cumV += vol;
    return cumPV / cumV;
  });
}

function calcBollinger(closes: number[], period = 20, mult = 2): { upper: number[]; middle: number[]; lower: number[] } {
  const upper: number[] = [];
  const middle: number[] = [];
  const lower: number[] = [];
  for (let i = 0; i < closes.length; i++) {
    const start = Math.max(0, i - period + 1);
    const slice = closes.slice(start, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / slice.length;
    const sd = Math.sqrt(variance);
    middle.push(mean);
    upper.push(mean + mult * sd);
    lower.push(mean - mult * sd);
  }
  return { upper, middle, lower };
}

function calcMacd(closes: number[]): { line: number[]; signal: number[]; hist: number[] } {
  const ema12 = calcEma(closes, 12);
  const ema26 = calcEma(closes, 26);
  const line = closes.map((_, i) => (ema12[i] ?? 0) - (ema26[i] ?? 0));
  const signal = calcEma(line, 9);
  const hist = line.map((v, i) => v - (signal[i] ?? 0));
  return { line, signal, hist };
}

function calcRsiSeries(closes: number[], period = 14): number[] {
  if (closes.length === 0) return [];
  const out: number[] = [50];
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const g = diff > 0 ? diff : 0;
    const l = diff < 0 ? -diff : 0;
    if (i <= period) {
      avgGain += g / period;
      avgLoss += l / period;
    } else {
      avgGain = (avgGain * (period - 1) + g) / period;
      avgLoss = (avgLoss * (period - 1) + l) / period;
    }
    if (avgLoss === 0) out.push(avgGain === 0 ? 50 : 92);
    else {
      const rs = avgGain / avgLoss;
      out.push(Math.max(4, Math.min(96, 100 - 100 / (1 + rs))));
    }
  }
  return out;
}

export function computeTechnicalIntel(candles: Candle[]): TechnicalIntel {
  if (candles.length === 0) {
    return {
      ema9: [],
      ema21: [],
      vwap: [],
      bbUpper: [],
      bbMiddle: [],
      bbLower: [],
      macdLine: [],
      macdSignal: [],
      macdHist: [],
      rsiSeries: [],
      lastEma9: 0,
      lastEma21: 0,
      lastVwap: 0,
      lastMacd: 0,
      lastMacdSignal: 0,
      lastMacdHist: 0,
      rsi14: 50,
      volatilityPct: 0,
      support: 0,
      resistance: 0,
      volumeDeltaPct: 0,
      momentumScore: 0,
      trendBias: "CONSOLIDATION",
      confidence: 50,
      signals: ["AWAITING TICKS"],
      markers: [],
      activeSetup: {
        side: "LONG",
        entry: 0,
        tp1: 0,
        tp2: 0,
        stopLoss: 0,
        rrRatio: 2.0,
        confidence: 50,
        reason: "Awaiting live candle sync",
      },
      projection: { points: [], upper: [], lower: [], targetPrice: 0, stopPrice: 0 },
    };
  }

  const closes = candles.map((c) => c.close);
  const ema9 = calcEma(closes, 9);
  const ema21 = calcEma(closes, 21);
  const vwap = calcVwap(candles);
  const bb = calcBollinger(closes, 20, 2);
  const macd = calcMacd(closes);
  const rsiSeries = calcRsiSeries(closes, 14);

  const last = candles[candles.length - 1];
  const lastEma9 = ema9[ema9.length - 1];
  const lastEma21 = ema21[ema21.length - 1];
  const lastVwap = vwap[vwap.length - 1];
  const lastMacd = macd.line[macd.line.length - 1] ?? 0;
  const lastMacdSignal = macd.signal[macd.signal.length - 1] ?? 0;
  const lastMacdHist = macd.hist[macd.hist.length - 1] ?? 0;
  const rsi14 = rsiSeries[rsiSeries.length - 1] ?? 50;

  // ATR-14 volatility
  const atrWindow = candles.slice(-15);
  let trSum = 0;
  for (let i = 1; i < atrWindow.length; i++) {
    const cur = atrWindow[i];
    const prev = atrWindow[i - 1];
    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prev.close),
      Math.abs(cur.low - prev.close)
    );
    trSum += tr;
  }
  const atr = atrWindow.length > 1 ? trSum / (atrWindow.length - 1) : Math.max(last.close * 0.003, last.high - last.low);
  const volatilityPct = last.close > 0 ? (atr / last.close) * 100 : 0;

  // Support / Resistance from last 45 candles
  const srSlice = candles.slice(-45);
  let support = Infinity;
  let resistance = -Infinity;
  for (const c of srSlice) {
    if (c.low < support) support = c.low;
    if (c.high > resistance) resistance = c.high;
  }

  // Volume Delta (buy vs sell candles over last 20)
  const volSlice = candles.slice(-20);
  let buyVol = 0;
  let sellVol = 0;
  for (const c of volSlice) {
    const v = c.volume > 0 ? c.volume : 1;
    if (c.close >= c.open) buyVol += v;
    else sellVol += v;
  }
  const totalVol = buyVol + sellVol;
  const volumeDeltaPct = totalVol > 0 ? ((buyVol - sellVol) / totalVol) * 100 : 0;

  // BUY/SELL & LONG/SHORT Markers along the candle series
  const markers: ChartMarker[] = [];
  let lastMarkerIdx = -10;
  for (let i = 2; i < candles.length; i++) {
    if (i - lastMarkerIdx < 5) continue;
    const prevDiff = ema9[i - 1] - ema21[i - 1];
    const curDiff = ema9[i] - ema21[i];
    const macdCrossUp = macd.hist[i - 1] <= 0 && macd.hist[i] > 0;
    const macdCrossDn = macd.hist[i - 1] >= 0 && macd.hist[i] < 0;
    const c = candles[i];

    if ((prevDiff <= 0 && curDiff > 0) || (macdCrossUp && c.close >= vwap[i] && rsiSeries[i] < 68)) {
      markers.push({
        index: i,
        time: c.time,
        price: c.low,
        side: "BUY",
        setup: "LONG",
        reason: prevDiff <= 0 && curDiff > 0 ? "EMA9/21 BULL CROSS" : "MACD+VWAP LONG",
      });
      lastMarkerIdx = i;
    } else if ((prevDiff >= 0 && curDiff < 0) || (macdCrossDn && c.close <= vwap[i] && rsiSeries[i] > 32)) {
      markers.push({
        index: i,
        time: c.time,
        price: c.high,
        side: "SELL",
        setup: "SHORT",
        reason: prevDiff >= 0 && curDiff < 0 ? "EMA9/21 BEAR CROSS" : "MACD+VWAP SHORT",
      });
      lastMarkerIdx = i;
    }
  }

  // Momentum & Trend Scoring
  let score = 0;
  const signals: string[] = [];

  const emaDiffPct = lastEma21 > 0 ? ((lastEma9 - lastEma21) / lastEma21) * 100 : 0;
  if (emaDiffPct > 0.03) {
    score += 26;
    signals.push("EMA9 > EMA21 LONG");
  } else if (emaDiffPct < -0.03) {
    score -= 26;
    signals.push("EMA9 < EMA21 SHORT");
  }

  if (last.close > lastVwap) {
    score += 20;
    signals.push("ABOVE VWAP");
  } else if (last.close < lastVwap) {
    score -= 20;
    signals.push("BELOW VWAP");
  }

  if (lastMacdHist > 0) {
    score += 18;
    signals.push("MACD BULL HIST");
  } else if (lastMacdHist < 0) {
    score -= 18;
    signals.push("MACD BEAR HIST");
  }

  if (rsi14 >= 68) {
    score += 8;
    signals.push("RSI OVERBOUGHT");
  } else if (rsi14 >= 53) {
    score += 16;
    signals.push("RSI BULL ZONE");
  } else if (rsi14 <= 32) {
    score -= 8;
    signals.push("RSI OVERSOLD");
  } else if (rsi14 <= 47) {
    score -= 16;
    signals.push("RSI BEAR ZONE");
  }

  if (volumeDeltaPct > 15) {
    score += 16;
    signals.push("BUY VOL SURGE");
  } else if (volumeDeltaPct < -15) {
    score -= 16;
    signals.push("SELL VOL PRESSURE");
  }

  const momentumScore = Math.max(-100, Math.min(100, Math.round(score)));
  const trendBias: TechnicalIntel["trendBias"] =
    momentumScore >= 18 ? "BULLISH" : momentumScore <= -18 ? "BEARISH" : "CONSOLIDATION";
  const confidence = Math.min(97, Math.max(54, Math.round(56 + Math.abs(momentumScore) * 0.4)));

  if (signals.length === 0) signals.push("RANGE EQUILIBRIUM");

  // Active LONG / SHORT Setup & Forward 8-bar Price Projection Cone
  const isLong = momentumScore >= 0;
  const side: "LONG" | "SHORT" = isLong ? "LONG" : "SHORT";
  const safeAtr = Math.max(atr, last.close * 0.0025);
  const entry = last.close;
  const stopLoss = isLong ? Math.max(0.0001, entry - safeAtr * 1.45) : entry + safeAtr * 1.45;
  const tp1 = isLong ? entry + safeAtr * 2.2 : Math.max(0.0001, entry - safeAtr * 2.2);
  const tp2 = isLong ? entry + safeAtr * 3.6 : Math.max(0.0001, entry - safeAtr * 3.6);
  const risk = Math.abs(entry - stopLoss);
  const reward = Math.abs(tp2 - entry);
  const rrRatio = Number((reward / Math.max(1e-9, risk)).toFixed(2));

  const activeSetup: ActiveSetup = {
    side,
    entry,
    tp1,
    tp2,
    stopLoss,
    rrRatio,
    confidence,
    reason: signals.slice(0, 2).join(" + "),
  };

  // 8-bar forward projection trajectory + ATR volatility cone
  const dir = isLong ? 1 : -1;
  const driftPerBar = dir * safeAtr * (0.18 + (Math.abs(momentumScore) / 100) * 0.28);
  const points: number[] = [];
  const upper: number[] = [];
  const lower: number[] = [];
  for (let step = 1; step <= 8; step++) {
    const center = Math.max(0.0001, entry + driftPerBar * step);
    const cone = safeAtr * Math.sqrt(step) * 0.72;
    points.push(center);
    upper.push(center + cone);
    lower.push(Math.max(0.0001, center - cone));
  }

  return {
    ema9,
    ema21,
    vwap,
    bbUpper: bb.upper,
    bbMiddle: bb.middle,
    bbLower: bb.lower,
    macdLine: macd.line,
    macdSignal: macd.signal,
    macdHist: macd.hist,
    rsiSeries,
    lastEma9,
    lastEma21,
    lastVwap,
    lastMacd: Number(lastMacd.toFixed(4)),
    lastMacdSignal: Number(lastMacdSignal.toFixed(4)),
    lastMacdHist: Number(lastMacdHist.toFixed(4)),
    rsi14: Number(rsi14.toFixed(1)),
    volatilityPct: Number(volatilityPct.toFixed(2)),
    support,
    resistance,
    volumeDeltaPct: Number(volumeDeltaPct.toFixed(1)),
    momentumScore,
    trendBias,
    confidence,
    signals: signals.slice(0, 4),
    markers: markers.slice(-14),
    activeSetup,
    projection: {
      points,
      upper,
      lower,
      targetPrice: tp1,
      stopPrice: stopLoss,
    },
  };
}

// ─── Server-side TTL Cache & Fetch Helpers ───────────────────────────────────

const cache = new Map<string, { expiresAt: number; data: unknown }>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T, ttlMs: number): T {
  cache.set(key, { expiresAt: Date.now() + ttlMs, data });
  if (cache.size > 400) {
    const now = Date.now();
    for (const [k, v] of cache) {
      if (now > v.expiresAt) cache.delete(k);
    }
  }
  return data;
}

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

async function fetchJson<T>(url: string, timeoutMs = 5500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(url: string, timeoutMs = 6000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/rss+xml, application/xml, text/xml, */*" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function fallbackCandles(symbol: string, interval: CandleInterval): Candle[] {
  let seed = 0;
  for (const ch of symbol) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
  const baseMap: Record<string, number> = {
    BTC: 92000, ETH: 3200, SOL: 185, XRP: 2.2, DOGE: 0.34, SUI: 3.8, AVAX: 38, LINK: 22,
    SPY: 600, QQQ: 520, NVDA: 140, TSLA: 350, PLTR: 85, AMD: 130, AAPL: 245, MSFT: 440,
    META: 610, COIN: 280, MSTR: 360, SMCI: 42, SOFI: 16, OKLO: 24,
  };
  let price = baseMap[symbol.toUpperCase()] ?? 50 + (seed % 180);
  const stepSec = interval === "1m" ? 60 : interval === "15m" ? 900 : 1800;
  const nowSec = Math.floor(Date.now() / 1000 / stepSec) * stepSec;
  const out: Candle[] = [];
  for (let i = 79; i >= 0; i--) {
    const t = nowSec - i * stepSec;
    const wave = Math.sin((seed + i) * 0.41) * 0.004 + Math.cos((seed + i) * 0.17) * 0.0025;
    const open = price;
    const close = Math.max(0.0001, open * (1 + wave));
    const spread = Math.abs(close - open) + open * 0.0022;
    const high = Math.max(open, close) + spread * 0.6;
    const low = Math.max(0.0001, Math.min(open, close) - spread * 0.5);
    const volume = Math.round(15000 + Math.abs(Math.sin(seed + i)) * 95000);
    out.push({ time: t, open, high, low, close, volume });
    price = close;
  }
  return out;
}

interface YahooChartPayload {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
        previousClose?: number;
        chartPreviousClose?: number;
        preMarketPrice?: number;
        preMarketChangePercent?: number;
        postMarketPrice?: number;
        postMarketChangePercent?: number;
        marketState?: string;
        regularMarketVolume?: number;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
  };
}

async function fetchYahooCandles(yahooSymbol: string, interval: CandleInterval): Promise<{
  candles: Candle[];
  price: number;
  changePct: number;
  preMarketPrice: number | null;
  preMarketChangePercent: number | null;
  postMarketPrice: number | null;
  postMarketChangePercent: number | null;
  marketState: string;
  regularVolume: number;
}> {
  const range = interval === "1m" ? "1d" : "5d";
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=${interval}&range=${range}&includePrePost=true`;
  const json = await fetchJson<YahooChartPayload>(url, 5500);
  const res = json.chart?.result?.[0];
  if (!res) throw new Error("Empty Yahoo chart result");
  const meta = res.meta ?? {};
  const ts = res.timestamp ?? [];
  const q = res.indicators?.quote?.[0] ?? {};
  const candles: Candle[] = [];
  for (let i = 0; i < ts.length; i++) {
    const o = q.open?.[i];
    const h = q.high?.[i];
    const l = q.low?.[i];
    const c = q.close?.[i];
    const v = q.volume?.[i] ?? 0;
    if (o != null && h != null && l != null && c != null && o > 0 && c > 0) {
      candles.push({ time: ts[i], open: o, high: h, low: l, close: c, volume: v ?? 0 });
    }
  }
  const trimmed = candles.slice(-90);
  if (trimmed.length === 0) throw new Error("No valid Yahoo candles");

  const lastClose = trimmed[trimmed.length - 1].close;
  const regPrice = meta.regularMarketPrice ?? lastClose;
  const prevClose = meta.previousClose ?? meta.chartPreviousClose ?? trimmed[0].open;
  const changePct = prevClose > 0 ? ((regPrice - prevClose) / prevClose) * 100 : 0;

  return {
    candles: trimmed,
    price: meta.marketState === "PRE" && meta.preMarketPrice ? meta.preMarketPrice : regPrice,
    changePct: Number(changePct.toFixed(2)),
    preMarketPrice: meta.preMarketPrice ?? null,
    preMarketChangePercent: meta.preMarketChangePercent != null ? Number(meta.preMarketChangePercent.toFixed(2)) : null,
    postMarketPrice: meta.postMarketPrice ?? null,
    postMarketChangePercent: meta.postMarketChangePercent != null ? Number(meta.postMarketChangePercent.toFixed(2)) : null,
    marketState: meta.marketState ?? "REGULAR",
    regularVolume: meta.regularMarketVolume ?? trimmed.reduce((acc, c) => acc + c.volume, 0),
  };
}

async function fetchBinanceUsCandles(sym: string, interval: CandleInterval): Promise<Candle[]> {
  for (const quote of ["USD", "USDT"]) {
    try {
      const url = `https://api.binance.us/api/v3/klines?symbol=${sym}${quote}&interval=${interval}&limit=90`;
      const rows = await fetchJson<Array<[number, string, string, string, string, string]>>(url, 4500);
      if (Array.isArray(rows) && rows.length > 5) {
        return rows.map((r) => ({
          time: Math.floor(r[0] / 1000),
          open: Number(r[1]),
          high: Number(r[2]),
          low: Number(r[3]),
          close: Number(r[4]),
          volume: Number(r[5]),
        }));
      }
    } catch {
      // try next quote
    }
  }
  throw new Error("Binance US unavailable");
}

async function fetchCoinbaseCandles(sym: string, interval: CandleInterval): Promise<Candle[]> {
  const gran = interval === "1m" ? 60 : 900;
  const url = `https://api.exchange.coinbase.com/products/${sym}-USD/candles?granularity=${gran}`;
  const rows = await fetchJson<Array<[number, number, number, number, number, number]>>(url, 4500);
  if (!Array.isArray(rows) || rows.length < 5) throw new Error("Coinbase empty");
  const asc = rows
    .map((r) => ({ time: r[0], low: r[1], high: r[2], open: r[3], close: r[4], volume: r[5] }))
    .sort((a, b) => a.time - b.time);

  if (interval === "30m") {
    const merged: Candle[] = [];
    for (const c of asc) {
      const bucket = Math.floor(c.time / 1800) * 1800;
      const last = merged[merged.length - 1];
      if (last && last.time === bucket) {
        last.high = Math.max(last.high, c.high);
        last.low = Math.min(last.low, c.low);
        last.close = c.close;
        last.volume += c.volume;
      } else {
        merged.push({ ...c, time: bucket });
      }
    }
    return merged.slice(-90);
  }
  return asc.slice(-90);
}

export async function getLiveCandles(
  rawSymbol: string,
  interval: CandleInterval = "1m",
  explicitType?: string | null
): Promise<LiveCandlesResponse> {
  const symbol = rawSymbol.toUpperCase().replace(/[^A-Z0-9.-]/g, "").slice(0, 12) || "BTC";
  const type = inferAssetType(symbol, explicitType);
  const cleanSym = type === "crypto" ? symbol.replace(/-USD$/, "").replace(/USDT$/, "") : symbol;
  const cacheKey = `candles:${type}:${cleanSym}:${interval}`;
  const hit = getCached<LiveCandlesResponse>(cacheKey);
  if (hit) return hit;

  const updatedAt = new Date().toISOString();

  if (type === "crypto") {
    let candles: Candle[] | null = null;
    let source = "SIM";
    let live = false;

    try {
      candles = await fetchBinanceUsCandles(cleanSym, interval);
      source = "BINANCE.US";
      live = true;
    } catch {
      try {
        candles = await fetchCoinbaseCandles(cleanSym, interval);
        source = "COINBASE";
        live = true;
      } catch {
        try {
          const yh = await fetchYahooCandles(`${cleanSym}-USD`, interval);
          candles = yh.candles;
          source = "YAHOO";
          live = true;
        } catch {
          candles = fallbackCandles(cleanSym, interval);
          source = "SIM-FALLBACK";
          live = false;
        }
      }
    }

    const first = candles[0];
    const last = candles[candles.length - 1];
    const changePct = first && first.open > 0 ? Number((((last.close - first.open) / first.open) * 100).toFixed(2)) : 0;
    const intel = computeTechnicalIntel(candles);

    return setCached(
      cacheKey,
      {
        symbol: cleanSym,
        type: "crypto",
        interval,
        live,
        source,
        updatedAt,
        price: last.close,
        changePct,
        marketState: "24/7 LIVE",
        candles,
        intel,
      },
      2500
    );
  }

  try {
    const yh = await fetchYahooCandles(cleanSym, interval);
    const intel = computeTechnicalIntel(yh.candles);
    return setCached(
      cacheKey,
      {
        symbol: cleanSym,
        type: "stock",
        interval,
        live: true,
        source: "YAHOO",
        updatedAt,
        price: yh.price,
        changePct: yh.changePct,
        preMarketPrice: yh.preMarketPrice,
        preMarketChangePercent: yh.preMarketChangePercent,
        postMarketPrice: yh.postMarketPrice,
        postMarketChangePercent: yh.postMarketChangePercent,
        marketState: yh.marketState,
        candles: yh.candles,
        intel,
      },
      2500
    );
  } catch {
    const candles = fallbackCandles(cleanSym, interval);
    const first = candles[0];
    const last = candles[candles.length - 1];
    const changePct = first.open > 0 ? Number((((last.close - first.open) / first.open) * 100).toFixed(2)) : 0;
    return setCached(
      cacheKey,
      {
        symbol: cleanSym,
        type: "stock",
        interval,
        live: false,
        source: "SIM-FALLBACK",
        updatedAt,
        price: last.close,
        changePct,
        marketState: "SIM",
        candles,
        intel: computeTechnicalIntel(candles),
      },
      4000
    );
  }
}

async function fetchOneScannerItem(symbol: string, name: string, type: AssetType): Promise<PremarketItem> {
  const yahooSym = type === "crypto" ? `${symbol}-USD` : symbol;
  try {
    const yh = await fetchYahooCandles(yahooSym, "15m");
    const vols = yh.candles.map((c) => c.volume).filter((v) => v > 0);
    const avgVol = vols.length > 1 ? vols.slice(0, -1).reduce((a, b) => a + b, 0) / (vols.length - 1) : 1;
    const lastVol = vols[vols.length - 1] ?? avgVol;
    const relVolume = Number(Math.min(9.9, Math.max(0.2, lastVol / Math.max(1, avgVol))).toFixed(2));
    const gapPct = yh.preMarketChangePercent ?? yh.changePct;
    const intel = computeTechnicalIntel(yh.candles);

    const tags: string[] = [];
    if (gapPct >= 2.0) tags.push("GAP UP");
    else if (gapPct <= -2.0) tags.push("GAP DOWN");
    if (yh.preMarketChangePercent != null && Math.abs(yh.preMarketChangePercent) >= 1.2) {
      tags.push("PREMARKET MOVER");
    }
    if (relVolume >= 1.6) tags.push("VOL SURGE");
    if (intel.trendBias === "BULLISH" && yh.changePct > 0.8) tags.push("LONG BREAKOUT");
    if (intel.trendBias === "BEARISH" && yh.changePct < -0.8) tags.push("SHORT SETUP");
    if (intel.rsi14 <= 34) tags.push("OVERSOLD");
    if (tags.length === 0) tags.push(intel.activeSetup.side === "LONG" ? "LONG BIAS" : "SHORT BIAS");

    return {
      symbol,
      name,
      type,
      price: yh.price,
      changePct: yh.changePct,
      preMarketPrice: yh.preMarketPrice,
      preMarketChangePercent: yh.preMarketChangePercent,
      gapPct: Number(gapPct.toFixed(2)),
      volume: yh.regularVolume,
      relVolume,
      momentumScore: intel.momentumScore,
      signalTags: tags.slice(0, 2),
      live: true,
      source: "YAHOO",
    };
  } catch {
    const fc = fallbackCandles(symbol, "15m");
    const first = fc[0];
    const last = fc[fc.length - 1];
    const changePct = Number((((last.close - first.open) / first.open) * 100).toFixed(2));
    return {
      symbol,
      name,
      type,
      price: last.close,
      changePct,
      gapPct: changePct,
      volume: last.volume * 20,
      relVolume: 1.0,
      momentumScore: changePct >= 0 ? 18 : -18,
      signalTags: ["CACHED"],
      live: false,
      source: "SIM",
    };
  }
}

export async function getPremarketScan(): Promise<{
  updatedAt: string;
  liveCount: number;
  items: PremarketItem[];
}> {
  const hit = getCached<{ updatedAt: string; liveCount: number; items: PremarketItem[] }>("premarket:all");
  if (hit) return hit;

  const allTargets: Array<{ symbol: string; name: string; type: AssetType }> = [
    ...STOCK_UNIVERSE.map((s) => ({ ...s, type: "stock" as const })),
    ...CRYPTO_UNIVERSE.map((c) => ({ ...c, type: "crypto" as const })),
  ];

  const items = await Promise.all(allTargets.map((t) => fetchOneScannerItem(t.symbol, t.name, t.type)));
  items.sort((a, b) => Math.abs(b.gapPct) + Math.abs(b.changePct) - (Math.abs(a.gapPct) + Math.abs(a.changePct)));

  const liveCount = items.filter((i) => i.live).length;
  return setCached("premarket:all", { updatedAt: new Date().toISOString(), liveCount, items }, 6000);
}

export async function getLiveQuotes(symbols?: string[]): Promise<{ updatedAt: string; quotes: QuoteItem[] }> {
  const scan = await getPremarketScan();
  const map = new Map(scan.items.map((i) => [i.symbol, i]));
  const wanted = symbols && symbols.length > 0 ? symbols.map((s) => s.toUpperCase()) : scan.items.map((i) => i.symbol);

  const quotes: QuoteItem[] = await Promise.all(
    wanted.slice(0, 24).map(async (sym) => {
      const existing = map.get(sym);
      if (existing) {
        return {
          symbol: existing.symbol,
          name: existing.name,
          type: existing.type,
          price: existing.price,
          changePct: existing.changePct,
          preMarketPrice: existing.preMarketPrice,
          preMarketChangePercent: existing.preMarketChangePercent,
          volume: existing.volume,
          live: existing.live,
          source: existing.source,
        };
      }
      const c = await getLiveCandles(sym, "1m");
      return {
        symbol: c.symbol,
        name: c.symbol,
        type: c.type,
        price: c.price,
        changePct: c.changePct,
        preMarketPrice: c.preMarketPrice,
        preMarketChangePercent: c.preMarketChangePercent,
        volume: c.candles[c.candles.length - 1]?.volume ?? 0,
        live: c.live,
        source: c.source,
      };
    })
  );

  return { updatedAt: scan.updatedAt, quotes };
}

function decodeXml(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const BULL_WORDS = /(surge|rally|soar|jump|gain|bull|breakout|record|beat|upgrade|buy|growth|higher|boom|rebound|approve|inflow|adoption|rise|climb)/i;
const BEAR_WORDS = /(drop|plunge|crash|fall|bear|slump|miss|downgrade|sell|warning|hack|lawsuit|decline|lower|fear|outflow|cut|tumble|sink|risk)/i;
const CRYPTO_WORDS = /(bitcoin|btc|ethereum|eth|solana|sol|crypto|blockchain|defi|xrp|doge|coinbase|binance|token|altcoin|stablecoin|web3)/i;
const TICKER_REGEX = /(SPY|QQQ|NVDA|TSLA|PLTR|AMD|AAPL|MSFT|META|COIN|MSTR|SMCI|SOFI|OKLO|BTC|ETH|SOL|XRP|DOGE|SUI|AVAX|LINK)/g;

function scoreSentiment(title: string): "BULLISH" | "BEARISH" | "NEUTRAL" {
  const b = BULL_WORDS.test(title);
  const s = BEAR_WORDS.test(title);
  if (b && !s) return "BULLISH";
  if (s && !b) return "BEARISH";
  return "NEUTRAL";
}

function parseRss(xml: string, defaultSource: string, defaultCat: "stock" | "crypto"): NewsItem[] {
  const items: NewsItem[] = [];
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  for (const raw of itemMatches.slice(0, 20)) {
    const titleMatch = raw.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = raw.match(/<link>([\s\S]*?)<\/link>/i);
    const pubMatch = raw.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
    const sourceMatch = raw.match(/<source[^>]*>([\s\S]*?)<\/source>/i);
    const title = titleMatch ? decodeXml(titleMatch[1]) : "";
    const link = linkMatch ? decodeXml(linkMatch[1]) : "";
    if (!title || !link) continue;
    const pubDate = pubMatch ? new Date(decodeXml(pubMatch[1])) : new Date();
    const publishedAt = isNaN(pubDate.getTime()) ? new Date().toISOString() : pubDate.toISOString();
    const source = sourceMatch ? decodeXml(sourceMatch[1]) : defaultSource;
    const category: "stock" | "crypto" = defaultCat === "crypto" || CRYPTO_WORDS.test(title) ? "crypto" : "stock";
    const tickers = Array.from(new Set(title.toUpperCase().match(TICKER_REGEX) ?? [])).slice(0, 4);
    items.push({
      id: Buffer.from(title.slice(0, 48)).toString("base64").replace(/[^a-zA-Z0-9]/g, "").slice(0, 16),
      title,
      link,
      source,
      publishedAt,
      category,
      sentiment: scoreSentiment(title),
      tickers,
    });
  }
  return items;
}

export async function getLiveNews(): Promise<{ updatedAt: string; live: boolean; items: NewsItem[] }> {
  const hit = getCached<{ updatedAt: string; live: boolean; items: NewsItem[] }>("news:all");
  if (hit) return hit;

  const feeds: Array<{ url: string; source: string; cat: "stock" | "crypto" }> = [
    {
      url: "https://feeds.finance.yahoo.com/rss/2.0/headline?s=SPY,QQQ,NVDA,TSLA,AAPL,PLTR,AMD,COIN,BTC-USD,ETH-USD,SOL-USD&region=US&lang=en-US",
      source: "Yahoo Finance",
      cat: "stock",
    },
    {
      url: "https://cointelegraph.com/rss",
      source: "Cointelegraph",
      cat: "crypto",
    },
    {
      url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
      source: "CNBC Markets",
      cat: "stock",
    },
  ];

  const settled = await Promise.allSettled(
    feeds.map(async (f) => {
      const xml = await fetchText(f.url, 5500);
      return parseRss(xml, f.source, f.cat);
    })
  );

  const seen = new Set<string>();
  const all: NewsItem[] = [];
  for (const s of settled) {
    if (s.status === "fulfilled") {
      for (const item of s.value) {
        const key = item.title.toLowerCase().slice(0, 60);
        if (!seen.has(key)) {
          seen.add(key);
          all.push(item);
        }
      }
    }
  }

  all.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  const live = all.length > 0;
  const items = live
    ? all.slice(0, 36)
    : [
        {
          id: "fallback-1",
          title: "Market telemetry online — awaiting live RSS headline sync",
          link: "https://finance.yahoo.com",
          source: "Jarvis Intel",
          publishedAt: new Date().toISOString(),
          category: "stock" as const,
          sentiment: "NEUTRAL" as const,
          tickers: ["SPY", "QQQ"],
        },
      ];

  return setCached("news:all", { updatedAt: new Date().toISOString(), live, items }, 30000);
}
