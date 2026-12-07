import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  Upload,
  Image as ImageIcon,
  Clipboard,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  RotateCw,
  Pipette,
  Grid3x3,
  Minus,
  Plus,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import type { ImageAdjustments } from '../types/project';
import {
  createBlankProject,
  createDefaultImageAdjustments,
} from '../storage/projectRepo';
import {
  readFileAsDataUrl,
  renderAdjustedImage,
  validateImageFile,
} from '../engine/imageAdjust';
import {
  type PaperVerificationResult,
  verifyPaperDrawability,
} from '../engine/paperVerifier';
import { rgbToHex } from '../engine/palette';

function createSampleSpriteDataUrl(variant: 'gem' | 'heart' | 'penguin'): string {
  const isPenguin = variant === 'penguin';
  const gridCols = isPenguin ? 24 : 16;
  const gridRows = isPenguin ? 29 : 16;
  const cell = isPenguin ? 12 : 16;
  const margin = isPenguin ? 18 : 0;
  const width = gridCols * cell + margin * 2;
  const height = gridRows * cell + margin * 2;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  const gemRows = [
    '................',
    '.....KKKKKK.....',
    '....KCCCCCCK....',
    '...KCCWWWWCCK...',
    '..KCCWWBBBBCCK..',
    '..KCWBBBBBBBCK..',
    '..KCBDDDDDDBCK..',
    '...KCBBBBBBCK...',
    '....KCBBBBK.....',
    '.....KCCCK......',
    '......KCK.......',
    '.......K........',
    '................',
    '................',
    '................',
    '................',
  ];

  const heartRows = [
    '................',
    '..RRRR....RRRR..',
    '.RRRRRR..RRRRRR.',
    'RRRRWRRRRRRRRRRR',
    'RRRRWRRRRRRRRRRR',
    'RRRRRRRRRRRRRRRR',
    '.RRRRRRRRRRRRRR.',
    '..RRRRRRRRRRRR..',
    '...RRRRRRRRRR...',
    '....RRRRRRRR....',
    '.....RRRRRR.....',
    '......RRRR......',
    '.......RR.......',
    '................',
    '................',
    '................',
  ];

  const penguinRows = [
    '........KKKKKKKK........',
    '.......KBBBBBBBBK.......',
    '.....KKBBBBBBBBBBKK.....',
    '....KBBBBBBBBBBBBBBK....',
    '...KBBBBBBBBBBBBBBBBK...',
    '..KBBBBBBBBBBBBBBBBBBK..',
    '..KBBWWWBBBBBBBBWWWBBK..',
    '.KBBWWWWWBBBBBBWWWWWBK..',
    '.KBWWWWWWWBBBBWWWWWWWBK.',
    'KBBWWWEEDWWBBWWDEEEWWBBK',
    'KBWWWEEDDWBBBBWDDDEWWWBK',
    'KBWWWDDDDWBYBBWDDDDWWWBK',
    'KBWWWWDDWYYYYYYWDDWWWWBK',
    'KBWWPPWWWWOOOOOWWWWPPWBK',
    '.KWWPPWWWWWYYWWWWWWPPWK.',
    '.KBWWWWWWWWWWWWWWWWWWBK.',
    '..KBBWWWWWWWWWWWWWWBBK..',
    '...KKBBWWWWWWWWWWBBKK...',
    '..KBBBWWWWWWWWWWWWBBBK..',
    '.KBBBBWWWWWWWWWWWWBBBBK.',
    'KBBBKWWWWWWWWWWWWWWKBBBK',
    'KBBBKWWWWWWWWWWWWWWKBBBK',
    'KBBBKWWWWWWWWWWWWWWKBBBK',
    '.KKBBBWWWWWWWWWWWWBBBKK.',
    '...KBBBWWWWWWWWWWBBBK...',
    '....KBBBBWWWWWWBBBBK....',
    '.....KYYYBBBBBBYYYK.....',
    '.....OYYYOKKKKOYYYO.....',
    '......OOO......OOO......',
  ];

  const rows =
    variant === 'gem' ? gemRows : variant === 'heart' ? heartRows : penguinRows;
  const map: Record<string, string> = {
    K: '#1E2B43',
    C: '#38BDF8',
    W: '#FFFFFF',
    B: '#496786',
    D: '#3F261F',
    E: '#3F261F',
    R: '#DC2626',
    P: '#F8D1C8',
    Y: '#FCC908',
    O: '#FA9808',
  };

  for (let r = 0; r < gridRows; r++) {
    const line = rows[r] ?? '';
    for (let c = 0; c < gridCols; c++) {
      const ch = line[c] ?? '.';
      const hex = map[ch];
      if (!hex) continue;
      ctx.fillStyle = hex;
      ctx.fillRect(margin + c * cell, margin + r * cell, cell, cell);
    }
  }

  ctx.strokeStyle = isPenguin ? 'rgba(59, 130, 246, 0.25)' : 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= Math.ceil(width / cell); i++) {
    ctx.beginPath();
    ctx.moveTo(i * cell, 0);
    ctx.lineTo(i * cell, height);
    ctx.stroke();
  }
  for (let j = 0; j <= Math.ceil(height / cell); j++) {
    ctx.beginPath();
    ctx.moveTo(0, j * cell);
    ctx.lineTo(width, j * cell);
    ctx.stroke();
  }

  return canvas.toDataURL('image/png');
}

