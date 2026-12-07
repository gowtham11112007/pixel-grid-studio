import { create } from 'zustand';
import type {
  AppSettings,
  CellCoord,
  CraftPresetId,
  EditorTool,
  NavSection,
  PaletteColor,
  ProgressStatus,
  Project,
  SelectionBounds,
  SheetConfig,
  ToastMessage,
  UserProfile,
  ViewMode,
} from '../types/project';
import {
  DEFAULT_BASE_CELL_PX,
  type ViewportTransform,
  centerViewportOnCoord,
  computeFitViewport,
  coordToIndex,
  isValidCoord,
  stepCoord,
} from '../engine/coordinates';
import {
  type ClipboardPattern,
  copyRegion,
  deleteColumnAt,
  deleteRowAt,
  fillColumn,
  fillRow,
  floodFillCells,
  insertColumnAt,
  insertRowAt,
  mirrorGridHorizontal,
  mirrorGridVertical,
  pasteRegion,
  resizeGridData,
  rotateGrid90CCW,
  rotateGrid90CW,
  setCellValue,
  setCellsInBounds,
} from '../engine/gridTransforms';
import {
  getSymbolForIndex,
  mergeSimilarPaletteColors,
  nameHexColor,
  reducePaletteToMaxColors,
  removeUnusedFromPalette,
  replaceColorInGrid,
  snapHexToPreset,
  sortPaletteList,
  syncPaletteWithCells,
} from '../engine/palette';
import { renderPatternThumbnail } from '../engine/patternLibrary';
import {
  clearAllStudioData,
  createBlankProject,
  createDefaultProfile,
  createDefaultSettings,
  deleteProject as repoDeleteProject,
  duplicateProject as repoDuplicateProject,
  getProfile,
  getSettings,
  importProjectFromJson,
  listProjects,
  normalizeHex,
  saveProfile,
  saveProject,
  saveSettings,
} from '../storage/projectRepo';

interface HistorySnapshot {
  cols: number;
  rows: number;
  cells: (string | null)[];
  progress: ProgressStatus[];
  palette: PaletteColor[];
  sheetConfig: SheetConfig;
  isProgressOnly?: boolean;
}

const MAX_HISTORY = 50;
let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

interface StudioState {
  initialized: boolean;
  activeNav: NavSection;
  projects: Project[];
  currentProject: Project | null;
  settings: AppSettings;
  profile: UserProfile;
  saveStatus: 'saved' | 'saving' | 'unsaved' | 'error';

  undoStack: HistorySnapshot[];
  redoStack: HistorySnapshot[];

  viewMode: ViewMode;
  activeTool: EditorTool;
  activeColorHex: string;
  selectedCoord: CellCoord | null;
  selectionBounds: SelectionBounds | null;
  clipboard: ClipboardPattern | null;
  viewport: ViewportTransform;
  canvasSize: { width: number; height: number };

  helpModalOpen: boolean;
  toasts: ToastMessage[];

  // Lifecycle & navigation
  bootstrap: () => Promise<void>;
  setNav: (nav: NavSection) => void;
  setHelpModalOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Project CRUD
  createNewProject: (params?: { name?: string; cols?: number; rows?: number }) => Promise<Project>;
  openProject: (id: string, navigateToEditor?: boolean) => void;
  loadCreatedProject: (project: Project, navigateToEditor?: boolean) => Promise<void>;
  renameCurrentProject: (name: string) => void;
  renameProjectById: (id: string, name: string) => Promise<void>;
  duplicateProjectById: (id: string) => Promise<void>;
  deleteProjectById: (id: string) => Promise<void>;
  importProjectJson: (jsonText: string) => Promise<void>;
  saveNow: () => Promise<void>;

  // Editor state & Viewport
  setViewMode: (mode: ViewMode) => void;
  setActiveTool: (tool: EditorTool) => void;
  setActiveColorHex: (hex: string) => void;
  setSelectedCoord: (coord: CellCoord | null) => void;
  setSelectionBounds: (bounds: SelectionBounds | null) => void;
  setViewport: (vp: ViewportTransform) => void;
  setCanvasSize: (width: number, height: number) => void;
  fitToScreen: () => void;
  resetZoom: () => void;
  jumpToCoord: (coord: CellCoord) => void;
  stepSelectedCoord: (dir: 'prev' | 'next') => void;
  toggleProjectFlag: (
    flag:
      | 'showGridLines'
      | 'showCoordinates'
      | 'showCellBorders'
      | 'showInsideCoordinates'
      | 'highlightRowCol',
  ) => void;

