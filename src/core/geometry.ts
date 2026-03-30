export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type ProjectedRow = {
  x: number;
  y: number;
  width: number;
};

export type ProjectedSlot = ProjectedRow & {
  key: string;
  rowIndex: number;
  slotIndex: number;
};

function roundTo(value: number, precision = 100): number {
  return Math.round(value * precision) / precision;
}

export function fitContainRect(
  sourceWidth: number,
  sourceHeight: number,
  stageWidth: number,
  stageHeight: number,
  padding: number
): Rect {
  const innerWidth = Math.max(0, stageWidth - padding * 2);
  const innerHeight = Math.max(0, stageHeight - padding * 2);
  const scale = Math.min(innerWidth / sourceWidth, innerHeight / sourceHeight);
  const width = roundTo(sourceWidth * scale);
  const height = roundTo(sourceHeight * scale);

  return {
    x: roundTo((stageWidth - width) / 2),
    y: roundTo((stageHeight - height) / 2),
    width,
    height,
  };
}

export function smoothRowBounds(
  previous: ProjectedRow[],
  next: ProjectedRow[],
  alpha: number
): ProjectedRow[] {
  if (previous.length === 0) {
    return next;
  }

  return next.map((row, index) => {
    const prior = previous[index];
    if (!prior) {
      return row;
    }

    return {
      x: prior.x + (row.x - prior.x) * alpha,
      y: row.y,
      width: prior.width + (row.width - prior.width) * alpha,
    };
  });
}

export function smoothProjectedSlots(
  previous: ProjectedSlot[],
  next: ProjectedSlot[],
  alpha: number
): ProjectedSlot[] {
  if (previous.length === 0) {
    return next;
  }

  const previousByKey = new Map(previous.map((slot) => [slot.key, slot] as const));

  return next.map((slot) => {
    const prior = previousByKey.get(slot.key);
    if (!prior) {
      return slot;
    }

    return {
      ...slot,
      x: prior.x + (slot.x - prior.x) * alpha,
      width: prior.width + (slot.width - prior.width) * alpha,
    };
  });
}
