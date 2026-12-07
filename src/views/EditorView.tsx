import { useMemo, useState } from 'react';
import {
  MousePointer,
  CheckSquare,
  Hand,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  Grid,
  Hash,
  Crosshair,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Printer,
  Upload,
  Eye,
  EyeOff,
  ListOrdered,
  Palette,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import type { ProgressStatus, ViewMode } from '../types/project';
import { PROGRESS_LABELS } from '../types/project';
import {
  computePhysicalSpan,
  coordToIndex,
  formatCoord,
  formatUnitLabel,
  parseCoordInput,
  zoomAroundPoint,
} from '../engine/coordinates';
import { computeProgressSummary } from '../engine/gridTransforms';
import { computePaletteStats, getContrastTextColor, hexToRgb } from '../engine/palette';
import { generateRowInstructions } from '../engine/paperVerifier';
import { GridCanvas } from '../components/editor/GridCanvas';

const GUIDE_MODES: { id: ViewMode; label: string }[] = [
  { id: 'colour', label: 'Colour Guide' },
  { id: 'numbered', label: 'Symbol Chart' },
  { id: 'bw', label: 'B&W Chart' },
  { id: 'progress', label: 'Drawn Progress' },
];

export function EditorView() {
  const project = useStudioStore((s) => s.currentProject);
  const viewMode = useStudioStore((s) => s.viewMode);
  const activeTool = useStudioStore((s) => s.activeTool);
  const activeColorHex = useStudioStore((s) => s.activeColorHex);
  const selectedCoord = useStudioStore((s) => s.selectedCoord);
  const selectionBounds = useStudioStore((s) => s.selectionBounds);
  const viewport = useStudioStore((s) => s.viewport);
  const canvasSize = useStudioStore((s) => s.canvasSize);

  const setNav = useStudioStore((s) => s.setNav);
  const setViewMode = useStudioStore((s) => s.setViewMode);
  const setActiveTool = useStudioStore((s) => s.setActiveTool);
  const setSelectedCoord = useStudioStore((s) => s.setSelectedCoord);
  const setSelectionBounds = useStudioStore((s) => s.setSelectionBounds);
  const setViewport = useStudioStore((s) => s.setViewport);
  const setCanvasSize = useStudioStore((s) => s.setCanvasSize);
  const fitToScreen = useStudioStore((s) => s.fitToScreen);
  const resetZoom = useStudioStore((s) => s.resetZoom);
  const jumpToCoord = useStudioStore((s) => s.jumpToCoord);
  const stepSelectedCoord = useStudioStore((s) => s.stepSelectedCoord);
  const toggleProjectFlag = useStudioStore((s) => s.toggleProjectFlag);

  const setCellProgress = useStudioStore((s) => s.setCellProgress);
  const setBoundsProgress = useStudioStore((s) => s.setBoundsProgress);
  const cycleCellProgress = useStudioStore((s) => s.cycleCellProgress);
  const resetAllProgress = useStudioStore((s) => s.resetAllProgress);
  const undoProgressChange = useStudioStore((s) => s.undoProgressChange);
  const pushToast = useStudioStore((s) => s.pushToast);

  const [guideTab, setGuideTab] = useState<'rows' | 'colours' | 'find'>('rows');
  const [activeGuideRow, setActiveGuideRow] = useState(1);
  const [isolateRowOnGrid, setIsolateRowOnGrid] = useState(false);
  const [spotlightHex, setSpotlightHex] = useState<string | null>(null);
  const [copiedCoord, setCopiedCoord] = useState(false);
  const [coordSearch, setCoordSearch] = useState('');
  const [navDraft, setNavDraft] = useState<{ key: string; col: string; row: string } | null>(
    null,
  );

  const rowInstructions = useMemo(() => {
    if (!project) return [];
    return generateRowInstructions(
      project.cells,
      project.cols,
      project.rows,
      project.palette,
    );
  }, [project]);

  if (!project) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">No Active Drawing Guide</h2>
          <p className="text-xs text-slate-500">
            Upload an image and verify your paper size first to start your step-by-step drawing
            guide.
          </p>
          <button
            type="button"
            onClick={() => setNav('create')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-xs font-semibold"
          >
            <Upload className="w-4 h-4" />
            Upload & Verify Drawing
          </button>
        </div>
      </div>
    );
  }

  const safeGuideRow = Math.max(1, Math.min(project.rows, activeGuideRow));
  const currentRowRecipe = rowInstructions[safeGuideRow - 1];

  const coordKey = selectedCoord ? `${selectedCoord.col},${selectedCoord.row}` : 'none';
  const navCol =
    navDraft && navDraft.key === coordKey ? navDraft.col : String(selectedCoord?.col ?? 1);
  const navRow =
    navDraft && navDraft.key === coordKey ? navDraft.row : String(selectedCoord?.row ?? 1);
  const setNavCol = (col: string) => setNavDraft({ key: coordKey, col, row: navRow });
  const setNavRow = (row: string) => setNavDraft({ key: coordKey, col: navCol, row });

  const selectedIdx =
    selectedCoord &&
    selectedCoord.col >= 1 &&
    selectedCoord.col <= project.cols &&
    selectedCoord.row >= 1 &&
    selectedCoord.row <= project.rows
      ? coordToIndex(selectedCoord.col, selectedCoord.row, project.cols, project.rows)
      : null;

  const selectedHex = selectedIdx !== null ? project.cells[selectedIdx] ?? null : null;
  const selectedProg: ProgressStatus =
    selectedIdx !== null ? project.progress[selectedIdx] ?? 0 : 0;
  const selectedPaletteInfo = selectedHex
    ? project.palette.find((p) => p.hex.toUpperCase() === selectedHex.toUpperCase())
    : undefined;
  const selectedRgb = selectedHex ? hexToRgb(selectedHex) : null;

  const progressSummary = computeProgressSummary(
    project.progress,
    project.cells,
    project.cols,
    project.rows,
  );
  const paletteStats = computePaletteStats(
    project.cells,
    project.palette,
    project.progress,
  )
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);

  const physW = computePhysicalSpan(
    project.cols,
    project.sheetConfig.cellWidth,
    project.sheetConfig.spacing,
  );
  const physH = computePhysicalSpan(
    project.rows,
    project.sheetConfig.cellHeight,
    project.sheetConfig.spacing,
  );

  const handleCopyCoord = async () => {
    if (!selectedCoord) return;
    const text = formatCoord(selectedCoord);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCoord(true);
      setTimeout(() => setCopiedCoord(false), 1500);
    } catch {
      pushToast({ type: 'info', title: `Coordinate ${text}` });
    }
  };

  const handleSelectRow = (row: number) => {
    const clamped = Math.max(1, Math.min(project.rows, row));
    setActiveGuideRow(clamped);
    jumpToCoord({ col: 1, row: clamped });
  };

  const handleJumpInputs = () => {
    jumpToCoord({
      col: Math.round(Number(navCol)),
      row: Math.round(Number(navRow)),
    });
  };

  const handleCoordSearch = () => {
    const parsed = parseCoordInput(coordSearch, project.cols, project.rows);
    if (!parsed) {
      pushToast({
        type: 'warning',
        title: 'Invalid coordinate',
        detail: `Enter e.g. "12, 15" within 1–${project.cols} × 1–${project.rows}.`,
      });
      return;
    }
    jumpToCoord(parsed);
  };

  const activeToolMode =
    activeTool === 'progress' || activeTool === 'pan' ? activeTool : 'select';

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Clean Paper Guide Top Controls */}
      <div className="border-b border-slate-200 bg-white px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          {GUIDE_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setViewMode(m.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === m.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              {m.label}
            </button>
          ))}

          {spotlightHex && (
            <button
              type="button"
              onClick={() => setSpotlightHex(null)}
              className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700"
            >
              Colour Spotlight On ×
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Simple Interaction Mode Switch */}
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setActiveTool('select')}
              className={`rounded px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 ${
                activeToolMode === 'select'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600'
              }`}
              title="Click square to inspect coordinate"
            >
              <MousePointer className="w-3.5 h-3.5" /> Inspect
            </button>
            <button
              type="button"
              onClick={() => setActiveTool('progress')}
              className={`rounded px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 ${
                activeToolMode === 'progress'
                  ? 'bg-white text-emerald-700 shadow-2xs'
                  : 'text-slate-600'
              }`}
              title="Click square to mark drawn on your paper"
            >
              <CheckSquare className="w-3.5 h-3.5" /> Mark Drawn
            </button>
            <button
              type="button"
              onClick={() => setActiveTool('pan')}
              className={`rounded px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 ${
                activeToolMode === 'pan'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600'
              }`}
              title="Drag to move sheet"
            >
              <Hand className="w-3.5 h-3.5" /> Move
            </button>
          </div>

          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => toggleProjectFlag('showGridLines')}
              className={`rounded px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 ${
                project.showGridLines ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600'
              }`}
            >
              <Grid className="w-3.5 h-3.5" /> Grid
            </button>
            <button
              type="button"
              onClick={() => toggleProjectFlag('showCoordinates')}
              className={`rounded px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 ${
                project.showCoordinates ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600'
              }`}
            >
              <Hash className="w-3.5 h-3.5" /> Rulers
            </button>
            <button
              type="button"
              onClick={() => toggleProjectFlag('highlightRowCol')}
              className={`rounded px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 ${
                project.highlightRowCol ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" /> Guides
            </button>
          </div>

          <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() =>
                setViewport(
                  zoomAroundPoint(
                    viewport,
                    viewport.zoom / 1.25,
                    canvasSize.width / 2,
                    canvasSize.height / 2,
                  ),
                )
              }
              className="rounded p-1 text-slate-600 hover:bg-slate-100"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono-coord text-[11px] font-medium text-slate-700 px-1.5 min-w-[42px] text-center">
              {Math.round(viewport.zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setViewport(
                  zoomAroundPoint(
                    viewport,
                    viewport.zoom * 1.25,
                    canvasSize.width / 2,
                    canvasSize.height / 2,
                  ),
                )
              }
              className="rounded p-1 text-slate-600 hover:bg-slate-100"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={fitToScreen}
              className="rounded px-1.5 py-1 text-slate-600 hover:bg-slate-100"
              title="Fit paper to screen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={resetZoom}
              className="rounded px-1.5 py-1 text-slate-600 hover:bg-slate-100"
              title="Reset zoom"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setNav('export')}
            className="hidden xl:inline-flex items-center gap-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-2.5 py-1.5 text-xs font-medium"
          >
            <Printer className="w-3.5 h-3.5" /> Print Guide
          </button>
        </div>
      </div>

      {/* Main 2-Pane Guide Workspace (Grid + Assistant) */}
      <div className="flex-1 flex min-h-0 overflow-hidden flex-col md:flex-row">
        <GridCanvas
          project={project}
          viewMode={viewMode}
          activeTool={activeToolMode}
          activeColorHex={activeColorHex}
          selectedCoord={selectedCoord}
          selectionBounds={selectionBounds}
          spotlightHex={spotlightHex}
          highlightGuideRow={guideTab === 'rows' && isolateRowOnGrid ? safeGuideRow : null}
          viewport={viewport}
          onViewportChange={setViewport}
          onCanvasSizeChange={setCanvasSize}
          onSelectCoord={(coord) => {
            setSelectedCoord(coord);
            if (coord) setActiveGuideRow(coord.row);
          }}
          onSelectBounds={setSelectionBounds}
          onPaintCell={() => {}}
          onFloodFill={() => {}}
          onEyedrop={() => {}}
          onCycleProgress={cycleCellProgress}
          onCaptureSnapshot={() => null}
          onCommitSnapshot={() => {}}
        />

        {/* Right Paper Drawing Assistant */}
        <aside className="w-full md:w-84 lg:w-96 border-t md:border-t-0 md:border-l border-slate-200 bg-white flex flex-col shrink-0 max-h-[45vh] md:max-h-none">
          <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50/70 shrink-0">
            <button
              type="button"
              onClick={() => setGuideTab('rows')}
              className={`py-2.5 text-xs font-medium border-b-2 inline-flex items-center justify-center gap-1.5 ${
                guideTab === 'rows'
                  ? 'border-indigo-600 text-indigo-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" /> Row Guide
            </button>
            <button
              type="button"
              onClick={() => setGuideTab('colours')}
              className={`py-2.5 text-xs font-medium border-b-2 inline-flex items-center justify-center gap-1.5 ${
                guideTab === 'colours'
                  ? 'border-indigo-600 text-indigo-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Palette className="w-3.5 h-3.5" /> Colours
            </button>
            <button
              type="button"
              onClick={() => setGuideTab('find')}
              className={`py-2.5 text-xs font-medium border-b-2 inline-flex items-center justify-center gap-1.5 ${
                guideTab === 'find'
                  ? 'border-indigo-600 text-indigo-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Compass className="w-3.5 h-3.5" /> Find & Progress
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Compact Selected Square Banner always visible */}
            {selectedCoord && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-lg border border-slate-300 shrink-0 ${
                      !selectedHex ? 'bg-checkerboard' : ''
                    }`}
                    style={selectedHex ? { backgroundColor: selectedHex } : undefined}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-coord text-xs font-bold text-indigo-700">
                        Col {selectedCoord.col}, Row {selectedCoord.row}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyCoord()}
                        className="text-slate-400 hover:text-indigo-600"
                        title="Copy coordinate"
                      >
                        {copiedCoord ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                    <div className="text-xs font-medium text-slate-800 truncate">
                      {selectedHex
                        ? `${selectedPaletteInfo?.name ?? selectedHex} (${selectedHex})`
                        : 'Blank Square'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setCellProgress(selectedCoord, selectedProg === 2 ? 0 : 2)
                  }
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold shrink-0 transition-colors ${
                    selectedProg === 2
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  {selectedProg === 2 ? '✓ Drawn' : 'Mark Drawn'}
                </button>
              </div>
            )}

            {guideTab === 'rows' && currentRowRecipe && (
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={safeGuideRow <= 1}
                    onClick={() => handleSelectRow(safeGuideRow - 1)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-35 inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>

                  <div className="text-center">
                    <div className="text-xs font-bold text-slate-900">
                      Row {safeGuideRow} of {project.rows}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {currentRowRecipe.filledCount} coloured squares
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={safeGuideRow >= project.rows}
                    onClick={() => handleSelectRow(safeGuideRow + 1)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-35 inline-flex items-center gap-1"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsolateRowOnGrid((v) => !v)}
                    className={`flex-1 rounded-lg border py-1.5 text-[11px] font-medium inline-flex items-center justify-center gap-1 ${
                      isolateRowOnGrid
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {isolateRowOnGrid ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" />
                    )}
                    Focus Row {safeGuideRow}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBoundsProgress(
                        {
                          minCol: 1,
                          maxCol: project.cols,
                          minRow: safeGuideRow,
                          maxRow: safeGuideRow,
                        },
                        2,
                      )
                    }
                    className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white py-1.5 text-[11px] font-semibold"
                  >
                    ✓ Mark Row Drawn
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Draw Across Left → Right
                  </div>
                  {currentRowRecipe.runs.map((run, idx) => (
                    <button
                      key={`${run.startCol}-${idx}`}
                      type="button"
                      onClick={() =>
                        jumpToCoord({ col: run.startCol, row: safeGuideRow })
                      }
                      className="w-full flex items-center justify-between rounded-lg border border-slate-200 hover:border-indigo-300 bg-white px-3 py-2 text-left transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-5 h-5 rounded border border-slate-300 shrink-0 flex items-center justify-center font-mono-coord text-[10px] font-bold ${
                            !run.hex ? 'bg-checkerboard text-slate-400' : ''
                          }`}
                          style={
                            run.hex
                              ? {
                                  backgroundColor: run.hex,
                                  color: getContrastTextColor(run.hex),
                                }
                              : undefined
                          }
                        >
                          {run.symbol}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-900 truncate">
                            {run.colorName}
                          </div>
                          <div className="font-mono-coord text-[11px] text-slate-500">
                            {run.startCol === run.endCol
                              ? `Col ${run.startCol}`
                              : `Cols ${run.startCol}–${run.endCol}`}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-coord text-xs font-semibold rounded bg-slate-100 px-2 py-0.5 text-slate-700 shrink-0">
                        {run.count} {run.count === 1 ? 'sq' : 'sqs'}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {guideTab === 'colours' && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900">
                      Draw One Colour at a Time
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Click any colour below to highlight only its squares on your paper
                    </p>
                  </div>
                  {spotlightHex && (
                    <button
                      type="button"
                      onClick={() => setSpotlightHex(null)}
                      className="text-[11px] font-medium text-indigo-600 hover:underline shrink-0"
                    >
                      Show All
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  {paletteStats.map((st) => {
                    const activeSpot =
                      spotlightHex?.toUpperCase() === st.color.hex.toUpperCase();
                    const rgb = hexToRgb(st.color.hex);
                    return (
                      <button
                        key={st.color.id}
                        type="button"
                        onClick={() =>
                          setSpotlightHex(activeSpot ? null : st.color.hex)
                        }
                        className={`w-full flex items-center justify-between rounded-xl border p-2.5 text-left transition-all ${
                          activeSpot
                            ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-7 h-7 rounded-lg border border-slate-300 shrink-0 flex items-center justify-center font-mono-coord text-[10px] font-bold"
                            style={{
                              backgroundColor: st.color.hex,
                              color: getContrastTextColor(st.color.hex),
                            }}
                          >
                            {st.color.symbol}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {st.color.name}
                            </div>
                            <div className="font-mono-coord text-[10px] text-slate-500">
                              {st.color.hex} • rgb({rgb.r},{rgb.g},{rgb.b})
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 ml-2">
                          <div className="font-mono-coord text-xs font-semibold text-slate-900">
                            {st.count} sqs
                          </div>
                          <div className="font-mono-coord text-[10px] text-emerald-600">
                            {st.completedCount} drawn
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedHex && selectedRgb && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                    <div className="font-semibold text-slate-800">Selected Square Details</div>
                    <div className="text-slate-600">
                      Coordinate:{' '}
                      <span className="font-mono-coord font-semibold">
                        {selectedCoord ? formatCoord(selectedCoord) : '—'}
                      </span>{' '}
                      • Status: <strong>{PROGRESS_LABELS[selectedProg]}</strong>
                    </div>
                  </div>
                )}
              </section>
            )}

            {guideTab === 'find' && (
              <section className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-800">
                    Jump to Square on Paper
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[11px] text-slate-600">Col (1–{project.cols})</span>
                      <input
                        type="number"
                        min={1}
                        max={project.cols}
                        value={navCol}
                        onChange={(e) => setNavCol(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleJumpInputs()}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono-coord text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600">Row (1–{project.rows})</span>
                      <input
                        type="number"
                        min={1}
                        max={project.rows}
                        value={navRow}
                        onChange={(e) => setNavRow(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleJumpInputs()}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono-coord text-xs"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={handleJumpInputs}
                    className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white py-1.5 text-xs font-medium"
                  >
                    Highlight Square
                  </button>

                  <div className="flex gap-1.5 pt-1">
                    <input
                      type="text"
                      value={coordSearch}
                      onChange={(e) => setCoordSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleCoordSearch()}
                      placeholder='Search e.g. "12, 15"'
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono-coord text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleCoordSearch}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                    >
                      Go
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => stepSelectedCoord('prev')}
                      className="rounded-lg border border-slate-200 bg-white py-1 text-xs font-medium text-slate-700"
                    >
                      ← Prev Square
                    </button>
                    <button
                      type="button"
                      onClick={() => stepSelectedCoord('next')}
                      className="rounded-lg border border-slate-200 bg-white py-1 text-xs font-medium text-slate-700"
                    >
                      Next Square →
                    </button>
                  </div>
                </div>

                {/* Progress Overview */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      Paper Drawing Progress
                    </span>
                    <span className="font-mono-coord text-sm font-bold text-emerald-600">
                      {progressSummary.percent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${progressSummary.percent}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-600 flex justify-between">
                    <span>{progressSummary.completed} drawn</span>
                    <span>{progressSummary.remaining} remaining</span>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={undoProgressChange}
                      className="flex-1 rounded-lg border border-slate-200 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Undo Drawn
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Reset all drawn progress markers?')) {
                          resetAllProgress();
                        }
                      }}
                      className="flex-1 rounded-lg border border-red-200 py-1.5 text-[11px] font-medium text-red-600 hover:bg-red-50"
                    >
                      Reset Progress
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.showInsideCoordinates}
                    onChange={() => toggleProjectFlag('showInsideCoordinates')}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  Show (col,row) inside zoomed squares
                </label>

                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-slate-600 flex justify-between">
                  <span>Paper Sheet:</span>
                  <span className="font-mono-coord font-semibold text-slate-900">
                    {project.cols}×{project.rows} ({formatUnitLabel(physW, project.sheetConfig.unit)}{' '}
                    × {formatUnitLabel(physH, project.sheetConfig.unit)})
                  </span>
                </div>
              </section>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
