import type {
  ConversionConfig,
  PaletteColor,
} from '../types/project';
import { MAX_GRID_DIMENSION, MIN_GRID_DIMENSION } from '../types/project';
import {
  getSymbolForIndex,
  hexToRgb,
  nameHexColor,
  rgbToHex,
  snapHexToPreset,
} from './palette';

export interface PixelBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AutoGridDetection {
  bounds: PixelBounds;
  cols: number;
  rows: number;
  cellSizePx: number;
  offsetX: number;
  offsetY: number;
  confidence: number;
}

export interface ConversionResult {
  cols: number;
  rows: number;
  cells: (string | null)[];
  palette: PaletteColor[];
  detectedBounds: PixelBounds;
}

/**
 * Scans inward from image margins to find tight bounds of artwork,
 * ignoring uniform transparent or outer-corner background margins.
 */
export function detectDrawingBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 14,
): PixelBounds {
  if (width <= 2 || height <= 2) {
    return { x: 0, y: 0, width, height };
  }

  // Sample 4 corner pixels (with 1px inward fallback so a single gridline on (0,0) doesn't skew paper detection)
  const cornerCoords: [number, number][] = [
    [Math.min(1, width - 1), Math.min(1, height - 1)],
    [Math.max(0, width - 2), Math.min(1, height - 1)],
    [Math.min(1, width - 1), Math.max(0, height - 2)],
    [Math.max(0, width - 2), Math.max(0, height - 2)],
  ];
  const corners = cornerCoords.map(([cx, cy]) => cy * width + cx);

  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let transparentCorners = 0;
  const opaqueSamples: { r: number; g: number; b: number }[] = [];

  for (const p of corners) {
    const i = p * 4;
    if ((data[i + 3] ?? 0) < 20) {
      transparentCorners++;
    } else {
      opaqueSamples.push({
        r: data[i] ?? 0,
        g: data[i + 1] ?? 0,
        b: data[i + 2] ?? 0,
      });
    }
  }

  const useTransparentBg = transparentCorners >= 3;
  if (!useTransparentBg && opaqueSamples.length > 0) {
    // Use median-like brightest consensus of corners
    const sortedR = [...opaqueSamples].sort((a, b) => a.r - b.r);
    const sortedG = [...opaqueSamples].sort((a, b) => a.g - b.g);
    const sortedB = [...opaqueSamples].sort((a, b) => a.b - b.b);
    const mid = Math.floor(opaqueSamples.length / 2);
    bgR = sortedR[mid]?.r ?? 255;
    bgG = sortedG[mid]?.g ?? 255;
    bgB = sortedB[mid]?.b ?? 255;

    let agreeing = 0;
    for (const s of opaqueSamples) {
      const d = Math.abs(s.r - bgR) + Math.abs(s.g - bgG) + Math.abs(s.b - bgB);
      if (d <= tolerance * 4.5) agreeing++;
    }
    if (agreeing < 3) {
      return { x: 0, y: 0, width, height };
    }
  }

  const isBg = (x: number, y: number): boolean => {
    const i = (y * width + x) * 4;
    const a = data[i + 3] ?? 0;
    if (a < 20) return true;
    if (useTransparentBg) return false;
    const dr = (data[i] ?? 0) - bgR;
    const dg = (data[i + 1] ?? 0) - bgG;
    const db = (data[i + 2] ?? 0) - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db) <= tolerance * 2.2;
  };

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isBg(x, y)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, width, height };
  }

  const initialBounds: PixelBounds = {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };

  // On light graph-paper photos, faint grid lines across margins can span the entire image.
  // If bounds still cover >85% of a light-background frame, refine using ink-contrast density.
  if (
    !useTransparentBg &&
    initialBounds.width > width * 0.85 &&
    initialBounds.height > height * 0.85
  ) {
    const cornerLuma = 0.2126 * bgR + 0.7152 * bgG + 0.0722 * bgB;
    if (cornerLuma > 195) {
      const inkBounds = detectInkBoundsOnPaper(data, width, height, bgR, bgG, bgB);
      if (inkBounds) return inkBounds;
    }
  }

  return initialBounds;
}

