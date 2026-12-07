import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AppSettings,
  ConversionConfig,
  ImageAdjustments,
  PaletteColor,
  ProgressStatus,
  Project,
  SheetConfig,
  UserProfile,
} from '../types/project';
import { MAX_GRID_DIMENSION, MIN_GRID_DIMENSION } from '../types/project';

interface PixelGridDBSchema extends DBSchema {
  projects: {
    key: string;
    value: Project;
    indexes: { 'by-updated': string };
  };
  meta: {
    key: string;
    value: { key: string; data: unknown };
  };
}

const DB_NAME = 'pixelgrid-studio-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<PixelGridDBSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<PixelGridDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<PixelGridDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          const store = db.createObjectStore('projects', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export function resetDbConnectionForTests(): void {
  dbPromise = null;
}

export function createDefaultImageAdjustments(): ImageAdjustments {
  return {
    crop: { x: 0, y: 0, width: 1, height: 1 },
    rotation: 0,
    flipH: false,
    flipV: false,
    targetWidth: 0,
    targetHeight: 0,
    lockAspect: true,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    sharpen: 0,
    bgRemovalEnabled: false,
    bgRemovalMode: 'flood_edge',
    bgKeyColor: '#FFFFFF',
    bgTolerance: 18,
    bgReplacement: 'transparent',
    bgReplaceColor: '#FFFFFF',
  };
}

export function createDefaultConversionConfig(
  cols = 30,
  rows = 30,
): ConversionConfig {
  return {
    mode: 'auto',
    cols,
    rows,
    gridWidthPx: cols * 16,
    gridHeightPx: rows * 16,
    cellSizePx: 16,
    lockAspect: true,
    offsetX: 0,
    offsetY: 0,
    gapX: 0,
    gapY: 0,
    maxColors: 16,
    palettePreset: 'extracted',
    preserveEdges: true,
    ignoreTransparent: true,
  };
}

export function createDefaultSheetConfig(
  cols = 30,
  rows = 30,
  unit: SheetConfig['unit'] = 'cm',
): SheetConfig {
  const is21x30 = cols === 21 && rows === 30;
  const cellSize = is21x30
    ? unit === 'mm'
      ? 10
      : unit === 'in'
        ? 0.394
        : 1
    : unit === 'mm'
      ? 5
      : unit === 'in'
        ? 0.2
        : 0.5;
  return {
    unit,
    sheetWidth: Number((cols * cellSize).toFixed(2)),
    sheetHeight: Number((rows * cellSize).toFixed(2)),
    cellWidth: cellSize,
    cellHeight: cellSize,
    spacing: 0,
    presetName: `${cols}×${rows}`,
  };
}

export function createDefaultSettings(): AppSettings {
  return {
    defaultUnit: 'cm',
    defaultCols: 30,
    defaultRows: 30,
    autoSave: true,
    highlightRowAndCol: true,
    showCoordinatesByDefault: true,
    compactSidebar: false,
    confirmDestructive: true,
  };
}

export function createDefaultProfile(): UserProfile {
  return {
    displayName: 'Studio Creator',
    workspaceTitle: 'Personal Pattern Studio',
    preferredCraft: 'Pixel Art & Cross-Stitch',
  };
}

