import { describe, expect, it } from 'vitest';
import {
  convertImageDataToGrid,
  detectAutoGridParams,
  detectDrawingBounds,
} from '../gridConverter';
import { processImageDataPixels } from '../imageAdjust';
import { createDefaultConversionConfig, createDefaultImageAdjustments } from '../../storage/projectRepo';

function makeSyntheticGridImage(
  cols: number,
  rows: number,
  cellPx: number,
  marginPx: number,
  withGridLines: boolean,
): { data: Uint8ClampedArray; width: number; height: number } {
  const width = cols * cellPx + marginPx * 2;
  const height = rows * cellPx + marginPx * 2;
  const data = new Uint8ClampedArray(width * height * 4);

  // Fill white margin background
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = 255;
    data[i * 4 + 1] = 255;
    data[i * 4 + 2] = 255;
    data[i * 4 + 3] = 255;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isBlue = (r + c) % 2 === 0;
      const cr = isBlue ? 52 : 239;
      const cg = isBlue ? 86 : 68;
      const cb = isBlue ? 120 : 68;

      for (let dy = 0; dy < cellPx; dy++) {
        for (let dx = 0; dx < cellPx; dx++) {
          const x = marginPx + c * cellPx + dx;
          const y = marginPx + r * cellPx + dy;
          const idx = (y * width + x) * 4;
          const isLine = withGridLines && (dx === 0 || dy === 0);
          data[idx] = isLine ? 120 : cr;
          data[idx + 1] = isLine ? 120 : cg;
          data[idx + 2] = isLine ? 120 : cb;
          data[idx + 3] = 255;
        }
      }
    }
  }

  return { data, width, height };
}

describe('Image adjustment & intelligent grid conversion engines', () => {
  it('detects outer artwork boundaries and pitch on upscaled gridded pixel art', () => {
    const img = makeSyntheticGridImage(16, 12, 12, 10, true);
    const bounds = detectDrawingBounds(img.data, img.width, img.height);
    expect(bounds).toEqual({
      x: 10,
      y: 10,
      width: 16 * 12,
      height: 12 * 12,
    });

    const auto = detectAutoGridParams(img.data, img.width, img.height);
    expect(auto.cols).toBe(16);
    expect(auto.rows).toBe(12);
  });

  it('samples cell cores cleanly without gray grid-line contamination', () => {
    const img = makeSyntheticGridImage(10, 10, 12, 0, true);
    const cfg = {
      ...createDefaultConversionConfig(10, 10),
      mode: 'custom' as const,
      cols: 10,
      rows: 10,
      gridWidthPx: 120,
      gridHeightPx: 120,
      cellSizePx: 12,
      maxColors: 4,
    };

    const result = convertImageDataToGrid(img.data, img.width, img.height, cfg);
    expect(result.cols).toBe(10);
    expect(result.rows).toBe(10);
    expect(result.cells[0]).toBe('#345678');
    expect(result.cells[1]).toBe('#EF4444');
    expect(result.palette.length).toBe(2);
  });

  it('removes edge-connected background while preserving interior matching pixels', () => {
    // 5x5 white image with a black ring around a white center pixel (2,2)
    const width = 5;
    const height = 5;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const onRing =
          x >= 1 && x <= 3 && y >= 1 && y <= 3 && !(x === 2 && y === 2);
        const val = onRing ? 0 : 255;
        data[i] = val;
        data[i + 1] = val;
        data[i + 2] = val;
        data[i + 3] = 255;
      }
    }

    const adj = {
      ...createDefaultImageAdjustments(),
      bgRemovalEnabled: true,
      bgRemovalMode: 'flood_edge' as const,
      bgKeyColor: '#FFFFFF',
      bgTolerance: 10,
      bgReplacement: 'transparent' as const,
    };

    const out = processImageDataPixels(data, width, height, adj);
    // Outer corner (0,0) becomes transparent
    expect(out[3]).toBe(0);
    // Interior white pixel (2,2) enclosed by black ring stays opaque!
    const centerIdx = (2 * width + 2) * 4;
    expect(out[centerIdx + 3]).toBe(255);
  });

  it('trims faint blue graph-paper margins and detects fractional cell pitch accurately', () => {
    // 200x260 white paper with faint pale-blue 15px grid lines and an inner 8x10 dark motif (120x150)
    const width = 200;
    const height = 260;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const onGrid = x % 15 === 0 || y % 15 === 0;
        data[i] = onGrid ? 205 : 248;
        data[i + 1] = onGrid ? 225 : 249;
        data[i + 2] = onGrid ? 238 : 250;
        data[i + 3] = 255;
      }
    }

    // Draw an 8x10 checkerboard motif at x:30..150 (w=120), y:45..195 (h=150)
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 8; c++) {
        const isDark = (r + c) % 2 === 0;
        for (let dy = 1; dy < 14; dy++) {
          for (let dx = 1; dx < 14; dx++) {
            const x = 30 + c * 15 + dx;
            const y = 45 + r * 15 + dy;
            const i = (y * width + x) * 4;
            data[i] = isDark ? 28 : 240;
            data[i + 1] = isDark ? 42 : 160;
            data[i + 2] = isDark ? 67 : 10;
            data[i + 3] = 255;
          }
        }
      }
    }

    const auto = detectAutoGridParams(data, width, height);
    expect(auto.bounds.x).toBeGreaterThanOrEqual(29);
    expect(auto.bounds.y).toBeGreaterThanOrEqual(44);
    expect(auto.cols).toBe(8);
    expect(auto.rows).toBe(10);
  });
});
