import type {
  CellCoord,
  ProgressStatus,
  SelectionBounds,
} from '../types/project';
import { MAX_GRID_DIMENSION, MIN_GRID_DIMENSION } from '../types/project';
import { coordToIndex, isValidCoord } from './coordinates';

export interface ClipboardPattern {
  width: number;
  height: number;
  cells: (string | null)[];
}

export interface ProgressSummary {
  totalCells: number;
  completed: number;
  inProgress: number;
  remaining: number;
  percent: number;
  paintedCells: number;
  rowStats: { row: number; completed: number; total: number; percent: number }[];
}

export function setCellValue(
  cells: (string | null)[],
  cols: number,
  rows: number,
  coord: CellCoord,
  colorHex: string | null,
): (string | null)[] {
  if (!isValidCoord(coord.col, coord.row, cols, rows)) return cells;
  const idx = coordToIndex(coord.col, coord.row, cols, rows);
  const nextVal = colorHex ? colorHex.toUpperCase() : null;
  if (cells[idx] === nextVal) return cells;
  const copy = [...cells];
  copy[idx] = nextVal;
  return copy;
}

export function setCellsInBounds(
  cells: (string | null)[],
  cols: number,
  rows: number,
  bounds: SelectionBounds,
  colorHex: string | null,
): (string | null)[] {
  const nextVal = colorHex ? colorHex.toUpperCase() : null;
  const copy = [...cells];
  for (let r = Math.max(1, bounds.minRow); r <= Math.min(rows, bounds.maxRow); r++) {
    for (let c = Math.max(1, bounds.minCol); c <= Math.min(cols, bounds.maxCol); c++) {
      copy[coordToIndex(c, r, cols, rows)] = nextVal;
    }
  }
  return copy;
}

export function floodFillCells(
  cells: (string | null)[],
  cols: number,
  rows: number,
  start: CellCoord,
  replacementHex: string | null,
): (string | null)[] {
  if (!isValidCoord(start.col, start.row, cols, rows)) return cells;
  const startIdx = coordToIndex(start.col, start.row, cols, rows);
  const targetVal = cells[startIdx] ?? null;
  const nextVal = replacementHex ? replacementHex.toUpperCase() : null;
  if (targetVal === nextVal) return cells;

  const copy = [...cells];
  const queue: number[] = [startIdx];
  const visited = new Uint8Array(cols * rows);
  visited[startIdx] = 1;

  while (queue.length > 0) {
    const idx = queue.shift()!;
    copy[idx] = nextVal;

    const col = (idx % cols) + 1;
    const row = Math.floor(idx / cols) + 1;

    const neighbors: [number, number][] = [
      [col - 1, row],
      [col + 1, row],
      [col, row - 1],
      [col, row + 1],
    ];

    for (const [nc, nr] of neighbors) {
      if (!isValidCoord(nc, nr, cols, rows)) continue;
      const nIdx = coordToIndex(nc, nr, cols, rows);
      if (!visited[nIdx] && (copy[nIdx] ?? null) === targetVal) {
        visited[nIdx] = 1;
        queue.push(nIdx);
      }
    }
  }

  return copy;
}

export function fillRow(
  cells: (string | null)[],
  cols: number,
  rows: number,
  row: number,
  colorHex: string | null,
): (string | null)[] {
  if (row < 1 || row > rows) return cells;
  return setCellsInBounds(
    cells,
    cols,
    rows,
    { minCol: 1, maxCol: cols, minRow: row, maxRow: row },
    colorHex,
  );
}

export function fillColumn(
  cells: (string | null)[],
  cols: number,
  rows: number,
  col: number,
  colorHex: string | null,
): (string | null)[] {
  if (col < 1 || col > cols) return cells;
  return setCellsInBounds(
    cells,
    cols,
    rows,
    { minCol: col, maxCol: col, minRow: 1, maxRow: rows },
    colorHex,
  );
}

export function mirrorGridHorizontal(
  cells: (string | null)[],
  progress: ProgressStatus[],
  cols: number,
  rows: number,
): { cells: (string | null)[]; progress: ProgressStatus[] } {
  const nextCells = new Array<string | null>(cols * rows).fill(null);
  const nextProg = new Array<ProgressStatus>(cols * rows).fill(0);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const srcIdx = r * cols + c;
      const dstIdx = r * cols + (cols - 1 - c);
      nextCells[dstIdx] = cells[srcIdx] ?? null;
      nextProg[dstIdx] = progress[srcIdx] ?? 0;
    }
  }
  return { cells: nextCells, progress: nextProg };
}

export function mirrorGridVertical(
  cells: (string | null)[],
  progress: ProgressStatus[],
  cols: number,
  rows: number,
): { cells: (string | null)[]; progress: ProgressStatus[] } {
  const nextCells = new Array<string | null>(cols * rows).fill(null);
  const nextProg = new Array<ProgressStatus>(cols * rows).fill(0);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const srcIdx = r * cols + c;
      const dstIdx = (rows - 1 - r) * cols + c;
      nextCells[dstIdx] = cells[srcIdx] ?? null;
      nextProg[dstIdx] = progress[srcIdx] ?? 0;
    }
  }
  return { cells: nextCells, progress: nextProg };
}