export function CreatePatternView() {
  const loadCreatedProject = useStudioStore((s) => s.loadCreatedProject);
  const pushToast = useStudioStore((s) => s.pushToast);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const paperPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [projectName, setProjectName] = useState('Paper Drawing Guide');
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [adjustedUrl, setAdjustedUrl] = useState<string | null>(null);
  const [adjustedImageData, setAdjustedImageData] = useState<ImageData | null>(null);

  const [paperCols, setPaperCols] = useState(21);
  const [paperRows, setPaperRows] = useState(30);
  const [maxColors, setMaxColors] = useState(12);
  const [stageView, setStageView] = useState<'split' | 'paper'>('split');

  const [adjustments, setAdjustments] = useState<ImageAdjustments>(
    createDefaultImageAdjustments(),
  );
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [pickingBgKey, setPickingBgKey] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [hoverPaperCell, setHoverPaperCell] = useState<{
    col: number;
    row: number;
    hex: string | null;
  } | null>(null);

  const [sampleThumbs] = useState(() => ({
    gem: typeof document !== 'undefined' ? createSampleSpriteDataUrl('gem') : '',
    heart: typeof document !== 'undefined' ? createSampleSpriteDataUrl('heart') : '',
    penguin: typeof document !== 'undefined' ? createSampleSpriteDataUrl('penguin') : '',
  }));

  const handleLoadImageUrl = useCallback(
    async (dataUrl: string, suggestedName?: string) => {
      try {
        const freshAdj = createDefaultImageAdjustments();
        const rendered = await renderAdjustedImage(dataUrl, freshAdj);
        setOriginalUrl(dataUrl);
        setAdjustedUrl(rendered.dataUrl);
        setAdjustedImageData(rendered.imageData);
        setAdjustments(freshAdj);
        if (suggestedName) {
          setProjectName(suggestedName.replace(/\.[^/.]+$/, ''));
        }
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Could not open image',
          detail: err instanceof Error ? err.message : 'Failed to decode image.',
        });
      }
    },
    [pushToast],
  );

  const handleFile = useCallback(
    async (file: File) => {
      const check = validateImageFile(file);
      if (!check.valid) {
        pushToast({ type: 'error', title: 'Invalid image', detail: check.error });
        return;
      }
      const dataUrl = await readFileAsDataUrl(file);
      await handleLoadImageUrl(dataUrl, file.name);
    },
    [handleLoadImageUrl, pushToast],
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handleFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFile]);

  useEffect(() => {
    if (!originalUrl) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const rendered = await renderAdjustedImage(originalUrl, adjustments);
        if (cancelled) return;
        setAdjustedUrl(rendered.dataUrl);
        setAdjustedImageData(rendered.imageData);
      } catch {
        // ignore transient decode error
      }
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [originalUrl, adjustments]);

  const verification: PaperVerificationResult | null = useMemo(() => {
    if (!adjustedImageData) return null;
    return verifyPaperDrawability(
      adjustedImageData.data,
      adjustedImageData.width,
      adjustedImageData.height,
      paperCols,
      paperRows,
      maxColors,
      true,
    );
  }, [adjustedImageData, paperCols, paperRows, maxColors]);

  useEffect(() => {
    const canvas = sourceCanvasRef.current;
    if (!canvas || !adjustedUrl || stageView !== 'split') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      const maxW = 300;
      const maxH = 340;
      const scale = Math.min(maxW / img.width, maxH / img.height);
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = adjustedUrl;
  }, [adjustedUrl, stageView]);

  useEffect(() => {
    const canvas = paperPreviewCanvasRef.current;
    if (!canvas || !verification) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { cols, rows, cells } = verification.paperResult;
    const ruler = 24;
    const maxGridW = stageView === 'paper' ? 460 : 320;
    const maxGridH = stageView === 'paper' ? 480 : 360;
    const cellPx = Math.max(4, Math.floor(Math.min(maxGridW / cols, maxGridH / rows)));
    const gridW = cols * cellPx;
    const gridH = rows * cellPx;

    canvas.width = ruler + gridW;
    canvas.height = ruler + gridH;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Physical ruler strips
    ctx.fillStyle = '#FAF9F6';
    ctx.fillRect(ruler, 0, gridW, ruler);
    ctx.fillRect(0, ruler, ruler, gridH);
    ctx.strokeStyle = '#E4E1D8';
    ctx.lineWidth = 1;
    ctx.strokeRect(ruler, 0, gridW, ruler);
    ctx.strokeRect(0, ruler, ruler, gridH);

    ctx.fillStyle = '#57534E';
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = cellPx < 11 ? 5 : 2;
    for (let c = 1; c <= cols; c++) {
      if (c === 1 || c === cols || (c % step === 0 && cols - c > 2)) {
        ctx.fillText(String(c), ruler + (c - 0.5) * cellPx, ruler / 2);
      }
    }
    for (let r = 1; r <= rows; r++) {
      if (r === 1 || r === rows || (r % step === 0 && rows - r > 2)) {
        ctx.fillText(String(r), ruler / 2, ruler + (r - 0.5) * cellPx);
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hex = cells[r * cols + c];
        const x = ruler + c * cellPx;
        const y = ruler + r * cellPx;
        if (hex) {
          ctx.fillStyle = hex;
          ctx.fillRect(x, y, cellPx, cellPx);
        }
      }
    }

    // Crisp major/minor graph paper lines
    for (let c = 0; c <= cols; c++) {
      const major = c % 5 === 0 || c === cols;
      ctx.strokeStyle = major ? 'rgba(37, 99, 235, 0.28)' : 'rgba(120, 113, 108, 0.22)';
      ctx.lineWidth = major ? 0.9 : 0.55;
      ctx.beginPath();
      ctx.moveTo(ruler + c * cellPx, ruler);
      ctx.lineTo(ruler + c * cellPx, ruler + gridH);
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      const major = r % 5 === 0 || r === rows;
      ctx.strokeStyle = major ? 'rgba(37, 99, 235, 0.28)' : 'rgba(120, 113, 108, 0.22)';
      ctx.lineWidth = major ? 0.9 : 0.55;
      ctx.beginPath();
      ctx.moveTo(ruler, ruler + r * cellPx);
      ctx.lineTo(ruler + gridW, ruler + r * cellPx);
      ctx.stroke();
    }
  }, [verification, stageView]);

  const handleOpenGuide = async () => {
    if (!verification || !originalUrl) return;
    const { cols, rows, cells, palette } = verification.paperResult;
    const base = createBlankProject({
      name: projectName.trim() || 'Paper Drawing Guide',
      cols,
      rows,
      unit: 'cm',
      palette,
    });
    await loadCreatedProject({
      ...base,
      cells,
      originalImageDataUrl: originalUrl,
      adjustedImageDataUrl: adjustedUrl,
      imageAdjustments: adjustments,
    });
  };

  const handlePasteButton = async () => {
    try {
      if (!navigator.clipboard?.read) {
        pushToast({ type: 'info', title: 'Press Cmd/Ctrl + V to paste an image' });
        return;
      }
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          await handleFile(new File([blob], 'pasted-image.png', { type: imgType }));
          return;
        }
      }
      pushToast({ type: 'warning', title: 'No image found on clipboard' });
    } catch {
      pushToast({ type: 'info', title: 'Press Cmd/Ctrl + V to paste directly' });
    }
  };

  const handleSourceClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!pickingBgKey || !sourceCanvasRef.current || !adjustedImageData) return;
    const rect = sourceCanvasRef.current.getBoundingClientRect();
    const sx = adjustedImageData.width / Math.max(1, rect.width);
    const sy = adjustedImageData.height / Math.max(1, rect.height);
    const px = Math.max(
      0,
      Math.min(adjustedImageData.width - 1, Math.floor((e.clientX - rect.left) * sx)),
    );
    const py = Math.max(
      0,
      Math.min(adjustedImageData.height - 1, Math.floor((e.clientY - rect.top) * sy)),
    );
    const idx = (py * adjustedImageData.width + px) * 4;
    const hex = rgbToHex(
      adjustedImageData.data[idx] ?? 255,
      adjustedImageData.data[idx + 1] ?? 255,
      adjustedImageData.data[idx + 2] ?? 255,
    );
    setAdjustments((a) => ({ ...a, bgKeyColor: hex, bgRemovalEnabled: true }));
    setPickingBgKey(false);
    pushToast({ type: 'info', title: `Paper background key set to ${hex}` });
  };

  const handlePaperPreviewHover = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = paperPreviewCanvasRef.current;
    if (!canvas || !verification) return;
    const rect = canvas.getBoundingClientRect();
    const ruler = 24;
    const { cols, rows, cells } = verification.paperResult;
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const lx = (e.clientX - rect.left) * scaleX - ruler;
    const ly = (e.clientY - rect.top) * scaleY - ruler;
    const gridW = canvas.width - ruler;
    const gridH = canvas.height - ruler;
    if (lx < 0 || ly < 0 || lx >= gridW || ly >= gridH) {
      setHoverPaperCell(null);
      return;
    }
    const cellW = gridW / cols;
    const cellH = gridH / rows;
    const col = Math.min(cols, Math.max(1, Math.floor(lx / cellW) + 1));
    const row = Math.min(rows, Math.max(1, Math.floor(ly / cellH) + 1));
    const hex = cells[(row - 1) * cols + (col - 1)] ?? null;
    setHoverPaperCell({ col, row, hex });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = '';
        }}
      />

      {!originalUrl ? (
        <div className="max-w-4xl mx-auto py-4 sm:py-8 space-y-8">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#DFDCD2] bg-white px-3 py-1 text-[11px] font-semibold text-stone-700 shadow-2xs">
              <Sparkles className="w-3 h-3 text-blue-600" />
              Paper Fit Verifier · 1:1 & Scaled Check
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-zinc-900">
              Turn any drawing into a clear paper guide.
            </h1>
            <p className="text-sm text-stone-600 max-w-xl mx-auto leading-relaxed">
              Upload your artwork, enter your physical paper dimensions (such as{' '}
              <span className="font-mono-coord font-semibold text-zinc-800">21 × 30</span>), and
              verify instantly whether it can be drawn without losing detail.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 max-w-xl mx-auto text-center">
            {[
              ['01', 'Upload Artwork'],
              ['02', 'Verify Paper Fit'],
              ['03', 'Draw Row by Row'],
            ].map(([num, label]) => (
              <div
                key={num}
                className="rounded-xl border border-[#E4E1D8] bg-white/80 px-3 py-2 flex items-center justify-center gap-2"
              >
                <span className="font-mono-coord text-[10px] font-bold text-blue-600">
                  {num}
                </span>
                <span className="text-[11px] font-semibold text-zinc-800">{label}</span>
              </div>
            ))}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleFile(f);
            }}
            className={`relative paper-surface rounded-3xl p-8 sm:p-12 text-center transition-all ${
              isDraggingFile ? 'ring-2 ring-blue-600 bg-blue-50/30' : ''
            }`}
          >
            {/* Subtle Architectural Corner Registration Marks */}
            <span className="pointer-events-none absolute top-4 left-4 w-3 h-3 border-t-2 border-l-2 border-stone-300 rounded-tl-xs" />
            <span className="pointer-events-none absolute top-4 right-4 w-3 h-3 border-t-2 border-r-2 border-stone-300 rounded-tr-xs" />
            <span className="pointer-events-none absolute bottom-4 left-4 w-3 h-3 border-b-2 border-l-2 border-stone-300 rounded-bl-xs" />
            <span className="pointer-events-none absolute bottom-4 right-4 w-3 h-3 border-b-2 border-r-2 border-stone-300 rounded-br-xs" />
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 text-white flex items-center justify-center mx-auto mb-4 shadow-sm">
              <ImageIcon className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-zinc-900">
              Drop your drawing here to check paper fit
            </h2>
            <p className="text-xs text-stone-500 mt-1.5 max-w-md mx-auto">
              PNG, JPG, JPEG, or WEBP — graph-paper photos, pixel art, or cross-stitch designs.
              Press <kbd className="font-mono-coord rounded border border-stone-300 bg-stone-50 px-1.5 py-0.5">Cmd/Ctrl + V</kbd> anywhere to paste.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white px-5 py-2.5 text-xs font-semibold shadow-sm transition-colors"
              >
                <Upload className="w-4 h-4" />
                Choose Image File
              </button>
              <button
                type="button"
                onClick={() => void handlePasteButton()}
                className="inline-flex items-center gap-2 rounded-xl border border-[#DFDCD2] bg-[#FAF9F6] hover:bg-[#F3F1EC] text-zinc-800 px-4 py-2.5 text-xs font-semibold transition-colors"
              >
                <Clipboard className="w-4 h-4 text-stone-600" />
                Paste from Clipboard
              </button>
            </div>
          </div>

          {/* Visual Sample Cards */}
          <div className="space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 text-center">
              Or test instantly with a sample drawing
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 max-w-4xl mx-auto">
              <button
                type="button"
                onClick={() =>
                  void handleLoadImageUrl(sampleThumbs.gem, 'Crystal Gem')
                }
                className="paper-surface rounded-2xl p-3 flex items-center gap-3 text-left hover:border-zinc-400 hover:-translate-y-0.5 transition-all group"
              >
                <div className="w-14 h-14 rounded-xl bg-checkerboard border border-[#E4E1D8] p-1 flex items-center justify-center shrink-0">
                  {sampleThumbs.gem && (
                    <img
                      src={sampleThumbs.gem}
                      alt="Crystal Gem"
                      className="w-full h-full object-contain rounded"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-zinc-900 group-hover:text-blue-700 transition-colors truncate">
                    Crystal Gem (16×16)
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5">
                    Fits 1:1 on 21×30 paper
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-zinc-900 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() =>
                  void handleLoadImageUrl(sampleThumbs.penguin, 'Graph Paper Penguin')
                }
                className="paper-surface rounded-2xl p-3 flex items-center gap-3 text-left hover:border-zinc-400 hover:-translate-y-0.5 transition-all group"
              >
                <div className="w-14 h-14 rounded-xl bg-checkerboard border border-[#E4E1D8] p-1 flex items-center justify-center shrink-0">
                  {sampleThumbs.penguin && (
                    <img
                      src={sampleThumbs.penguin}
                      alt="Graph Paper Penguin"
                      className="w-full h-full object-contain rounded"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-zinc-900 group-hover:text-blue-700 transition-colors truncate">
                    Graph Penguin (24×29)
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5">
                    Scaled fit on 21×30 sheet
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-zinc-900 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() =>
                  void handleLoadImageUrl(sampleThumbs.heart, 'Pixel Heart')
                }
                className="paper-surface rounded-2xl p-3 flex items-center gap-3 text-left hover:border-zinc-400 hover:-translate-y-0.5 transition-all group"
              >
                <div className="w-14 h-14 rounded-xl bg-checkerboard border border-[#E4E1D8] p-1 flex items-center justify-center shrink-0">
                  {sampleThumbs.heart && (
                    <img
                      src={sampleThumbs.heart}
                      alt="Pixel Heart"
                      className="w-full h-full object-contain rounded"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-zinc-900 group-hover:text-blue-700 transition-colors truncate">
                    Pixel Heart (16×16)
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5">
                    Starter 2-colour motif
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-zinc-900 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Editorial Top Strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-bold tracking-tight text-zinc-900">
                Upload Drawing & Verify Paper Fit
              </h1>
              <p className="text-xs text-stone-600">
                Inspect how your artwork maps onto your physical squares before starting the guide.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDCD2] bg-white hover:bg-stone-50 px-3 py-2 text-xs font-semibold text-zinc-800 shadow-2xs"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Change Image
              </button>
              <button
                type="button"
                onClick={() => void handlePasteButton()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDCD2] bg-white hover:bg-stone-50 px-3 py-2 text-xs font-semibold text-zinc-800 shadow-2xs"
              >
                <Clipboard className="w-3.5 h-3.5" /> Paste
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Visual Drafting Stage */}
            <div className="lg:col-span-7 paper-surface rounded-2xl overflow-hidden">
              <div className="border-b border-[#E4E1D8] bg-[#FAF9F6] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg bg-[#ECE9E1] p-0.5 border border-[#E2DFD6]">
                  <button
                    type="button"
                    onClick={() => setStageView('split')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      stageView === 'split'
                        ? 'bg-white text-zinc-900 shadow-2xs'
                        : 'text-stone-600 hover:text-zinc-900'
                    }`}
                  >
                    Side-by-Side
                  </button>
                  <button
                    type="button"
                    onClick={() => setStageView('paper')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      stageView === 'paper'
                        ? 'bg-white text-zinc-900 shadow-2xs'
                        : 'text-stone-600 hover:text-zinc-900'
                    }`}
                  >
                    Zoom Paper ({paperCols}×{paperRows})
                  </button>
                </div>

                {verification && (
                  <div className="flex items-center gap-2 font-mono-coord text-[11px]">
                    <span className="text-stone-500">
                      Native {verification.nativeCols}×{verification.nativeRows}
                    </span>
                    <span className="text-stone-300">→</span>
                    <span className="font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5">
                      {verification.fittedCols}×{verification.fittedRows} on {paperCols}×{paperRows}
                    </span>
                  </div>
                )}
              </div>

              <div className="p-5 sm:p-6 bg-drafting-desk min-h-[400px] flex flex-col sm:flex-row items-center justify-center gap-5">
                {stageView === 'split' && (
                  <>
                    <div className="flex flex-col items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                        Uploaded Drawing
                      </span>
                      <div className="bg-checkerboard rounded-xl border border-[#DFDCD2] p-2.5 shadow-sm">
                        <canvas
                          ref={sourceCanvasRef}
                          onClick={handleSourceClick}
                          className={`max-w-full rounded ${
                            pickingBgKey ? 'cursor-crosshair ring-2 ring-blue-600' : ''
                          }`}
                        />
                      </div>
                    </div>

                    <div className="hidden sm:flex flex-col items-center text-stone-400">
                      <ArrowRight className="w-5 h-5" />
                    </div>
                  </>
                )}

                <div className="flex flex-col items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    Your {paperCols}×{paperRows} Paper Sheet
                  </span>
                  <div className="relative rounded-xl border border-[#DFDCD2] bg-white p-2 shadow-md">
                    <canvas
                      ref={paperPreviewCanvasRef}
                      onMouseMove={handlePaperPreviewHover}
                      onMouseLeave={() => setHoverPaperCell(null)}
                      className="max-w-full rounded cursor-crosshair"
                    />
                  </div>
                  <div className="h-5 flex items-center justify-center">
                    {hoverPaperCell ? (
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-[#DFDCD2] bg-white px-2.5 py-0.5 text-[10px] font-mono-coord font-semibold text-zinc-800 shadow-2xs">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/15"
                          style={{ backgroundColor: hoverPaperCell.hex ?? '#FFFFFF' }}
                        />
                        ({hoverPaperCell.col}, {hoverPaperCell.row}) ·{' '}
                        {hoverPaperCell.hex ?? 'Blank'}
                      </div>
                    ) : (
                      <span className="font-mono-coord text-[10px] text-stone-500">
                        Hover paper preview to inspect coordinates
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Precision Verification Dock */}
            <div className="lg:col-span-5 space-y-4">
              {/* Step 2: Paper Dimensions */}
              <div className="paper-surface rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-800">
                    <Grid3x3 className="w-4 h-4 text-blue-600" />
                    Your Paper Dimensions
                  </div>
                  <span className="font-mono-coord text-[11px] text-stone-500">
                    {paperCols * paperRows} squares
                  </span>
                </div>

                <label className="block">
                  <span className="text-[11px] font-semibold text-stone-600">Guide Title</span>
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F6] focus:bg-white px-3 py-2 text-xs font-semibold text-zinc-900 focus:outline-none focus:border-blue-500"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] font-semibold text-stone-600">
                      Paper Columns (Width)
                    </span>
                    <div className="mt-1 flex items-center rounded-xl border border-[#DFDCD2] bg-[#FAF9F6] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setPaperCols((c) => Math.max(1, c - 1))}
                        className="px-2.5 py-2 text-stone-600 hover:bg-[#ECE9E1]"
                        aria-label="Decrease columns"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={paperCols}
                        aria-label="Paper Columns (Width)"
                        onChange={(e) =>
                          setPaperCols(Math.max(1, Math.min(200, Number(e.target.value) || 1)))
                        }
                        className="w-full bg-transparent text-center font-mono-coord text-sm font-bold text-zinc-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setPaperCols((c) => Math.min(200, c + 1))}
                        className="px-2.5 py-2 text-stone-600 hover:bg-[#ECE9E1]"
                        aria-label="Increase columns"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-semibold text-stone-600">
                      Paper Rows (Height)
                    </span>
                    <div className="mt-1 flex items-center rounded-xl border border-[#DFDCD2] bg-[#FAF9F6] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setPaperRows((r) => Math.max(1, r - 1))}
                        className="px-2.5 py-2 text-stone-600 hover:bg-[#ECE9E1]"
                        aria-label="Decrease rows"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={paperRows}
                        aria-label="Paper Rows (Height)"
                        onChange={(e) =>
                          setPaperRows(Math.max(1, Math.min(200, Number(e.target.value) || 1)))
                        }
                        className="w-full bg-transparent text-center font-mono-coord text-sm font-bold text-zinc-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setPaperRows((r) => Math.min(200, r + 1))}
                        className="px-2.5 py-2 text-stone-600 hover:bg-[#ECE9E1]"
                        aria-label="Increase rows"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { c: 21, r: 30, label: '21 × 30 (1cm Paper)' },
                    { c: 30, r: 30, label: '30 × 30' },
                    { c: 40, r: 40, label: '40 × 40' },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setPaperCols(preset.c);
                        setPaperRows(preset.r);
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                        paperCols === preset.c && paperRows === preset.r
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-[#DFDCD2] bg-[#FAF9F6] hover:bg-[#ECE9E1] text-zinc-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                  {verification &&
                    (verification.nativeCols !== paperCols ||
                      verification.nativeRows !== paperRows) && (
                      <button
                        type="button"
                        onClick={() => {
                          setPaperCols(verification.nativeCols);
                          setPaperRows(verification.nativeRows);
                        }}
                        className="rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 text-[11px] font-semibold text-blue-700"
                      >
                        Match Native ({verification.nativeCols}×{verification.nativeRows})
                      </button>
                    )}
                </div>

                <label className="block pt-1">
                  <div className="flex justify-between text-[11px] font-semibold text-stone-600">
                    <span>Max Colours</span>
                    <span className="font-mono-coord text-zinc-900">{maxColors}</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={24}
                    value={maxColors}
                    onChange={(e) => setMaxColors(Number(e.target.value))}
                    className="w-full accent-zinc-900 mt-1"
                  />
                </label>

                <div className="border-t border-[#E4E1D8] pt-3">
                  <button
                    type="button"
                    onClick={() => setCleanupOpen((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-semibold text-stone-600 hover:text-zinc-900"
                  >
                    <span>Optional Photo Clean-up (Rotate / Remove BG)</span>
                    {cleanupOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                  {cleanupOpen && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setAdjustments((a) => ({
                            ...a,
                            rotation: ((a.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DFDCD2] bg-[#FAF9F6] px-2.5 py-1 text-xs font-medium"
                      >
                        <RotateCw className="w-3.5 h-3.5" /> Rotate 90°
                      </button>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-zinc-700">
                        <input
                          type="checkbox"
                          checked={adjustments.bgRemovalEnabled}
                          onChange={(e) =>
                            setAdjustments((a) => ({
                              ...a,
                              bgRemovalEnabled: e.target.checked,
                            }))
                          }
                          className="rounded border-stone-300 accent-zinc-900"
                        />
                        Remove paper background
                      </label>
                      {adjustments.bgRemovalEnabled && (
                        <button
                          type="button"
                          onClick={() => setPickingBgKey((v) => !v)}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-semibold inline-flex items-center gap-1 ${
                            pickingBgKey
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'border-[#DFDCD2] bg-white'
                          }`}
                        >
                          <Pipette className="w-3 h-3" /> Pick BG
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Step 3: Drawability Verification Result */}
              {verification && (
                <div
                  className={`rounded-2xl border p-5 space-y-3.5 shadow-sm ${
                    verification.status === 'fits_exact'
                      ? 'border-emerald-300 bg-emerald-50/80'
                      : verification.status === 'fits_scaled'
                        ? 'border-amber-300 bg-amber-50/80'
                        : 'border-red-300 bg-red-50/85'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {verification.status === 'fits_exact' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    ) : verification.status === 'fits_scaled' ? (
                      <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <div className="inline-block font-mono-coord text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/80 text-zinc-700">
                        {verification.status === 'fits_exact'
                          ? 'FIT VERIFIED · 1:1'
                          : verification.status === 'fits_scaled'
                            ? 'SCALED TO FIT'
                            : 'SHEET TOO SMALL'}
                      </div>
                      <h2 className="text-sm font-bold text-zinc-900 leading-snug">
                        {verification.headline}
                      </h2>
                      <p className="text-xs text-stone-700 leading-relaxed">
                        {verification.explanation}
                      </p>
                    </div>
                  </div>

                  {/* Fidelity Progress Gauge */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-semibold text-stone-700">
                      <span>Detail Accuracy</span>
                      <span className="font-mono-coord">{verification.fidelityPercent}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/80 overflow-hidden border border-black/5">
                      <div
                        className={`h-full rounded-full transition-all ${
                          verification.status === 'fits_exact'
                            ? 'bg-emerald-600'
                            : verification.status === 'fits_scaled'
                              ? 'bg-amber-600'
                              : 'bg-red-600'
                        }`}
                        style={{ width: `${verification.fidelityPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-white/90 border border-black/5 py-1.5">
                      <div className="text-[10px] font-medium text-stone-500">Native</div>
                      <div className="font-mono-coord text-xs font-bold text-zinc-900">
                        {verification.nativeCols}×{verification.nativeRows}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/90 border border-black/5 py-1.5">
                      <div className="text-[10px] font-medium text-stone-500">Detail Kept</div>
                      <div className="font-mono-coord text-xs font-bold text-zinc-900">
                        {verification.fidelityPercent}%
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/90 border border-black/5 py-1.5">
                      <div className="text-[10px] font-medium text-stone-500">Colours</div>
                      <div className="font-mono-coord text-xs font-bold text-zinc-900">
                        {verification.retainedColors}/{verification.nativeColors}
                      </div>
                    </div>
                  </div>

                  {!verification.canDraw ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPaperCols(verification.minRecommendedCols);
                        setPaperRows(verification.minRecommendedRows);
                      }}
                      className="w-full rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white py-2.5 text-xs font-semibold shadow-sm transition-colors"
                    >
                      Use Minimum Drawable Size ({verification.minRecommendedCols} ×{' '}
                      {verification.minRecommendedRows})
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleOpenGuide()}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white py-2.5 text-xs font-semibold shadow-sm transition-colors"
                    >
                      Open Paper Drawing Guide <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
