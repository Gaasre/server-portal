import type { Tint } from '@server-portal/contract';

const SIZE = 64;

/** sRGB in 0..1 to linear light. */
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/**
 * Reads one colour from an icon, once, when it is chosen. Transparent and grey pixels are skipped, the
 * dominant hue of the rest wins, and it comes back at one fixed lightness so no tile is louder than
 * another. An icon with no real colour, or one that cannot be read, gives no tint.
 */
export async function readTint(src: string): Promise<Tint | null> {
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, 0, SIZE, SIZE);
    const data = context.getImageData(0, 0, SIZE, SIZE).data;

    // Twelve hue bins of 30 degrees, each weighted by how vivid its pixels are.
    const bins = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
    let solid = 0;
    let vivid = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! < 128) continue;
      solid++;
      const r = data[i]! / 255;
      const g = data[i + 1]! / 255;
      const b = data[i + 2]! / 255;
      const max = Math.max(r, g, b);
      const chroma = max - Math.min(r, g, b);
      if (chroma < 0.18) continue;
      vivid++;
      const h = max === r ? ((g - b) / chroma) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
      const bin = bins[Math.floor(((h * 60 + 360) % 360) / 30) % 12]!;
      const w = chroma * chroma;
      bin.w += w;
      bin.r += r * w;
      bin.g += g * w;
      bin.b += b * w;
    }
    if (!solid || vivid / solid < 0.08) return null;

    let top = 0;
    for (let i = 1; i < 12; i++) if (bins[i]!.w > bins[top]!.w) top = i;
    const near = [bins[(top + 11) % 12]!, bins[top]!, bins[(top + 1) % 12]!];
    const weight = near.reduce((s, x) => s + x.w, 0);
    const [r, g, b] = (['r', 'g', 'b'] as const).map((k) =>
      linear(near.reduce((s, x) => s + x[k], 0) / weight),
    );

    // Linear sRGB to OKLab, keeping only the hue and a bounded chroma.
    const l = Math.cbrt(0.4122214708 * r! + 0.5363325363 * g! + 0.0514459929 * b!);
    const m = Math.cbrt(0.2119034982 * r! + 0.6806995451 * g! + 0.1073969566 * b!);
    const s = Math.cbrt(0.0883024619 * r! + 0.2817188376 * g! + 0.6299787005 * b!);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const C = Math.min(0.15, Math.max(0.08, Math.hypot(A, B)));
    const H = Math.round(((Math.atan2(B, A) * 180) / Math.PI + 360) % 360) % 360;
    return `oklch(0.74 ${C.toFixed(3)} ${H})`;
  } catch {
    return null;
  }
}
