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

function createSampleSpriteDataUrl(variant: 'gem' | 'penguin_demo'): string {
  const size = 256;
  const gridN = 16;
  const cell = size / gridN;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, size, size);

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

  const rows = variant === 'gem' ? gemRows : heartRows;
  const map: Record<string, string> = {
    K: '#0F172A',
    C: '#38BDF8',
    W: '#FFFFFF',
    B: '#4F46E5',
    D: '#1E3A8A',
    R: '#EF4444',
  };

  for (let r = 0; r < gridN; r++) {
    const line = rows[r] ?? '';
    for (let c = 0; c < gridN; c++) {
      const ch = line[c] ?? '.';
      const hex = map[ch];
      if (!hex) continue;
      ctx.fillStyle = hex;
      ctx.fillRect(c * cell, r * cell, cell, cell);
    }
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= gridN; i++) {
    ctx.beginPath();
    ctx.moveTo(i * cell, 0);
    ctx.lineTo(i * cell, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * cell);
    ctx.lineTo(size, i * cell);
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

  // User's physical paper dimensions (default 21 x 30 matching 21cm x 30cm sheet)
  const [paperCols, setPaperCols] = useState(21);
  const [paperRows, setPaperRows] = useState(30);
  const [maxColors, setMaxColors] = useState(12);

  const [adjustments, setAdjustments] = useState<ImageAdjustments>(
    createDefaultImageAdjustments(),
  );
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [pickingBgKey, setPickingBgKey] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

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
        // ignore transient error
      }
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [originalUrl, adjustments]);

  // Live Verification: Can this drawing be drawn on (paperCols x paperRows)?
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

  // Render Source Image Canvas
  useEffect(() => {
    const canvas = sourceCanvasRef.current;
    if (!canvas || !adjustedUrl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      const maxW = 320;
      const maxH = 300;
      const scale = Math.min(maxW / img.width, maxH / img.height);
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = adjustedUrl;
  }, [adjustedUrl]);

  // Render Verified Paper Preview Canvas (showing exact 1..paperCols x 1..paperRows placement)
  useEffect(() => {
    const canvas = paperPreviewCanvasRef.current;
    if (!canvas || !verification) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { cols, rows, cells } = verification.paperResult;
    const ruler = 20;
    const maxGridW = 300;
    const maxGridH = 320;
    const cellPx = Math.max(3, Math.floor(Math.min(maxGridW / cols, maxGridH / rows)));
    const gridW = cols * cellPx;
    const gridH = rows * cellPx;

    canvas.width = ruler + gridW;
    canvas.height = ruler + gridH;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Mini top & left rulers
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(ruler, 0, gridW, ruler);
    ctx.fillRect(0, ruler, ruler, gridH);
    ctx.fillStyle = '#475569';
    ctx.font = '9px "JetBrains Mono", monospace';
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

    // Crisp grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 0.6;
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath();
      ctx.moveTo(ruler + c * cellPx, ruler);
      ctx.lineTo(ruler + c * cellPx, ruler + gridH);
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      ctx.moveTo(ruler, ruler + r * cellPx);
      ctx.lineTo(ruler + gridW, ruler + r * cellPx);
      ctx.stroke();
    }
  }, [verification]);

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

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Upload Drawing & Verify Paper Fit
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload your image, enter your physical paper columns and rows (e.g. 21 × 30), and
            verify whether it can be drawn cleanly before following the guide.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          >
            <Upload className="w-3.5 h-3.5" /> Browse Image
          </button>
          <button
            type="button"
            onClick={() => void handlePasteButton()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          >
            <Clipboard className="w-3.5 h-3.5" /> Paste
          </button>
        </div>
      </div>

      {!originalUrl ? (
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
          className={`rounded-2xl border-2 border-dashed p-10 text-center bg-white transition-colors ${
            isDraggingFile
              ? 'border-indigo-500 bg-indigo-50/40'
              : 'border-slate-300 hover:border-indigo-300'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
            <ImageIcon className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            Step 1: Drop or choose the drawing you want to draw on paper
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Supports PNG, JPG, JPEG, and WEBP (pixel art, graph-paper drawings, cross-stitch, or
            illustrations). You can also paste with Cmd/Ctrl+V.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-xs font-semibold shadow-xs"
            >
              Choose Image File
            </button>
            <button
              type="button"
              onClick={() =>
                void handleLoadImageUrl(createSampleSpriteDataUrl('gem'), 'Crystal Gem')
              }
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2.5 text-xs font-medium"
            >
              Try Sample Crystal Gem (16×16)
            </button>
            <button
              type="button"
              onClick={() =>
                void handleLoadImageUrl(createSampleSpriteDataUrl('penguin_demo'), 'Pixel Heart')
              }
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2.5 text-xs font-medium"
            >
              Try Sample Heart (16×16)
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Uploaded Image vs Verified Paper Preview */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-100 px-4 py-2.5 bg-slate-50/70 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Uploaded Drawing</span>
                {verification && (
                  <span className="font-mono-coord text-[11px] text-slate-500">
                    Native: {verification.nativeCols}×{verification.nativeRows}
                  </span>
                )}
              </div>
              <div className="p-4 bg-checkerboard flex items-center justify-center min-h-[260px]">
                <canvas
                  ref={sourceCanvasRef}
                  onClick={handleSourceClick}
                  className={`max-w-full rounded border border-slate-200 ${
                    pickingBgKey ? 'cursor-crosshair ring-2 ring-indigo-500' : ''
                  }`}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-100 px-4 py-2.5 bg-slate-50/70 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Preview on Your {paperCols}×{paperRows} Paper
                </span>
                {verification && (
                  <span className="font-mono-coord text-[11px] text-indigo-700 font-medium">
                    {verification.fittedCols}×{verification.fittedRows} placed
                  </span>
                )}
              </div>
              <div className="p-4 bg-slate-50 flex items-center justify-center min-h-[260px]">
                <canvas
                  ref={paperPreviewCanvasRef}
                  className="max-w-full rounded border border-slate-200 shadow-2xs bg-white"
                />
              </div>
            </div>
          </div>

          {/* Right: Paper Size + Verification Result */}
          <div className="lg:col-span-5 space-y-4">
            {/* Step 2: Physical Paper Columns & Rows */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Grid3x3 className="w-4 h-4 text-indigo-600" />
                Step 2: Your Paper Size
              </div>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600">Guide Name</span>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600">
                    Paper Columns (Width)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={paperCols}
                    onChange={(e) =>
                      setPaperCols(Math.max(1, Math.min(200, Number(e.target.value) || 1)))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-coord text-sm font-semibold text-slate-900"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600">
                    Paper Rows (Height)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={paperRows}
                    onChange={(e) =>
                      setPaperRows(Math.max(1, Math.min(200, Number(e.target.value) || 1)))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-coord text-sm font-semibold text-slate-900"
                  />
                </label>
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
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      paperCols === preset.c && paperRows === preset.r
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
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
                      className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                    >
                      Match Native ({verification.nativeCols}×{verification.nativeRows})
                    </button>
                  )}
              </div>

              <label className="block pt-1">
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>Max Pencil / Marker Colours</span>
                  <span className="font-mono-coord font-medium">{maxColors}</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={24}
                  value={maxColors}
                  onChange={(e) => setMaxColors(Number(e.target.value))}
                  className="w-full accent-indigo-600 mt-1"
                />
              </label>

              {/* Optional minimal image clean-up */}
              <div className="border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setCleanupOpen((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  <span>Optional Photo Clean-up (Rotate / Remove Background)</span>
                  {cleanupOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                {cleanupOpen && (
                  <div className="mt-3 space-y-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setAdjustments((a) => ({
                            ...a,
                            rotation: ((a.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                      >
                        <RotateCw className="w-3.5 h-3.5" /> Rotate 90°
                      </button>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={adjustments.bgRemovalEnabled}
                          onChange={(e) =>
                            setAdjustments((a) => ({ ...a, bgRemovalEnabled: e.target.checked }))
                          }
                          className="rounded border-slate-300 text-indigo-600"
                        />
                        Remove paper background
                      </label>
                      {adjustments.bgRemovalEnabled && (
                        <button
                          type="button"
                          onClick={() => setPickingBgKey((v) => !v)}
                          className={`rounded-lg border px-2 py-1 text-[11px] inline-flex items-center gap-1 ${
                            pickingBgKey
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'border-slate-200'
                          }`}
                        >
                          <Pipette className="w-3 h-3" /> Pick BG
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Step 3: Drawability Verification Card */}
            {verification && (
              <div
                className={`rounded-2xl border p-5 space-y-3 ${
                  verification.status === 'fits_exact'
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : verification.status === 'fits_scaled'
                      ? 'border-amber-200 bg-amber-50/60'
                      : 'border-red-200 bg-red-50/70'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {verification.status === 'fits_exact' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : verification.status === 'fits_scaled' ? (
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Step 3: Paper Verification Result
                    </div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      {verification.headline}
                    </h2>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {verification.explanation}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="rounded-lg bg-white/90 border border-slate-200/80 py-1.5">
                    <div className="text-[10px] text-slate-500">Native Size</div>
                    <div className="font-mono-coord text-xs font-semibold text-slate-900">
                      {verification.nativeCols}×{verification.nativeRows}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/90 border border-slate-200/80 py-1.5">
                    <div className="text-[10px] text-slate-500">Detail Kept</div>
                    <div className="font-mono-coord text-xs font-semibold text-slate-900">
                      {verification.fidelityPercent}%
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/90 border border-slate-200/80 py-1.5">
                    <div className="text-[10px] text-slate-500">Colours</div>
                    <div className="font-mono-coord text-xs font-semibold text-slate-900">
                      {verification.retainedColors}/{verification.nativeColors}
                    </div>
                  </div>
                </div>

                {!verification.canDraw ? (
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPaperCols(verification.minRecommendedCols);
                        setPaperRows(verification.minRecommendedRows);
                      }}
                      className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-2.5 text-xs font-semibold"
                    >
                      Use Minimum Drawable Size ({verification.minRecommendedCols} ×{' '}
                      {verification.minRecommendedRows})
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleOpenGuide()}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 text-xs font-semibold shadow-xs transition-colors"
                  >
                    Open Paper Drawing Guide <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
