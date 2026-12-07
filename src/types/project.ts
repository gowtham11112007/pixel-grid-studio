export type NavSection =
  | 'dashboard'
  | 'projects'
  | 'create'
  | 'editor'
  | 'palette'
  | 'library'
  | 'export'
  | 'settings';

export type ViewMode =
  | 'original'
  | 'colour'
  | 'bw'
  | 'numbered'
  | 'legend'
  | 'progress'
  | 'split';

export type EditorTool =
  | 'select'
  | 'region'
  | 'paint'
  | 'fill'
  | 'erase'
  | 'eyedropper'
  | 'pan'
  | 'progress';

/**
 * 0 = not_started, 1 = in_progress, 2 = completed.
 * Stored independently from cell color values.
 */
export type ProgressStatus = 0 | 1 | 2;

export const PROGRESS_LABELS: Record<ProgressStatus, string> = {
  0: 'Not started',
  1: 'In progress',
  2: 'Completed',
};

export type MeasurementUnit = 'cm' | 'mm' | 'in';

export type PaperSize = 'a4' | 'a3' | 'letter' | 'custom';
export type PaperOrientation = 'portrait' | 'landscape';

export interface PaletteColor {
  id: string;
  hex: string; // normalized #RRGGBB uppercase
  name: string;
  symbol: string;
  brandCode?: string;
}

export interface SheetConfig {
  unit: MeasurementUnit;
  sheetWidth: number;
  sheetHeight: number;
  cellWidth: number;
  cellHeight: number;
  spacing: number;
  presetName: string;
}

export interface CropRect {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  width: number; // normalized 0..1
  height: number; // normalized 0..1
}

export interface ImageAdjustments {
  crop: CropRect;
  rotation: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  targetWidth: number; // 0 = native cropped width
  targetHeight: number; // 0 = native cropped height
  lockAspect: boolean;
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  sharpen: number; // 0..100
  bgRemovalEnabled: boolean;
  bgRemovalMode: 'color_key' | 'flood_edge';
  bgKeyColor: string; // #RRGGBB
  bgTolerance: number; // 0..100
  bgReplacement: 'transparent' | 'solid';
  bgReplaceColor: string; // #RRGGBB
}

export type ConversionMode = 'auto' | 'custom';
export type CraftPresetId = 'extracted' | 'dmc' | 'perler' | 'pico8';

export interface ConversionConfig {
  mode: ConversionMode;
  cols: number;
  rows: number;
  gridWidthPx: number;
  gridHeightPx: number;
  cellSizePx: number;
  lockAspect: boolean;
  offsetX: number;
  offsetY: number;
  gapX: number;
  gapY: number;
  maxColors: number;
  palettePreset: CraftPresetId;
  preserveEdges: boolean;
  ignoreTransparent: boolean;
}

export interface CellCoord {
  col: number; // 1-based: 1..cols
  row: number; // 1-based: 1..rows
}

export interface SelectionBounds {
  minCol: number;
  maxCol: number;
  minRow: number;
  maxRow: number;
}

export interface Project {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  cols: number;
  rows: number;
  cells: (string | null)[];
  progress: ProgressStatus[];
  palette: PaletteColor[];
  originalImageDataUrl: string | null;
  adjustedImageDataUrl: string | null;
  imageAdjustments: ImageAdjustments;
  conversionConfig: ConversionConfig;
  sheetConfig: SheetConfig;
  showGridLines: boolean;
  showCoordinates: boolean;
  showCellBorders: boolean;
  showInsideCoordinates: boolean;
  highlightRowCol: boolean;
  thumbnailDataUrl: string | null;
}

export interface AppSettings {
  defaultUnit: MeasurementUnit;
  defaultCols: number;
  defaultRows: number;
  autoSave: boolean;
  highlightRowAndCol: boolean;
  showCoordinatesByDefault: boolean;
  compactSidebar: boolean;
  confirmDestructive: boolean;
}

export interface UserProfile {
  displayName: string;
  workspaceTitle: string;
  preferredCraft: string;
}

export interface ExportOptions {
  format: 'png' | 'jpg' | 'pdf' | 'csv' | 'json';
  paperSize: PaperSize;
  orientation: PaperOrientation;
  customWidthMm: number;
  customHeightMm: number;
  splitPages: boolean;
  cellsPerPageCols: number;
  cellsPerPageRows: number;
  includeOriginal: boolean;
  includeRulers: boolean;
  includeLegend: boolean;
  includeCoordinates: boolean;
  includeProgress: boolean;
  includeGridLines: boolean;
  scaleFactor: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  detail?: string;
}

export const MAX_GRID_DIMENSION = 200;
export const MIN_GRID_DIMENSION = 1;