export function generateProjectId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createBlankProject(params?: {
  name?: string;
  cols?: number;
  rows?: number;
  unit?: SheetConfig['unit'];
  palette?: PaletteColor[];
}): Project {
  const cols = clampDim(params?.cols ?? 30);
  const rows = clampDim(params?.rows ?? 30);
  const now = new Date().toISOString();
  const total = cols * rows;
  const defaultPalette: PaletteColor[] = params?.palette ?? [
    { id: 'c1', hex: '#0F172A', name: 'Slate Ink', symbol: 'A' },
    { id: 'c2', hex: '#4F46E5', name: 'Studio Indigo', symbol: 'B' },
    { id: 'c3', hex: '#EF4444', name: 'Coral Red', symbol: 'C' },
    { id: 'c4', hex: '#10B981', name: 'Emerald', symbol: 'D' },
    { id: 'c5', hex: '#F59E0B', name: 'Amber Gold', symbol: 'E' },
    { id: 'c6', hex: '#38BDF8', name: 'Sky Blue', symbol: 'F' },
  ];

  return {
    id: generateProjectId(),
    name: params?.name?.trim() || `Untitled Pattern (${cols}×${rows})`,
    createdAt: now,
    updatedAt: now,
    cols,
    rows,
    cells: new Array<string | null>(total).fill(null),
    progress: new Array<ProgressStatus>(total).fill(0),
    palette: defaultPalette,
    originalImageDataUrl: null,
    adjustedImageDataUrl: null,
    imageAdjustments: createDefaultImageAdjustments(),
    conversionConfig: createDefaultConversionConfig(cols, rows),
    sheetConfig: createDefaultSheetConfig(cols, rows, params?.unit ?? 'cm'),
    showGridLines: true,
    showCoordinates: true,
    showCellBorders: true,
    showInsideCoordinates: false,
    highlightRowCol: true,
    thumbnailDataUrl: null,
  };
}

function clampDim(val: number): number {
  if (!Number.isFinite(val)) return 30;
  return Math.min(MAX_GRID_DIMENSION, Math.max(MIN_GRID_DIMENSION, Math.round(val)));
}

export function normalizeHex(hex: string): string | null {
  const trimmed = hex.trim().toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9A-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

/**
 * Runtime validation for any Project loaded from IndexedDB or JSON import.
 */
export function validateProject(raw: unknown): Project {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid project payload: expected an object.');
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.name !== 'string' || !obj.name.trim()) {
    throw new Error('Invalid project: missing non-empty "name".');
  }
  const cols = Number(obj.cols);
  const rows = Number(obj.rows);
  if (
    !Number.isInteger(cols) ||
    !Number.isInteger(rows) ||
    cols < MIN_GRID_DIMENSION ||
    cols > MAX_GRID_DIMENSION ||
    rows < MIN_GRID_DIMENSION ||
    rows > MAX_GRID_DIMENSION
  ) {
    throw new Error(
      `Invalid grid dimensions (${obj.cols}×${obj.rows}). Must be between ${MIN_GRID_DIMENSION} and ${MAX_GRID_DIMENSION}.`,
    );
  }

  const expectedLen = cols * rows;
  if (!Array.isArray(obj.cells) || obj.cells.length !== expectedLen) {
    throw new Error(
      `Invalid cell array length: expected ${expectedLen}, got ${Array.isArray(obj.cells) ? obj.cells.length : 'non-array'}.`,
    );
  }

  const validatedCells: (string | null)[] = obj.cells.map((cell, idx) => {
    if (cell === null || cell === '') return null;
    if (typeof cell !== 'string') {
      throw new Error(`Invalid cell value at index ${idx}.`);
    }
    const norm = normalizeHex(cell);
    if (!norm) {
      throw new Error(`Invalid hex color "${cell}" at cell index ${idx}.`);
    }
    return norm;
  });

  const rawProgress = Array.isArray(obj.progress) ? obj.progress : [];
  const validatedProgress: ProgressStatus[] = new Array<ProgressStatus>(expectedLen)
    .fill(0)
    .map((_, idx) => {
      const val = rawProgress[idx];
      return val === 1 || val === 2 ? val : 0;
    });

  const palette: PaletteColor[] = Array.isArray(obj.palette)
    ? obj.palette
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
        .map((p, i) => {
          const hex = typeof p.hex === 'string' ? normalizeHex(p.hex) : null;
          return {
            id: typeof p.id === 'string' && p.id ? p.id : `p_${i + 1}`,
            hex: hex ?? '#000000',
            name: typeof p.name === 'string' && p.name ? p.name : `Color ${i + 1}`,
            symbol: typeof p.symbol === 'string' && p.symbol ? p.symbol : String(i + 1),
            brandCode: typeof p.brandCode === 'string' ? p.brandCode : undefined,
          };
        })
    : [];

  const now = new Date().toISOString();
  const baseDefaults = createBlankProject({ cols, rows, name: obj.name });

  return {
    ...baseDefaults,
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : generateProjectId(),
    name: obj.name.trim(),
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : now,
    cols,
    rows,
    cells: validatedCells,
    progress: validatedProgress,
    palette,
    originalImageDataUrl:
      typeof obj.originalImageDataUrl === 'string' ? obj.originalImageDataUrl : null,
    adjustedImageDataUrl:
      typeof obj.adjustedImageDataUrl === 'string' ? obj.adjustedImageDataUrl : null,
    imageAdjustments:
      obj.imageAdjustments && typeof obj.imageAdjustments === 'object'
        ? { ...baseDefaults.imageAdjustments, ...(obj.imageAdjustments as Partial<ImageAdjustments>) }
        : baseDefaults.imageAdjustments,
    conversionConfig:
      obj.conversionConfig && typeof obj.conversionConfig === 'object'
        ? { ...baseDefaults.conversionConfig, ...(obj.conversionConfig as Partial<ConversionConfig>) }
        : baseDefaults.conversionConfig,
    sheetConfig:
      obj.sheetConfig && typeof obj.sheetConfig === 'object'
        ? { ...baseDefaults.sheetConfig, ...(obj.sheetConfig as Partial<SheetConfig>) }
        : baseDefaults.sheetConfig,
    showGridLines: typeof obj.showGridLines === 'boolean' ? obj.showGridLines : true,
    showCoordinates: typeof obj.showCoordinates === 'boolean' ? obj.showCoordinates : true,
    showCellBorders: typeof obj.showCellBorders === 'boolean' ? obj.showCellBorders : true,
    showInsideCoordinates:
      typeof obj.showInsideCoordinates === 'boolean' ? obj.showInsideCoordinates : false,
    highlightRowCol: typeof obj.highlightRowCol === 'boolean' ? obj.highlightRowCol : true,
    thumbnailDataUrl: typeof obj.thumbnailDataUrl === 'string' ? obj.thumbnailDataUrl : null,
  };
}

