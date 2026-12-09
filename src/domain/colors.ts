// Palette retained from the Cloock port (Tailwind 400 shades, neutral 600); see THIRD_PARTY_LICENSES.md.
export const COLORS = {
  slate: "#94a3b8",
  neutral: "#525252",
  orange: "#fb923c",
  yellow: "#facc15",
  amber: "#fbbf24",
  lime: "#a3e635",
  green: "#4ade80",
  emerald: "#34d399",
  teal: "#2dd4bf",
  cyan: "#22d3ee",
  sky: "#38bdf8",
  blue: "#60a5fa",
  indigo: "#818cf8",
  violet: "#a78bfa",
  purple: "#c084fc",
  fuchsia: "#e879f9",
  pink: "#f472b6",
  rose: "#fb7185",
} as const;

export type ColorName = keyof typeof COLORS;
export const COLOR_NAMES = Object.keys(COLORS) as ColorName[];