export function rotateGrid90CW(
  cells: (string | null)[],
  progress: ProgressStatus[],
  cols: number,
  rows: number,
): { cols: number; rows: number; cells: (string | null)[]; progress: ProgressStatus[] } {
  const newCols = rows;
  const newRows = cols;
  const nextCells = new Array<string | null>(newCols * newRows).fill(null);
  const nextProg = new Array<ProgressStatus>(newCols * newRows).fill(0);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const srcIdx = r * cols + c;
      const newC = rows - 1 - r;
      const newR = c;
      const dstIdx = newR * newCols + newC;
      nextCells[dstIdx] = cells[srcIdx] ?? null;
      nextProg[dstIdx] = progress[srcIdx] ?? 0;
    }
  }

  return { cols: newCols, rows: newRows, cells: nextCells, progress: nextProg };
}

export function rotateGrid90CCW(
  cells: (string | null)[],
  progress: ProgressStatus[],
  cols: number,
  rows: number,
): { cols: number; rows: number; cells: (string | null)[]; progress: ProgressStatus[] } {
  const newCols = rows;
  const newRows = cols;
  const nextCells = new Array<string | null>(newCols * newRows).fill(null);
  const nextProg = new Array<ProgressStatus>(newCols * newRows).fill(0);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const srcIdx = r * cols + c;
      const newC = r;
      const newR = cols - 1 - c;
      const dstIdx = newR * newCols + newC;
      nextCells[dstIdx] = cells[srcIdx] ?? null;
      nextProg[dstIdx] = progress[srcIdx] ?? 0;
    }
  }

  return { cols: newCols, rows: newRows, cells: nextCells, progress: nextProg };
}

export function resizeGridData(
  cells: (string | null)[],
  progress: ProgressStatus[],
  oldCols: number,
  oldRows: number,
  targetCols: number,
  targetRows: number,
): { cols: number; rows: number; cells: (string | null)[]; progress: ProgressStatus[] } {
  const cols = clampDim(targetCols);
  const rows = clampDim(targetRows);
  const nextCells = new Array<string | null>(cols * rows).fill(null);
  const nextProg = new Array<ProgressStatus>(cols * rows).fill(0);

  const copyCols = Math.min(oldCols, cols);
  const copyRows = Math.min(oldRows, rows);

  for (let r = 0; r < copyRows; r++) {
    for (let c = 0; c < copyCols; c++) {
      const srcIdx = r * oldCols + c;
      const dstIdx = r * cols + c;
      nextCells[dstIdx] = cells[srcIdx] ?? null;
      nextProg[dstIdx] = progress[srcIdx] ?? 0;
    }
  }

  return { cols, rows, cells: nextCells, progress: nextProg };
}

export function insertRowAt(
  cells: (string | null)[],
  progress: ProgressStatus[],
  cols: number,
  rows: number,
  atRow1Based: number,
): { cols: number; rows: number; cells: (string | null)[]; progress: ProgressStatus[] } {
  if (rows >= MAX_GRID_DIMENSION) {
    return { cols, rows, cells, progress };
  }
  const insertAt = Math.max(1, Math.min(rows + 1, Math.round(atRow1Based))) - 1;
  const newRows = rows + 1;
  const nextCells = new Array<string | null>(cols * newRows).fill(null);
  const nextProg = new Array<ProgressStatus>(cols * newRows).fill(0);

  for (let r = 0; r < newRows; r++) {
    if (r === insertAt) continue;
    const srcR = r < insertAt ? r : r - 1;
    for (let c = 0; c < cols; c++) {
      nextCells[r * cols + c] = cells[srcR * cols + c] ?? null;
      nextProg[r * cols + c] = progress[srcR * cols + c] ?? 0;
    }
  }

  return { cols, rows: newRows, cells: nextCells, progress: nextProg };
}

export function deleteRowAt(
  cells: (string | null)[],
  progress: ProgressStatus[],
  cols: number,
  rows: number,
  atRow1Based: number,
): { cols: number; rows: number; cells: (string | null)[]; progress: ProgressStatus[] } {
  if (rows <= MIN_GRID_DIMENSION) {
    return { cols, rows, cells, progress };
  }
  const delAt = Math.max(1, Math.min(rows, Math.round(atRow1Based))) - 1;
  const newRows = rows - 1;
  const nextCells = new Array<string | null>(cols * newRows).fill(null);
  const nextProg = new Array<ProgressStatus>(cols * newRows).fill(0);

  for (let r = 0; r < newRows; r++) {
    const srcR = r < delAt ? r : r + 1;
    for (let c = 0; c < cols; c++) {
      nextCells[r * cols + c] = cells[srcR * cols + c] ?? null;
      nextProg[r * cols + c] = progress[srcR * cols + c] ?? 0;
    }
  }

  return { cols, rows: newRows, cells: nextCells, progress: nextProg };
}

