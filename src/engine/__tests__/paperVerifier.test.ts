import { describe, expect, it } from 'vitest';
import {
  generateRowInstructions,
  verifyPaperDrawability,
} from '../paperVerifier';

function makeSyntheticArtwork(
  cols: number,
  rows: number,
  cellPx: number,
  marginPx: number,
): { data: Uint8ClampedArray; width: number; height: number } {
  const width = cols * cellPx + marginPx * 2;
  const height = rows * cellPx + marginPx * 2;
  const data = new Uint8ClampedArray(width * height * 4);

  for (let i = 0; i < width * height; i++) {
    data[i * 4] = 250;
    data[i * 4 + 1] = 251;
    data[i * 4 + 2] = 252;
    data[i * 4 + 3] = 255;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Draw a ring border + eyes + beak inside
      const isBorder = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
      const isEye = r === Math.floor(rows * 0.35) && (c === Math.floor(cols * 0.3) || c === Math.floor(cols * 0.7));
      const isBeak = r === Math.floor(rows * 0.5) && Math.abs(c - Math.floor(cols / 2)) <= 1;
      if (!isBorder && !isEye && !isBeak) continue;

      const cr = isBeak ? 250 : isEye ? 64 : 30;
      const cg = isBeak ? 160 : isEye ? 40 : 44;
      const cb = isBeak ? 10 : isEye ? 32 : 68;

      for (let dy = 0; dy < cellPx; dy++) {
        for (let dx = 0; dx < cellPx; dx++) {
          const x = marginPx + c * cellPx + dx;
          const y = marginPx + r * cellPx + dy;
          const idx = (y * width + x) * 4;
          data[idx] = cr;
          data[idx + 1] = cg;
          data[idx + 2] = cb;
          data[idx + 3] = 255;
        }
      }
    }
  }

  return { data, width, height };
}

describe('Paper drawability verifier & row-by-row guide', () => {
  it('returns fits_exact (1:1) when artwork fits inside paper dimensions', () => {
    const img = makeSyntheticArtwork(16, 18, 10, 8);
    const res = verifyPaperDrawability(img.data, img.width, img.height, 21, 30);

    expect(res.status).toBe('fits_exact');
    expect(res.canDraw).toBe(true);
    expect(res.nativeCols).toBe(16);
    expect(res.nativeRows).toBe(18);
    expect(res.paperResult.cols).toBe(21);
    expect(res.paperResult.rows).toBe(30);
    expect(res.fidelityPercent).toBe(100);
  });

  it('returns fits_scaled when native grid exceeds paper but proportional scaling preserves artwork', () => {
    const img = makeSyntheticArtwork(24, 29, 10, 8);
    const res = verifyPaperDrawability(img.data, img.width, img.height, 21, 30);

    expect(res.status).toBe('fits_scaled');
    expect(res.canDraw).toBe(true);
    expect(res.nativeCols).toBe(24);
    expect(res.nativeRows).toBe(29);
    expect(res.fittedCols).toBe(21);
    expect(res.fittedRows).toBe(25);
    expect(res.paperResult.cols).toBe(21);
    expect(res.paperResult.rows).toBe(30);
  });

  it('returns cannot_draw when paper grid is far too small to preserve drawing details', () => {
    const img = makeSyntheticArtwork(24, 29, 10, 8);
    const res = verifyPaperDrawability(img.data, img.width, img.height, 6, 8);

    expect(res.status).toBe('cannot_draw');
    expect(res.canDraw).toBe(false);
    expect(res.minRecommendedCols).toBeGreaterThanOrEqual(12);
  });

  it('builds clean run-length row-by-row drawing instructions', () => {
    const cells: (string | null)[] = [
      null, '#1E2B43', '#1E2B43', null,
      '#FA9808', '#FA9808', '#FA9808', '#1E2B43',
    ];
    const rows = generateRowInstructions(cells, 4, 2, [
      { id: 'c1', hex: '#1E2B43', name: 'Charcoal', symbol: 'A' },
      { id: 'c2', hex: '#FA9808', name: 'Amber Gold', symbol: 'B' },
    ]);

    expect(rows[0]?.runs.map((r) => `${r.startCol}-${r.endCol}:${r.colorName}`)).toEqual([
      '1-1:Blank',
      '2-3:Charcoal',
      '4-4:Blank',
    ]);
    expect(rows[1]?.runs.map((r) => `${r.startCol}-${r.endCol}:${r.colorName}`)).toEqual([
      '1-3:Amber Gold',
      '4-4:Charcoal',
    ]);
  });
});