function detectInkBoundsOnPaper(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  bgR: number,
  bgG: number,
  bgB: number,
): PixelBounds | null {
  const rowCounts = new Int32Array(height);
  const colCounts = new Int32Array(width);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = data[i] ?? 255;
      const g = data[i + 1] ?? 255;
      const b = data[i + 2] ?? 255;
      const a = data[i + 3] ?? 255;
      if (a < 20) continue;

      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const dr = r - bgR;
      const dg = g - bgG;
      const db = b - bgB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);

      // Reject faint blue/gray paper ruling & intersections while capturing ink, markers, and colored squares
      if (dist > 72 && (luma < 175 || sat > 42)) {
        rowCounts[y] = (rowCounts[y] ?? 0) + 1;
        colCounts[x] = (colCounts[x] ?? 0) + 1;
      }
    }
  }

  const minRowInk = Math.max(4, Math.floor(width * 0.012));
  const minColInk = Math.max(4, Math.floor(height * 0.012));

  let minX = width;
  let maxX = -1;
  for (let x = 0; x < width; x++) {
    if ((colCounts[x] ?? 0) >= minColInk) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
  }

  let minY = height;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    if ((rowCounts[y] ?? 0) >= minRowInk) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  if (maxX <= minX || maxY <= minY) return null;
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  if (w < 8 || h < 8) return null;
  // Only apply if it actually tightened the bounding box compared to full paper
  if (w > width * 0.94 && h > height * 0.94) return null;

  return { x: minX, y: minY, width: w, height: h };
}

/**
 * Estimates horizontal/vertical cell pitch from gradient periodicity inside bounds.
 */
export function detectAutoGridParams(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): AutoGridDetection {
  const bounds = detectDrawingBounds(data, width, height);

  // Small native pixel-art images map cleanly 1:1
  if (bounds.width <= 80 && bounds.height <= 80) {
    return {
      bounds,
      cols: bounds.width,
      rows: bounds.height,
      cellSizePx: 1,
      offsetX: bounds.x,
      offsetY: bounds.y,
      confidence: 0.95,
    };
  }

  const xProfile = computeEdgeProfile(data, width, bounds, 'x');
  const yProfile = computeEdgeProfile(data, width, bounds, 'y');

  const pitchX = estimateBestPeriod(xProfile, bounds.width);
  const pitchY = estimateBestPeriod(yProfile, bounds.height);

  let cellSize = 0;
  let confidence = 0.5;

  if (pitchX && pitchY) {
    const ratio = Math.max(pitchX.period, pitchY.period) / Math.min(pitchX.period, pitchY.period);
    if (ratio <= 1.25) {
      cellSize = Math.round((pitchX.period + pitchY.period) / 2);
      confidence = Math.min(0.98, (pitchX.score + pitchY.score) / 2);
    } else {
      cellSize = pitchX.score >= pitchY.score ? pitchX.period : pitchY.period;
      confidence = Math.max(pitchX.score, pitchY.score) * 0.85;
    }
  } else if (pitchX || pitchY) {
    const winner = pitchX ?? pitchY;
    if (winner) {
      cellSize = winner.period;
      confidence = winner.score * 0.75;
    }
  }

  // Fallback for smooth illustrations without block edges: target ~40 cells on major axis
  if (cellSize < 2) {
    const major = Math.max(bounds.width, bounds.height);
    cellSize = Math.max(1, Math.round(major / 40));
    confidence = 0.4;
  }

  const cols = clampGridCount(Math.round(bounds.width / cellSize));
  const rows = clampGridCount(Math.round(bounds.height / cellSize));

  return {
    bounds,
    cols,
    rows,
    cellSizePx: Number((bounds.width / cols).toFixed(2)),
    offsetX: bounds.x,
    offsetY: bounds.y,
    confidence: Number(confidence.toFixed(2)),
  };
}

function computeEdgeProfile(
  data: Uint8ClampedArray,
  imgWidth: number,
  bounds: PixelBounds,
  axis: 'x' | 'y',
): Float64Array {
  const len = axis === 'x' ? bounds.width : bounds.height;
  const profile = new Float64Array(len);

  if (axis === 'x') {
    for (let dx = 1; dx < bounds.width; dx++) {
      let sum = 0;
      const x = bounds.x + dx;
      for (let dy = 0; dy < bounds.height; dy++) {
        const y = bounds.y + dy;
        const i1 = (y * imgWidth + x) * 4;
        const i0 = (y * imgWidth + (x - 1)) * 4;
        sum +=
          Math.abs((data[i1] ?? 0) - (data[i0] ?? 0)) +
          Math.abs((data[i1 + 1] ?? 0) - (data[i0 + 1] ?? 0)) +
          Math.abs((data[i1 + 2] ?? 0) - (data[i0 + 2] ?? 0));
      }
      profile[dx] = sum / Math.max(1, bounds.height);
    }
  } else {
    for (let dy = 1; dy < bounds.height; dy++) {
      let sum = 0;
      const y = bounds.y + dy;
      for (let dx = 0; dx < bounds.width; dx++) {
        const x = bounds.x + dx;
        const i1 = (y * imgWidth + x) * 4;
        const i0 = ((y - 1) * imgWidth + x) * 4;
        sum +=
          Math.abs((data[i1] ?? 0) - (data[i0] ?? 0)) +
          Math.abs((data[i1 + 1] ?? 0) - (data[i0 + 1] ?? 0)) +
          Math.abs((data[i1 + 2] ?? 0) - (data[i0 + 2] ?? 0));
      }
      profile[dy] = sum / Math.max(1, bounds.width);
    }
  }
  return profile;
}