export function insertColumnAt(
  cells: (string | null)[],
  progress: ProgressStatus[],
  cols: number,
  rows: number,
  atCol1Based: number,
): { cols: number; rows: number; cells: (string | null)[]; progress: ProgressStatus[] } {
  if (cols >= MAX_GRID_DIMENSION) {
    return { cols, rows, cells, progress };
  }
  const insertAt = Math.max(1, Math.min(cols + 1, Math.round(atCol1Based))) - 1;
  const newCols = cols + 1;
  const nextCells = new Array<string | null>(newCols * rows).fill(null);
  const nextProg = new Array<ProgressStatus>(newCols * rows).fill(0);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < newCols; c++) {
      if (c === insertAt) continue;
      const srcC = c < insertAt ? c : c - 1;
      nextCells[r * newCols + c] = cells[r * cols + srcC] ?? null;
      nextProg[r * newCols + c] = progress[r * cols + srcC] ?? 0;
    }
  }

  return { cols: newCols, rows, cells: nextCells, progress: nextProg };
}

export function deleteColumnAt(
  cells: (string | null)[],
  progress: ProgressStatus[],
  cols: number,
  rows: number,
  atCol1Based: number,
): { cols: number; rows: number; cells: (string | null)[]; progress: ProgressStatus[] } {
  if (cols <= MIN_GRID_DIMENSION) {
    return { cols, rows, cells, progress };
  }
  const delAt = Math.max(1, Math.min(cols, Math.round(atCol1Based))) - 1;
  const newCols = cols - 1;
  const nextCells = new Array<string | null>(newCols * rows).fill(null);
  const nextProg = new Array<ProgressStatus>(newCols * rows).fill(0);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < newCols; c++) {
      const srcC = c < delAt ? c : c + 1;
      nextCells[r * newCols + c] = cells[r * cols + srcC] ?? null;
      nextProg[r * newCols + c] = progress[r * cols + srcC] ?? 0;
    }
  }

  return { cols: newCols, rows, cells: nextCells, progress: nextProg };
}

export function copyRegion(
  cells: (string | null)[],
  cols: number,
  rows: number,
  bounds: SelectionBounds,
): ClipboardPattern {
  const minC = Math.max(1, bounds.minCol);
  const maxC = Math.min(cols, bounds.maxCol);
  const minR = Math.max(1, bounds.minRow);
  const maxR = Math.min(rows, bounds.maxRow);
  const width = Math.max(1, maxC - minC + 1);
  const height = Math.max(1, maxR - minR + 1);
  const copied: (string | null)[] = [];

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      copied.push(cells[coordToIndex(c, r, cols, rows)] ?? null);
    }
  }

  return { width, height, cells: copied };
}

export function pasteRegion(
  cells: (string | null)[],
  cols: number,
  rows: number,
  clipboard: ClipboardPattern,
  anchor: CellCoord,
): (string | null)[] {
  const copy = [...cells];
  for (let dy = 0; dy < clipboard.height; dy++) {
    for (let dx = 0; dx < clipboard.width; dx++) {
      const targetC = anchor.col + dx;
      const targetR = anchor.row + dy;
      if (!isValidCoord(targetC, targetR, cols, rows)) continue;
      const val = clipboard.cells[dy * clipboard.width + dx] ?? null;
      copy[coordToIndex(targetC, targetR, cols, rows)] = val;
    }
  }
  return copy;
}

export function computeProgressSummary(
  progress: ProgressStatus[],
  cells: (string | null)[],
  cols: number,
  rows: number,
): ProgressSummary {
  const totalCells = cols * rows;
  let completed = 0;
  let inProgress = 0;
  let paintedCells = 0;
  const rowStats: ProgressSummary['rowStats'] = [];

  for (let r = 0; r < rows; r++) {
    let rowCompleted = 0;
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (cells[idx] !== null) paintedCells++;
      const status = progress[idx] ?? 0;
      if (status === 2) {
        completed++;
        rowCompleted++;
      } else if (status === 1) {
        inProgress++;
      }
    }
    rowStats.push({
      row: r + 1,
      completed: rowCompleted,
      total: cols,
      percent: cols > 0 ? Number(((rowCompleted / cols) * 100).toFixed(1)) : 0,
    });
  }

  const remaining = Math.max(0, totalCells - completed);
  const percent =
    totalCells > 0 ? Number(((completed / totalCells) * 100).toFixed(1)) : 0;

  return {
    totalCells,
    completed,
    inProgress,
    remaining,
    percent,
    paintedCells,
    rowStats,
  };
}

function clampDim(val: number): number {
  if (!Number.isFinite(val)) return 30;
  return Math.min(MAX_GRID_DIMENSION, Math.max(MIN_GRID_DIMENSION, Math.round(val)));
}
