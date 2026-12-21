const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SOLANA_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EVM_RE = /^0x[a-fA-F0-9]{40}$/;
const BTC_RE = /^(bc1[a-z0-9]{25,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/;
const SYMBOL_RE = /^[A-Z0-9.]{1,12}$/;
const SEED_RE = /\b([a-z]{3,}\s+){11,23}[a-z]{3,}\b/i;

export const THEMES = ["quantum-cyan", "cyber-violet", "emerald-matrix", "solar-gold"] as const;
export type ThemeId = (typeof THEMES)[number];

export const ENGINE_KEYS = ["meme-auto", "copy-bot", "markets"] as const;
export type EngineKey = (typeof ENGINE_KEYS)[number];

export const CHAINS = ["solana", "evm", "btc"] as const;
export type ChainId = (typeof CHAINS)[number];

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isEmail(value: string): boolean {
  return EMAIL_RE.test(value) && value.length <= 120;
}

export function isPassword(value: string): boolean {
  return value.length >= 8 && value.length <= 128;
}

export function looksLikeSecret(value: string): boolean {
  const text = value.trim();
  if (!text) return false;
  if (SEED_RE.test(text)) return true;
  if (/\b(private[\s_-]?key|seed[\s_-]?phrase|mnemonic|secret[\s_-]?key|recovery[\s_-]?phrase)\b/i.test(text)) {
    return true;
  }
  if (/^[0-9a-fA-F]{64}$/.test(text)) return true;
  if (/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(text)) return true;
  return false;
}

export function isWalletAddress(chain: ChainId, address: string): boolean {
  const value = address.trim();
  if (looksLikeSecret(value)) return false;
  if (chain === "solana") return SOLANA_RE.test(value);
  if (chain === "evm") return EVM_RE.test(value);
  return BTC_RE.test(value);
}

export function normalizeSymbol(value: string): string {
  return value.trim().toUpperCase();
}

export function isSymbol(value: string): boolean {
  return SYMBOL_RE.test(value);
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function cleanLabel(value: string, max = 48): string {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

export function cleanAgencyName(value: string): string {
  const name = value.replace(/\s+/g, " ").trim().slice(0, 40);
  return name || "Jarvis Agency";
}

export function isTheme(value: string): value is ThemeId {
  return (THEMES as readonly string[]).includes(value);
}

export function isEngineKey(value: string): value is EngineKey {
  return (ENGINE_KEYS as readonly string[]).includes(value);
}

export function isChain(value: string): value is ChainId {
  return (CHAINS as readonly string[]).includes(value);
}
