export function buildEmojiStream(
  emojiPool: string[],
  length: number,
  random: () => number = Math.random
): string {
  const filtered = emojiPool.map((emoji) => emoji.replace(/\s+/g, '')).filter(Boolean);

  if (filtered.length === 0 || length <= 0) {
    return '';
  }

  let stream = '';
  for (let index = 0; index < length; index += 1) {
    const nextIndex = Math.min(filtered.length - 1, Math.floor(random() * filtered.length));
    stream += filtered[nextIndex]!;
  }

  return stream;
}
