import type { PaletteColor } from '../types/project';
import {
  type ConversionResult,
  convertImageDataToGrid,
  detectAutoGridParams,
} from './gridConverter';
import { createDefaultConversionConfig } from '../storage/projectRepo';
import { hexDeltaE, nameHexColor, getSymbolForIndex } from './palette';

export type DrawabilityStatus = 'fits_exact' | 'fits_scaled' | 'cannot_draw';

export interface PaperVerificationResult {
  status: DrawabilityStatus;
  canDraw: boolean;
  headline: string;
  explanation: string;
  nativeCols: number;
  nativeRows: number;
  paperCols: number;
  paperRows: number;
  fittedCols: number;
  fittedRows: number;
  offsetCol: number; // 1-based placement start col on paper
  offsetRow: number; // 1-based placement start row on paper
  fidelityPercent: number;
  retainedColors: number;
  nativeColors: number;
  minRecommendedCols: number;
  minRecommendedRows: number;
  paperResult: ConversionResult;
}

export interface RowColorRun {
  startCol: number; // 1-based inclusive
  endCol: number; // 1-based inclusive
  count: number;
  hex: string | null;
  colorName: string;
  symbol: string;
}

export interface RowInstruction {
  row: number; // 1-based
  runs: RowColorRun[];
  filledCount: number;
}

/**
 * Verifies whether an uploaded image can be accurately drawn onto physical paper
 * of (paperCols x paperRows) squares, returning exact placement or proportional scaling.
 */
