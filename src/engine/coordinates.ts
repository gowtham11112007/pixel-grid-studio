import type {
  CellCoord,
  MeasurementUnit,
  SelectionBounds,
} from '../types/project';

export interface ViewportTransform {
  zoom: number;
  panX: number;
  panY: number;
  baseCellPx: number;
}

export interface RectPx {
  x: number;
  y: number;
  size: number;
}

export const DEFAULT_BASE_CELL_PX = 24;
export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 16;

/**
 * Validates that (col, row) lies within 1-based grid bounds [1..cols, 1..rows].
 */
export function isValidCoord(
  col: number,
  row: number,
  cols: number,
  rows: number,
): boolean {
  return (
    Number.isInteger(col) &&
    Number.isInteger(row) &&
    col >= 1 &&
    col <= cols &&
    row >= 1 &&
    row <= rows
  );
}

/**
 * Converts a 1-based coordinate (col, row) to a 0-based flat array index.
 * Throws if coordinates are out of bounds so bugs fail loudly in tests.
 */
export function coordToIndex(
  col: number,
  row: number,
  cols: number,
  rows?: number,
): number {
  if (!Number.isInteger(col) || !Number.isInteger(row) || col < 1 || row < 1 || col > cols) {
    throw new RangeError(`Coordinate (${col}, ${row}) is out of bounds for cols=${cols}`);
  }
  if (rows !== undefined && row > rows) {
    throw new RangeError(`Row ${row} exceeds max rows=${rows}`);
  }
  return (row - 1) * cols + (col - 1);
}

/**
 * Converts a 0-based flat array index back into a 1-based CellCoord.
 */
export function indexToCoord(index: number, cols: number): CellCoord {
  if (!Number.isInteger(index) || index < 0 || cols < 1) {
    throw new RangeError(`Invalid flat index ${index} for cols=${cols}`);
  }
  return {
    col: (index % cols) + 1,
    row: Math.floor(index / cols) + 1,
  };
}

export function formatCoord(coord: CellCoord): string {
  return `(${coord.col}, ${coord.row})`;
}

/**
 * Parses coordinate strings like "12, 15", "(12,15)", "12 15", or "C12 R15".
 */
export function parseCoordInput(
  raw: string,
  cols: number,
  rows: number,
): CellCoord | null {
  const matches = raw.trim().match(/\d+/g);
  if (!matches || matches.length < 2) return null;
  const col = Number(matches[0]);
  const row = Number(matches[1]);
  if (!isValidCoord(col, row, cols, rows)) return null;
  return { col, row };
}

export function getScaledCellSize(viewport: ViewportTransform): number {
  return viewport.baseCellPx * viewport.zoom;
}

/**
 * Maps local canvas pixel coordinates (relative to the grid canvas top-left)
 * directly to a 1-based CellCoord, or null if outside the grid.
 */
export function screenToCoord(
  localX: number,
  localY: number,
  viewport: ViewportTransform,
  cols: number,
  rows: number,
): CellCoord | null {
  const cellPx = getScaledCellSize(viewport);
  if (cellPx <= 0) return null;

  const relX = localX - viewport.panX;
  const relY = localY - viewport.panY;
  if (relX < 0 || relY < 0) return null;

  const col = Math.floor(relX / cellPx) + 1;
  const row = Math.floor(relY / cellPx) + 1;
  if (!isValidCoord(col, row, cols, rows)) return null;
  return { col, row };
}

/**
 * Computes the exact pixel rectangle on the canvas for a 1-based cell.
 */
export function coordToCanvasRect(
  col: number,
  row: number,
  viewport: ViewportTransform,
): RectPx {
  const cellPx = getScaledCellSize(viewport);
  return {
    x: viewport.panX + (col - 1) * cellPx,
    y: viewport.panY + (row - 1) * cellPx,
    size: cellPx,
  };
}

/**
 * Computes a zoom and pan state that fits the entire grid cleanly inside the viewport.
 */
