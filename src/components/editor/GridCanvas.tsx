import { useEffect, useRef, useState, useCallback } from 'react';
import type {
  CellCoord,
  PaletteColor,
  Project,
  SelectionBounds,
  ViewMode,
  EditorTool,
} from '../../types/project';
import {
  type ViewportTransform,
  computeFitViewport,
  coordToCanvasRect,
  coordToIndex,
  formatUnitLabel,
  getScaledCellSize,
  normalizeSelectionBounds,
  screenToCoord,
  zoomAroundPoint,
  computePhysicalSpan,
} from '../../engine/coordinates';
import { getContrastTextColor, hexToRgb } from '../../engine/palette';
import { loadImageElement } from '../../engine/imageAdjust';

interface GridCanvasProps {
  project: Project;
  viewMode: ViewMode;
  activeTool: EditorTool;
  activeColorHex: string;
  selectedCoord: CellCoord | null;
  selectionBounds: SelectionBounds | null;
  spotlightHex?: string | null;
  highlightGuideRow?: number | null;
  viewport: ViewportTransform;
  onViewportChange: (vp: ViewportTransform) => void;
  onCanvasSizeChange: (w: number, h: number) => void;
  onSelectCoord: (coord: CellCoord | null) => void;
  onSelectBounds: (bounds: SelectionBounds | null) => void;
  onPaintCell: (coord: CellCoord, hex: string | null, pushUndo: boolean) => void;
  onFloodFill: (coord: CellCoord) => void;
  onEyedrop: (coord: CellCoord) => void;
  onCycleProgress: (coord: CellCoord) => void;
  onCaptureSnapshot: () => unknown;
  onCommitSnapshot: (snap: unknown) => void;
}

const RULER_PX = 34;

