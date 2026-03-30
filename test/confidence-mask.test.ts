import { describe, expect, it } from 'vitest';

import {
  blendConfidenceMask,
  thresholdConfidenceMask,
} from '../src/core/confidence-mask';

describe('blendConfidenceMask', () => {
  it('smooths the current frame against the previous frame', () => {
    const previous = new Float32Array([0, 1, 0.5]);
    const current = new Float32Array([1, 0, 0.25]);

    expect(Array.from(blendConfidenceMask(previous, current, 0.25))).toEqual([
      0.25,
      0.75,
      0.4375,
    ]);
  });

  it('returns the current values when no previous mask is available', () => {
    const current = new Float32Array([0.2, 0.4]);

    expect(Array.from(blendConfidenceMask(null, current, 0.3))).toEqual(Array.from(current));
  });
});

describe('thresholdConfidenceMask', () => {
  it('converts confidence values into a binary foreground mask', () => {
    const confidence = new Float32Array([0.2, 0.6, 0.5, 0.95]);

    expect(Array.from(thresholdConfidenceMask(confidence, 0.55))).toEqual([0, 1, 0, 1]);
  });
});
