import { describe, expect, it } from 'vitest';

import { buildConfidencePreviewPixels, buildMaskPreviewPixels } from '../src/core/mask-preview';

describe('buildMaskPreviewPixels', () => {
  it('maps foreground and background to distinct rgba values', () => {
    const pixels = buildMaskPreviewPixels(
      new Uint8Array([
        0, 1,
        1, 0,
      ]),
      2,
      2
    );

    expect(Array.from(pixels)).toEqual([
      19, 30, 37, 255,
      236, 94, 44, 255,
      236, 94, 44, 255,
      19, 30, 37, 255,
    ]);
  });
});

describe('buildConfidencePreviewPixels', () => {
  it('uses confidence as the overlay alpha', () => {
    const pixels = buildConfidencePreviewPixels(new Float32Array([0, 0.5, 1]), 3, 1);

    expect(Array.from(pixels)).toEqual([
      236, 94, 44, 0,
      236, 94, 44, 128,
      236, 94, 44, 255,
    ]);
  });
});
