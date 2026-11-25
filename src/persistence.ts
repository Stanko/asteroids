import {
  type AppParams,
  DEFAULT_PARAMS,
  cloneParams,
  normalizeParams,
} from "./params";

// Bump the suffix if the stored shape ever changes incompatibly.
const STORAGE_KEY = "asteroids:params:v1";

/**
 * Initial params: a share link wins, then the last config saved in localStorage,
 * then defaults. A share link is applied once and removed from the address bar.
 */
export function loadInitialParams(): AppParams {
  const shared = readShareLink(window.location.search);
  if (shared) {
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.hash,
    );
    saveParams(shared);
    return shared;
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) return normalizeParams(JSON.parse(stored));
  } catch {
    // Storage blocked or corrupt JSON: fall through to defaults.
  }

  return cloneParams(DEFAULT_PARAMS);
}

export function saveParams(params: AppParams): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(params));
  } catch {
    // Storage can be unavailable (private mode, quota); the app still works.
  }
}

/**
 * Share links carry every param (not only non-defaults), so a link keeps producing
 * the same asteroid even if defaults change later. Colors are stored without "#".
 */
export function createShareUrl(params: AppParams): string {
  const { seed, palette, ...rest } = normalizeParams(params);
  const query = new URLSearchParams({ seed });
  for (const [key, value] of Object.entries(rest)) {
    query.set(key, String(value).replace(/^#/, ""));
  }
  query.set("palette", palette.map((hex) => hex.slice(1)).join(","));

  const url = new URL(window.location.pathname, window.location.origin);
  url.search = query.toString().replaceAll("%2C", ",");
  return url.toString();
}

function readShareLink(search: string): AppParams | null {
  const query = new URLSearchParams(search);
  const raw: Record<string, unknown> = {};
  let found = false;

  for (const key of Object.keys(DEFAULT_PARAMS)) {
    const value = query.get(key);
    if (value === null) continue;
    raw[key] = key === "palette" ? value.split(",") : value;
    found = true;
  }

  return found ? normalizeParams(raw) : null;
}