export function verifyPaperDrawability(
  data: Uint8ClampedArray,
  imgWidth: number,
  imgHeight: number,
  paperCols: number,
  paperRows: number,
  maxColors = 16,
  ignoreTransparent = true,
): PaperVerificationResult {
  const safePaperCols = Math.max(1, Math.min(200, Math.round(paperCols) || 21));
  const safePaperRows = Math.max(1, Math.min(200, Math.round(paperRows) || 30));

  const auto = detectAutoGridParams(data, imgWidth, imgHeight);
  const nativeCols = auto.cols;
  const nativeRows = auto.rows;

  const nativeRes = convertImageDataToGrid(data, imgWidth, imgHeight, {
    ...createDefaultConversionConfig(nativeCols, nativeRows),
    mode: 'auto',
    cols: nativeCols,
    rows: nativeRows,
    maxColors,
    ignoreTransparent,
    preserveEdges: true,
  });

  // Case 1: Native square grid fits inside paper 1:1 without shrinking or cropping!
  if (nativeCols <= safePaperCols && nativeRows <= safePaperRows) {
    const offsetCol = Math.floor((safePaperCols - nativeCols) / 2) + 1;
    const offsetRow = Math.floor((safePaperRows - nativeRows) / 2) + 1;
    const placed = placeGridOntoPaper(
      nativeRes.cells,
      nativeCols,
      nativeRows,
      safePaperCols,
      safePaperRows,
      offsetCol,
      offsetRow,
      nativeRes.palette,
    );

    return {
      status: 'fits_exact',
      canDraw: true,
      headline: `Can be drawn cleanly on ${safePaperCols} × ${safePaperRows} paper (1:1 exact fit)`,
      explanation: `Detected drawing uses ${nativeCols} × ${nativeRows} squares, which fits inside your ${safePaperCols} × ${safePaperRows} paper with zero detail loss.`,
      nativeCols,
      nativeRows,
      paperCols: safePaperCols,
      paperRows: safePaperRows,
      fittedCols: nativeCols,
      fittedRows: nativeRows,
      offsetCol,
      offsetRow,
      fidelityPercent: 100,
      retainedColors: nativeRes.palette.length,
      nativeColors: nativeRes.palette.length,
      minRecommendedCols: nativeCols,
      minRecommendedRows: nativeRows,
      paperResult: placed,
    };
  }

  // Case 2: Drawing exceeds paper cols/rows -> compute proportional scaled fit inside paper
  const scale = Math.min(safePaperCols / nativeCols, safePaperRows / nativeRows);
  const fittedCols = Math.max(1, Math.min(safePaperCols, Math.round(nativeCols * scale)));
  const fittedRows = Math.max(1, Math.min(safePaperRows, Math.round(nativeRows * scale)));

  const scaledRes = convertImageDataToGrid(data, imgWidth, imgHeight, {
    ...createDefaultConversionConfig(fittedCols, fittedRows),
    mode: 'custom',
    cols: fittedCols,
    rows: fittedRows,
    offsetX: auto.bounds.x,
    offsetY: auto.bounds.y,
    gridWidthPx: auto.bounds.width,
    gridHeightPx: auto.bounds.height,
    cellSizePx: auto.bounds.width / fittedCols,
    maxColors,
    ignoreTransparent,
    preserveEdges: true,
  });

  const offsetCol = Math.floor((safePaperCols - fittedCols) / 2) + 1;
  const offsetRow = Math.floor((safePaperRows - fittedRows) / 2) + 1;
  const placed = placeGridOntoPaper(
    scaledRes.cells,
    fittedCols,
    fittedRows,
    safePaperCols,
    safePaperRows,
    offsetCol,
    offsetRow,
    scaledRes.palette,
  );

  const nativeNonBgPalette = nativeRes.palette.filter((p) => !isVeryLightNeutral(p.hex));
  const matchedNativeColors = nativeNonBgPalette.filter((np) =>
    scaledRes.palette.some((sp) => hexDeltaE(np.hex, sp.hex) <= 22),
  ).length;
  const nativeTotalColors = nativeNonBgPalette.length;
  const colorRetention =
    nativeTotalColors > 0 ? matchedNativeColors / nativeTotalColors : 1;
  const areaRetention = Math.min(1, (fittedCols * fittedRows) / Math.max(1, nativeCols * nativeRows));
  const shapeRetention = computeShapeRetention(
    nativeRes.cells,
    nativeCols,
    nativeRows,
    scaledRes.cells,
    fittedCols,
    fittedRows,
  );

  const fidelityPercent = Math.round(
    (shapeRetention * 0.55 + colorRetention * 0.3 + Math.sqrt(areaRetention) * 0.15) * 100,
  );

  const minRecommendedCols = Math.max(12, Math.round(nativeCols * 0.72));
  const minRecommendedRows = Math.max(12, Math.round(nativeRows * 0.72));

  const excessParts: string[] = [];
  if (nativeCols > safePaperCols) {
    excessParts.push(`${nativeCols - safePaperCols} columns wider`);
  }
  if (nativeRows > safePaperRows) {
    excessParts.push(`${nativeRows - safePaperRows} rows taller`);
  }
  const diffMsg = excessParts.join(' and ');

  // Too tiny / loses key colors or silhouette structure -> Cannot be drawn clearly
  const isTooSmall =
    scale < 0.52 ||
    fittedCols < 10 ||
    fittedRows < 10 ||
    fidelityPercent < 68 ||
    (nativeTotalColors >= 4 && matchedNativeColors < Math.ceil(nativeTotalColors * 0.65));

  const displayedRetained = Math.min(
    nativeRes.palette.length,
    matchedNativeColors + (nativeRes.palette.length - nativeTotalColors),
  );

  if (isTooSmall) {
    return {
      status: 'cannot_draw',
      canDraw: false,
      headline: `Cannot be drawn clearly on ${safePaperCols} × ${safePaperRows} paper`,
      explanation: `Drawing needs ${nativeCols} × ${nativeRows} squares (${diffMsg}). Shrinking to ${fittedCols} × ${fittedRows} drops essential details (${fidelityPercent}% fidelity, keeping ${matchedNativeColors}/${nativeTotalColors} core colours). Use at least ${minRecommendedCols} × ${minRecommendedRows} squares (or ${nativeCols} × ${nativeRows} for 1:1).`,
      nativeCols,
      nativeRows,
      paperCols: safePaperCols,
      paperRows: safePaperRows,
      fittedCols,
      fittedRows,
      offsetCol,
      offsetRow,
      fidelityPercent,
      retainedColors: displayedRetained,
      nativeColors: nativeRes.palette.length,
      minRecommendedCols,
      minRecommendedRows,
      paperResult: placed,
    };
  }

  return {
    status: 'fits_scaled',
    canDraw: true,
    headline: `Can be drawn scaled (${fittedCols} × ${fittedRows}) on your ${safePaperCols} × ${safePaperRows} paper`,
    explanation: `Native drawing is ${nativeCols} × ${nativeRows} (${diffMsg} than your ${safePaperCols} × ${safePaperRows} paper, so it won't fit 1:1). Scaling proportionally to ${fittedCols} × ${fittedRows} keeps the entire drawing intact (${fidelityPercent}% detail accuracy, ${displayedRetained}/${nativeRes.palette.length} colours preserved).`,
    nativeCols,
    nativeRows,
    paperCols: safePaperCols,
    paperRows: safePaperRows,
    fittedCols,
    fittedRows,
    offsetCol,
    offsetRow,
    fidelityPercent,
    retainedColors: displayedRetained,
    nativeColors: nativeRes.palette.length,
    minRecommendedCols,
    minRecommendedRows,
    paperResult: placed,
  };
}

