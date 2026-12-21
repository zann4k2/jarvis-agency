export type SymbolGroup = "crypto" | "stocks" | "memes";
export type Timeframe = "1s" | "5s" | "15s" | "30s" | "1m" | "5m" | "15m";

export interface MarketSymbol {
  symbol: string;
  name: string;
  group: SymbolGroup;
  price: number;
  change24h: number;
  vol24h: string;
  seed: number;
  volatility: number;
  verdict: "BUY" | "SELL" | "WAIT";
  note: string;
}

export interface CandlePoint {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface IndicatorPoint extends CandlePoint {
  idx: number;
  ema9: number | null;
  ema21: number | null;
  vwap: number | null;
  marker: "BUY" | "SELL" | null;
}

export interface DeskAgent {
  id: string;
  name: string;
  short: string;
  glyph: string;
  color: string;
  status: string;
  detail: string;
  sectionId: string;
}

export interface CityWeather {
  city: string;
  region: string;
  lat: number;
  lon: number;
  tz: string;
  tempF: number;
  feelsF: number;
  condition: string;
  humidity: number;
  windMph: number;
  highF: number;
  lowF: number;
}

export const SYMBOLS: MarketSymbol[] = [
  { symbol: "SOL", name: "Solana", group: "crypto", price: 188.42, change24h: 4.82, vol24h: "$4.9B", seed: 101, volatility: 0.012, verdict: "BUY", note: "EMA9 above EMA21 and session VWAP." },
  { symbol: "BTC", name: "Bitcoin", group: "crypto", price: 96420.0, change24h: 1.94, vol24h: "$34.2B", seed: 102, volatility: 0.007, verdict: "BUY", note: "Holding higher lows above session VWAP." },
  { symbol: "ETH", name: "Ethereum", group: "crypto", price: 3418.5, change24h: 1.12, vol24h: "$18.1B", seed: 103, volatility: 0.008, verdict: "WAIT", note: "Consolidating near 21-EMA resistance." },
  { symbol: "AVAX", name: "Avalanche", group: "crypto", price: 42.15, change24h: 3.15, vol24h: "$780M", seed: 104, volatility: 0.014, verdict: "BUY", note: "Breakout above the intraday range." },
  { symbol: "LINK", name: "Chainlink", group: "crypto", price: 24.88, change24h: 2.64, vol24h: "$920M", seed: 105, volatility: 0.011, verdict: "BUY", note: "Relative strength versus ETH." },
  { symbol: "SUI", name: "Sui", group: "crypto", price: 4.36, change24h: 5.41, vol24h: "$1.6B", seed: 106, volatility: 0.016, verdict: "BUY", note: "Momentum continuation with rising volume." },
  { symbol: "DOGE", name: "Dogecoin", group: "crypto", price: 0.342, change24h: -0.84, vol24h: "$2.8B", seed: 107, volatility: 0.015, verdict: "WAIT", note: "Sideways chop around VWAP." },
  { symbol: "XRP", name: "XRP", group: "crypto", price: 2.28, change24h: 0.92, vol24h: "$5.1B", seed: 108, volatility: 0.012, verdict: "WAIT", note: "Awaiting clean volume expansion." },
  { symbol: "ADA", name: "Cardano", group: "crypto", price: 0.945, change24h: -1.35, vol24h: "$890M", seed: 109, volatility: 0.013, verdict: "SELL", note: "Trading under EMA21 and VWAP." },
  { symbol: "NEAR", name: "Near Protocol", group: "crypto", price: 5.74, change24h: 2.08, vol24h: "$440M", seed: 110, volatility: 0.014, verdict: "WAIT", note: "Testing the upper channel bound." },
  { symbol: "NVDA", name: "NVIDIA", group: "stocks", price: 138.6, change24h: 2.45, vol24h: "$28.4B", seed: 201, volatility: 0.009, verdict: "BUY", note: "Leading semiconductor momentum." },
  { symbol: "TSLA", name: "Tesla", group: "stocks", price: 421.3, change24h: 3.12, vol24h: "$31.2B", seed: 202, volatility: 0.015, verdict: "BUY", note: "High-beta continuation above VWAP." },
  { symbol: "SPY", name: "SPDR S&P 500", group: "stocks", price: 598.4, change24h: 0.68, vol24h: "$29.0B", seed: 203, volatility: 0.004, verdict: "BUY", note: "Bullish macro regime." },
  { symbol: "QQQ", name: "Invesco QQQ", group: "stocks", price: 521.9, change24h: 0.95, vol24h: "$21.5B", seed: 204, volatility: 0.005, verdict: "BUY", note: "Tech breadth remains constructive." },
  { symbol: "TQQQ", name: "ProShares 3x QQQ", group: "stocks", price: 82.45, change24h: 2.84, vol24h: "$4.6B", seed: 205, volatility: 0.014, verdict: "BUY", note: "Levered candidate sized to the fixed ticket." },
  { symbol: "PLTR", name: "Palantir", group: "stocks", price: 76.2, change24h: 4.18, vol24h: "$6.8B", seed: 206, volatility: 0.016, verdict: "BUY", note: "Trend intact above EMA9." },
  { symbol: "MSTR", name: "Strategy", group: "stocks", price: 364.1, change24h: 3.76, vol24h: "$9.4B", seed: 207, volatility: 0.02, verdict: "BUY", note: "BTC proxy tracking spot strength." },
  { symbol: "COIN", name: "Coinbase", group: "stocks", price: 279.8, change24h: 2.19, vol24h: "$3.1B", seed: 208, volatility: 0.015, verdict: "WAIT", note: "Near prior-day high resistance." },
  { symbol: "AAPL", name: "Apple", group: "stocks", price: 251.4, change24h: 0.54, vol24h: "$11.2B", seed: 209, volatility: 0.005, verdict: "WAIT", note: "Low-volatility drift." },
  { symbol: "AMD", name: "AMD", group: "stocks", price: 124.8, change24h: -1.12, vol24h: "$5.4B", seed: 210, volatility: 0.012, verdict: "SELL", note: "Lagging peers below EMA21." },
  { symbol: "META", name: "Meta Platforms", group: "stocks", price: 604.2, change24h: 1.38, vol24h: "$8.9B", seed: 211, volatility: 0.008, verdict: "BUY", note: "Clean VWAP bounce." },
  { symbol: "PENGU", name: "Pudgy Penguins", group: "memes", price: 0.0318, change24h: 18.4, vol24h: "$412M", seed: 301, volatility: 0.032, verdict: "BUY", note: "Sample 1h volume leader." },
  { symbol: "FARTCOIN", name: "Fartcoin", group: "memes", price: 0.892, change24h: 14.2, vol24h: "$288M", seed: 302, volatility: 0.036, verdict: "BUY", note: "Elevated social velocity." },
  { symbol: "WIF", name: "dogwifhat", group: "memes", price: 2.14, change24h: 6.7, vol24h: "$510M", seed: 303, volatility: 0.025, verdict: "BUY", note: "Liquidity gate passed." },
  { symbol: "BONK", name: "Bonk", group: "memes", price: 0.0000342, change24h: 5.1, vol24h: "$365M", seed: 304, volatility: 0.024, verdict: "WAIT", note: "Steady Solana beta." },
  { symbol: "POPCAT", name: "Popcat", group: "memes", price: 0.845, change24h: 3.9, vol24h: "$174M", seed: 305, volatility: 0.027, verdict: "WAIT", note: "Holding VWAP support." },
  { symbol: "PEPE", name: "Pepe", group: "memes", price: 0.0000189, change24h: 4.4, vol24h: "$1.4B", seed: 306, volatility: 0.022, verdict: "BUY", note: "ETH meme bellwether pushing higher." },
  { symbol: "PNUT", name: "Peanut the Squirrel", group: "memes", price: 0.678, change24h: -3.2, vol24h: "$215M", seed: 307, volatility: 0.031, verdict: "SELL", note: "Lost EMA21." },
  { symbol: "MOODENG", name: "Moo Deng", group: "memes", price: 0.284, change24h: -2.4, vol24h: "$94M", seed: 308, volatility: 0.029, verdict: "SELL", note: "Below VWAP." },
  { symbol: "BOME", name: "Book of Meme", group: "memes", price: 0.00742, change24h: 1.8, vol24h: "$118M", seed: 309, volatility: 0.025, verdict: "WAIT", note: "Range-bound." },
  { symbol: "SPX", name: "SPX6900", group: "memes", price: 0.785, change24h: 9.6, vol24h: "$82M", seed: 310, volatility: 0.03, verdict: "BUY", note: "Rising sample boost score." },
];

export const CITIES: CityWeather[] = [
  { city: "New York", region: "USA · Markets", lat: 40.71, lon: -74.01, tz: "America/New_York", tempF: 39, feelsF: 33, condition: "Clear", humidity: 48, windMph: 9, highF: 44, lowF: 31 },
  { city: "Chicago", region: "USA · Central", lat: 41.88, lon: -87.63, tz: "America/Chicago", tempF: 34, feelsF: 28, condition: "Windy", humidity: 61, windMph: 16, highF: 38, lowF: 27 },
  { city: "Los Angeles", region: "USA · Pacific", lat: 34.05, lon: -118.24, tz: "America/Los_Angeles", tempF: 66, feelsF: 65, condition: "Clear", humidity: 54, windMph: 6, highF: 71, lowF: 53 },
  { city: "London", region: "UK · FX", lat: 51.51, lon: -0.13, tz: "Europe/London", tempF: 45, feelsF: 41, condition: "Light Rain", humidity: 82, windMph: 12, highF: 48, lowF: 40 },
  { city: "Frankfurt", region: "EU · Markets", lat: 50.11, lon: 8.68, tz: "Europe/Berlin", tempF: 41, feelsF: 37, condition: "Cloudy", humidity: 74, windMph: 8, highF: 44, lowF: 36 },
  { city: "Tokyo", region: "Japan · Asia", lat: 35.68, lon: 139.65, tz: "Asia/Tokyo", tempF: 49, feelsF: 46, condition: "Clear", humidity: 52, windMph: 8, highF: 54, lowF: 41 },
  { city: "Singapore", region: "Asia · Crypto", lat: 1.35, lon: 103.82, tz: "Asia/Singapore", tempF: 84, feelsF: 90, condition: "Humid", humidity: 81, windMph: 5, highF: 88, lowF: 77 },
  { city: "Sydney", region: "Australia", lat: -33.87, lon: 151.21, tz: "Australia/Sydney", tempF: 74, feelsF: 74, condition: "Partly Cloudy", humidity: 64, windMph: 13, highF: 79, lowF: 66 },
];

export const DESK_AGENTS: DeskAgent[] = [
  { id: "controller", name: "Controller", short: "CTRL", glyph: "◎", color: "#22d3ee", status: "On duty", detail: "Synchronizes the ten desk units and keeps ticket previews inside each workspace risk rules.", sectionId: "sec-desk" },
  { id: "stocks", name: "Stock Day Desk", short: "STK", glyph: "↗", color: "#fbbf24", status: "Preview only", detail: "Fixed-size stock tickets with the workspace stop-loss and take-profit. Execution stays outside this terminal.", sectionId: "sec-engines" },
  { id: "markets", name: "Stocks & Crypto Autopilot", short: "S+C", glyph: "⬢", color: "#a78bfa", status: "Armed", detail: "Major stocks and crypto only. Memecoins stay on the meme engines.", sectionId: "sec-engines" },
  { id: "meme-auto", name: "Meme Leader Autopilot", short: "MEME", glyph: "◉", color: "#34d399", status: "Scanning", detail: "Watches the sample 1h meme volume leader and sizes preview tickets from workspace risk rules.", sectionId: "sec-engines" },
  { id: "copy", name: "Copy Trade Desk", short: "COPY", glyph: "⧉", color: "#f472b6", status: "Watching", detail: "Copies only safety-filtered leader setups into the ticket calculator. No live signing.", sectionId: "sec-engines" },
  { id: "scout", name: "Bonding-Curve Scout", short: "SCOUT", glyph: "⌖", color: "#34d399", status: "3 curves", detail: "Tracks sample bonding curves near graduation with mint and freeze checks.", sectionId: "sec-scout" },
  { id: "flow", name: "Flow Watch", short: "FLOW", glyph: "◐", color: "#fb7185", status: "Timing feed", detail: "Public trader tape used for timing context only. Never blind copy-trading.", sectionId: "sec-traders" },
  { id: "news", name: "Market News", short: "NEWS", glyph: "✦", color: "#38bdf8", status: "Watching", detail: "Monitors sample macro headlines and qualifying graduation alerts.", sectionId: "sec-social" },
  { id: "social", name: "Social Scout", short: "SOC", glyph: "⬡", color: "#f472b6", status: "Active", detail: "Sample social boosts and large-account engagement across meme names.", sectionId: "sec-social" },
  { id: "risk", name: "Risk Officer", short: "RISK", glyph: "⬣", color: "#fbbf24", status: "Guardrail on", detail: "Enforces read-only wallets, public addresses only, and per-workspace kill switches.", sectionId: "sec-wallets" },
];

export const BONDING = [
  { ticker: "NOVA", name: "Nova Signal", progress: 87.4, mcap: "$58.2K", liq: "$19.4K", mintRevoked: true, freezeRevoked: true, buzz: "High · 3 boosts", price: 0.0000582 },
  { ticker: "ORBIT", name: "Orbit Pulse", progress: 74.1, mcap: "$41.8K", liq: "$14.1K", mintRevoked: true, freezeRevoked: true, buzz: "Med · socials claimed", price: 0.0000418 },
  { ticker: "TURBO9", name: "Turbo Nine", progress: 62.8, mcap: "$29.5K", liq: "$10.8K", mintRevoked: true, freezeRevoked: false, buzz: "Caution · freeze flag", price: 0.0000295 },
];

export const TRADERS = [
  { name: "Tape Lead", addr: "7xKq…m2Pa", usd: "$418.2K", pnl7d: "+$64.1K", winRate: "71%", lastAction: "BUY PENGU · 14m ago", holdings: 38 },
  { name: "Desk Alpha", addr: "9pLm…4nQe", usd: "$291.5K", pnl7d: "+$38.9K", winRate: "66%", lastAction: "BUY WIF · 28m ago", holdings: 21 },
  { name: "Sol Tape", addr: "3vRt…8cHs", usd: "$164.9K", pnl7d: "+$19.5K", winRate: "63%", lastAction: "SELL PNUT · 41m ago", holdings: 14 },
];

export const SOCIAL = [
  { token: "PENGU", source: "Sample social tape", score: 94, detail: "Large-account engagement in the last hour. Sample 1h volume leader." },
  { token: "FARTCOIN", source: "Sample social tape", score: 88, detail: "High reply velocity across crypto-native accounts." },
  { token: "SPX", source: "Sample social tape", score: 79, detail: "Persistent community activity and a clean liquidity gate." },
  { token: "PNUT", source: "Sample social tape", score: 52, detail: "Cooling engagement and trading below EMA21." },
];

export function generateCandles(sym: MarketSymbol, tf: Timeframe): IndicatorPoint[] {
  const tfMult: Record<Timeframe, number> = {
    "1s": 0.18, "5s": 0.32, "15s": 0.5, "30s": 0.72, "1m": 1, "5m": 1.6, "15m": 2.4,
  };
  let s = sym.seed * 9301 + tf.charCodeAt(0) * 497;
  const rnd = (): number => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const count = 48;
  const stepVol = sym.volatility * (tfMult[tf] ?? 1) * 0.45;
  const drift = sym.change24h >= 0 ? stepVol * 0.14 : -stepVol * 0.12;
  const raw: CandlePoint[] = [];
  let p = sym.price * (1 - drift * count * 0.65);

  for (let i = 0; i < count; i++) {
    const open = p;
    const shock = (rnd() - 0.48) * stepVol * 2 + drift;
    const close = Math.max(open * 0.0001, open * (1 + shock));
    const wickUp = rnd() * stepVol * 0.85;
    const wickDn = rnd() * stepVol * 0.85;
    const high = Math.max(open, close) * (1 + wickUp);
    const low = Math.min(open, close) * (1 - wickDn);
    const volume = Math.round((0.6 + rnd() * 1.8) * 10000);
    raw.push({ time: "-" + (count - 1 - i) + tf.slice(-1), open, high, low, close, volume });
    p = close;
  }

  const lastClose = raw[raw.length - 1]?.close || sym.price;
  const scale = sym.price / lastClose;
  const scaled = raw.map((c) => ({
    ...c,
    open: c.open * scale,
    high: c.high * scale,
    low: c.low * scale,
    close: c.close * scale,
  }));

  let ema9: number | null = null;
  let ema21: number | null = null;
  let pv = 0;
  let vol = 0;
  const out: IndicatorPoint[] = scaled.map((pt, i) => {
    ema9 = ema9 === null ? pt.close : pt.close * (2 / 10) + ema9 * (1 - 2 / 10);
    ema21 = ema21 === null ? pt.close : pt.close * (2 / 22) + ema21 * (1 - 2 / 22);
    pv += ((pt.high + pt.low + pt.close) / 3) * pt.volume;
    vol += pt.volume;
    return {
      ...pt,
      idx: i,
      ema9: i >= 8 ? ema9 : null,
      ema21: i >= 20 ? ema21 : null,
      vwap: vol > 0 ? pv / vol : null,
      marker: null,
    };
  });

  for (let i = 21; i < out.length; i++) {
    const prev = out[i - 1];
    const cur = out[i];
    const back = out[i - 5];
    if (!prev || !cur || !back || prev.ema9 === null || prev.ema21 === null || cur.ema9 === null || cur.ema21 === null) continue;
    const crossedUp = prev.ema9 <= prev.ema21 && cur.ema9 > cur.ema21;
    const crossedDown = prev.ema9 >= prev.ema21 && cur.ema9 < cur.ema21;
    const momentum = back.close > 0 ? ((cur.close - back.close) / back.close) * 100 : 0;
    if (crossedUp && (cur.vwap === null || cur.close >= cur.vwap) && momentum > 0) cur.marker = "BUY";
    else if (crossedDown && (cur.vwap === null || cur.close <= cur.vwap) && momentum < 0) cur.marker = "SELL";
  }
  return out;
}

export function fmtPrice(n: number): string {
  if (n >= 1000) return "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (n >= 0.01) return "$" + n.toFixed(4);
  return "$" + n.toPrecision(3);
}

export function sampleHoldings(address: string, chain: string): { asset: string; qty: string; usd: string }[] {
  let seed = 0;
  for (let i = 0; i < address.length; i++) seed = (seed * 33 + address.charCodeAt(i)) >>> 0;
  const native = chain === "solana" ? "SOL" : chain === "btc" ? "BTC" : "ETH";
  const qty = ((seed % 900) / 100 + 0.12).toFixed(chain === "btc" ? 4 : 2);
  const usd = "$" + (((seed % 5000) + 120) ).toLocaleString("en-US");
  return [
    { asset: native, qty, usd },
    { asset: "USDC", qty: String((seed % 800) + 40), usd: "$" + ((seed % 800) + 40) },
  ];
}

export function shortAddr(address: string): string {
  if (address.length <= 12) return address;
  return address.slice(0, 6) + "…" + address.slice(-4);
}
