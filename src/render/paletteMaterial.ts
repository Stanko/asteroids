import { Color, ShaderMaterial, Vector3 } from "three";
import type { AppParams } from "../params";
import { setUniformColor } from "./color";

type ShadingParams = Pick<
  AppParams,
  "palette" | "toonSteps" | "lightIntensity" | "highlightAmount" | "highlightOpacity"
>;

// Fixed ambient term added to diffuse before quantizing. It used to be a param
// (default 0.1); keeping the same value keeps existing sprites identical.
const AMBIENT = 0.1;

export function createPaletteToonMaterial(lightDirection: Vector3): ShaderMaterial {
  return new ShaderMaterial({
    name: "PaletteToonMaterial",
    uniforms: {
      uPalette: { value: Array.from({ length: 5 }, () => new Color()) },
      uToonSteps: { value: 4 },
      uLightDir: { value: lightDirection.clone().normalize() },
      uLightIntensity: { value: 1 },
      uHighlightAmount: { value: 0 },
      uHighlightOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;

      void main() {
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPalette[5];
      uniform float uToonSteps;
      uniform vec3 uLightDir;
      uniform float uLightIntensity;
      uniform float uHighlightAmount;
      uniform float uHighlightOpacity;

      varying vec3 vWorldNormal;

      void main() {
        vec3 n = normalize(vWorldNormal);
        float diffuse = max(dot(n, uLightDir), 0.0);
        float lit = clamp(${AMBIENT.toFixed(3)} + diffuse * uLightIntensity, 0.0, 1.0);

        // Quantize combined lighting into toon bands, then map bands onto the 5 colors.
        float steps = max(uToonSteps, 2.0);
        float bucket = min(floor(lit * steps), steps - 1.0);
        int paletteIndex = int(floor(bucket / (steps - 1.0) * 4.999));
        vec3 toonColor = uPalette[paletteIndex];

        // Discrete highlight: binary mask, only inside the brightest toon band.
        float highlightThreshold = mix(1.001, 0.82, clamp(uHighlightAmount, 0.0, 1.0));
        float highlightMask = step(highlightThreshold, diffuse) * step(steps - 1.001, bucket);
        float highlightBlend = highlightMask * clamp(uHighlightOpacity, 0.0, 1.0);

        gl_FragColor = vec4(mix(toonColor, vec3(1.0), highlightBlend), 1.0);
      }
    `,
  });
}

export function updatePaletteToonMaterial(
  material: ShaderMaterial,
  params: ShadingParams,
): void {
  const { uniforms } = material;
  params.palette.forEach((hex, i) => setUniformColor(uniforms.uPalette.value[i], hex));
  uniforms.uToonSteps.value = params.toonSteps;
  uniforms.uLightIntensity.value = params.lightIntensity;
  uniforms.uHighlightAmount.value = params.highlightAmount;
  uniforms.uHighlightOpacity.value = params.highlightOpacity;
}