function placeGridOntoPaper(
  srcCells: (string | null)[],
  srcCols: number,
  srcRows: number,
  paperCols: number,
  paperRows: number,
  offsetCol: number,
  offsetRow: number,
  palette: PaletteColor[],
): ConversionResult {
  const paperCells = new Array<string | null>(paperCols * paperRows).fill(null);

  // Detect dominant paper-white outer margin color in srcCells so empty paper corners stay blank
  const cornerHexes = [
    srcCells[0],
    srcCells[srcCols - 1],
    srcCells[(srcRows - 1) * srcCols],
    srcCells[srcCols * srcRows - 1],
  ].filter((h): h is string => Boolean(h));

  let outerPaperHex: string | null = null;
  if (cornerHexes.length >= 3 && cornerHexes.every((h) => h === cornerHexes[0])) {
    const candidate = cornerHexes[0]!;
    if (isVeryLightNeutral(candidate)) {
      outerPaperHex = candidate;
    }
  }

  // Flood-fill outer paper corners to null so blank paper squares outside the drawing outline stay blank
  const cleanedSrc = [...srcCells];
  if (outerPaperHex) {
    const visited = new Uint8Array(srcCols * srcRows);
    const queue: number[] = [];
    const enqueue = (c: number, r: number) => {
      const idx = r * srcCols + c;
      if (!visited[idx] && cleanedSrc[idx] === outerPaperHex) {
        visited[idx] = 1;
        queue.push(idx);
      }
    };
    for (let c = 0; c < srcCols; c++) {
      enqueue(c, 0);
      enqueue(c, srcRows - 1);
    }
    for (let r = 0; r < srcRows; r++) {
      enqueue(0, r);
      enqueue(srcCols - 1, r);
    }
    while (queue.length > 0) {
      const idx = queue.shift()!;
      cleanedSrc[idx] = null;
      const c = idx % srcCols;
      const r = Math.floor(idx / srcCols);
      if (c > 0) enqueue(c - 1, r);
      if (c + 1 < srcCols) enqueue(c + 1, r);
      if (r > 0) enqueue(c, r - 1);
      if (r + 1 < srcRows) enqueue(c, r + 1);
    }
  }

  for (let r = 0; r < srcRows; r++) {
    for (let c = 0; c < srcCols; c++) {
      const targetC = offsetCol - 1 + c;
      const targetR = offsetRow - 1 + r;
      if (targetC >= 0 && targetC < paperCols && targetR >= 0 && targetR < paperRows) {
        paperCells[targetR * paperCols + targetC] = cleanedSrc[r * srcCols + c] ?? null;
      }
    }
  }

  // Rebuild clean palette for non-null cells
  const usedHexes = new Set(paperCells.filter((c): c is string => Boolean(c)));
  const finalPalette = palette.filter((p) => usedHexes.has(p.hex.toUpperCase()));
  for (const hex of usedHexes) {
    if (!finalPalette.some((p) => p.hex.toUpperCase() === hex.toUpperCase())) {
      finalPalette.push({
        id: `col_${hex.slice(1)}`,
        hex,
        name: nameHexColor(hex),
        symbol: getSymbolForIndex(finalPalette.length),
      });
    }
  }

  return {
    cols: paperCols,
    rows: paperRows,
    cells: paperCells,
    palette: finalPalette,
    detectedBounds: { x: 0, y: 0, width: paperCols, height: paperRows },
  };
}

