import {
  NearestFilter,
  Quaternion,
  Vector3,
  WebGLRenderTarget,
  type Camera,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from "three";
import { normalizeParams, type AppParams } from "../params";
import type { PixelArtPipeline } from "./post";

const COLUMNS = 12;
const PADDING = 1;
const AXIS_Z = new Vector3(0, 0, 1);

type ExportOptions = {
  renderer: WebGLRenderer;
  pipeline: PixelArtPipeline;
  scene: Scene;
  camera: Camera;
  asteroid: Object3D;
  params: AppParams;
};

type Rect = { x: number; y: number; width: number; height: number };

/**
 * Renders `rotationSteps` frames (starting from the asteroid's current orientation,
 * rotating around its Z axis, light fixed), crops them all to the same rectangle that
 * fits the largest frame, and downloads them as a PNG grid with 1px padding per cell.
 */
export async function exportSpriteSheet(options: ExportOptions): Promise<string> {
  const { params, asteroid } = options;
  const frameSize = params.exportSizePx;
  const frames = renderFrames(options);
  const crop = findSharedCrop(frames, frameSize);

  const cols = Math.min(COLUMNS, frames.length);
  const rows = Math.ceil(frames.length / cols);
  const cellWidth = crop.width + PADDING * 2;
  const cellHeight = crop.height + PADDING * 2;

  const sheet = document.createElement("canvas");
  sheet.width = cols * cellWidth;
  sheet.height = rows * cellHeight;
  const context = sheet.getContext("2d");
  if (!context) throw new Error("Unable to create 2D context for sprite sheet.");

  frames.forEach((pixels, i) => {
    const cellX = (i % cols) * cellWidth + PADDING;
    const cellY = Math.floor(i / cols) * cellHeight + PADDING;
    // putImageData copies raw pixels (no blending), so transparency is preserved exactly.
    context.putImageData(
      new ImageData(pixels, frameSize, frameSize),
      cellX - crop.x,
      cellY - crop.y,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
    );
  });

  const q = asteroid.quaternion;
  const orientation = [q.x, q.y, q.z, q.w].map((v) => v.toFixed(4)).join(",");
  // The overlay toggle doesn't affect the image, so keep it out of the filename hash.
  const { showOverlay: _, ...imageParams } = normalizeParams(params);
  const hash = fnv1a(`${JSON.stringify(imageParams)}|${orientation}`);
  const filename = `asteroid_${hash}.png`;

  await downloadCanvas(sheet, filename);
  return filename;
}

/**
 * Uses the same camera and pipeline as the preview, with pixelSize 1, so each frame is
 * pixel-identical to what the preview shows. Returns top-down RGBA buffers.
 */
function renderFrames(options: ExportOptions): Uint8ClampedArray<ArrayBuffer>[] {
  const { renderer, pipeline, scene, camera, asteroid, params } = options;
  const frameSize = params.exportSizePx;
  const frameCount = params.rotationSteps;

  const target = new WebGLRenderTarget(frameSize, frameSize, {
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    generateMipmaps: false,
  });
  const previewSize = pipeline.getSize();
  const startOrientation = asteroid.quaternion.clone();
  const step = new Quaternion();
  const buffer = new Uint8Array(frameSize * frameSize * 4);
  const frames: Uint8ClampedArray<ArrayBuffer>[] = [];

  pipeline.setSize(frameSize, frameSize, 1);

  try {
    for (let i = 0; i < frameCount; i += 1) {
      step.setFromAxisAngle(AXIS_Z, (i * Math.PI * 2) / frameCount);
      asteroid.quaternion.copy(startOrientation).multiply(step);
      asteroid.updateMatrixWorld(true);

      pipeline.render(renderer, scene, camera, target);
      renderer.readRenderTargetPixels(target, 0, 0, frameSize, frameSize, buffer);
      frames.push(flipY(buffer, frameSize));
    }
  } finally {
    asteroid.quaternion.copy(startOrientation);
    asteroid.updateMatrixWorld(true);
    pipeline.setSize(previewSize.width, previewSize.height, previewSize.pixelSize);
    target.dispose();
  }

  return frames;
}

/**
 * Bounding box of all non-transparent pixels across every frame, expanded to be
 * symmetric around the frame center so the rotation pivot stays at the cell center.
 */
function findSharedCrop(
  frames: Uint8ClampedArray<ArrayBuffer>[],
  size: number,
): Rect {
  let minX = size;
  let minY = size;
  let maxX = -1;
  let maxY = -1;

  for (const pixels of frames) {
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (pixels[(y * size + x) * 4 + 3] === 0) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0) return { x: 0, y: 0, width: size, height: size };

  const marginX = Math.min(minX, size - 1 - maxX);
  const marginY = Math.min(minY, size - 1 - maxY);
  return {
    x: marginX,
    y: marginY,
    width: size - marginX * 2,
    height: size - marginY * 2,
  };
}

/** WebGL reads rows bottom-up; canvas ImageData is top-down. */
function flipY(source: Uint8Array, size: number): Uint8ClampedArray<ArrayBuffer> {
  const rowSize = size * 4;
  const out = new Uint8ClampedArray(source.length);
  for (let y = 0; y < size; y += 1) {
    const srcOffset = (size - 1 - y) * rowSize;
    out.set(source.subarray(srcOffset, srcOffset + rowSize), y * rowSize);
  }
  return out;
}

async function downloadCanvas(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("PNG encoding failed.");

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Revoke on the next tick so the download has started.
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).toUpperCase();
}
