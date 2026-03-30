import {
  layoutNextLine,
  prepareWithSegments,
  type LayoutCursor,
  type PreparedTextWithSegments,
} from '@chenglou/pretext';

import type { ProjectedSlot } from './geometry';

export type PreparedLayout = {
  font: string;
  prepared: PreparedTextWithSegments;
  text: string;
};

export type PositionedTextLine = ProjectedSlot & {
  measuredWidth: number;
  text: string;
};

function initialCursor(): LayoutCursor {
  return { segmentIndex: 0, graphemeIndex: 0 };
}

export function createPreparedLayout(text: string, font: string): PreparedLayout {
  return {
    font,
    prepared: prepareWithSegments(text, font),
    text,
  };
}

export function layoutSlots(
  preparedLayout: PreparedLayout,
  slots: ProjectedSlot[]
): PositionedTextLine[] {
  let cursor = initialCursor();
  const lines: PositionedTextLine[] = [];

  for (const slot of slots) {
    if (slot.width < 6) {
      continue;
    }

    let line = layoutNextLine(preparedLayout.prepared, cursor, slot.width);

    if (line === null) {
      cursor = initialCursor();
      line = layoutNextLine(preparedLayout.prepared, cursor, slot.width);
    }

    if (line === null) {
      continue;
    }

    lines.push({
      ...slot,
      measuredWidth: line.width,
      text: line.text,
    });

    cursor = line.end;
  }

  return lines;
}