function estimateBestPeriod(
  profile: Float64Array,
  span: number,
): { period: number; score: number } | null {
  const minN = 4;
  const maxN = Math.min(120, Math.floor(span / 4));
  if (maxN <= minN) return null;

  let mean = 0;
  for (let i = 0; i < profile.length; i++) mean += profile[i] ?? 0;
  mean /= Math.max(1, profile.length);
  if (mean < 1.5) return null;

  // Test fractional cell pitches (span / N) directly so non-integer pitches like 21.7px never drift
  const candidates: { count: number; period: number; ratio: number }[] = [];
  let maxRatio = 0;

  for (let n = minN; n <= maxN; n++) {
    const pitch = span / n;
    if (pitch < 3.5 || pitch > 80) continue;

    let alignedSum = 0;
    let hits = 0;
    for (let i = 1; i < n; i++) {
      const k = Math.round(i * pitch);
      const v0 = profile[k - 1] ?? 0;
      const v1 = profile[k] ?? 0;
      const v2 = profile[k + 1] ?? 0;
      alignedSum += Math.max(v0, v1, v2);
      hits++;
    }
    if (hits < 3) continue;

    const avgPeak = alignedSum / hits;
    const ratio = avgPeak / mean;
    if (ratio > 1.48) {
      candidates.push({ count: n, period: pitch, ratio });
      if (ratio > maxRatio) maxRatio = ratio;
    }
  }

  if (candidates.length === 0) return null;

  // Pick largest cell count (smallest fundamental period) within 88% of peak score (rejects harmonics)
  const threshold = Math.max(1.48, maxRatio * 0.88);
  let winner = candidates[0]!;
  for (let i = candidates.length - 1; i >= 0; i--) {
    const c = candidates[i];
    if (c && c.ratio >= threshold) {
      winner = c;
      break;
    }
  }

  return {
    period: Number(winner.period.toFixed(2)),
    score: Math.min(1, (winner.ratio - 1) / 4),
  };
}

/**
 * Converts raw ImageData into an exact 1-based grid of normalized hex colors + palette.
 */
