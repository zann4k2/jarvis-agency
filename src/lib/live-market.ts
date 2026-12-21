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

export interface TechnicalIntel {
  ema9: number[];
  ema21: number[];
  vwap: number[];
  lastEma9: number;
  lastEma21: number;
  lastVwap: number;
  rsi14: number;
  volatilityPct: number;
  support: number;
  resistance: number;
  volumeDeltaPct: number;
  momentumScore: number;
  trendBias: "BULLISH" | "BEARISH" | "CONSOLIDATION";
  confidence: number;
  signals: string[];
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

// ─── Technical Intel Calculator (shared server + client) ─────────────────────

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

function calcRsi14(closes: number[]): number {
  if (closes.length < 3) return 50;
  const period = Math.min(14, closes.length - 1);
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const g = diff > 0 ? diff : 0;
    const l = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
  }
  if (avgLoss === 0) return avgGain === 0 ? 50 : 95;
  const rs = avgGain / avgLoss;
  return Math.max(0, Math.min(100, 100 - 100 / (1 + rs)));
}

export function computeTechnicalIntel(candles: Candle[]): TechnicalIntel {
  if (candles.length === 0) {
    return {
      ema9: [],
      ema21: [],
      vwap: [],
      lastEma9: 0,
      lastEma21: 0,
      lastVwap: 0,
      rsi14: 50,
      volatilityPct: 0,
      support: 0,
      resistance: 0,
      volumeDeltaPct: 0,
      momentumScore: 0,
      trendBias: "CONSOLIDATION",
      confidence: 50,
      signals: ["AWAITING TICKS"],
    };
  }

  const closes = candles.map((c) => c.close);
  const ema9 = calcEma(closes, 9);
  const ema21 = calcEma(closes, 21);
  const vwap = calcVwap(candles);
  const last = candles[candles.length - 1];
  const lastEma9 = ema9[ema9.length - 1];
  const lastEma21 = ema21[ema21.length - 1];
  const lastVwap = vwap[vwap.length - 1];
  const rsi14 = calcRsi14(closes);

  // ATR-14 volatility %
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
  const atr = atrWindow.length > 1 ? trSum / (atrWindow.length - 1) : last.high - last.low;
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

  // Momentum & Trend Scoring
  let score = 0;
  const signals: string[] = [];

  const emaDiffPct = lastEma21 > 0 ? ((lastEma9 - lastEma21) / lastEma21) * 100 : 0;
  if (emaDiffPct > 0.04) {
    score += 28;
    signals.push("EMA9 > EMA21 BULL");
  } else if (emaDiffPct < -0.04) {
    score -= 28;
    signals.push("EMA9 < EMA21 BEAR");
  }

  if (last.close > lastVwap) {
    score += 22;
    signals.push("ABOVE VWAP");
  } else if (last.close < lastVwap) {
    score -= 22;
    signals.push("BELOW VWAP");
  }

  if (rsi14 >= 68) {
    score += 12;
    signals.push("RSI OVERBOUGHT");
  } else if (rsi14 >= 54) {
    score += 20;
    signals.push("RSI MOMENTUM");
  } else if (rsi14 <= 32) {
    score -= 12;
    signals.push("RSI OVERSOLD");
  } else if (rsi14 <= 46) {
    score -= 20;
    signals.push("RSI WEAKNESS");
  }

  if (volumeDeltaPct > 18) {
    score += 18;
    signals.push("BUY VOL SURGE");
  } else if (volumeDeltaPct < -18) {
    score -= 18;
    signals.push("SELL VOL PRESSURE");
  }

  const avgVol = totalVol / Math.max(1, volSlice.length);
  if (last.volume > avgVol * 1.6) {
    signals.push("ACTIVE TICK SPIKE");
  }

  const momentumScore = Math.max(-100, Math.min(100, Math.round(score)));
  const trendBias: TechnicalIntel["trendBias"] =
    momentumScore >= 20 ? "BULLISH" : momentumScore <= -20 ? "BEARISH" : "CONSOLIDATION";
  const confidence = Math.min(97, Math.max(52, Math.round(54 + Math.abs(momentumScore) * 0.43)));

  if (signals.length === 0) signals.push("RANGE EQUILIBRIUM");

  return {
    ema9,
    ema21,
    vwap,
    lastEma9,
    lastEma21,
    lastVwap,
    rsi14: Number(rsi14.toFixed(1)),
    volatilityPct: Number(volatilityPct.toFixed(2)),
    support,
    resistance,
    volumeDeltaPct: Number(volumeDeltaPct.toFixed(1)),
    momentumScore,
    trendBias,
    confidence,
    signals: signals.slice(0, 4),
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

// ─── Deterministic Fallback Candles (only if all live APIs fail) ─────────────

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

// ─── Yahoo Finance v8 Chart Fetcher (Stocks & Crypto Fallback) ───────────────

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

// ─── Crypto Live Fetchers (Binance US -> Coinbase Exchange -> Yahoo) ─────────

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
  const gran = interval === "1m" ? 60 : 900; // Coinbase supports 60, 300, 900, 3600
  const url = `https://api.exchange.coinbase.com/products/${sym}-USD/candles?granularity=${gran}`;
  const rows = await fetchJson<Array<[number, number, number, number, number, number]>>(url, 4500);
  if (!Array.isArray(rows) || rows.length < 5) throw new Error("Coinbase empty");
  // Coinbase returns newest-first: [time, low, high, open, close, volume]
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

  // Stock path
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

// ─── Premarket & Intraday Scanner + Multi-Symbol Quotes ──────────────────────

async function fetchOneScannerItem(
  symbol: string,
  name: string,
  type: AssetType
): Promise<PremarketItem> {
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
    if (intel.trendBias === "BULLISH" && yh.changePct > 0.8) tags.push("BREAKOUT");
    if (intel.rsi14 <= 34) tags.push("OVERSOLD");
    if (tags.length === 0) tags.push(intel.trendBias === "BULLISH" ? "BULL BIAS" : intel.trendBias === "BEARISH" ? "BEAR BIAS" : "ACTIVE");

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

// ─── Live News RSS Aggregator ────────────────────────────────────────────────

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