export function GridCanvas({
  project,
  viewMode,
  activeTool,
  activeColorHex,
  selectedCoord,
  selectionBounds,
  spotlightHex = null,
  highlightGuideRow = null,
  viewport,
  onViewportChange,
  onCanvasSizeChange,
  onSelectCoord,
  onSelectBounds,
  onPaintCell,
  onFloodFill,
  onEyedrop,
  onCycleProgress,
  onCaptureSnapshot,
  onCommitSnapshot,
}: GridCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gridCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const topRulerRef = useRef<HTMLCanvasElement | null>(null);
  const leftRulerRef = useRef<HTMLCanvasElement | null>(null);

  const [size, setSize] = useState({ width: 760, height: 560 });
  const [hoverCoord, setHoverCoord] = useState<CellCoord | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [loadedImg, setLoadedImg] = useState<{ src: string; img: HTMLImageElement } | null>(null);
  const imageSrc = project.originalImageDataUrl || project.adjustedImageDataUrl;
  const originalImg = loadedImg && loadedImg.src === imageSrc ? loadedImg.img : null;

  const dragRef = useRef<{
    mode: 'none' | 'pan' | 'paint' | 'erase' | 'select' | 'split';
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    anchorCoord: CellCoord | null;
    strokeSnapshot: unknown;
    dirtyStroke: boolean;
  }>({
    mode: 'none',
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
    anchorCoord: null,
    strokeSnapshot: null,
    dirtyStroke: false,
  });

  // Load original/adjusted image for Original & Split views
  useEffect(() => {
    if (!imageSrc) return;
    let cancelled = false;
    loadImageElement(imageSrc)
      .then((img) => {
        if (!cancelled) setLoadedImg({ src: imageSrc, img });
      })
      .catch(() => {
        if (!cancelled) setLoadedImg(null);
      });
    return () => {
      cancelled = true;
    };
  }, [imageSrc]);

  // Track Space key for instant temporary panning
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        setSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const autoFittedKeyRef = useRef<string | null>(null);

  // Measure available canvas container & auto-fit cleanly whenever a project mounts
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rulerOffset = project.showCoordinates ? RULER_PX : 0;
      const w = Math.max(200, Math.floor(el.clientWidth - rulerOffset));
      const h = Math.max(200, Math.floor(el.clientHeight - rulerOffset));
      setSize({ width: w, height: h });
      onCanvasSizeChange(w, h);
      const fitKey = `${project.id}:${project.cols}:${project.rows}`;
      if (autoFittedKeyRef.current !== fitKey && w > 220 && h > 220) {
        autoFittedKeyRef.current = fitKey;
        onViewportChange(computeFitViewport(project.cols, project.rows, w, h));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [
    project.id,
    project.cols,
    project.rows,
    project.showCoordinates,
    onCanvasSizeChange,
    onViewportChange,
  ]);

  // Draw main grid + rulers
  useEffect(() => {
    const canvas = gridCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(size.width * dpr);
    canvas.height = Math.floor(size.height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);

    // Warm drafting desk backdrop with subtle architectural dot matrix
    ctx.fillStyle = '#F3F1EC';
    ctx.fillRect(0, 0, size.width, size.height);

    const cellPx = getScaledCellSize(viewport);
    const gridW = project.cols * cellPx;
    const gridH = project.rows * cellPx;

    // Physical paper sheet with soft studio shadow
    ctx.save();
    ctx.shadowColor = 'rgba(24, 24, 27, 0.08)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(viewport.panX, viewport.panY, gridW, gridH);
    ctx.restore();

    // Determine visible cell window for high FPS even on 150x150 grids
    const minCol = Math.max(1, Math.floor((0 - viewport.panX) / cellPx) + 1);
    const maxCol = Math.min(project.cols, Math.ceil((size.width - viewport.panX) / cellPx));
    const minRow = Math.max(1, Math.floor((0 - viewport.panY) / cellPx) + 1);
    const maxRow = Math.min(project.rows, Math.ceil((size.height - viewport.panY) / cellPx));

    const paletteByHex = new Map<string, PaletteColor>();
    const indexByHex = new Map<string, number>();
    project.palette.forEach((p, i) => {
      const upper = p.hex.toUpperCase();
      paletteByHex.set(upper, p);
      indexByHex.set(upper, i + 1);
    });

    const hoveredHex =
      viewMode === 'legend' && hoverCoord
        ? project.cells[coordToIndex(hoverCoord.col, hoverCoord.row, project.cols, project.rows)] ??
          null
        : null;

    if (viewMode === 'original') {
      if (originalImg) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(originalImg, viewport.panX, viewport.panY, gridW, gridH);
      } else {
        ctx.fillStyle = '#64748B';
        ctx.font = '13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          'No source image attached — created from blank sheet or template.',
          viewport.panX + gridW / 2,
          viewport.panY + gridH / 2,
        );
      }
    } else {
      const renderCells = (clipRightX?: number) => {
        ctx.save();
        if (clipRightX !== undefined) {
          ctx.beginPath();
          ctx.rect(clipRightX, 0, size.width - clipRightX, size.height);
          ctx.clip();
        }

        for (let r = minRow; r <= maxRow; r++) {
          for (let c = minCol; c <= maxCol; c++) {
            const idx = coordToIndex(c, r, project.cols, project.rows);
            const hex = project.cells[idx];
            const prog = project.progress[idx] ?? 0;
            const rect = coordToCanvasRect(c, r, viewport);

            // Empty cell checkerboard micro-tint
            if (!hex) {
              if ((r + c) % 2 === 0) {
                ctx.fillStyle = '#F8FAFC';
                ctx.fillRect(rect.x, rect.y, rect.size, rect.size);
              }
            } else {
              if (viewMode === 'bw') {
                const rgb = hexToRgb(hex);
                const gray = Math.round(0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b);
                // Keep light cells crisp so symbol printing stays readable
                const lifted = Math.round(gray * 0.45 + 140);
                ctx.fillStyle = `rgb(${lifted},${lifted},${lifted})`;
              } else {
                ctx.fillStyle = hex;
              }

              if (viewMode === 'progress' && prog === 0) {
                ctx.globalAlpha = 0.42;
              } else if (
                spotlightHex &&
                hex.toUpperCase() !== spotlightHex.toUpperCase()
              ) {
                ctx.globalAlpha = 0.14;
              } else if (
                highlightGuideRow !== null &&
                r !== highlightGuideRow
              ) {
                ctx.globalAlpha = 0.32;
              } else if (
                viewMode === 'legend' &&
                hoveredHex &&
                hex.toUpperCase() !== hoveredHex.toUpperCase()
              ) {
                ctx.globalAlpha = 0.25;
              }
              ctx.fillRect(rect.x, rect.y, rect.size + 0.35, rect.size + 0.35);
              ctx.globalAlpha = 1;
            }

            // Inside labels: Numbered / B&W symbols / Inside Coords
            const upperHex = hex?.toUpperCase() ?? '';
            const palEntry = upperHex ? paletteByHex.get(upperHex) : undefined;
            const colorIdx = upperHex ? indexByHex.get(upperHex) : undefined;

            const showInsideCoordText =
              project.showInsideCoordinates && cellPx >= 28;

            if (showInsideCoordText) {
              ctx.fillStyle =
                hex && viewMode !== 'bw'
                  ? getContrastTextColor(hex)
                  : '#334155';
              ctx.font = `500 ${Math.max(8, Math.min(11, Math.floor(cellPx * 0.27)))}px "JetBrains Mono", monospace`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(
                `${c},${r}`,
                rect.x + rect.size / 2,
                rect.y + rect.size / 2,
              );
            } else if (
              hex &&
              cellPx >= 14 &&
              (viewMode === 'numbered' || viewMode === 'bw' || viewMode === 'legend')
            ) {
              const label =
                viewMode === 'numbered'
                  ? String(colorIdx ?? palEntry?.symbol ?? '•')
                  : palEntry?.symbol ?? String(colorIdx ?? '•');
              ctx.fillStyle =
                viewMode === 'bw' ? '#0F172A' : getContrastTextColor(hex);
              ctx.font = `600 ${Math.max(8, Math.min(14, Math.floor(cellPx * 0.44)))}px "JetBrains Mono", monospace`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(label, rect.x + rect.size / 2, rect.y + rect.size / 2);
            }

            // Independent Progress Visual Indicators (never change underlying cell color!)
            if (prog === 2 && cellPx >= 8) {
              const strokeCol =
                hex && viewMode !== 'bw' ? getContrastTextColor(hex) : '#059669';
              ctx.strokeStyle = viewMode === 'progress' ? '#059669' : strokeCol;
              ctx.lineWidth = Math.max(1.4, cellPx * 0.08);
              ctx.beginPath();
              ctx.moveTo(rect.x + rect.size * 0.24, rect.y + rect.size * 0.54);
              ctx.lineTo(rect.x + rect.size * 0.43, rect.y + rect.size * 0.72);
              ctx.lineTo(rect.x + rect.size * 0.76, rect.y + rect.size * 0.3);
              ctx.stroke();
            } else if (prog === 1 && cellPx >= 8) {
              ctx.fillStyle = '#D97706';
              ctx.beginPath();
              ctx.arc(
                rect.x + rect.size * 0.8,
                rect.y + rect.size * 0.22,
                Math.max(2, cellPx * 0.11),
                0,
                Math.PI * 2,
              );
              ctx.fill();
            }

            // Optional individual cell border accent
            if (project.showCellBorders && cellPx >= 10) {
              ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
              ctx.lineWidth = 0.75;
              ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.size - 1, rect.size - 1);
            }
          }
        }
        ctx.restore();
      };

      if (viewMode === 'split') {
        const splitX = viewport.panX + gridW * splitRatio;
        ctx.save();
        ctx.beginPath();
        ctx.rect(viewport.panX, viewport.panY, Math.max(0, splitX - viewport.panX), gridH);
        ctx.clip();
        if (originalImg) {
          ctx.drawImage(originalImg, viewport.panX, viewport.panY, gridW, gridH);
        } else {
          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(viewport.panX, viewport.panY, gridW, gridH);
        }
        ctx.restore();
        renderCells(splitX);
      } else {
        renderCells();
      }
    }

    // Highlight active Row-by-Row guide band
    if (highlightGuideRow !== null && highlightGuideRow >= 1 && highlightGuideRow <= project.rows) {
      const guideRowRect = coordToCanvasRect(1, highlightGuideRow, viewport);
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 2;
      ctx.strokeRect(viewport.panX, guideRowRect.y, gridW, cellPx);
    }

    // Highlight selected row and column bands
    if (project.highlightRowCol && selectedCoord) {
      const selColRect = coordToCanvasRect(selectedCoord.col, 1, viewport);
      const selRowRect = coordToCanvasRect(1, selectedCoord.row, viewport);
      ctx.fillStyle = 'rgba(37, 99, 235, 0.07)';
      ctx.fillRect(selColRect.x, viewport.panY, cellPx, gridH);
      ctx.fillRect(viewport.panX, selRowRect.y, gridW, cellPx);
    }

    // Gridlines & major 5-cell dividers
    if (project.showGridLines && cellPx >= 4) {
      for (let c = minCol - 1; c <= maxCol; c++) {
        const x = viewport.panX + c * cellPx;
        const major = c % 5 === 0 || c === 0 || c === project.cols;
        ctx.strokeStyle = major
          ? 'rgba(37, 99, 235, 0.34)'
          : 'rgba(120, 113, 108, 0.24)';
        ctx.lineWidth = major ? 1.1 : 0.65;
        ctx.beginPath();
        ctx.moveTo(x, viewport.panY);
        ctx.lineTo(x, viewport.panY + gridH);
        ctx.stroke();
      }
      for (let r = minRow - 1; r <= maxRow; r++) {
        const y = viewport.panY + r * cellPx;
        const major = r % 5 === 0 || r === 0 || r === project.rows;
        ctx.strokeStyle = major
          ? 'rgba(37, 99, 235, 0.34)'
          : 'rgba(120, 113, 108, 0.24)';
        ctx.lineWidth = major ? 1.1 : 0.65;
        ctx.beginPath();
        ctx.moveTo(viewport.panX, y);
        ctx.lineTo(viewport.panX + gridW, y);
        ctx.stroke();
      }
    }

    // Outer pattern boundary + subtle architectural corner registration marks
    ctx.strokeStyle = '#78716C';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(viewport.panX, viewport.panY, gridW, gridH);

    const mark = 8;
    const gap = 5;
    ctx.strokeStyle = '#A8A29E';
    ctx.lineWidth = 1;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(viewport.panX - gap - mark, viewport.panY);
    ctx.lineTo(viewport.panX - gap, viewport.panY);
    ctx.moveTo(viewport.panX, viewport.panY - gap - mark);
    ctx.lineTo(viewport.panX, viewport.panY - gap);
    // Top-right
    ctx.moveTo(viewport.panX + gridW + gap, viewport.panY);
    ctx.lineTo(viewport.panX + gridW + gap + mark, viewport.panY);
    ctx.moveTo(viewport.panX + gridW, viewport.panY - gap - mark);
    ctx.lineTo(viewport.panX + gridW, viewport.panY - gap);
    // Bottom-left
    ctx.moveTo(viewport.panX - gap - mark, viewport.panY + gridH);
    ctx.lineTo(viewport.panX - gap, viewport.panY + gridH);
    ctx.moveTo(viewport.panX, viewport.panY + gridH + gap);
    ctx.lineTo(viewport.panX, viewport.panY + gridH + gap + mark);
    // Bottom-right
    ctx.moveTo(viewport.panX + gridW + gap, viewport.panY + gridH);
    ctx.lineTo(viewport.panX + gridW + gap + mark, viewport.panY + gridH);
    ctx.moveTo(viewport.panX + gridW, viewport.panY + gridH + gap);
    ctx.lineTo(viewport.panX + gridW, viewport.panY + gridH + gap + mark);
    ctx.stroke();

    // Multi-cell rectangular selection overlay
    if (selectionBounds) {
      const topLeft = coordToCanvasRect(
        selectionBounds.minCol,
        selectionBounds.minRow,
        viewport,
      );
      const selW = (selectionBounds.maxCol - selectionBounds.minCol + 1) * cellPx;
      const selH = (selectionBounds.maxRow - selectionBounds.minRow + 1) * cellPx;
      ctx.fillStyle = 'rgba(37, 99, 235, 0.12)';
      ctx.fillRect(topLeft.x, topLeft.y, selW, selH);
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 2;
      ctx.strokeRect(topLeft.x, topLeft.y, selW, selH);
    }

    // Primary selected cell crisp highlight border
    if (selectedCoord) {
      const rect = coordToCanvasRect(selectedCoord.col, selectedCoord.row, viewport);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.strokeRect(rect.x + 1, rect.y + 1, Math.max(2, rect.size - 2), Math.max(2, rect.size - 2));
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 2;
      ctx.strokeRect(rect.x, rect.y, rect.size, rect.size);
    }

    // Hover indicator
    if (hoverCoord) {
      const rect = coordToCanvasRect(hoverCoord.col, hoverCoord.row, viewport);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.size - 1, rect.size - 1);
    }

    // Split comparison divider handle
    if (viewMode === 'split') {
      const splitX = viewport.panX + gridW * splitRatio;
      ctx.strokeStyle = '#4F46E5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(splitX, viewport.panY - 6);
      ctx.lineTo(splitX, viewport.panY + gridH + 6);
      ctx.stroke();

      ctx.fillStyle = '#4F46E5';
      ctx.beginPath();
      ctx.arc(splitX, viewport.panY + gridH / 2, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('↔', splitX, viewport.panY + gridH / 2);
    }

    // Synchronized Top & Left Rulers
    if (project.showCoordinates) {
      drawTopRuler(
        topRulerRef.current,
        size.width,
        viewport,
        project,
        selectedCoord,
        hoverCoord,
        dpr,
      );
      drawLeftRuler(
        leftRulerRef.current,
        size.height,
        viewport,
        project,
        selectedCoord,
        hoverCoord,
        dpr,
      );
    }
  }, [
    project,
    size,
    viewport,
    viewMode,
    selectedCoord,
    selectionBounds,
    spotlightHex,
    highlightGuideRow,
    hoverCoord,
    splitRatio,
    originalImg,
  ]);

  const getLocalCoords = useCallback((clientX: number, clientY: number) => {
    const canvas = gridCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = gridCanvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getLocalCoords(e.clientX, e.clientY);

    // Check split handle grab in Split view
    if (viewMode === 'split') {
      const cellPx = getScaledCellSize(viewport);
      const splitX = viewport.panX + project.cols * cellPx * splitRatio;
      if (Math.abs(x - splitX) <= 14) {
        dragRef.current = {
          mode: 'split',
          startX: x,
          startY: y,
          startPanX: viewport.panX,
          startPanY: viewport.panY,
          anchorCoord: null,
          strokeSnapshot: null,
          dirtyStroke: false,
        };
        return;
      }
    }

    const isPanGesture = activeTool === 'pan' || spacePressed || e.button === 1;
    if (isPanGesture) {
      dragRef.current = {
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        startPanX: viewport.panX,
        startPanY: viewport.panY,
        anchorCoord: null,
        strokeSnapshot: null,
        dirtyStroke: false,
      };
      return;
    }

    const coord = screenToCoord(x, y, viewport, project.cols, project.rows);
    if (!coord) {
      onSelectCoord(null);
      onSelectBounds(null);
      return;
    }

    onSelectCoord(coord);

    if (activeTool === 'select') {
      onSelectBounds({
        minCol: coord.col,
        maxCol: coord.col,
        minRow: coord.row,
        maxRow: coord.row,
      });
      dragRef.current = {
        mode: 'select',
        startX: x,
        startY: y,
        startPanX: viewport.panX,
        startPanY: viewport.panY,
        anchorCoord: coord,
        strokeSnapshot: null,
        dirtyStroke: false,
      };
      return;
    }

    if (activeTool === 'region') {
      onSelectBounds({
        minCol: coord.col,
        maxCol: coord.col,
        minRow: coord.row,
        maxRow: coord.row,
      });
      dragRef.current = {
        mode: 'select',
        startX: x,
        startY: y,
        startPanX: viewport.panX,
        startPanY: viewport.panY,
        anchorCoord: coord,
        strokeSnapshot: null,
        dirtyStroke: false,
      };
      return;
    }

    if (activeTool === 'paint' || activeTool === 'erase') {
      const snap = onCaptureSnapshot();
      const targetHex = activeTool === 'erase' ? null : activeColorHex;
      onPaintCell(coord, targetHex, false);
      dragRef.current = {
        mode: activeTool,
        startX: x,
        startY: y,
        startPanX: viewport.panX,
        startPanY: viewport.panY,
        anchorCoord: coord,
        strokeSnapshot: snap,
        dirtyStroke: true,
      };
      return;
    }

    if (activeTool === 'fill') {
      onFloodFill(coord);
      return;
    }

    if (activeTool === 'eyedropper') {
      onEyedrop(coord);
      return;
    }

    if (activeTool === 'progress') {
      onCycleProgress(coord);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getLocalCoords(e.clientX, e.clientY);
    const coord = screenToCoord(x, y, viewport, project.cols, project.rows);
    setHoverCoord(coord);

    const drag = dragRef.current;
    if (drag.mode === 'none') return;

    if (drag.mode === 'split') {
      const cellPx = getScaledCellSize(viewport);
      const gridW = Math.max(1, project.cols * cellPx);
      const ratio = Math.max(0.05, Math.min(0.95, (x - viewport.panX) / gridW));
      setSplitRatio(ratio);
      return;
    }

    if (drag.mode === 'pan') {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      onViewportChange({
        ...viewport,
        panX: drag.startPanX + dx,
        panY: drag.startPanY + dy,
      });
      return;
    }

    if (!coord) return;

    if (drag.mode === 'select' && drag.anchorCoord) {
      onSelectBounds(normalizeSelectionBounds(drag.anchorCoord, coord));
      return;
    }

    if (drag.mode === 'paint' || drag.mode === 'erase') {
      const targetHex = drag.mode === 'erase' ? null : activeColorHex;
      onPaintCell(coord, targetHex, false);
      drag.dirtyStroke = true;
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (
      (drag.mode === 'paint' || drag.mode === 'erase') &&
      drag.dirtyStroke &&
      drag.strokeSnapshot
    ) {
      onCommitSnapshot(drag.strokeSnapshot);
    }
    dragRef.current.mode = 'none';
    dragRef.current.strokeSnapshot = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const { x, y } = getLocalCoords(e.clientX, e.clientY);
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      onViewportChange(zoomAroundPoint(viewport, viewport.zoom * factor, x, y));
    } else {
      onViewportChange({
        ...viewport,
        panX: viewport.panX - e.deltaX,
        panY: viewport.panY - e.deltaY,
      });
    }
  };

  const cursorClass =
    spacePressed || activeTool === 'pan'
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'eyedropper' || activeTool === 'paint' || activeTool === 'fill'
        ? 'cursor-crosshair'
        : 'cursor-pointer';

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

  const hudCoord = hoverCoord ?? selectedCoord;
  const hudHex =
    hudCoord &&
    hudCoord.col >= 1 &&
    hudCoord.col <= project.cols &&
    hudCoord.row >= 1 &&
    hudCoord.row <= project.rows
      ? project.cells[coordToIndex(hudCoord.col, hudCoord.row, project.cols, project.rows)] ?? null
      : null;
  const hudColorName = hudHex
    ? project.palette.find((p) => p.hex.toUpperCase() === hudHex.toUpperCase())?.name ?? hudHex
    : 'Blank';

  return (
    <div
      ref={containerRef}
      className="relative flex-1 h-full overflow-hidden bg-[#F3F1EC] select-none"
    >
      <div
        className="grid h-full w-full"
        style={{
          gridTemplateColumns: project.showCoordinates ? `${RULER_PX}px 1fr` : '1fr',
          gridTemplateRows: project.showCoordinates ? `${RULER_PX}px 1fr` : '1fr',
        }}
      >
        {project.showCoordinates && (
          <div
            className="border-r border-b border-[#E4E1D8] bg-[#FAF9F6] flex items-center justify-center text-[10px] font-mono-coord font-bold text-stone-500"
            title={`Sheet: ${formatUnitLabel(physW, project.sheetConfig.unit)} × ${formatUnitLabel(physH, project.sheetConfig.unit)}`}
          >
            {project.sheetConfig.unit}
          </div>
        )}

        {project.showCoordinates && (
          <canvas
            ref={topRulerRef}
            style={{ width: size.width, height: RULER_PX }}
            className="border-b border-[#E4E1D8] bg-[#FAF9F6] block"
          />
        )}

        {project.showCoordinates && (
          <canvas
            ref={leftRulerRef}
            style={{ width: RULER_PX, height: size.height }}
            className="border-r border-[#E4E1D8] bg-[#FAF9F6] block"
          />
        )}

        <div className="relative overflow-hidden">
          <canvas
            ref={gridCanvasRef}
            style={{ width: size.width, height: size.height }}
            className={`block touch-none ${cursorClass}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => setHoverCoord(null)}
            onWheel={handleWheel}
            aria-label="Interactive Pattern Grid Canvas"
          />

          {/* Floating Glassmorphic Coordinate HUD */}
          <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-xl border border-[#DFDCD2] bg-white/92 backdrop-blur-md px-3 py-1.5 shadow-sm text-[11px] text-zinc-800">
            <span
              className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
              style={{ backgroundColor: hudHex ?? '#FAF9F6' }}
            />
            <span className="font-mono-coord font-bold text-zinc-900">
              {hoverCoord
                ? `(${hoverCoord.col}, ${hoverCoord.row})`
                : selectedCoord
                  ? `Sel (${selectedCoord.col}, ${selectedCoord.row})`
                  : `${project.cols}×${project.rows}`}
            </span>
            {hudCoord && (
              <>
                <span className="text-stone-300">·</span>
                <span className="font-medium text-stone-600 max-w-[110px] truncate">
                  {hudColorName}
                </span>
              </>
            )}
            <span className="text-stone-300">|</span>
            <span className="font-mono-coord font-medium text-stone-500">
              {Math.round(viewport.zoom * 100)}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function drawTopRuler(
  canvas: HTMLCanvasElement | null,
  width: number,
  viewport: ViewportTransform,
  project: Project,
  selectedCoord: CellCoord | null,
  hoverCoord: CellCoord | null,
  dpr: number,
): void {
  if (!canvas) return;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(RULER_PX * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#FAF9F6';
  ctx.fillRect(0, 0, width, RULER_PX);

  const cellPx = getScaledCellSize(viewport);
  const step = cellPx >= 20 ? 1 : cellPx >= 10 ? 2 : cellPx >= 5 ? 5 : 10;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let c = 1; c <= project.cols; c++) {
    const x = viewport.panX + (c - 1) * cellPx;
    if (x + cellPx < 0 || x > width) continue;

    const isSelected = selectedCoord?.col === c;
    const isHover = hoverCoord?.col === c;

    if (isSelected) {
      ctx.fillStyle = '#EFF6FF';
      ctx.fillRect(x, 0, cellPx, RULER_PX);
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(x, RULER_PX - 2.5, cellPx, 2.5);
    } else if (isHover) {
      ctx.fillStyle = '#F3F1EC';
      ctx.fillRect(x, 0, cellPx, RULER_PX);
    }

    // Tick mark
    ctx.strokeStyle = c % 5 === 0 ? '#78716C' : '#D6D2C8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, RULER_PX - 6);
    ctx.lineTo(x, RULER_PX);
    ctx.stroke();

    if (isSelected || c === 1 || c === project.cols || c % step === 0) {
      ctx.fillStyle = isSelected ? '#1D4ED8' : '#57534E';
      ctx.font = `${isSelected ? '700' : '600'} ${cellPx < 16 ? 9 : 10}px "JetBrains Mono", monospace`;
      ctx.fillText(String(c), x + cellPx / 2, RULER_PX / 2);
    }
  }
}

function drawLeftRuler(
  canvas: HTMLCanvasElement | null,
  height: number,
  viewport: ViewportTransform,
  project: Project,
  selectedCoord: CellCoord | null,
  hoverCoord: CellCoord | null,
  dpr: number,
): void {
  if (!canvas) return;
  canvas.width = Math.floor(RULER_PX * dpr);
  canvas.height = Math.floor(height * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#FAF9F6';
  ctx.fillRect(0, 0, RULER_PX, height);

  const cellPx = getScaledCellSize(viewport);
  const step = cellPx >= 20 ? 1 : cellPx >= 10 ? 2 : cellPx >= 5 ? 5 : 10;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let r = 1; r <= project.rows; r++) {
    const y = viewport.panY + (r - 1) * cellPx;
    if (y + cellPx < 0 || y > height) continue;

    const isSelected = selectedCoord?.row === r;
    const isHover = hoverCoord?.row === r;

    if (isSelected) {
      ctx.fillStyle = '#EFF6FF';
      ctx.fillRect(0, y, RULER_PX, cellPx);
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(RULER_PX - 2.5, y, 2.5, cellPx);
    } else if (isHover) {
      ctx.fillStyle = '#F3F1EC';
      ctx.fillRect(0, y, RULER_PX, cellPx);
    }

    ctx.strokeStyle = r % 5 === 0 ? '#78716C' : '#D6D2C8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(RULER_PX - 6, y);
    ctx.lineTo(RULER_PX, y);
    ctx.stroke();

    if (isSelected || r === 1 || r === project.rows || r % step === 0) {
      ctx.fillStyle = isSelected ? '#1D4ED8' : '#57534E';
      ctx.font = `${isSelected ? '700' : '600'} ${cellPx < 16 ? 9 : 10}px "JetBrains Mono", monospace`;
      ctx.fillText(String(r), RULER_PX / 2, y + cellPx / 2);
    }
  }
}
