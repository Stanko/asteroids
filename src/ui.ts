import { Pane, type FolderApi } from "tweakpane";
import * as EssentialsPlugin from "@tweakpane/plugin-essentials";
import {
  type AppParams,
  type NumberKey,
  type PresetName,
  NUMBER_RANGES,
  PRESET_NAMES,
} from "./params";

export type UiHandlers = {
  /** Called after the pane has written a new value into `params[key]`. */
  onChange: (key: keyof AppParams) => void;
  onRandomize: () => void;
  onRandomizeSeed: () => void;
  onPreset: (preset: PresetName) => void;
  onTogglePlay: () => void;
  onShare: () => Promise<boolean>;
  onReset: () => void;
  onExport: () => void;
};

export type AppUi = {
  /** Re-read every bound value from `params` (after presets, randomize, reset). */
  refresh: () => void;
  setPlaying: (playing: boolean) => void;
};

/** The pane binds directly to `params` and mutates it in place. */
export function createUi(params: AppParams, handlers: UiHandlers): AppUi {
  const pane = new Pane({ title: "Pixel Art Asteroids" });
  pane.registerPlugin(EssentialsPlugin);

  // pane.refresh() re-emits "change" for every value that moved; those changes came
  // from the app itself, so they must not be reported back to it.
  let refreshing = false;
  const changed = (key: keyof AppParams) => {
    if (!refreshing) handlers.onChange(key);
  };

  const number = (folder: FolderApi, key: NumberKey, label: string) =>
    folder
      .addBinding(params, key, { ...NUMBER_RANGES[key], label })
      .on("change", () => changed(key));

  const color = (
    folder: FolderApi,
    key: "silhouetteOutlineColor" | "outlineShadowColor" | "outlineLightColor",
    label: string,
  ) =>
    folder.addBinding(params, key, { label }).on("change", () => changed(key));

  const presets = pane.addBlade({
    view: "buttongrid",
    size: [PRESET_NAMES.length, 1],
    cells: (x: number) => ({ title: PRESET_NAMES[x] }),
    label: "preset",
  }) as EssentialsPlugin.ButtonGridApi;
  presets.on("click", (ev) => handlers.onPreset(PRESET_NAMES[ev.index[0]]));

  const asteroid = pane.addFolder({ title: "Asteroid" });
  asteroid
    .addBinding(params, "seed", { label: "seed" })
    .on("change", () => changed("seed"));
  number(asteroid, "distortion", "distortion");
  number(asteroid, "size", "size");
  const randomize = asteroid.addBlade({
    view: "buttongrid",
    size: [2, 1],
    cells: (x: number) => ({ title: x === 0 ? "Random seed" : "Randomize" }),
  }) as EssentialsPlugin.ButtonGridApi;
  randomize.on("click", (ev) =>
    ev.index[0] === 0 ? handlers.onRandomizeSeed() : handlers.onRandomize(),
  );

  const shading = pane.addFolder({ title: "Shading" });
  number(shading, "toonSteps", "toon steps");
  number(shading, "lightIntensity", "light");
  number(shading, "highlightAmount", "highlight");
  number(shading, "highlightOpacity", "highlight α");

  const palette = pane.addFolder({ title: "Palette" });
  params.palette.forEach((_, index) => {
    palette
      .addBinding(params.palette, index, { label: `${index}` })
      .on("change", () => changed("palette"));
  });

  const outline = pane.addFolder({ title: "Outline" });
  color(outline, "silhouetteOutlineColor", "silhouette");
  number(outline, "depthEdgeStrength", "depth edge");
  number(outline, "normalEdgeStrength", "normal edge");
  color(outline, "outlineShadowColor", "shadow");
  color(outline, "outlineLightColor", "light");
  number(outline, "outlineLightThreshold", "light threshold");

  const animation = pane.addFolder({ title: "Animation" });
  number(animation, "exportSizePx", "frame px");
  number(animation, "rotationSteps", "frames");
  number(animation, "previewFps", "preview fps");
  animation
    .addBinding(params, "showOverlay", { label: "show overlay" })
    .on("change", () => changed("showOverlay"));
  const playButton = animation
    .addButton({ title: "Play" })
    .on("click", () => handlers.onTogglePlay());

  pane.addBlade({ view: "separator" });
  const shareButton = pane.addButton({ title: "Copy share link" });
  shareButton.on("click", async () => {
    const ok = await handlers.onShare();
    shareButton.title = ok ? "Copied!" : "Copy failed";
    window.setTimeout(() => (shareButton.title = "Copy share link"), 1500);
  });
  pane
    .addButton({ title: "Reset to defaults" })
    .on("click", () => handlers.onReset());
  pane
    .addButton({ title: "Export sprite sheet" })
    .on("click", () => handlers.onExport());

  return {
    refresh: () => {
      refreshing = true;
      pane.refresh();
      refreshing = false;
    },
    setPlaying: (playing) => {
      playButton.title = playing ? "Pause" : "Play";
    },
  };
}
