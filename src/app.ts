import {
  Mesh,
  NoToneMapping,
  OrthographicCamera,
  Quaternion,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import Alea from "./utils/alea";
import { generateAsteroidGeometry } from "./asteroid/generate-asteroid";
import {
  type AppParams,
  DEFAULT_PARAMS,
  GEOMETRY_KEYS,
  PRESETS,
  sanitizeSeed,
} from "./params";
import { createShareUrl, loadInitialParams, saveParams } from "./persistence";
import { PixelArtPipeline } from "./render/post";
import {
  createPaletteToonMaterial,
  updatePaletteToonMaterial,
} from "./render/paletteMaterial";
import { exportSpriteSheet } from "./render/export";
import { attachDragRotation } from "./rotation";
import { createUi } from "./ui";

// The camera frame is always square and maps to exactly `exportSizePx` pixels, both in
// the preview (scaled up by an integer factor) and in the export.
const VIEW_HALF_SIZE = 1.65;
const CAMERA_DISTANCE = 5;
const MAX_PREVIEW_PX = 600;
const LIGHT_DIRECTION = new Vector3(0.45, 0.3, 1.0).normalize();
const AXIS_Z = new Vector3(0, 0, 1);
const SAVE_DEBOUNCE_MS = 200;
// Collision radii of the game the sprites are made for, in sprite pixels.
const COLLISION_RADII_PX = [10, 14, 18];

export function initApp(root: HTMLElement): void {
  const viewport = document.createElement("div");
  viewport.className = "viewport";
  const webglCanvas = document.createElement("canvas");
  const overlayCanvas = document.createElement("canvas");
  overlayCanvas.className = "overlay";
  viewport.append(webglCanvas, overlayCanvas);
  root.replaceChildren(viewport);

  const renderer = new WebGLRenderer({
    canvas: webglCanvas,
    alpha: true,
    antialias: false,
    powerPreference: "high-performance",
  });
  // Locked so preview and export look the same on every device.
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NoToneMapping;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new OrthographicCamera(
    -VIEW_HALF_SIZE,
    VIEW_HALF_SIZE,
    VIEW_HALF_SIZE,
    -VIEW_HALF_SIZE,
    0.1,
    50,
  );
  camera.position.set(0, 0, CAMERA_DISTANCE);
  camera.lookAt(0, 0, 0);

  const params = loadInitialParams();
  const material = createPaletteToonMaterial(LIGHT_DIRECTION);
  const asteroid = new Mesh(generateAsteroidGeometry(params), material);
  scene.add(asteroid);
  const pipeline = new PixelArtPipeline();

  let playing = false;
  let animationFrame = 0;
  let animationLastStepMs = 0;
  const animationStart = new Quaternion();
  const animationStep = new Quaternion();
  let saveTimer = 0;
  let exporting = false;

  const ui = createUi(params, {
    onChange: (key) => {
      if (key === "seed") {
        const seed = sanitizeSeed(params.seed);
        if (seed !== params.seed) {
          params.seed = seed;
          ui.refresh();
        }
      }
      update(GEOMETRY_KEYS.has(key));
    },
    onRandomizeSeed: () => setParams({ seed: randomSeed() }),
    onRandomize: () => {
      const random = Alea(`randomize|${params.seed}|${Date.now()}`);
      setParams({
        seed: randomSeed(),
        distortion: Math.round((0.45 + random() * 4.55) * 1000) / 1000,
      });
    },
    onPreset: (name) => setParams(PRESETS[name]),
    onReset: () => setParams(DEFAULT_PARAMS),
    onTogglePlay: () => (playing ? stopAnimation() : startAnimation()),
    onShare: async () => {
      const url = createShareUrl(params);
      try {
        await navigator.clipboard.writeText(url);
        return true;
      } catch {
        // Clipboard can be blocked; let the user copy the link by hand.
        window.prompt("Share link", url);
        return false;
      }
    },
    onExport: async () => {
      if (exporting) return;
      exporting = true;
      try {
        // While playing, export from the orientation the animation started at.
        if (playing) asteroid.quaternion.copy(animationStart);
        const filename = await exportSpriteSheet({
          renderer,
          pipeline,
          scene,
          camera,
          asteroid,
          params,
        });
        console.info(`Exported ${filename}`);
      } catch (error) {
        console.error("Sprite sheet export failed.", error);
      } finally {
        exporting = false;
      }
    },
  });

  attachDragRotation(overlayCanvas, asteroid, stopAnimation);

  window.addEventListener("keydown", (event) => {
    const tag = document.activeElement?.tagName.toLowerCase() ?? "";
    if (["input", "textarea", "button", "select"].includes(tag)) return;
    if (event.key === "Enter") playing ? stopAnimation() : startAnimation();
  });
  window.addEventListener("resize", layoutPreview);

  update(false);
  renderLoop();

  /** Copies values into the shared params object (the UI is bound to it). */
  function setParams(patch: Partial<AppParams>): void {
    const { palette, ...rest } = patch;
    Object.assign(params, rest);
    // Mutate the palette in place: the UI holds a reference to this array.
    if (palette) params.palette.splice(0, palette.length, ...palette);
    ui.refresh();
    update(true);
  }

  /** Pushes params into the mesh, shaders and preview layout, then saves them. */
  function update(regenerate: boolean): void {
    if (regenerate) {
      const previous = asteroid.geometry;
      asteroid.geometry = generateAsteroidGeometry(params);
      previous.dispose();
    }
    updatePaletteToonMaterial(material, params);
    pipeline.setParams(params);
    layoutPreview();

    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => saveParams(params), SAVE_DEBOUNCE_MS);
  }

  function randomSeed(): string {
    const random = Alea(`seed|${params.seed}|${Date.now()}`);
    const id = Math.floor(random() * 0xffffffff)
      .toString(36)
      .toUpperCase();
    return `asteroid-${id.padStart(7, "0")}`;
  }

  /** Sizes the preview to the largest integer multiple of the export frame that fits. */
  function layoutPreview(): void {
    const bounds = viewport.getBoundingClientRect();
    const available = Math.min(MAX_PREVIEW_PX, bounds.width, bounds.height);
    const pixelSize = Math.max(1, Math.floor(available / params.exportSizePx));
    const size = params.exportSizePx * pixelSize;

    if (
      webglCanvas.width !== size ||
      pipeline.getSize().pixelSize !== pixelSize
    ) {
      renderer.setSize(size, size, false);
      pipeline.setSize(size, size, pixelSize);
      overlayCanvas.width = size;
      overlayCanvas.height = size;
    }
    drawOverlay(pixelSize);
  }

  /**
   * 2D overlay on its own canvas, so it can never end up in the export. The canvas
   * stays in place when hidden because it also receives the rotation drags.
   */
  function drawOverlay(pixelSize: number): void {
    const context = overlayCanvas.getContext("2d");
    if (!context) return;
    const center = overlayCanvas.width / 2;
    context.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    if (!params.showOverlay) return;
    context.lineWidth = 1;
    COLLISION_RADII_PX.forEach((radius, i) => {
      context.beginPath();
      context.arc(center, center, radius * pixelSize, 0, Math.PI * 2);
      context.strokeStyle = `rgba(250,50,${250 - i * 100},0.5)`;
      context.stroke();
    });
  }

  function renderLoop(): void {
    requestAnimationFrame(renderLoop);
    if (playing) advanceAnimation(performance.now());
    pipeline.render(renderer, scene, camera, null);
  }

  function startAnimation(): void {
    playing = true;
    animationFrame = 0;
    animationLastStepMs = performance.now();
    animationStart.copy(asteroid.quaternion);
    ui.setPlaying(true);
  }

  function stopAnimation(): void {
    playing = false;
    ui.setPlaying(false);
  }

  /** Steps through the same rotations the export renders, at `previewFps`. */
  function advanceAnimation(nowMs: number): void {
    const stepMs = 1000 / params.previewFps;
    const elapsedSteps = Math.floor((nowMs - animationLastStepMs) / stepMs);
    if (elapsedSteps > 0) {
      animationFrame = (animationFrame + elapsedSteps) % params.rotationSteps;
      animationLastStepMs += elapsedSteps * stepMs;
    }
    const angle = (animationFrame * Math.PI * 2) / params.rotationSteps;
    animationStep.setFromAxisAngle(AXIS_Z, angle);
    asteroid.quaternion.copy(animationStart).multiply(animationStep);
  }
}
