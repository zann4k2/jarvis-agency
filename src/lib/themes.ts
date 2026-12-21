export type ThemeId = "quantum-cyan" | "cyber-violet" | "emerald-matrix" | "solar-gold";

export const THEME_META: Record<ThemeId, { label: string; accent: string; accent2: string }> = {
  "quantum-cyan": { label: "Quantum Cyan", accent: "#38bdf8", accent2: "#a78bfa" },
  "cyber-violet": { label: "Cyber Violet", accent: "#a78bfa", accent2: "#f472b6" },
  "emerald-matrix": { label: "Emerald Matrix", accent: "#34d399", accent2: "#22d3ee" },
  "solar-gold": { label: "Solar Gold", accent: "#fbbf24", accent2: "#fb7185" },
};

export function applyTheme(theme: ThemeId): void {
  const meta = THEME_META[theme] ?? THEME_META["quantum-cyan"];
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.setProperty("--accent", meta.accent);
  root.style.setProperty("--accent-2", meta.accent2);
}