  // Grid Edits (all record Undo)
  paintCell: (coord: CellCoord, hex?: string | null, pushUndo?: boolean) => void;
  commitStrokeUndo: (beforeSnapshot: HistorySnapshot) => void;
  captureSnapshot: () => HistorySnapshot | null;
  fillRegion: (bounds: SelectionBounds, hex: string | null) => void;
  floodFillAt: (coord: CellCoord, hex: string | null) => void;
  fillEntireRow: (row: number, hex: string | null) => void;
  fillEntireColumn: (col: number, hex: string | null) => void;
  mirrorHorizontal: () => void;
  mirrorVertical: () => void;
  rotate90: (dir: 'cw' | 'ccw') => void;
  resizeGrid: (cols: number, rows: number) => void;
  insertRow: (atRow: number) => void;
  deleteRow: (atRow: number) => void;
  insertColumn: (atCol: number) => void;
  deleteColumn: (atCol: number) => void;
  copySelection: () => void;
  pasteAtSelection: () => void;
  clearSelectionCells: () => void;
  updateSheetConfig: (patch: Partial<SheetConfig>) => void;

  // Palette Management
  addCustomColor: (hex: string, name?: string) => void;
  updatePaletteColor: (colorId: string, patch: Partial<PaletteColor>, applyToGrid?: boolean) => void;
  replacePaletteColor: (fromHex: string, toHex: string | null) => void;
  mergeSimilarColors: (threshold: number) => number;
  reduceColors: (targetCount: number) => number;
  removeUnusedColors: () => void;
  sortPalette: (mode: 'frequency' | 'hue' | 'name') => void;
  snapPaletteToPreset: (preset: CraftPresetId) => void;

  // Independent Progress Tracking
  cycleCellProgress: (coord: CellCoord) => void;
  setCellProgress: (coord: CellCoord, status: ProgressStatus) => void;
  setBoundsProgress: (bounds: SelectionBounds, status: ProgressStatus) => void;
  resetAllProgress: () => void;
  undoProgressChange: () => void;

  // Undo / Redo
  undo: () => void;
  redo: () => void;

  // Settings & Profile
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  resetWorkspaceData: () => Promise<void>;
}

function makeSnapshot(project: Project, isProgressOnly = false): HistorySnapshot {
  return {
    cols: project.cols,
    rows: project.rows,
    cells: [...project.cells],
    progress: [...project.progress],
    palette: project.palette.map((p) => ({ ...p })),
    sheetConfig: { ...project.sheetConfig },
    isProgressOnly,
  };
}

