# Agent Instructions

## Goal
Build a Vite + TypeScript + three.js app that generates a procedural 3D asteroid, previews it with a pixel-art postprocessing pipeline, and exports a deterministic PNG sprite sheet of rotated frames.

## Non-negotiables
- Determinism is required:
  - Use provided alea RNG for ALL randomness.
  - Do not use Math.random.
  - Lock rendering settings that can vary by device:
    - renderer.setPixelRatio(1)
    - fixed color space/tone mapping settings (keep consistent in preview + export)
- Orthographic camera fixed on +Z axis, with a square frame that maps to exactly `exportSizePx` pixels.
  - The preview renders the same frame, scaled up by an integer factor, so preview == export.
- User can rotate asteroid freely (drag rotates the mesh); pan/zoom disabled.
- Export:
  - PNG with transparent background.
  - Sprite sheet grid, 12 columns then wrap.
  - All frames are cropped to one shared rectangle: the bounding box of every non-transparent pixel across all frames, made symmetric around the frame center (rotation pivot stays at the cell center).
  - Each cell contains 1px padding on all sides (no extra margins between cells beyond that).
  - Rotation steps are around the asteroid's Z axis; light stays fixed.
  - Starting orientation is the current user-set orientation.
- Preview overlay (game collision circles):
  - Drawn on a separate 2D canvas.
  - Must not appear in export.

## Rendering pipeline
- Postprocessing must match the three.js pixel-art example referenced by the user.
- Expose params for depth-edge strength and normal-edge strength.
- Edge outlines use two editable colors (shadow / light, picked by brightness threshold), plus a silhouette outline color.

## Shading
- Use a 5-color grayscale palette by default.
- Provide UI to edit the 5 palette colors.
- Toon steps quantize lighting intensity (fixed ambient 0.1 + diffuse). Optional discrete highlight on the brightest band. No rim lighting unless explicitly added later.

## Mesh generation
- Produce a “blobby rock” asteroid:
  - Start from a sphere/icosphere and deform using multiple smooth noise layers.
  - No crater logic.
  - Ensure it does not obviously read as a deformed sphere (use low-frequency silhouette change + secondary noise).
- After generation, auto-scale and center so it fits inside a fixed world-space box (times `size`).

## Params and persistence
- `src/params.ts` is the single source of truth: defaults, numeric ranges (shared with the UI), presets, validation.
- The last config is saved to localStorage (debounced) and restored on load.
- The URL is not updated while editing. "Copy share link" builds a query string with every param; on load it is applied, saved, and removed from the address bar.

## UI
- Use Tweakpane v4 (+ @tweakpane/plugin-essentials for button grids), bound directly to the params object.
- Controls:
  - presets: sm / md / lg
  - asteroid: seed, distortion, size, Random seed, Randomize
  - shading: toonSteps, light intensity, highlight amount/opacity
  - palette[5] color pickers
  - outline: silhouette color, depthEdgeStrength, normalEdgeStrength, shadow/light colors, light threshold
  - animation: exportSizePx, rotationSteps, previewFps, show overlay (off by default), Play/Pause
  - buttons: Copy share link, Reset to defaults, Export sprite sheet
- Preview background is always a checkerboard.
- On screens 1000px+ wide, the preview canvas shifts left (away from the pane) by 25% of its width.

## Deliverables
- Working dev server via Vite.
- Export produces a downloadable PNG sprite sheet.
- Reasonable code organization and comments where determinism/pipeline nuances matter.
