export type RowBound = {
  left: number;
  right: number;
  width: number;
  y: number;
};

export type MaskInterval = {
  left: number;
  right: number;
  width: number;
};

export type RowIntervalBand = {
  intervals: MaskInterval[];
  y: number;
};

const NEIGHBOR_OFFSETS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

function collectComponents(
  mask: Uint8Array,
  width: number,
  height: number
): number[][] {
  const visited = new Uint8Array(mask.length);
  const components: number[][] = [];

  for (let index = 0; index < mask.length; index += 1) {
    if (mask[index] === 0 || visited[index] === 1) {
      continue;
    }

    const queue = [index];
    const component: number[] = [];
    visited[index] = 1;

    while (queue.length > 0) {
      const current = queue.pop()!;
      const x = current % width;
      const y = Math.floor(current / width);
      component.push(current);

      for (const [dx, dy] of NEIGHBOR_OFFSETS) {
        const nextX = x + dx;
        const nextY = y + dy;

        if (nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) {
          continue;
        }

        const nextIndex = nextY * width + nextX;

        if (mask[nextIndex] === 0 || visited[nextIndex] === 1) {
          continue;
        }

        visited[nextIndex] = 1;
        queue.push(nextIndex);
      }
    }

    components.push(component);
  }

  return components;
}

function buildMaskFromComponents(maskLength: number, components: number[][]): Uint8Array {
  const output = new Uint8Array(maskLength);
  for (const component of components) {
    for (const index of component) {
      output[index] = 1;
    }
  }

  return output;
}

export function keepLargestComponent(
  mask: Uint8Array,
  width: number,
  height: number
): Uint8Array {
  const components = collectComponents(mask, width, height);
  let bestComponent: number[] = [];

  for (const component of components) {
    if (component.length > bestComponent.length) {
      bestComponent = component;
    }
  }

  return buildMaskFromComponents(mask.length, bestComponent.length > 0 ? [bestComponent] : []);
}

export function keepRelevantComponents(
  mask: Uint8Array,
  width: number,
  height: number,
  minAreaRatio = 0.18,
  minAbsoluteArea = 4
): Uint8Array {
  const components = collectComponents(mask, width, height);
  if (components.length === 0) {
    return new Uint8Array(mask.length);
  }

  const largestArea = Math.max(...components.map((component) => component.length));
  const minimumArea = Math.max(minAbsoluteArea, Math.round(largestArea * minAreaRatio));
  const relevantComponents = components.filter((component) => component.length >= minimumArea);

  return buildMaskFromComponents(mask.length, relevantComponents);
}

export function extractRowBounds(
  mask: Uint8Array,
  width: number,
  height: number,
  rows: number
): RowBound[] {
  const bounds: RowBound[] = [];

  for (let row = 0; row < rows; row += 1) {
    const startY = Math.floor((row * height) / rows);
    const endY = Math.max(startY + 1, Math.floor(((row + 1) * height) / rows));
    let left = width;
    let right = -1;

    for (let y = startY; y < endY; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (mask[y * width + x] === 0) {
          continue;
        }

        if (x < left) {
          left = x;
        }

        if (x > right) {
          right = x;
        }
      }
    }

    if (right === -1) {
      bounds.push({ left: 0, right: -1, width: 0, y: endY - 1 });
      continue;
    }

    bounds.push({
      left,
      right,
      width: right - left + 1,
      y: endY - 1,
    });
  }

  return bounds;
}

export function extractRowIntervals(
  mask: Uint8Array,
  width: number,
  height: number,
  rows: number,
  minIntervalWidth = 2,
  maxGap = 1
): RowIntervalBand[] {
  const bands: RowIntervalBand[] = [];

  for (let row = 0; row < rows; row += 1) {
    const startY = Math.floor((row * height) / rows);
    const endY = Math.max(startY + 1, Math.floor(((row + 1) * height) / rows));
    const activeColumns = new Uint8Array(width);

    for (let y = startY; y < endY; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (mask[y * width + x] === 1) {
          activeColumns[x] = 1;
        }
      }
    }

    const rawIntervals: MaskInterval[] = [];
    let start = -1;
    for (let x = 0; x < width; x += 1) {
      if (activeColumns[x] === 1 && start === -1) {
        start = x;
      }

      const isRunEnd = start !== -1 && (x === width - 1 || activeColumns[x + 1] === 0);
      if (!isRunEnd) {
        continue;
      }

      const right = activeColumns[x] === 1 ? x : x - 1;
      rawIntervals.push({
        left: start,
        right,
        width: right - start + 1,
      });
      start = -1;
    }

    const merged: MaskInterval[] = [];
    for (const interval of rawIntervals) {
      const previous = merged[merged.length - 1];
      if (previous && interval.left - previous.right - 1 <= maxGap) {
        previous.right = interval.right;
        previous.width = previous.right - previous.left + 1;
        continue;
      }

      merged.push({ ...interval });
    }

    bands.push({
      intervals: merged.filter((interval) => interval.width >= minIntervalWidth),
      y: endY - 1,
    });
  }

  return bands;
}

export function mergeRowIntervalBands(
  bands: RowIntervalBand[],
  rowSpan: number,
  maxGap = 1
): RowIntervalBand[] {
  if (rowSpan <= 1) {
    return bands;
  }

  const mergedBands: RowIntervalBand[] = [];

  for (let startIndex = 0; startIndex < bands.length; startIndex += rowSpan) {
    const group = bands.slice(startIndex, startIndex + rowSpan);
    const intervals = group
      .flatMap((band) => band.intervals)
      .sort((left, right) => left.left - right.left);
    const merged: MaskInterval[] = [];

    for (const interval of intervals) {
      const previous = merged[merged.length - 1];
      if (previous && interval.left - previous.right - 1 <= maxGap) {
        previous.right = Math.max(previous.right, interval.right);
        previous.width = previous.right - previous.left + 1;
        continue;
      }

      merged.push({ ...interval });
    }

    mergedBands.push({
      intervals: merged,
      y: group[group.length - 1]?.y ?? startIndex,
    });
  }

  return mergedBands;
}
