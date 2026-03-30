import { describe, expect, it } from 'vitest';

import {
  EMOJI_MODES,
  cycleEmojiMode,
  resolveEmojiPool,
  toggleAccumulatedEmoji,
  type EmojiMode,
} from '../src/core/emoji-mode';

describe('EMOJI_MODES', () => {
  it('keeps the button order stable', () => {
    expect(EMOJI_MODES).toEqual(['single', 'random', 'accumulate']);
  });
});

describe('cycleEmojiMode', () => {
  it('cycles through single, random, and accumulate modes', () => {
    let mode: EmojiMode = 'single';
    mode = cycleEmojiMode(mode);
    expect(mode).toBe('random');
    mode = cycleEmojiMode(mode);
    expect(mode).toBe('accumulate');
    mode = cycleEmojiMode(mode);
    expect(mode).toBe('single');
  });
});

describe('resolveEmojiPool', () => {
  const allEmojis = ['❤️', '🫧', '🪩'];

  it('uses the full pool in random mode', () => {
    expect(resolveEmojiPool('random', allEmojis, '🫧', ['🫧'])).toEqual(allEmojis);
  });

  it('uses only the selected emoji in single mode', () => {
    expect(resolveEmojiPool('single', allEmojis, '🪩', ['❤️', '🪩'])).toEqual(['🪩']);
  });

  it('uses the accumulated selection in accumulate mode', () => {
    expect(resolveEmojiPool('accumulate', allEmojis, '🫧', ['❤️', '🪩'])).toEqual([
      '❤️',
      '🪩',
    ]);
  });
});

describe('toggleAccumulatedEmoji', () => {
  it('adds a new emoji to the accumulated selection', () => {
    expect(toggleAccumulatedEmoji(['❤️'], '🫧')).toEqual(['❤️', '🫧']);
  });

  it('removes an active emoji when more than one emoji is selected', () => {
    expect(toggleAccumulatedEmoji(['❤️', '🫧'], '❤️')).toEqual(['🫧']);
  });

  it('keeps at least one emoji selected', () => {
    expect(toggleAccumulatedEmoji(['❤️'], '❤️')).toEqual(['❤️']);
  });
});
