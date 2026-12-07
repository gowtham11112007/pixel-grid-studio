import { describe, expect, it } from 'vitest';
import {
  computeProgressSummary,
  deleteColumnAt,
  deleteRowAt,
  insertColumnAt,
  insertRowAt,
  mirrorGridHorizontal,
  rotateGrid90CW,
  setCellValue,
} from '../gridTransforms';
import {
  mergeSimilarPaletteColors,
  nameHexColor,
  reducePaletteToMaxColors,
  replaceColorInGrid,
} from '../palette';
import type { PaletteColor, ProgressStatus } from '../../types/project';

describe('Grid transforms, colour management & independent progress tracking', () => {
  it('editing one cell does not mutate any neighboring cells', () => {
    const cells: (string | null)[] = new Array(9).fill(null);
    const updated = setCellValue(cells, 3, 3, { col: 2, row: 2 }, '#345678');
    expect(updated[4]).toBe('#345678');
    expect(updated[0]).toBeNull();
    expect(updated[8]).toBeNull();
    expect(cells[4]).toBeNull();
  });

  it('keeps progress synchronized when mirroring, rotating, or inserting/deleting rows and columns', () => {
    // 2x2 grid: (1,1)=#111111 (completed=2), (2,1)=#222222 (0), (1,2)=null (0), (2,2)=#333333 (1)
    const cells: (string | null)[] = ['#111111', '#222222', null, '#333333'];
    const progress: ProgressStatus[] = [2, 0, 0, 1];

    const mirrored = mirrorGridHorizontal(cells, progress, 2, 2);
    expect(mirrored.cells).toEqual(['#222222', '#111111', '#333333', null]);
    expect(mirrored.progress).toEqual([0, 2, 1, 0]);

    const rotated = rotateGrid90CW(cells, progress, 2, 2);
    expect(rotated.cells).toEqual([null, '#111111', '#333333', '#222222']);
    expect(rotated.progress).toEqual([0, 2, 1, 0]);

    const withRow = insertRowAt(cells, progress, 2, 2, 2);
    expect(withRow.rows).toBe(3);
    expect(withRow.cells).toEqual(['#111111', '#222222', null, null, null, '#333333']);
    expect(withRow.progress).toEqual([2, 0, 0, 0, 0, 1]);

    const delRow = deleteRowAt(withRow.cells, withRow.progress, 2, 3, 2);
    expect(delRow.rows).toBe(2);
    expect(delRow.cells).toEqual(cells);

    const withCol = insertColumnAt(cells, progress, 2, 2, 2);
    expect(withCol.cols).toBe(3);
    expect(withCol.cells).toEqual(['#111111', null, '#222222', null, null, '#333333']);

    const delCol = deleteColumnAt(withCol.cells, withCol.progress, 3, 2, 2);
    expect(delCol.cols).toBe(2);
    expect(delCol.cells).toEqual(cells);
  });

  it('computes progress metrics independently of cell colors', () => {
    const cells = new Array<string | null>(630).fill('#4F46E5');
    const progress = new Array<ProgressStatus>(630).fill(0);
    for (let i = 0; i < 245; i++) progress[i] = 2;

    const summary = computeProgressSummary(progress, cells, 21, 30);
    expect(summary.totalCells).toBe(630);
    expect(summary.completed).toBe(245);
    expect(summary.remaining).toBe(385);
    expect(summary.percent).toBe(38.9);
    // Underlying cell colors remain completely unchanged
    expect(cells.every((c) => c === '#4F46E5')).toBe(true);
  });

  it('merges similar colours, reduces colour count, and replaces colours cleanly', () => {
    expect(nameHexColor('#345678')).toBe('Dark Blue');

    const palette: PaletteColor[] = [
      { id: '1', hex: '#4F46E5', name: 'Studio Indigo', symbol: 'A' },
      { id: '2', hex: '#5249E8', name: 'Near Indigo', symbol: 'B' },
      { id: '3', hex: '#EF4444', name: 'Bright Red', symbol: 'C' },
      { id: '4', hex: '#10B981', name: 'Emerald', symbol: 'D' },
    ];
    const cells: (string | null)[] = [
      '#4F46E5',
      '#4F46E5',
      '#5249E8',
      '#EF4444',
      '#10B981',
    ];

    const merged = mergeSimilarPaletteColors(cells, palette, 10);
    expect(merged.mergedCount).toBe(1);
    expect(merged.cells[2]).toBe('#4F46E5');

    const reduced = reducePaletteToMaxColors(merged.cells, merged.palette, 2);
    expect(reduced.palette.length).toBe(2);

    const replaced = replaceColorInGrid(reduced.cells, '#4F46E5', '#1E3A8A');
    expect(replaced[0]).toBe('#1E3A8A');
  });
});
