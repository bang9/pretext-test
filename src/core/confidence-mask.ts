export function blendConfidenceMask(
  previous: Float32Array | null,
  current: Float32Array,
  alpha: number
): Float32Array {
  if (!previous || previous.length !== current.length) {
    return new Float32Array(current);
  }

  const blended = new Float32Array(current.length);
  for (let index = 0; index < current.length; index += 1) {
    blended[index] = previous[index]! + (current[index]! - previous[index]!) * alpha;
  }

  return blended;
}

export function thresholdConfidenceMask(
  confidence: Float32Array,
  threshold: number
): Uint8Array {
  const mask = new Uint8Array(confidence.length);

  for (let index = 0; index < confidence.length; index += 1) {
    mask[index] = confidence[index]! >= threshold ? 1 : 0;
  }

  return mask;
}
