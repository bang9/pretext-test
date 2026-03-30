export type EmojiMode = 'single' | 'random' | 'accumulate';
export const EMOJI_MODES: EmojiMode[] = ['single', 'random', 'accumulate'];

export function isEmojiMode(value: string): value is EmojiMode {
  return EMOJI_MODES.includes(value as EmojiMode);
}

export function cycleEmojiMode(mode: EmojiMode): EmojiMode {
  const currentIndex = EMOJI_MODES.indexOf(mode);
  const nextIndex = (currentIndex + 1) % EMOJI_MODES.length;
  return EMOJI_MODES[nextIndex]!;
}

export function resolveEmojiPool(
  mode: EmojiMode,
  allEmojis: string[],
  selectedEmoji: string,
  accumulatedEmojis: string[]
): string[] {
  if (mode === 'random') {
    return allEmojis;
  }

  if (mode === 'accumulate') {
    return accumulatedEmojis.length > 0 ? accumulatedEmojis : [selectedEmoji];
  }

  return [selectedEmoji];
}

export function toggleAccumulatedEmoji(accumulatedEmojis: string[], emoji: string): string[] {
  if (!accumulatedEmojis.includes(emoji)) {
    return [...accumulatedEmojis, emoji];
  }

  if (accumulatedEmojis.length === 1) {
    return accumulatedEmojis;
  }

  return accumulatedEmojis.filter((value) => value !== emoji);
}
