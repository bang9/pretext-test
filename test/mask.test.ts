import { describe, expect, it } from 'vitest';

import {
  extractRowBounds,
  extractRowIntervals,
  keepLargestComponent,
  keepRelevantComponents,
  mergeRowIntervalBands,
} from '../src/core/mask';

describe('keepLargestComponent', () => {
  it('preserves only the largest foreground component', () => {
    const width = 6;
    const height = 5;
    const mask = new Uint8Array([
      0, 0, 0, 0, 0, 0,
      1, 1, 0, 0, 1, 0,
      1, 1, 0, 1, 1, 0,
      0, 0, 0, 0, 0, 0,
      0, 1, 1, 1, 0, 0,
    ]);

    expect(Array.from(keepLargestComponent(mask, width, height))).toEqual([
      0, 0, 0, 0, 0, 0,
      1, 1, 0, 0, 0, 0,
      1, 1, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0,
    ]);
  });
});

describe('keepRelevantComponents', () => {
  it('preserves meaningful detached fragments while dropping tiny noise', () => {
    const width = 8;
    const height = 5;
    const mask = new Uint8Array([
      0, 0, 0, 0, 0, 0, 0, 0,
      0, 1, 1, 1, 1, 0, 1, 1,
      0, 1, 1, 1, 1, 0, 1, 1,
      0, 1, 1, 1, 1, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 1,
    ]);

    expect(Array.from(keepRelevantComponents(mask, width, height, 0.2, 3))).toEqual([
      0, 0, 0, 0, 0, 0, 0, 0,
      0, 1, 1, 1, 1, 0, 1, 1,
      0, 1, 1, 1, 1, 0, 1, 1,
      0, 1, 1, 1, 1, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0,
    ]);
  });
});

describe('extractRowBounds', () => {
  it('returns left, right, and width for each active row band', () => {
    const width = 8;
    const height = 8;
    const mask = new Uint8Array([
      0, 0, 0, 1, 1, 0, 0, 0,
      0, 0, 1, 1, 1, 1, 0, 0,
      0, 1, 1, 1, 1, 1, 1, 0,
      0, 1, 1, 1, 1, 1, 1, 0,
      0, 0, 1, 1, 1, 1, 0, 0,
      0, 0, 1, 1, 1, 1, 0, 0,
      0, 0, 0, 1, 1, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0,
    ]);

    expect(extractRowBounds(mask, width, height, 4)).toEqual([
      { left: 2, right: 5, width: 4, y: 1 },
      { left: 1, right: 6, width: 6, y: 3 },
      { left: 2, right: 5, width: 4, y: 5 },
      { left: 3, right: 4, width: 2, y: 7 },
    ]);
  });

  it('marks empty row bands with zero width', () => {
    const width = 4;
    const height = 4;
    const mask = new Uint8Array([
      0, 0, 0, 0,
      0, 1, 1, 0,
      0, 0, 0, 0,
      0, 0, 0, 0,
    ]);

    expect(extractRowBounds(mask, width, height, 4)).toEqual([
      { left: 0, right: -1, width: 0, y: 0 },
      { left: 1, right: 2, width: 2, y: 1 },
      { left: 0, right: -1, width: 0, y: 2 },
      { left: 0, right: -1, width: 0, y: 3 },
    ]);
  });
});

describe('extractRowIntervals', () => {
  it('keeps detached foreground runs as separate intervals within the same row band', () => {
    const width = 10;
    const height = 6;
    const mask = new Uint8Array([
      0, 0, 0, 1, 1, 0, 0, 1, 0, 0,
      0, 0, 1, 1, 1, 0, 1, 1, 0, 0,
      0, 0, 1, 1, 1, 0, 0, 0, 0, 0,
      0, 1, 1, 1, 1, 1, 0, 0, 1, 1,
      0, 1, 1, 1, 1, 1, 0, 0, 1, 1,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);

    expect(extractRowIntervals(mask, width, height, 3, 2, 0)).toEqual([
      {
        intervals: [
          { left: 2, right: 4, width: 3 },
          { left: 6, right: 7, width: 2 },
        ],
        y: 1,
      },
      {
        intervals: [
          { left: 1, right: 5, width: 5 },
          { left: 8, right: 9, width: 2 },
        ],
        y: 3,
      },
      {
        intervals: [
          { left: 1, right: 5, width: 5 },
          { left: 8, right: 9, width: 2 },
        ],
        y: 5,
      },
    ]);
  });
});

describe('mergeRowIntervalBands', () => {
  it('merges consecutive scan rows into wider text lanes without losing detached intervals', () => {
    expect(
      mergeRowIntervalBands(
        [
          {
            intervals: [
              { left: 2, right: 4, width: 3 },
              { left: 8, right: 9, width: 2 },
            ],
            y: 0,
          },
          {
            intervals: [
              { left: 1, right: 5, width: 5 },
              { left: 8, right: 10, width: 3 },
            ],
            y: 1,
          },
          {
            intervals: [{ left: 3, right: 6, width: 4 }],
            y: 2,
          },
        ],
        2,
        1
      )
    ).toEqual([
      {
        intervals: [
          { left: 1, right: 5, width: 5 },
          { left: 8, right: 10, width: 3 },
        ],
        y: 1,
      },
      {
        intervals: [{ left: 3, right: 6, width: 4 }],
        y: 2,
      },
    ]);
  });
});
