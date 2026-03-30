import { describe, expect, it } from 'vitest';

import {
  fitContainRect,
  smoothProjectedSlots,
  smoothRowBounds,
  type ProjectedRow,
  type ProjectedSlot,
} from '../src/core/geometry';

describe('fitContainRect', () => {
  it('centers a landscape source inside a padded stage', () => {
    expect(fitContainRect(1600, 900, 1000, 800, 40)).toEqual({
      x: 40,
      y: 141.25,
      width: 920,
      height: 517.5,
    });
  });
});

describe('smoothRowBounds', () => {
  it('blends previous and next row positions', () => {
    const previous: ProjectedRow[] = [
      { x: 100, y: 40, width: 120 },
      { x: 110, y: 60, width: 100 },
    ];
    const next: ProjectedRow[] = [
      { x: 140, y: 40, width: 160 },
      { x: 90, y: 60, width: 120 },
    ];

    expect(smoothRowBounds(previous, next, 0.25)).toEqual([
      { x: 110, y: 40, width: 130 },
      { x: 105, y: 60, width: 105 },
    ]);
  });
});

describe('smoothProjectedSlots', () => {
  it('blends slots by stable key instead of flat array index', () => {
    const previous: ProjectedSlot[] = [
      { key: '0:0', rowIndex: 0, slotIndex: 0, x: 100, y: 40, width: 120 },
      { key: '1:1', rowIndex: 1, slotIndex: 1, x: 180, y: 60, width: 60 },
    ];
    const next: ProjectedSlot[] = [
      { key: '0:0', rowIndex: 0, slotIndex: 0, x: 140, y: 40, width: 160 },
      { key: '0:1', rowIndex: 0, slotIndex: 1, x: 260, y: 40, width: 30 },
      { key: '1:1', rowIndex: 1, slotIndex: 1, x: 150, y: 60, width: 80 },
    ];

    expect(smoothProjectedSlots(previous, next, 0.25)).toEqual([
      { key: '0:0', rowIndex: 0, slotIndex: 0, x: 110, y: 40, width: 130 },
      { key: '0:1', rowIndex: 0, slotIndex: 1, x: 260, y: 40, width: 30 },
      { key: '1:1', rowIndex: 1, slotIndex: 1, x: 172.5, y: 60, width: 65 },
    ]);
  });
});
