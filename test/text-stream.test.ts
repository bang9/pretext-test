import { describe, expect, it } from 'vitest';

import { buildEmojiStream } from '../src/core/text-stream';

describe('buildEmojiStream', () => {
  it('builds a no-space emoji stream from a deterministic random source', () => {
    const sequence = [0, 0.51, 0.99, 0.1];
    let cursor = 0;

    expect(
      buildEmojiStream(['😀', '🫧', '🪩'], 4, () => {
        const value = sequence[cursor];
        cursor += 1;
        return value!;
      })
    ).toBe('😀🫧🪩😀');
  });

  it('returns an empty stream when no emoji are provided', () => {
    expect(buildEmojiStream([], 10)).toBe('');
  });

  it('repeats a single selected emoji for the whole stream', () => {
    expect(buildEmojiStream(['❤️'], 4, () => 0.6)).toBe('❤️❤️❤️❤️');
  });
});
