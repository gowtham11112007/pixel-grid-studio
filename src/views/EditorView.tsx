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
  { id: 'colour', label: 'Colour' },
  { id: 'numbered', label: 'Symbols' },
  { id: 'bw', label: 'B&W' },
  { id: 'progress', label: 'Progress' },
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
        <div className="paper-surface max-w-md w-full rounded-3xl p-8 text-center space-y-4">
          <h2 className="text-lg font-bold text-zinc-900">No Active Drawing Guide</h2>
          <p className="text-xs text-stone-600 leading-relaxed">
            Upload an image and verify your paper size first to generate your step-by-step
            paper drawing guide.
          </p>
          <button
            type="button"
            onClick={() => setNav('create')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white px-5 py-2.5 text-xs font-semibold shadow-sm"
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
      {/* Sleek Single-Row Studio Control Bar */}
      <div className="border-b border-[#E4E1D8] bg-[#FAF9F6] px-3 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        {/* Left: View Modes + Active Spotlight */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-lg bg-[#ECE9E1] p-0.5 border border-[#E2DFD6]">
            {GUIDE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  viewMode === m.id
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-stone-600 hover:text-zinc-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {spotlightHex && (
            <button
              type="button"
              onClick={() => setSpotlightHex(null)}
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/15"
                style={{ backgroundColor: spotlightHex }}
              />
              Spotlight On ×
            </button>
          )}
        </div>

        {/* Center/Right: Interaction Mode + Toggles + Zoom + Print */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex rounded-lg bg-[#ECE9E1] p-0.5 border border-[#E2DFD6]">
            <button
              type="button"
              onClick={() => setActiveTool('select')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold inline-flex items-center gap-1 transition-all ${
                activeToolMode === 'select'
                  ? 'bg-white text-zinc-900 shadow-2xs'
                  : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              <MousePointer className="w-3 h-3" /> Inspect
            </button>
            <button
              type="button"
              onClick={() => setActiveTool('progress')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold inline-flex items-center gap-1 transition-all ${
                activeToolMode === 'progress'
                  ? 'bg-white text-emerald-700 shadow-2xs'
                  : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              <CheckSquare className="w-3 h-3" /> Mark Drawn
            </button>
            <button
              type="button"
              onClick={() => setActiveTool('pan')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold inline-flex items-center gap-1 transition-all ${
                activeToolMode === 'pan'
                  ? 'bg-white text-zinc-900 shadow-2xs'
                  : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              <Hand className="w-3 h-3" /> Move
            </button>
          </div>

          <div className="hidden sm:inline-flex items-center rounded-lg border border-[#E4E1D8] bg-white p-0.5">
            <button
              type="button"
              onClick={() => toggleProjectFlag('showGridLines')}
              className={`rounded-md px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 ${
                project.showGridLines ? 'bg-[#EFECE6] text-zinc-900 font-semibold' : 'text-stone-500'
              }`}
              title="Toggle grid lines"
            >
              <Grid className="w-3 h-3" /> Grid
            </button>
            <button
              type="button"
              onClick={() => toggleProjectFlag('showCoordinates')}
              className={`rounded-md px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 ${
                project.showCoordinates ? 'bg-[#EFECE6] text-zinc-900 font-semibold' : 'text-stone-500'
              }`}
              title="Toggle numbered rulers"
            >
              <Hash className="w-3 h-3" /> Rulers
            </button>
            <button
              type="button"
              onClick={() => toggleProjectFlag('highlightRowCol')}
              className={`rounded-md px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 ${
                project.highlightRowCol ? 'bg-[#EFECE6] text-zinc-900 font-semibold' : 'text-stone-500'
              }`}
              title="Toggle crosshair guides"
            >
              <Crosshair className="w-3 h-3" /> Guides
            </button>
          </div>

          <div className="inline-flex items-center rounded-lg border border-[#E4E1D8] bg-white p-0.5">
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
              className="rounded p-1 text-stone-600 hover:bg-stone-100"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono-coord text-[11px] font-semibold text-zinc-800 px-1.5 min-w-[42px] text-center">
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
              className="rounded p-1 text-stone-600 hover:bg-stone-100"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={fitToScreen}
              className="rounded p-1 text-stone-600 hover:bg-stone-100"
              title="Fit paper to screen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={resetZoom}
              className="rounded p-1 text-stone-600 hover:bg-stone-100"
              title="Reset zoom"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setNav('export')}
            className="hidden lg:inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white px-3 py-1.5 text-[11px] font-semibold transition-colors"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </div>

      {/* Main Drafting Workspace */}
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

        {/* Right Paper Guide Companion */}
        <aside className="w-full md:w-[340px] lg:w-[380px] border-t md:border-t-0 md:border-l border-[#E4E1D8] bg-[#FAF9F6] flex flex-col shrink-0 max-h-[46vh] md:max-h-none">
          {/* Segmented Assistant Tabs */}
          <div className="p-2 border-b border-[#E4E1D8] bg-white shrink-0">
            <div className="grid grid-cols-3 rounded-xl bg-[#EFECE6] p-1 border border-[#E2DFD6]">
              <button
                type="button"
                onClick={() => setGuideTab('rows')}
                className={`rounded-lg py-1.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                  guideTab === 'rows'
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-stone-600 hover:text-zinc-900'
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5 text-blue-600" /> Row Guide
              </button>
              <button
                type="button"
                onClick={() => setGuideTab('colours')}
                className={`rounded-lg py-1.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                  guideTab === 'colours'
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-stone-600 hover:text-zinc-900'
                }`}
              >
                <Palette className="w-3.5 h-3.5 text-blue-600" /> Colours
              </button>
              <button
                type="button"
                onClick={() => setGuideTab('find')}
                className={`rounded-lg py-1.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                  guideTab === 'find'
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-stone-600 hover:text-zinc-900'
                }`}
              >
                <Compass className="w-3.5 h-3.5 text-blue-600" /> Find & Stats
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Active Selected Square Card */}
            {selectedCoord && (
              <div className="paper-surface rounded-2xl p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl border border-[#DFDCD2] shrink-0 shadow-2xs ${
                      !selectedHex ? 'bg-checkerboard' : ''
                    }`}
                    style={selectedHex ? { backgroundColor: selectedHex } : undefined}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-coord text-xs font-bold text-blue-700">
                        Col {selectedCoord.col}, Row {selectedCoord.row}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyCoord()}
                        className="text-stone-400 hover:text-zinc-900"
                        title="Copy coordinate"
                      >
                        {copiedCoord ? (
                          <Check className="w-3 h-3 text-emerald-700" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                    <div className="text-xs font-semibold text-zinc-900 truncate">
                      {selectedHex
                        ? `${selectedPaletteInfo?.name ?? selectedHex} · ${selectedHex}`
                        : 'Blank Paper Square'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setCellProgress(selectedCoord, selectedProg === 2 ? 0 : 2)
                  }
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold shrink-0 transition-colors ${
                    selectedProg === 2
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'border border-[#DFDCD2] bg-[#FAF9F6] hover:bg-[#ECE9E1] text-zinc-800'
                  }`}
                >
                  {selectedProg === 2 ? '✓ Drawn' : 'Mark Drawn'}
                </button>
              </div>
            )}

            {guideTab === 'rows' && currentRowRecipe && (
              <section className="space-y-3.5">
                {/* Row Stepper + Visual Mini Row Strip */}
                <div className="paper-surface rounded-2xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={safeGuideRow <= 1}
                      onClick={() => handleSelectRow(safeGuideRow - 1)}
                      className="rounded-lg border border-[#DFDCD2] bg-[#FAF9F6] hover:bg-[#ECE9E1] px-2.5 py-1.5 text-xs font-semibold text-zinc-800 disabled:opacity-35 inline-flex items-center gap-1"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> Prev
                    </button>

                    <div className="text-center">
                      <div className="text-xs font-bold text-zinc-900">
                        Row {safeGuideRow} of {project.rows}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {currentRowRecipe.filledCount} shaded squares
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={safeGuideRow >= project.rows}
                      onClick={() => handleSelectRow(safeGuideRow + 1)}
                      className="rounded-lg border border-[#DFDCD2] bg-[#FAF9F6] hover:bg-[#ECE9E1] px-2.5 py-1.5 text-xs font-semibold text-zinc-800 disabled:opacity-35 inline-flex items-center gap-1"
                    >
                      Next <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Row Completion Scrubber (1..rows) */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-stone-500">
                      <span>Row Progress Map</span>
                      <span className="font-mono-coord">1–{project.rows}</span>
                    </div>
                    <div className="flex items-center gap-0.5 rounded-lg bg-[#F3F1EC] p-1 border border-[#E4E1D8]">
                      {progressSummary.rowStats.map((rs) => {
                        const isCur = rs.row === safeGuideRow;
                        const isDone = rs.percent === 100;
                        const isPartial = rs.completed > 0 && rs.percent < 100;
                        return (
                          <button
                            key={rs.row}
                            type="button"
                            onClick={() => handleSelectRow(rs.row)}
                            title={`Row ${rs.row}: ${rs.completed}/${rs.total} drawn`}
                            className={`flex-1 h-3 rounded-[2px] transition-all ${
                              isCur
                                ? 'bg-blue-600 ring-1 ring-blue-700 scale-y-125'
                                : isDone
                                  ? 'bg-emerald-600 hover:bg-emerald-700'
                                  : isPartial
                                    ? 'bg-amber-400 hover:bg-amber-500'
                                    : 'bg-[#DDD9CE] hover:bg-stone-400'
                            }`}
                            aria-label={`Jump to row ${rs.row}`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Visual Row Strip Preview */}
                  <div className="space-y-1">
                    <div
                      className="grid gap-px rounded-lg bg-[#E4E1D8] p-px border border-[#DFDCD2] overflow-hidden"
                      style={{
                        gridTemplateColumns: `repeat(${project.cols}, minmax(0, 1fr))`,
                      }}
                      title={`Visual preview of Row ${safeGuideRow}`}
                    >
                      {Array.from({ length: project.cols }, (_, idx) => {
                        const c = idx + 1;
                        const hex =
                          project.cells[coordToIndex(c, safeGuideRow, project.cols, project.rows)];
                        const isSel = selectedCoord?.col === c && selectedCoord?.row === safeGuideRow;
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => jumpToCoord({ col: c, row: safeGuideRow })}
                            title={`Col ${c}, Row ${safeGuideRow}`}
                            className={`h-4 transition-transform ${
                              isSel ? 'ring-2 ring-blue-600 z-10' : ''
                            }`}
                            style={{ backgroundColor: hex ?? '#FFFFFF' }}
                            aria-label={`Row ${safeGuideRow} Column ${c}`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsolateRowOnGrid((v) => !v)}
                      className={`flex-1 rounded-xl border py-1.5 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        isolateRowOnGrid
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-[#DFDCD2] bg-[#FAF9F6] text-zinc-800 hover:bg-[#ECE9E1]'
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
                      className="flex-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white py-1.5 text-[11px] font-semibold shadow-2xs"
                    >
                      ✓ Mark Row Drawn
                    </button>
                  </div>
                </div>

                {/* Left-to-Right Colour Sequence */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500 px-1">
                    Draw Across Left → Right
                  </div>
                  {currentRowRecipe.runs.map((run, idx) => (
                    <button
                      key={`${run.startCol}-${idx}`}
                      type="button"
                      onClick={() =>
                        jumpToCoord({ col: run.startCol, row: safeGuideRow })
                      }
                      className="w-full flex items-center justify-between rounded-xl border border-[#E4E1D8] hover:border-blue-400 bg-white px-3 py-2 text-left transition-all shadow-2xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-lg border border-black/10 shrink-0 flex items-center justify-center font-mono-coord text-[10px] font-bold ${
                            !run.hex ? 'bg-checkerboard text-stone-400' : ''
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
                          <div className="text-xs font-semibold text-zinc-900 truncate">
                            {run.colorName}
                          </div>
                          <div className="font-mono-coord text-[11px] text-stone-500">
                            {run.startCol === run.endCol
                              ? `Col ${run.startCol}`
                              : `Cols ${run.startCol}–${run.endCol}`}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-coord text-xs font-bold rounded-lg bg-[#F3F1EC] px-2 py-0.5 text-zinc-800 shrink-0">
                        {run.count} {run.count === 1 ? 'sq' : 'sqs'}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {guideTab === 'colours' && (
              <section className="space-y-3">
                <div className="flex items-center justify-between px-0.5">
                  <div>
                    <h3 className="text-xs font-bold text-zinc-900">
                      Draw One Colour at a Time
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      Click any colour to spotlight only its squares
                    </p>
                  </div>
                  {spotlightHex && (
                    <button
                      type="button"
                      onClick={() => setSpotlightHex(null)}
                      className="text-[11px] font-semibold text-blue-600 hover:underline shrink-0"
                    >
                      Show All
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {paletteStats.map((st) => {
                    const activeSpot =
                      spotlightHex?.toUpperCase() === st.color.hex.toUpperCase();
                    const rgb = hexToRgb(st.color.hex);
                    const pct = st.count > 0 ? Math.round((st.completedCount / st.count) * 100) : 0;
                    return (
                      <button
                        key={st.color.id}
                        type="button"
                        onClick={() =>
                          setSpotlightHex(activeSpot ? null : st.color.hex)
                        }
                        className={`w-full rounded-xl border p-2.5 text-left transition-all ${
                          activeSpot
                            ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 shadow-xs'
                            : 'border-[#E4E1D8] bg-white hover:border-stone-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-7 h-7 rounded-lg border border-black/10 shrink-0 flex items-center justify-center font-mono-coord text-[10px] font-bold"
                              style={{
                                backgroundColor: st.color.hex,
                                color: getContrastTextColor(st.color.hex),
                              }}
                            >
                              {st.color.symbol}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-zinc-900 truncate">
                                {st.color.name}
                              </div>
                              <div className="font-mono-coord text-[10px] text-stone-500">
                                {st.color.hex} · rgb({rgb.r},{rgb.g},{rgb.b})
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono-coord text-xs font-bold text-zinc-900">
                              {st.count} sqs
                            </div>
                            <div className="font-mono-coord text-[10px] font-semibold text-emerald-700">
                              {st.completedCount} drawn
                            </div>
                          </div>
                        </div>
                        <div className="h-1 rounded-full bg-[#EFECE6] overflow-hidden mt-2">
                          <div
                            className="h-full bg-emerald-600 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedHex && selectedRgb && (
                  <div className="rounded-xl border border-[#E4E1D8] bg-white p-3 text-xs space-y-1">
                    <div className="font-bold text-zinc-900">Selected Square</div>
                    <div className="text-stone-600">
                      Coordinate{' '}
                      <span className="font-mono-coord font-semibold text-zinc-900">
                        {selectedCoord ? formatCoord(selectedCoord) : '—'}
                      </span>{' '}
                      · {PROGRESS_LABELS[selectedProg]}
                    </div>
                  </div>
                )}
              </section>
            )}

            {guideTab === 'find' && (
              <section className="space-y-4">
                <div className="paper-surface rounded-2xl p-3.5 space-y-3">
                  <div className="text-xs font-bold text-zinc-900">
                    Jump to Square on Paper
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[11px] font-medium text-stone-600">
                        Col (1–{project.cols})
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={project.cols}
                        value={navCol}
                        onChange={(e) => setNavCol(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleJumpInputs()}
                        className="mt-1 w-full rounded-lg border border-[#DFDCD2] bg-[#FAF9F6] px-2.5 py-1.5 font-mono-coord text-xs font-semibold"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-medium text-stone-600">
                        Row (1–{project.rows})
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={project.rows}
                        value={navRow}
                        onChange={(e) => setNavRow(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleJumpInputs()}
                        className="mt-1 w-full rounded-lg border border-[#DFDCD2] bg-[#FAF9F6] px-2.5 py-1.5 font-mono-coord text-xs font-semibold"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={handleJumpInputs}
                    className="w-full rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white py-2 text-xs font-semibold"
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
                      className="flex-1 rounded-lg border border-[#DFDCD2] bg-[#FAF9F6] px-2.5 py-1 font-mono-coord text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleCoordSearch}
                      className="rounded-lg border border-[#DFDCD2] bg-white hover:bg-stone-50 px-3 py-1 text-xs font-semibold text-zinc-800"
                    >
                      Go
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => stepSelectedCoord('prev')}
                      className="rounded-lg border border-[#DFDCD2] bg-white hover:bg-stone-50 py-1.5 text-xs font-semibold text-zinc-700"
                    >
                      ← Prev Square
                    </button>
                    <button
                      type="button"
                      onClick={() => stepSelectedCoord('next')}
                      className="rounded-lg border border-[#DFDCD2] bg-white hover:bg-stone-50 py-1.5 text-xs font-semibold text-zinc-700"
                    >
                      Next Square →
                    </button>
                  </div>
                </div>

                {/* Progress Overview */}
                <div className="paper-surface rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-900">
                      Paper Drawing Progress
                    </span>
                    <span className="font-mono-coord text-sm font-bold text-emerald-700">
                      {progressSummary.percent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EFECE6] overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all"
                      style={{ width: `${progressSummary.percent}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-medium text-stone-600 flex justify-between">
                    <span>{progressSummary.completed} drawn</span>
                    <span>{progressSummary.remaining} remaining</span>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={undoProgressChange}
                      className="flex-1 rounded-lg border border-[#DFDCD2] bg-white hover:bg-stone-50 py-1.5 text-[11px] font-semibold text-zinc-700"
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
                      className="flex-1 rounded-lg border border-red-200 bg-red-50/50 hover:bg-red-50 py-1.5 text-[11px] font-semibold text-red-700"
                    >
                      Reset Progress
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={project.showInsideCoordinates}
                    onChange={() => toggleProjectFlag('showInsideCoordinates')}
                    className="rounded border-stone-300 accent-zinc-900"
                  />
                  Show (col,row) inside zoomed squares
                </label>

                <div className="rounded-xl bg-white border border-[#E4E1D8] p-3 text-[11px] text-stone-600 flex justify-between">
                  <span>Paper Sheet:</span>
                  <span className="font-mono-coord font-bold text-zinc-900">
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
