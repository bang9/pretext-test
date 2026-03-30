type MaskPreviewOptions = {
  background?: readonly [number, number, number, number];
  foreground?: readonly [number, number, number, number];
};

const DEFAULT_BACKGROUND: readonly [number, number, number, number] = [19, 30, 37, 255];
const DEFAULT_FOREGROUND: readonly [number, number, number, number] = [236, 94, 44, 255];

export function buildMaskPreviewPixels(
  mask: Uint8Array,
  width: number,
  height: number,
  options: MaskPreviewOptions = {}
): Uint8ClampedArray {
  const background = options.background ?? DEFAULT_BACKGROUND;
  const foreground = options.foreground ?? DEFAULT_FOREGROUND;
  const pixels = new Uint8ClampedArray(width * height * 4);

  for (let index = 0; index < mask.length; index += 1) {
    const color = mask[index] === 0 ? background : foreground;
    const offset = index * 4;
    pixels[offset] = color[0];
    pixels[offset + 1] = color[1];
    pixels[offset + 2] = color[2];
    pixels[offset + 3] = color[3];
  }

  return pixels;
}

export function buildConfidencePreviewPixels(
  confidence: Float32Array,
  width: number,
  height: number,
  foreground: readonly [number, number, number] = [236, 94, 44]
): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4);

  for (let index = 0; index < confidence.length; index += 1) {
    const offset = index * 4;
    pixels[offset] = foreground[0];
    pixels[offset + 1] = foreground[1];
    pixels[offset + 2] = foreground[2];
    pixels[offset + 3] = Math.round(Math.max(0, Math.min(1, confidence[index]!)) * 255);
  }

  return pixels;
}