export function convertImageDataToGrid(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  config: ConversionConfig,
): ConversionResult {
  const cols = clampGridCount(config.cols);
  const rows = clampGridCount(config.rows);
  const detectedBounds = detectDrawingBounds(data, width, height);

  const originX = config.mode === 'auto' ? detectedBounds.x : config.offsetX;
  const originY = config.mode === 'auto' ? detectedBounds.y : config.offsetY;

  const spanW =
    config.mode === 'auto'
      ? detectedBounds.width
      : Math.max(1, config.gridWidthPx || cols * config.cellSizePx);
  const spanH =
    config.mode === 'auto'
      ? detectedBounds.height
      : Math.max(1, config.gridHeightPx || rows * config.cellSizePx);

  const totalGapX = Math.max(0, (cols - 1) * config.gapX);
  const totalGapY = Math.max(0, (rows - 1) * config.gapY);
  const cellW = Math.max(0.5, (spanW - totalGapX) / cols);
  const cellH = Math.max(0.5, (spanH - totalGapY) / rows);

  const rawSamples: ({ r: number; g: number; b: number } | null)[] = new Array(
    cols * rows,
  ).fill(null);

  for (let r = 0; r < rows; r++) {
    const startY = originY + r * (cellH + config.gapY);
    const endY = startY + cellH;

    // Sample inner core (skip outer 22% border on cells >= 5px to reject grid lines)
    const padY = cellH >= 5 ? cellH * 0.22 : 0;
    const sy0 = Math.max(0, Math.min(height - 1, Math.floor(startY + padY)));
    const sy1 = Math.max(sy0 + 1, Math.min(height, Math.ceil(endY - padY)));

    for (let c = 0; c < cols; c++) {
      const startX = originX + c * (cellW + config.gapX);
      const endX = startX + cellW;
      const padX = cellW >= 5 ? cellW * 0.22 : 0;
      const sx0 = Math.max(0, Math.min(width - 1, Math.floor(startX + padX)));
      const sx1 = Math.max(sx0 + 1, Math.min(width, Math.ceil(endX - padX)));

      const sampled = sampleRegionColor(
        data,
        width,
        sx0,
        sy0,
        sx1,
        sy1,
        config.preserveEdges,
        config.ignoreTransparent,
      );
      rawSamples[r * cols + c] = sampled;
    }
  }

  // Quantize or snap palette
  const opaqueSamples = rawSamples.filter(
    (s): s is { r: number; g: number; b: number } => s !== null,
  );

  const quantizedPaletteHexes =
    config.palettePreset === 'extracted'
      ? medianCutQuantize(opaqueSamples, Math.max(2, config.maxColors))
      : [];

  const cells: (string | null)[] = new Array(cols * rows).fill(null);
  const paletteMap = new Map<string, PaletteColor>();

  for (let i = 0; i < rawSamples.length; i++) {
    const sample = rawSamples[i];
    if (!sample) continue;

    let finalHex: string;
    let finalName: string;
    let brandCode: string | undefined;

    if (config.palettePreset === 'extracted') {
      finalHex = findNearestRgbHex(sample, quantizedPaletteHexes);
      finalName = nameHexColor(finalHex);
    } else {
      const snapped = snapHexToPreset(
        rgbToHex(sample.r, sample.g, sample.b),
        config.palettePreset,
      );
      finalHex = snapped.hex;
      finalName = snapped.name;
      brandCode = snapped.brandCode;
    }

    cells[i] = finalHex;
    if (!paletteMap.has(finalHex)) {
      paletteMap.set(finalHex, {
        id: `col_${finalHex.slice(1)}`,
        hex: finalHex,
        name: finalName,
        symbol: getSymbolForIndex(paletteMap.size),
        brandCode,
      });
    }
  }

  return {
    cols,
    rows,
    cells,
    palette: Array.from(paletteMap.values()),
    detectedBounds,
  };
}

function sampleRegionColor(
  data: Uint8ClampedArray,
  imgWidth: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  preserveEdges: boolean,
  ignoreTransparent: boolean,
): { r: number; g: number; b: number } | null {
  let opaqueCount = 0;
  let totalCount = 0;
  const bucketCounts = new Map<number, { count: number; r: number; g: number; b: number }>();
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      totalCount++;
      const idx = (y * imgWidth + x) * 4;
      const a = data[idx + 3] ?? 255;
      if (ignoreTransparent && a < 96) continue;

      opaqueCount++;
      const r = data[idx] ?? 0;
      const g = data[idx + 1] ?? 0;
      const b = data[idx + 2] ?? 0;
      sumR += r;
      sumG += g;
      sumB += b;

      if (preserveEdges) {
        // 5-bit per channel quantization bucket to vote out anti-aliased outliers
        const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        const cur = bucketCounts.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
        cur.count += 1;
        cur.r += r;
        cur.g += g;
        cur.b += b;
        bucketCounts.set(key, cur);
      }
    }
  }

  if (totalCount === 0 || (ignoreTransparent && opaqueCount < totalCount * 0.4)) {
    return null;
  }

  if (preserveEdges && bucketCounts.size > 0) {
    let bestBucket: { count: number; r: number; g: number; b: number } | null = null;
    for (const bucket of bucketCounts.values()) {
      if (!bestBucket || bucket.count > bestBucket.count) {
        bestBucket = bucket;
      }
    }
    if (bestBucket && bestBucket.count > 0) {
      return {
        r: Math.round(bestBucket.r / bestBucket.count),
        g: Math.round(bestBucket.g / bestBucket.count),
        b: Math.round(bestBucket.b / bestBucket.count),
      };
    }
  }

  const div = Math.max(1, opaqueCount);
  return {
    r: Math.round(sumR / div),
    g: Math.round(sumG / div),
    b: Math.round(sumB / div),
  };
}

/**
 * Deterministic Median-Cut quantization preserving distinct accent colors.
 */
