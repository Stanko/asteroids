import { LinearSRGBColorSpace, type Color } from "three";

/**
 * Puts a picked hex color into a shader uniform unchanged.
 *
 * three.js normally converts sRGB hex colors to linear for lighting math, and only its
 * built-in materials convert back when drawing. Our shaders are custom: toon bands just
 * pick palette colors and the composite writes them out as is. So the colors stay in
 * sRGB from start to end, and the exported pixels are exactly the picked hex values.
 */
export function setUniformColor(color: Color, hex: string): void {
  color.setStyle(hex, LinearSRGBColorSpace);
}