export const useStudioStore = create<StudioState>((set, get) => {
  const scheduleAutoSave = (updatedProject: Project) => {
    set({
      currentProject: updatedProject,
      saveStatus: 'unsaved',
      projects: get().projects.map((p) =>
        p.id === updatedProject.id ? updatedProject : p,
      ),
    });

    if (!get().settings.autoSave) return;
    if (autoSaveTimer) clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => {
      void get().saveNow();
    }, 380);
  };

  const applyWithUndo = (
    mutator: (proj: Project) => Project,
    isProgressOnly = false,
  ) => {
    const cur = get().currentProject;
    if (!cur) return;
    const snap = makeSnapshot(cur, isProgressOnly);
    const nextProj = mutator(cur);
    const nextUndo = [...get().undoStack.slice(-(MAX_HISTORY - 1)), snap];
    set({ undoStack: nextUndo, redoStack: [] });
    scheduleAutoSave(nextProj);
  };

  return {
    initialized: false,
    activeNav: 'create',
    projects: [],
    currentProject: null,
    settings: createDefaultSettings(),
    profile: createDefaultProfile(),
    saveStatus: 'saved',

    undoStack: [],
    redoStack: [],

    viewMode: 'colour',
    activeTool: 'select',
    activeColorHex: '#4F46E5',
    selectedCoord: null,
    selectionBounds: null,
    clipboard: null,
    viewport: { zoom: 1, panX: 32, panY: 32, baseCellPx: DEFAULT_BASE_CELL_PX },
    canvasSize: { width: 800, height: 600 },

    helpModalOpen: false,
    toasts: [],

    bootstrap: async () => {
      try {
        const [projects, settings, profile] = await Promise.all([
          listProjects(),
          getSettings(),
          getProfile(),
        ]);
        const activeProj = projects[0] ?? null;
        const firstHex = activeProj?.palette[0]?.hex ?? '#4F46E5';
        set({
          initialized: true,
          projects,
          currentProject: activeProj,
          settings,
          profile,
          activeColorHex: firstHex,
          activeNav: 'create',
          saveStatus: 'saved',
        });
      } catch (err) {
        set({ initialized: true });
        get().pushToast({
          type: 'error',
          title: 'Storage initialization error',
          detail: err instanceof Error ? err.message : 'Unable to open IndexedDB.',
        });
      }
    },

    setNav: (nav) => set({ activeNav: nav }),
    setHelpModalOpen: (open) => set({ helpModalOpen: open }),

    pushToast: (toast) => {
      const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      set((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }));
      setTimeout(() => get().dismissToast(id), 4200);
    },

    dismissToast: (id) => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },

    createNewProject: async (params) => {
      const { settings } = get();
      const proj = createBlankProject({
        name: params?.name,
        cols: params?.cols ?? settings.defaultCols,
        rows: params?.rows ?? settings.defaultRows,
        unit: settings.defaultUnit,
      });
      proj.showCoordinates = settings.showCoordinatesByDefault;
      proj.highlightRowCol = settings.highlightRowAndCol;
      proj.thumbnailDataUrl = renderPatternThumbnail(proj.cells, proj.cols, proj.rows);

      const saved = await saveProject(proj);
      const projects = await listProjects();
      set({
        projects,
        currentProject: saved,
        activeColorHex: saved.palette[0]?.hex ?? '#4F46E5',
        undoStack: [],
        redoStack: [],
        selectedCoord: { col: 1, row: 1 },
        selectionBounds: null,
        activeNav: 'editor',
        saveStatus: 'saved',
      });
      get().fitToScreen();
      get().pushToast({ type: 'success', title: `Created "${saved.name}"` });
      return saved;
    },

    openProject: (id, navigateToEditor = true) => {
      const found = get().projects.find((p) => p.id === id);
      if (!found) return;
      const { canvasSize } = get();
      const vp = computeFitViewport(
        found.cols,
        found.rows,
        canvasSize.width,
        canvasSize.height,
      );
      set({
        currentProject: found,
        activeColorHex: found.palette[0]?.hex ?? '#4F46E5',
        undoStack: [],
        redoStack: [],
        selectedCoord: { col: 1, row: 1 },
        selectionBounds: null,
        viewport: vp,
        saveStatus: 'saved',
        ...(navigateToEditor ? { activeNav: 'editor' } : {}),
      });
    },

    loadCreatedProject: async (project, navigateToEditor = true) => {
      const thumb = renderPatternThumbnail(project.cells, project.cols, project.rows);
      const saved = await saveProject({ ...project, thumbnailDataUrl: thumb });
      const projects = await listProjects();
      const { canvasSize } = get();
      const vp = computeFitViewport(
        saved.cols,
        saved.rows,
        canvasSize.width,
        canvasSize.height,
      );
      set({
        projects,
        currentProject: saved,
        activeColorHex: saved.palette[0]?.hex ?? '#4F46E5',
        undoStack: [],
        redoStack: [],
        selectedCoord: { col: 1, row: 1 },
        selectionBounds: null,
        viewport: vp,
        saveStatus: 'saved',
        ...(navigateToEditor ? { activeNav: 'editor' } : {}),
      });
      get().pushToast({ type: 'success', title: `Opened "${saved.name}"` });
    },

    renameCurrentProject: (name) => {
      const cur = get().currentProject;
      if (!cur || !name.trim()) return;
      scheduleAutoSave({ ...cur, name: name.trim() });
    },

    renameProjectById: async (id, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const target = get().projects.find((p) => p.id === id);
      if (!target) return;
      const saved = await saveProject({ ...target, name: trimmed });
      const projects = await listProjects();
      set((s) => ({
        projects,
        currentProject: s.currentProject?.id === id ? saved : s.currentProject,
      }));
      get().pushToast({ type: 'success', title: 'Project renamed' });
    },

    duplicateProjectById: async (id) => {
      const copy = await repoDuplicateProject(id);
      const projects = await listProjects();
      set({ projects });
      get().pushToast({ type: 'success', title: `Duplicated as "${copy.name}"` });
    },

    deleteProjectById: async (id) => {
      await repoDeleteProject(id);
      const projects = await listProjects();
      set((s) => ({
        projects,
        currentProject:
          s.currentProject?.id === id ? (projects[0] ?? null) : s.currentProject,
      }));
      get().pushToast({ type: 'info', title: 'Project deleted' });
    },

    importProjectJson: async (jsonText) => {
      const imported = await importProjectFromJson(jsonText);
      const thumb = renderPatternThumbnail(imported.cells, imported.cols, imported.rows);
      const saved = await saveProject({ ...imported, thumbnailDataUrl: thumb });
      const projects = await listProjects();
      set({
        projects,
        currentProject: saved,
        undoStack: [],
        redoStack: [],
        selectedCoord: { col: 1, row: 1 },
        activeNav: 'editor',
        saveStatus: 'saved',
      });
      get().fitToScreen();
      get().pushToast({ type: 'success', title: `Imported "${saved.name}"` });
    },

    saveNow: async () => {
      const cur = get().currentProject;
      if (!cur) return;
      set({ saveStatus: 'saving' });
      try {
        const thumb = renderPatternThumbnail(cur.cells, cur.cols, cur.rows);
        const saved = await saveProject({
          ...cur,
          thumbnailDataUrl: thumb || cur.thumbnailDataUrl,
        });
        const projects = await listProjects();
        set((s) => ({
          projects,
          currentProject:
            s.currentProject?.id === saved.id
              ? { ...s.currentProject, updatedAt: saved.updatedAt, thumbnailDataUrl: saved.thumbnailDataUrl }
              : s.currentProject,
          saveStatus: 'saved',
        }));
      } catch {
        set({ saveStatus: 'error' });
        get().pushToast({ type: 'error', title: 'Auto-save failed' });
      }
    },

    setViewMode: (mode) => set({ viewMode: mode }),
    setActiveTool: (tool) => set({ activeTool: tool }),
    setActiveColorHex: (hex) => {
      const norm = normalizeHex(hex);
      if (norm) set({ activeColorHex: norm });
    },
    setSelectedCoord: (coord) => set({ selectedCoord: coord }),
    setSelectionBounds: (bounds) => set({ selectionBounds: bounds }),
    setViewport: (vp) => set({ viewport: vp }),
    setCanvasSize: (width, height) => set({ canvasSize: { width, height } }),

    fitToScreen: () => {
      const { currentProject, canvasSize } = get();
      if (!currentProject) return;
      set({
        viewport: computeFitViewport(
          currentProject.cols,
          currentProject.rows,
          canvasSize.width,
          canvasSize.height,
        ),
      });
    },

    resetZoom: () => {
      const { currentProject, canvasSize } = get();
      if (!currentProject) return;
      const gridW = currentProject.cols * DEFAULT_BASE_CELL_PX;
      const gridH = currentProject.rows * DEFAULT_BASE_CELL_PX;
      set({
        viewport: {
          zoom: 1,
          panX: Math.round((canvasSize.width - gridW) / 2),
          panY: Math.round((canvasSize.height - gridH) / 2),
          baseCellPx: DEFAULT_BASE_CELL_PX,
        },
      });
    },

    jumpToCoord: (coord) => {
      const { currentProject, viewport, canvasSize } = get();
      if (!currentProject) return;
      if (!isValidCoord(coord.col, coord.row, currentProject.cols, currentProject.rows)) {
        get().pushToast({
          type: 'warning',
          title: 'Out-of-bounds coordinate',
          detail: `Valid range is Col 1–${currentProject.cols}, Row 1–${currentProject.rows}.`,
        });
        return;
      }
      const nextVp = centerViewportOnCoord(
        coord,
        viewport,
        canvasSize.width,
        canvasSize.height,
      );
      set({
        selectedCoord: coord,
        selectionBounds: {
          minCol: coord.col,
          maxCol: coord.col,
          minRow: coord.row,
          maxRow: coord.row,
        },
        viewport: nextVp,
      });
    },

    stepSelectedCoord: (dir) => {
      const { currentProject, selectedCoord } = get();
      if (!currentProject) return;
      const next = stepCoord(
        selectedCoord,
        dir,
        currentProject.cols,
        currentProject.rows,
      );
      get().jumpToCoord(next);
    },

    toggleProjectFlag: (flag) => {
      const cur = get().currentProject;
      if (!cur) return;
      scheduleAutoSave({ ...cur, [flag]: !cur[flag] });
    },

    captureSnapshot: () => {
      const cur = get().currentProject;
      return cur ? makeSnapshot(cur, false) : null;
    },

    commitStrokeUndo: (beforeSnapshot) => {
      set((s) => ({
        undoStack: [...s.undoStack.slice(-(MAX_HISTORY - 1)), beforeSnapshot],
        redoStack: [],
      }));
    },

    paintCell: (coord, hexOverride, pushUndo = true) => {
      const cur = get().currentProject;
      if (!cur) return;
      const targetHex = hexOverride !== undefined ? hexOverride : get().activeColorHex;
      const nextCells = setCellValue(cur.cells, cur.cols, cur.rows, coord, targetHex);
      if (nextCells === cur.cells) return;

      const nextPalette = syncPaletteWithCells(nextCells, cur.palette);
      if (pushUndo) {
        const snap = makeSnapshot(cur, false);
        set((s) => ({
          undoStack: [...s.undoStack.slice(-(MAX_HISTORY - 1)), snap],
          redoStack: [],
        }));
      }
      scheduleAutoSave({ ...cur, cells: nextCells, palette: nextPalette });
    },

    fillRegion: (bounds, hex) => {
      applyWithUndo((cur) => {
        const nextCells = setCellsInBounds(cur.cells, cur.cols, cur.rows, bounds, hex);
        return {
          ...cur,
          cells: nextCells,
          palette: syncPaletteWithCells(nextCells, cur.palette),
        };
      });
    },

    floodFillAt: (coord, hex) => {
      applyWithUndo((cur) => {
        const nextCells = floodFillCells(cur.cells, cur.cols, cur.rows, coord, hex);
        return {
          ...cur,
          cells: nextCells,
          palette: syncPaletteWithCells(nextCells, cur.palette),
        };
      });
    },

    fillEntireRow: (row, hex) => {
      applyWithUndo((cur) => {
        const nextCells = fillRow(cur.cells, cur.cols, cur.rows, row, hex);
        return {
          ...cur,
          cells: nextCells,
          palette: syncPaletteWithCells(nextCells, cur.palette),
        };
      });
    },

    fillEntireColumn: (col, hex) => {
      applyWithUndo((cur) => {
        const nextCells = fillColumn(cur.cells, cur.cols, cur.rows, col, hex);
        return {
          ...cur,
          cells: nextCells,
          palette: syncPaletteWithCells(nextCells, cur.palette),
        };
      });
    },

    mirrorHorizontal: () => {
      applyWithUndo((cur) => {
        const res = mirrorGridHorizontal(cur.cells, cur.progress, cur.cols, cur.rows);
        return { ...cur, ...res };
      });
    },

    mirrorVertical: () => {
      applyWithUndo((cur) => {
        const res = mirrorGridVertical(cur.cells, cur.progress, cur.cols, cur.rows);
        return { ...cur, ...res };
      });
    },

    rotate90: (dir) => {
      applyWithUndo((cur) => {
        const res =
          dir === 'cw'
            ? rotateGrid90CW(cur.cells, cur.progress, cur.cols, cur.rows)
            : rotateGrid90CCW(cur.cells, cur.progress, cur.cols, cur.rows);
        return {
          ...cur,
          ...res,
          sheetConfig: {
            ...cur.sheetConfig,
            sheetWidth: Number((res.cols * cur.sheetConfig.cellWidth).toFixed(2)),
            sheetHeight: Number((res.rows * cur.sheetConfig.cellHeight).toFixed(2)),
            presetName: `${res.cols}×${res.rows}`,
          },
        };
      });
      set({ selectedCoord: null, selectionBounds: null });
    },

    resizeGrid: (cols, rows) => {
      applyWithUndo((cur) => {
        const res = resizeGridData(
          cur.cells,
          cur.progress,
          cur.cols,
          cur.rows,
          cols,
          rows,
        );
        return {
          ...cur,
          ...res,
          sheetConfig: {
            ...cur.sheetConfig,
            sheetWidth: Number(
              (res.cols * cur.sheetConfig.cellWidth +
                Math.max(0, res.cols - 1) * cur.sheetConfig.spacing).toFixed(2),
            ),
            sheetHeight: Number(
              (res.rows * cur.sheetConfig.cellHeight +
                Math.max(0, res.rows - 1) * cur.sheetConfig.spacing).toFixed(2),
            ),
            presetName: `${res.cols}×${res.rows}`,
          },
        };
      });
      set({ selectedCoord: null, selectionBounds: null });
    },

    insertRow: (atRow) => {
      applyWithUndo((cur) => {
        const res = insertRowAt(cur.cells, cur.progress, cur.cols, cur.rows, atRow);
        return { ...cur, ...res };
      });
    },

    deleteRow: (atRow) => {
      applyWithUndo((cur) => {
        const res = deleteRowAt(cur.cells, cur.progress, cur.cols, cur.rows, atRow);
        return { ...cur, ...res };
      });
    },

    insertColumn: (atCol) => {
      applyWithUndo((cur) => {
        const res = insertColumnAt(cur.cells, cur.progress, cur.cols, cur.rows, atCol);
        return { ...cur, ...res };
      });
    },

    deleteColumn: (atCol) => {
      applyWithUndo((cur) => {
        const res = deleteColumnAt(cur.cells, cur.progress, cur.cols, cur.rows, atCol);
        return { ...cur, ...res };
      });
    },

    copySelection: () => {
      const { currentProject, selectionBounds, selectedCoord } = get();
      if (!currentProject) return;
      const bounds =
        selectionBounds ??
        (selectedCoord
          ? {
              minCol: selectedCoord.col,
              maxCol: selectedCoord.col,
              minRow: selectedCoord.row,
              maxRow: selectedCoord.row,
            }
          : null);
      if (!bounds) {
        get().pushToast({ type: 'info', title: 'Select cells first to copy' });
        return;
      }
      const clip = copyRegion(
        currentProject.cells,
        currentProject.cols,
        currentProject.rows,
        bounds,
      );
      set({ clipboard: clip });
      get().pushToast({
        type: 'info',
        title: `Copied ${clip.width}×${clip.height} region`,
      });
    },

    pasteAtSelection: () => {
      const { clipboard, selectedCoord, selectionBounds } = get();
      if (!clipboard) {
        get().pushToast({ type: 'info', title: 'Clipboard is empty' });
        return;
      }
      const anchor: CellCoord = selectionBounds
        ? { col: selectionBounds.minCol, row: selectionBounds.minRow }
        : selectedCoord ?? { col: 1, row: 1 };

      applyWithUndo((cur) => {
        const nextCells = pasteRegion(
          cur.cells,
          cur.cols,
          cur.rows,
          clipboard,
          anchor,
        );
        return {
          ...cur,
          cells: nextCells,
          palette: syncPaletteWithCells(nextCells, cur.palette),
        };
      });
    },

    clearSelectionCells: () => {
      const { selectionBounds, selectedCoord } = get();
      const bounds =
        selectionBounds ??
        (selectedCoord
          ? {
              minCol: selectedCoord.col,
              maxCol: selectedCoord.col,
              minRow: selectedCoord.row,
              maxRow: selectedCoord.row,
            }
          : null);
      if (!bounds) return;
      get().fillRegion(bounds, null);
    },

    updateSheetConfig: (patch) => {
      const cur = get().currentProject;
      if (!cur) return;
      scheduleAutoSave({
        ...cur,
        sheetConfig: { ...cur.sheetConfig, ...patch },
      });
    },

    addCustomColor: (hex, name) => {
      const norm = normalizeHex(hex);
      if (!norm) return;
      applyWithUndo((cur) => {
        if (cur.palette.some((p) => p.hex.toUpperCase() === norm)) {
          return cur;
        }
        const nextColor: PaletteColor = {
          id: `col_${Date.now()}`,
          hex: norm,
          name: name?.trim() || nameHexColor(norm),
          symbol: getSymbolForIndex(cur.palette.length),
        };
        return { ...cur, palette: [...cur.palette, nextColor] };
      });
      set({ activeColorHex: norm });
    },

    updatePaletteColor: (colorId, patch, applyToGrid = true) => {
      applyWithUndo((cur) => {
        const target = cur.palette.find((p) => p.id === colorId);
        if (!target) return cur;
        const oldHex = target.hex.toUpperCase();
        const nextHex = patch.hex ? normalizeHex(patch.hex) ?? oldHex : oldHex;

        const nextCells =
          applyToGrid && nextHex !== oldHex
            ? replaceColorInGrid(cur.cells, oldHex, nextHex)
            : cur.cells;

        const nextPalette = cur.palette.map((p) =>
          p.id === colorId
            ? {
                ...p,
                ...patch,
                hex: nextHex,
              }
            : p,
        );
        return { ...cur, cells: nextCells, palette: nextPalette };
      });
    },

    replacePaletteColor: (fromHex, toHex) => {
      applyWithUndo((cur) => {
        const nextCells = replaceColorInGrid(cur.cells, fromHex, toHex);
        return {
          ...cur,
          cells: nextCells,
          palette: syncPaletteWithCells(nextCells, cur.palette),
        };
      });
    },

    mergeSimilarColors: (threshold) => {
      let merged = 0;
      applyWithUndo((cur) => {
        const res = mergeSimilarPaletteColors(cur.cells, cur.palette, threshold);
        merged = res.mergedCount;
        return { ...cur, cells: res.cells, palette: res.palette };
      });
      return merged;
    },

    reduceColors: (targetCount) => {
      let merged = 0;
      applyWithUndo((cur) => {
        const res = reducePaletteToMaxColors(cur.cells, cur.palette, targetCount);
        merged = res.mergedCount;
        return { ...cur, cells: res.cells, palette: res.palette };
      });
      return merged;
    },

    removeUnusedColors: () => {
      applyWithUndo((cur) => ({
        ...cur,
        palette: removeUnusedFromPalette(cur.cells, cur.palette),
      }));
    },

    sortPalette: (mode) => {
      applyWithUndo((cur) => ({
        ...cur,
        palette: sortPaletteList(cur.palette, cur.cells, mode),
      }));
    },

    snapPaletteToPreset: (preset) => {
      applyWithUndo((cur) => {
        const hexMap = new Map<string, { hex: string; name: string; brandCode?: string }>();
        for (const p of cur.palette) {
          hexMap.set(p.hex.toUpperCase(), snapHexToPreset(p.hex, preset));
        }
        const nextCells = cur.cells.map((c) => {
          if (!c) return null;
          return hexMap.get(c.toUpperCase())?.hex ?? c;
        });
        const nextPaletteMap = new Map<string, PaletteColor>();
        for (const old of cur.palette) {
          const snapped = hexMap.get(old.hex.toUpperCase()) ?? {
            hex: old.hex,
            name: old.name,
            brandCode: old.brandCode,
          };
          if (!nextPaletteMap.has(snapped.hex)) {
            nextPaletteMap.set(snapped.hex, {
              id: old.id,
              hex: snapped.hex,
              name: snapped.name,
              symbol: getSymbolForIndex(nextPaletteMap.size),
              brandCode: snapped.brandCode,
            });
          }
        }
        return {
          ...cur,
          cells: nextCells,
          palette: syncPaletteWithCells(nextCells, Array.from(nextPaletteMap.values())),
        };
      });
    },

    cycleCellProgress: (coord) => {
      const cur = get().currentProject;
      if (!cur || !isValidCoord(coord.col, coord.row, cur.cols, cur.rows)) return;
      const idx = coordToIndex(coord.col, coord.row, cur.cols, cur.rows);
      const currentStatus = cur.progress[idx] ?? 0;
      const nextStatus: ProgressStatus =
        currentStatus === 0 ? 2 : currentStatus === 2 ? 1 : 0;
      get().setCellProgress(coord, nextStatus);
    },

    setCellProgress: (coord, status) => {
      applyWithUndo((cur) => {
        if (!isValidCoord(coord.col, coord.row, cur.cols, cur.rows)) return cur;
        const idx = coordToIndex(coord.col, coord.row, cur.cols, cur.rows);
        if (cur.progress[idx] === status) return cur;
        const nextProg = [...cur.progress];
        nextProg[idx] = status;
        return { ...cur, progress: nextProg };
      }, true);
    },

    setBoundsProgress: (bounds, status) => {
      applyWithUndo((cur) => {
        const nextProg = [...cur.progress];
        for (let r = Math.max(1, bounds.minRow); r <= Math.min(cur.rows, bounds.maxRow); r++) {
          for (let c = Math.max(1, bounds.minCol); c <= Math.min(cur.cols, bounds.maxCol); c++) {
            nextProg[coordToIndex(c, r, cur.cols, cur.rows)] = status;
          }
        }
        return { ...cur, progress: nextProg };
      }, true);
    },

    resetAllProgress: () => {
      applyWithUndo((cur) => ({
        ...cur,
        progress: new Array<ProgressStatus>(cur.cols * cur.rows).fill(0),
      }), true);
    },

    undoProgressChange: () => {
      const { undoStack, currentProject } = get();
      if (!currentProject) return;
      for (let i = undoStack.length - 1; i >= 0; i--) {
        const snap = undoStack[i];
        if (snap?.isProgressOnly) {
          const nextUndo = [...undoStack.slice(0, i), ...undoStack.slice(i + 1)];
          set({ undoStack: nextUndo });
          scheduleAutoSave({
            ...currentProject,
            progress: [...snap.progress],
          });
          return;
        }
      }
      get().pushToast({ type: 'info', title: 'No progress changes to undo' });
    },

    undo: () => {
      const { undoStack, redoStack, currentProject } = get();
      if (!currentProject || undoStack.length === 0) return;
      const prev = undoStack[undoStack.length - 1];
      if (!prev) return;
      const currentSnap = makeSnapshot(currentProject, prev.isProgressOnly);
      set({
        undoStack: undoStack.slice(0, -1),
        redoStack: [...redoStack, currentSnap],
      });
      scheduleAutoSave({
        ...currentProject,
        cols: prev.cols,
        rows: prev.rows,
        cells: [...prev.cells],
        progress: [...prev.progress],
        palette: prev.palette.map((p) => ({ ...p })),
        sheetConfig: { ...prev.sheetConfig },
      });
    },

    redo: () => {
      const { undoStack, redoStack, currentProject } = get();
      if (!currentProject || redoStack.length === 0) return;
      const next = redoStack[redoStack.length - 1];
      if (!next) return;
      const currentSnap = makeSnapshot(currentProject, next.isProgressOnly);
      set({
        redoStack: redoStack.slice(0, -1),
        undoStack: [...undoStack, currentSnap],
      });
      scheduleAutoSave({
        ...currentProject,
        cols: next.cols,
        rows: next.rows,
        cells: [...next.cells],
        progress: [...next.progress],
        palette: next.palette.map((p) => ({ ...p })),
        sheetConfig: { ...next.sheetConfig },
      });
    },

    updateSettings: async (patch) => {
      const next = { ...get().settings, ...patch };
      await saveSettings(next);
      set({ settings: next });
      get().pushToast({ type: 'success', title: 'Settings saved' });
    },

    updateProfile: async (patch) => {
      const next = { ...get().profile, ...patch };
      await saveProfile(next);
      set({ profile: next });
      get().pushToast({ type: 'success', title: 'Profile updated' });
    },

    resetWorkspaceData: async () => {
      await clearAllStudioData();
      const settings = createDefaultSettings();
      const profile = createDefaultProfile();
      set({
        projects: [],
        currentProject: null,
        settings,
        profile,
        undoStack: [],
        redoStack: [],
        selectedCoord: null,
        selectionBounds: null,
        saveStatus: 'saved',
      });
      get().pushToast({ type: 'info', title: 'All local studio data cleared' });
    },
  };
});