function medianCutQuantize(
  samples: { r: number; g: number; b: number }[],
  maxColors: number,
): string[] {
  if (samples.length === 0) return [];

  // Deduplicate exact colors first
  const uniqueMap = new Map<string, { r: number; g: number; b: number; count: number }>();
  for (const s of samples) {
    const hex = rgbToHex(s.r, s.g, s.b);
    const prev = uniqueMap.get(hex);
    if (prev) {
      prev.count += 1;
    } else {
      uniqueMap.set(hex, { r: s.r, g: s.g, b: s.b, count: 1 });
    }
  }
  if (uniqueMap.size <= maxColors) {
    return Array.from(uniqueMap.keys());
  }

  // Collapse noisy marker/paper grain shades (within weighted RGB distance ~28) so small accents survive
  const clusters: { r: number; g: number; b: number; count: number }[] = [];
  const sortedUnique = Array.from(uniqueMap.values()).sort((a, b) => b.count - a.count);
  for (const item of sortedUnique) {
    let merged = false;
    for (const cl of clusters) {
      const dr = item.r - cl.r;
      const dg = item.g - cl.g;
      const db = item.b - cl.b;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist <= 34) {
        const total = cl.count + item.count;
        cl.r = Math.round((cl.r * cl.count + item.r * item.count) / total);
        cl.g = Math.round((cl.g * cl.count + item.g * item.count) / total);
        cl.b = Math.round((cl.b * cl.count + item.b * item.count) / total);
        cl.count = total;
        merged = true;
        break;
      }
    }
    if (!merged) {
      clusters.push({ ...item });
    }
  }

  if (clusters.length <= maxColors) {
    return clusters.map((c) => rgbToHex(c.r, c.g, c.b));
  }

  // Weighted median-cut over deduplicated clusters so rare distinct accents (e.g. eyes/cheeks) get buckets
  let buckets: { r: number; g: number; b: number; count: number }[][] = [clusters];

  while (buckets.length < maxColors) {
    let splitIdx = -1;
    let bestRange = -1;
    let bestChannel: 'r' | 'g' | 'b' = 'r';

    for (let i = 0; i < buckets.length; i++) {
      const bkt = buckets[i];
      if (!bkt || bkt.length <= 1) continue;
      let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
      for (const p of bkt) {
        if (p.r < minR) minR = p.r;
        if (p.r > maxR) maxR = p.r;
        if (p.g < minG) minG = p.g;
        if (p.g > maxG) maxG = p.g;
        if (p.b < minB) minB = p.b;
        if (p.b > maxB) maxB = p.b;
      }
      const rR = maxR - minR;
      const rG = maxG - minG;
      const rB = maxB - minB;
      const maxSpan = Math.max(rR, rG, rB);
      if (maxSpan > bestRange) {
        bestRange = maxSpan;
        splitIdx = i;
        bestChannel = maxSpan === rR ? 'r' : maxSpan === rG ? 'g' : 'b';
      }
    }

    if (splitIdx === -1 || bestRange === 0) break;

    const chosen = buckets[splitIdx];
    if (!chosen) break;
    const sorted = [...chosen].sort((a, b) => a[bestChannel] - b[bestChannel]);
    const mid = Math.floor(sorted.length / 2);
    buckets = [
      ...buckets.slice(0, splitIdx),
      sorted.slice(0, mid),
      sorted.slice(mid),
      ...buckets.slice(splitIdx + 1),
    ];
  }

  return buckets.map((bkt) => {
    let r = 0, g = 0, b = 0, weight = 0;
    for (const p of bkt) {
      r += p.r * p.count;
      g += p.g * p.count;
      b += p.b * p.count;
      weight += p.count;
    }
    const div = Math.max(1, weight);
    return rgbToHex(r / div, g / div, b / div);
  });
}

function findNearestRgbHex(
  sample: { r: number; g: number; b: number },
  paletteHexes: string[],
): string {
  if (paletteHexes.length === 0) return rgbToHex(sample.r, sample.g, sample.b);
  let best = paletteHexes[0] ?? '#000000';
  let bestDist = Infinity;
  for (const hex of paletteHexes) {
    const c = hexToRgb(hex);
    // Redmean perceptual weighted RGB distance
    const rMean = (sample.r + c.r) / 2;
    const dr = sample.r - c.r;
    const dg = sample.g - c.g;
    const db = sample.b - c.b;
    const dist =
      (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = hex;
    }
  }
  return best.toUpperCase();
}

function clampGridCount(val: number): number {
  if (!Number.isFinite(val)) return 30;
  return Math.min(MAX_GRID_DIMENSION, Math.max(MIN_GRID_DIMENSION, Math.round(val)));
}
