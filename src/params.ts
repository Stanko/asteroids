export type HexColor = `#${string}`;
export type Palette = [HexColor, HexColor, HexColor, HexColor, HexColor];

export type AppParams = {
  seed: string;
  distortion: number;
  size: number;

  toonSteps: number;
  lightIntensity: number;
  highlightAmount: number;
  highlightOpacity: number;

  depthEdgeStrength: number;
  normalEdgeStrength: number;
  outlineLightThreshold: number;
  silhouetteOutlineColor: HexColor;
  outlineShadowColor: HexColor;
  outlineLightColor: HexColor;

  palette: Palette;

  exportSizePx: number;
  rotationSteps: number;
  previewFps: number;
  /** Preview only: draws the collision circles over the asteroid. */
  showOverlay: boolean;
};

type KeysOfType<T> = {
  [K in keyof AppParams]: AppParams[K] extends T ? K : never;
}[keyof AppParams];

export type NumberKey = KeysOfType<number>;
export type ColorKey = KeysOfType<HexColor>;

export type NumberRange = { min: number; max: number; step: number };

export const DEFAULT_PARAMS: AppParams = {
  seed: "asteroid-0001",
  distortion: 0.85,
  size: 0.85,

  toonSteps: 4,
  lightIntensity: 0.9,
  highlightAmount: 0,
  highlightOpacity: 0,

  depthEdgeStrength: 1,
  normalEdgeStrength: 0,
  outlineLightThreshold: 0.3,
  // The colors the sprites always had. Before colors were passed through unchanged,
  // the defaults read lighter (#9EB9FF, #1D1C1C, #959196, #767178, #9F999F, #B3B0B2,
  // #CCCACF, #DBD6DA) but rendered as these.
  silhouetteOutlineColor: "#577CFF",
  outlineShadowColor: "#030303",
  outlineLightColor: "#4D484E",

  palette: ["#2E2A30", "#585158", "#736F72", "#9A979F", "#B5ABB3"],

  exportSizePx: 44,
  rotationSteps: 24,
  previewFps: 8,
  showOverlay: false,
};

// Single source of truth for numeric limits: used by validation and by the UI sliders.
// Step 1 means integer; every other step rounds to 3 decimals so values stay canonical.
export const NUMBER_RANGES: Record<NumberKey, NumberRange> = {
  distortion: { min: 0, max: 5, step: 0.001 },
  size: { min: 0.4, max: 1.2, step: 0.001 },

  toonSteps: { min: 2, max: 8, step: 1 },
  lightIntensity: { min: 0, max: 3, step: 0.001 },
  highlightAmount: { min: 0, max: 1, step: 0.001 },
  highlightOpacity: { min: 0, max: 1, step: 0.001 },

  depthEdgeStrength: { min: 0, max: 1, step: 0.001 },
  normalEdgeStrength: { min: 0, max: 1, step: 0.001 },
  outlineLightThreshold: { min: 0, max: 1, step: 0.001 },

  exportSizePx: { min: 16, max: 256, step: 1 },
  rotationSteps: { min: 1, max: 256, step: 1 },
  previewFps: { min: 1, max: 30, step: 1 },
};

const COLOR_KEYS: ColorKey[] = [
  "silhouetteOutlineColor",
  "outlineShadowColor",
  "outlineLightColor",
];

/** Params that change the mesh (everything else only touches uniforms). */
export const GEOMETRY_KEYS: ReadonlySet<keyof AppParams> = new Set([
  "seed",
  "distortion",
  "size",
]);

export const PRESET_NAMES = ["sm", "md", "lg"] as const;
export type PresetName = (typeof PRESET_NAMES)[number];

const PRESET_BASE: Partial<AppParams> = {
  distortion: 1.5,
  size: 0.85,
  toonSteps: 4,
  lightIntensity: 0.9,
  highlightAmount: 0,
  highlightOpacity: 0,
};

export const PRESETS: Record<PresetName, Partial<AppParams>> = {
  sm: { ...PRESET_BASE, exportSizePx: 44 },
  md: { ...PRESET_BASE, exportSizePx: 64 },
  lg: {
    ...PRESET_BASE,
    exportSizePx: 76,
    lightIntensity: 0.85,
    highlightAmount: 0.066,
    highlightOpacity: 0.115,
    size: 1,
  },
};

const HEX_COLOR_PATTERN = /^#[0-9A-F]{6}$/;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

export function sanitizeSeed(raw: unknown): string {
  if (typeof raw !== "string") return DEFAULT_PARAMS.seed;
  const cleaned = raw.replace(CONTROL_CHARS, "").trim().slice(0, 64);
  return cleaned.length > 0 ? cleaned : DEFAULT_PARAMS.seed;
}

/** Accepts "#rrggbb" or "rrggbb" (share links omit the "#"), returns "#RRGGBB". */
function normalizeHexColor(raw: unknown, fallback: HexColor): HexColor {
  if (typeof raw !== "string") return fallback;
  let value = raw.trim().toUpperCase();
  if (!value.startsWith("#")) value = `#${value}`;
  return HEX_COLOR_PATTERN.test(value) ? (value as HexColor) : fallback;
}

function normalizeNumber(
  raw: unknown,
  fallback: number,
  { min, max, step }: NumberRange,
): number {
  const value =
    typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const clamped = Math.min(max, Math.max(min, value));
  return step === 1 ? Math.round(clamped) : Math.round(clamped * 1000) / 1000;
}

/**
 * Turns any untrusted input (localStorage JSON, share link) into valid params.
 * Unknown keys are dropped, missing or invalid ones fall back to defaults.
 */
export function normalizeParams(raw: unknown): AppParams {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const result = cloneParams(DEFAULT_PARAMS);

  result.seed = sanitizeSeed(source.seed);

  for (const key of Object.keys(NUMBER_RANGES) as NumberKey[]) {
    result[key] = normalizeNumber(
      source[key],
      DEFAULT_PARAMS[key],
      NUMBER_RANGES[key],
    );
  }

  for (const key of COLOR_KEYS) {
    result[key] = normalizeHexColor(source[key], DEFAULT_PARAMS[key]);
  }

  const palette = Array.isArray(source.palette) ? source.palette : [];
  result.palette = DEFAULT_PARAMS.palette.map((color, index) =>
    normalizeHexColor(palette[index], color),
  ) as Palette;

  // Share links carry booleans as strings.
  result.showOverlay =
    source.showOverlay === true || source.showOverlay === "true";

  return result;
}

export function cloneParams(params: AppParams): AppParams {
  return { ...params, palette: [...params.palette] };
}