export async function listProjects(): Promise<Project[]> {
  const db = await getDb();
  const all = await db.getAllFromIndex('projects', 'by-updated');
  return all.reverse();
}

export async function getProject(id: string): Promise<Project | undefined> {
  const db = await getDb();
  return db.get('projects', id);
}

export async function saveProject(project: Project): Promise<Project> {
  const validated = validateProject({
    ...project,
    updatedAt: new Date().toISOString(),
  });
  const db = await getDb();
  await db.put('projects', validated);
  return validated;
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('projects', id);
}

export async function duplicateProject(id: string): Promise<Project> {
  const existing = await getProject(id);
  if (!existing) {
    throw new Error('Project not found.');
  }
  const now = new Date().toISOString();
  const copy: Project = {
    ...existing,
    id: generateProjectId(),
    name: `${existing.name} (Copy)`,
    createdAt: now,
    updatedAt: now,
    cells: [...existing.cells],
    progress: [...existing.progress],
    palette: existing.palette.map((p) => ({ ...p })),
  };
  await saveProject(copy);
  return copy;
}

export async function importProjectFromJson(jsonText: string): Promise<Project> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  const validated = validateProject(parsed);
  // Assign a fresh ID on import so it never silently overwrites another project
  const imported: Project = {
    ...validated,
    id: generateProjectId(),
    updatedAt: new Date().toISOString(),
  };
  await saveProject(imported);
  return imported;
}

export async function getSettings(): Promise<AppSettings> {
  const db = await getDb();
  const rec = await db.get('meta', 'settings');
  if (!rec || !rec.data || typeof rec.data !== 'object') {
    return createDefaultSettings();
  }
  return { ...createDefaultSettings(), ...(rec.data as Partial<AppSettings>) };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDb();
  await db.put('meta', { key: 'settings', data: settings });
}

export async function getProfile(): Promise<UserProfile> {
  const db = await getDb();
  const rec = await db.get('meta', 'profile');
  if (!rec || !rec.data || typeof rec.data !== 'object') {
    return createDefaultProfile();
  }
  return { ...createDefaultProfile(), ...(rec.data as Partial<UserProfile>) };
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  const db = await getDb();
  await db.put('meta', { key: 'profile', data: profile });
}

export async function clearAllStudioData(): Promise<void> {
  const db = await getDb();
  await db.clear('projects');
  await db.clear('meta');
}