export function computeFitViewport(
  cols: number,
  rows: number,
  viewportWidth: number,
  viewportHeight: number,
  baseCellPx = DEFAULT_BASE_CELL_PX,
  paddingPx = 32,
): ViewportTransform {
  const safeW = Math.max(100, viewportWidth - paddingPx * 2);
  const safeH = Math.max(100, viewportHeight - paddingPx * 2);
  const gridBaseW = Math.max(1, cols * baseCellPx);
  const gridBaseH = Math.max(1, rows * baseCellPx);

  const rawZoom = Math.min(safeW / gridBaseW, safeH / gridBaseH);
  const zoom = clampZoom(Math.min(rawZoom, 4));
  const renderedW = cols * baseCellPx * zoom;
  const renderedH = rows * baseCellPx * zoom;

  return {
    zoom,
    panX: Math.round((viewportWidth - renderedW) / 2),
    panY: Math.round((viewportHeight - renderedH) / 2),
    baseCellPx,
  };
}

/**
 * Keeps the world point under cursor fixed while zooming.
 */
export function zoomAroundPoint(
  viewport: ViewportTransform,
  nextZoom: number,
  anchorX: number,
  anchorY: number,
): ViewportTransform {
  const clamped = clampZoom(nextZoom);
  const ratio = clamped / viewport.zoom;
  return {
    ...viewport,
    zoom: clamped,
    panX: anchorX - (anchorX - viewport.panX) * ratio,
    panY: anchorY - (anchorY - viewport.panY) * ratio,
  };
}

/**
 * Centers the viewport cleanly onto a specific 1-based cell.
 */
export function centerViewportOnCoord(
  coord: CellCoord,
  viewport: ViewportTransform,
  viewportWidth: number,
  viewportHeight: number,
): ViewportTransform {
  const cellPx = getScaledCellSize(viewport);
  const cellCenterWorldX = (coord.col - 0.5) * cellPx;
  const cellCenterWorldY = (coord.row - 0.5) * cellPx;
  return {
    ...viewport,
    panX: Math.round(viewportWidth / 2 - cellCenterWorldX),
    panY: Math.round(viewportHeight / 2 - cellCenterWorldY),
  };
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function normalizeSelectionBounds(
  a: CellCoord,
  b: CellCoord,
): SelectionBounds {
  return {
    minCol: Math.min(a.col, b.col),
    maxCol: Math.max(a.col, b.col),
    minRow: Math.min(a.row, b.row),
    maxRow: Math.max(a.row, b.row),
  };
}

export function getCoordsInBounds(bounds: SelectionBounds): CellCoord[] {
  const coords: CellCoord[] = [];
  for (let row = bounds.minRow; row <= bounds.maxRow; row++) {
    for (let col = bounds.minCol; col <= bounds.maxCol; col++) {
      coords.push({ col, row });
    }
  }
  return coords;
}

export function stepCoord(
  current: CellCoord | null,
  direction: 'prev' | 'next',
  cols: number,
  rows: number,
): CellCoord {
  if (cols < 1 || rows < 1) return { col: 1, row: 1 };
  if (!current || !isValidCoord(current.col, current.row, cols, rows)) {
    return { col: 1, row: 1 };
  }
  const total = cols * rows;
  const idx = coordToIndex(current.col, current.row, cols, rows);
  const nextIdx =
    direction === 'next' ? (idx + 1) % total : (idx - 1 + total) % total;
  return indexToCoord(nextIdx, cols);
}

const MM_PER_UNIT: Record<MeasurementUnit, number> = {
  mm: 1,
  cm: 10,
  in: 25.4,
};

export function convertUnit(
  value: number,
  from: MeasurementUnit,
  to: MeasurementUnit,
): number {
  if (!Number.isFinite(value)) return 0;
  if (from === to) return value;
  const mm = value * MM_PER_UNIT[from];
  return Number((mm / MM_PER_UNIT[to]).toFixed(3));
}

export function computePhysicalSpan(
  count: number,
  cellSize: number,
  spacing: number,
): number {
  if (count <= 0) return 0;
  return Number((count * cellSize + Math.max(0, count - 1) * spacing).toFixed(2));
}

export function formatUnitLabel(value: number, unit: MeasurementUnit): string {
  const decimals = unit === 'mm' ? 1 : 2;
  return `${Number(value.toFixed(decimals))}${unit}`;
}
