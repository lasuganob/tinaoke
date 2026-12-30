export const APP_NAME = "Karaoke App";

/**
 * Approved room defaults (decision_register.md UX26, UX36-38, UX49, BR09, P14).
 * Values are single-source constants; server/SQL enforces all invariants.
 */
export const ROOM_DEFAULTS = {
  countdownSeconds: 5,
  countdownMinSeconds: 3,
  countdownMaxSeconds: 10,
  scoreRevealSeconds: 5,
  scoringEnabled: true,
  celebrationSoundEnabled: true,
  singerNameMinLength: 2,
  singerNameMaxLength: 24,
  roomNameMinLength: 1,
  roomNameMaxLength: 60,
} as const;

export const SINGER_COLOR_KEYS = [
  "violet",
  "pink",
  "blue",
  "green",
  "amber",
  "cyan",
  "red",
  "indigo",
  "orange",
  "teal",
  "lime",
  "rose",
] as const;

export type SingerColorKey = (typeof SINGER_COLOR_KEYS)[number];

export interface SingerColorOption {
  readonly key: SingerColorKey;
  readonly label: string;
  readonly swatch: string;
  readonly textOnSwatch: string;
  readonly ring: string;
}

/**
 * Approved 12-color singer identity palette (P08 / TBD-008, UI_UX_STANDARDS.md).
 * Shared colors are allowed (UX34); names must always be displayed alongside color.
 */
export const SINGER_COLORS: Record<SingerColorKey, SingerColorOption> = {
  violet: {
    key: "violet",
    label: "Violet",
    swatch: "#8B5CF6",
    textOnSwatch: "#0D0D12",
    ring: "#C4B5FD",
  },
  pink: {
    key: "pink",
    label: "Pink",
    swatch: "#EC4899",
    textOnSwatch: "#0D0D12",
    ring: "#F9A8D4",
  },
  blue: {
    key: "blue",
    label: "Blue",
    swatch: "#3B82F6",
    textOnSwatch: "#0D0D12",
    ring: "#93C5FD",
  },
  green: {
    key: "green",
    label: "Green",
    swatch: "#22C55E",
    textOnSwatch: "#0D0D12",
    ring: "#86EFAC",
  },
  amber: {
    key: "amber",
    label: "Amber",
    swatch: "#F59E0B",
    textOnSwatch: "#0D0D12",
    ring: "#FDE68A",
  },
  cyan: {
    key: "cyan",
    label: "Cyan",
    swatch: "#06B6D4",
    textOnSwatch: "#0D0D12",
    ring: "#67E8F9",
  },
  red: {
    key: "red",
    label: "Red",
    swatch: "#EF4444",
    textOnSwatch: "#FFFFFF",
    ring: "#FCA5A5",
  },
  indigo: {
    key: "indigo",
    label: "Indigo",
    swatch: "#6366F1",
    textOnSwatch: "#FFFFFF",
    ring: "#A5B4FC",
  },
  orange: {
    key: "orange",
    label: "Orange",
    swatch: "#F97316",
    textOnSwatch: "#0D0D12",
    ring: "#FDBA74",
  },
  teal: {
    key: "teal",
    label: "Teal",
    swatch: "#14B8A6",
    textOnSwatch: "#0D0D12",
    ring: "#5EEAD4",
  },
  lime: {
    key: "lime",
    label: "Lime",
    swatch: "#84CC16",
    textOnSwatch: "#0D0D12",
    ring: "#BEF264",
  },
  rose: {
    key: "rose",
    label: "Rose",
    swatch: "#F43F5E",
    textOnSwatch: "#FFFFFF",
    ring: "#FDA4AF",
  },
};

export const SINGER_COLOR_LIST: readonly SingerColorOption[] = SINGER_COLOR_KEYS.map(
  (key) => SINGER_COLORS[key],
);