function isVeryLightNeutral(hex: string): boolean {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  return luma > 225 && sat < 24;
}

function computeShapeRetention(
  aCells: (string | null)[],
  aCols: number,
  aRows: number,
  bCells: (string | null)[],
  bCols: number,
  bRows: number,
): number {
  // Compare luminance occupancy profile sampled at normalized coordinates
  const sampleN = 24;
  let matches = 0;
  for (let sy = 0; sy < sampleN; sy++) {
    for (let sx = 0; sx < sampleN; sx++) {
      const ac = Math.min(aCols - 1, Math.floor(((sx + 0.5) / sampleN) * aCols));
      const ar = Math.min(aRows - 1, Math.floor(((sy + 0.5) / sampleN) * aRows));
      const bc = Math.min(bCols - 1, Math.floor(((sx + 0.5) / sampleN) * bCols));
      const br = Math.min(bRows - 1, Math.floor(((sy + 0.5) / sampleN) * bRows));
      const aHex = aCells[ar * aCols + ac] ?? null;
      const bHex = bCells[br * bCols + bc] ?? null;
      const aDark = Boolean(aHex && !isVeryLightNeutral(aHex));
      const bDark = Boolean(bHex && !isVeryLightNeutral(bHex));
      if (aDark === bDark) matches++;
    }
  }
  return matches / (sampleN * sampleN);
}

/**
 * Generates clean human-readable row-by-row drawing instructions (run-length spans)
 * so a user can draw directly onto graph paper row by row without losing count.
 */
export function generateRowInstructions(
  cells: (string | null)[],
  cols: number,
  rows: number,
  palette: PaletteColor[],
): RowInstruction[] {
  const metaByHex = new Map<string, PaletteColor>();
  for (const p of palette) {
    metaByHex.set(p.hex.toUpperCase(), p);
  }

  const instructions: RowInstruction[] = [];

  for (let r = 1; r <= rows; r++) {
    const runs: RowColorRun[] = [];
    let filledCount = 0;

    let currentHex: string | null | undefined = undefined;
    let runStart = 1;

    for (let c = 1; c <= cols; c++) {
      const hex = cells[(r - 1) * cols + (c - 1)] ?? null;
      if (hex) filledCount++;

      if (currentHex === undefined) {
        currentHex = hex;
        runStart = c;
      } else if (hex !== currentHex) {
        runs.push(buildRun(runStart, c - 1, currentHex, metaByHex));
        currentHex = hex;
        runStart = c;
      }
    }

    if (currentHex !== undefined) {
      runs.push(buildRun(runStart, cols, currentHex, metaByHex));
    }

    instructions.push({ row: r, runs, filledCount });
  }

  return instructions;
}

function buildRun(
  startCol: number,
  endCol: number,
  hex: string | null,
  metaByHex: Map<string, PaletteColor>,
): RowColorRun {
  const count = endCol - startCol + 1;
  if (!hex) {
    return {
      startCol,
      endCol,
      count,
      hex: null,
      colorName: 'Blank',
      symbol: '·',
    };
  }
  const meta = metaByHex.get(hex.toUpperCase());
  return {
    startCol,
    endCol,
    count,
    hex,
    colorName: meta?.name ?? nameHexColor(hex),
    symbol: meta?.symbol ?? '•',
  };
}
