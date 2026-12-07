import { describe, expect, it } from 'vitest';
import {
  computeFitViewport,
  computePhysicalSpan,
  convertUnit,
  coordToCanvasRect,
  coordToIndex,
  indexToCoord,
  isValidCoord,
  parseCoordInput,
  screenToCoord,
  stepCoord,
  zoomAroundPoint,
} from '../coordinates';

describe('1-based coordinate engine', () => {
  it('enforces 1-based bounds and flat index mapping', () => {
    expect(isValidCoord(1, 1, 10, 8)).toBe(true);
    expect(isValidCoord(10, 8, 10, 8)).toBe(true);
    expect(isValidCoord(0, 1, 10, 8)).toBe(false);
    expect(isValidCoord(1, 0, 10, 8)).toBe(false);
    expect(isValidCoord(11, 1, 10, 8)).toBe(false);
    expect(isValidCoord(1, 9, 10, 8)).toBe(false);

    expect(coordToIndex(1, 1, 10, 8)).toBe(0);
    expect(coordToIndex(5, 3, 10, 8)).toBe(24);
    expect(coordToIndex(10, 8, 10, 8)).toBe(79);
    expect(indexToCoord(24, 10)).toEqual({ col: 5, row: 3 });

    expect(() => coordToIndex(0, 1, 10, 8)).toThrow(RangeError);
    expect(() => coordToIndex(1, 9, 10, 8)).toThrow(RangeError);
  });

  it('maintains exact screen <-> cell coordinate accuracy across zoom and pan', () => {
    const baseVp = computeFitViewport(40, 30, 900, 650);
    const zoomed = zoomAroundPoint(baseVp, baseVp.zoom * 3.75, 450, 325);
    const panned = { ...zoomed, panX: zoomed.panX - 137, panY: zoomed.panY + 89 };

    const testCoords = [
      { col: 1, row: 1 },
      { col: 5, row: 8 },
      { col: 25, row: 17 },
      { col: 40, row: 30 },
    ];

    for (const expected of testCoords) {
      const rect = coordToCanvasRect(expected.col, expected.row, panned);
      const centerX = rect.x + rect.size * 0.5;
      const centerY = rect.y + rect.size * 0.5;
      expect(screenToCoord(centerX, centerY, panned, 40, 30)).toEqual(expected);
    }

    expect(screenToCoord(panned.panX - 5, panned.panY + 10, panned, 40, 30)).toBeNull();
  });

  it('parses coordinate search queries and steps cells cleanly', () => {
    expect(parseCoordInput('12, 15', 30, 30)).toEqual({ col: 12, row: 15 });
    expect(parseCoordInput('(5,8)', 30, 30)).toEqual({ col: 5, row: 8 });
    expect(parseCoordInput('0, 5', 30, 30)).toBeNull();
    expect(parseCoordInput('31, 5', 30, 30)).toBeNull();

    expect(stepCoord({ col: 3, row: 1 }, 'next', 3, 2)).toEqual({ col: 1, row: 2 });
    expect(stepCoord({ col: 1, row: 1 }, 'prev', 3, 2)).toEqual({ col: 3, row: 2 });
  });

  it('converts physical measurement units and total span accurately', () => {
    expect(convertUnit(2.54, 'cm', 'in')).toBeCloseTo(1, 2);
    expect(convertUnit(10, 'mm', 'cm')).toBeCloseTo(1, 2);
    expect(computePhysicalSpan(30, 0.5, 0.1)).toBeCloseTo(17.9, 2);
  });
});
