import { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Printer,
  Table2,
  FileJson,
  Download,
  Layers,
  Check,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import type {
  ExportOptions,
  PaperOrientation,
  PaperSize,
} from '../types/project';
import {
  downloadTextFile,
  exportProjectAsImage,
  exportProjectAsPdf,
  generateProjectCsv,
  generateProjectJson,
  renderExportCanvas,
} from '../engine/exportEngine';
import { renderPatternThumbnail } from '../engine/patternLibrary';

export function ExportView() {
  const projects = useStudioStore((s) => s.projects);
  const currentProject = useStudioStore((s) => s.currentProject);
  const openProject = useStudioStore((s) => s.openProject);
  const setNav = useStudioStore((s) => s.setNav);
  const pushToast = useStudioStore((s) => s.pushToast);

  const [selectedId, setSelectedId] = useState<string | null>(
    currentProject?.id ?? projects[0]?.id ?? null,
  );
  const project =
    projects.find((p) => p.id === selectedId) ?? currentProject ?? projects[0] ?? null;

  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const [options, setOptions] = useState<ExportOptions>({
    format: 'pdf',
    paperSize: 'a4',
    orientation: 'portrait',
    customWidthMm: 210,
    customHeightMm: 297,
    splitPages: false,
    cellsPerPageCols: 25,
    cellsPerPageRows: 35,
    includeOriginal: true,
    includeRulers: true,
    includeLegend: true,
    includeCoordinates: false,
    includeProgress: false,
    includeGridLines: true,
    scaleFactor: 1,
  });

  useEffect(() => {
    if (!project || !previewRef.current) return;
    try {
      const rendered = renderExportCanvas(project, { ...options, scaleFactor: 1 });
      const target = previewRef.current;
      target.width = rendered.width;
      target.height = rendered.height;
      const ctx = target.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(rendered, 0, 0);
      }
    } catch {
      // Ignore canvas transient failure
    }
  }, [project, options]);

  if (!project) {
    return (
      <div className="p-8 max-w-xl mx-auto">
        <div className="paper-surface rounded-3xl p-8 text-center space-y-3">
          <Printer className="w-8 h-8 text-stone-400 mx-auto" />
          <h2 className="text-base font-bold text-zinc-900">No Saved Guides Yet</h2>
          <p className="text-xs text-stone-500">
            Upload a drawing and verify your paper size first to print or export sheets.
          </p>
          <button
            type="button"
            onClick={() => setNav('create')}
            className="rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white px-4 py-2 text-xs font-semibold"
          >
            Upload & Verify Drawing
          </button>
        </div>
      </div>
    );
  }

  const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'pixelgrid';

  const handleSelectProject = (id: string) => {
    setSelectedId(id);
    openProject(id, false);
  };

  const handlePrimaryExport = () => {
    try {
      if (options.format === 'pdf') {
        exportProjectAsPdf(project, options);
        pushToast({ type: 'success', title: `Exported "${project.name}" PDF` });
      } else if (options.format === 'png' || options.format === 'jpg') {
        exportProjectAsImage(project, options);
        pushToast({
          type: 'success',
          title: `Exported "${project.name}" ${options.format.toUpperCase()}`,
        });
      } else if (options.format === 'csv') {
        downloadTextFile(
          generateProjectCsv(project),
          `${slug}-coordinates.csv`,
          'text/csv;charset=utf-8',
        );
        pushToast({ type: 'success', title: 'CSV coordinate sheet exported' });
      } else {
        downloadTextFile(
          generateProjectJson(project),
          `${slug}.pixelgrid.json`,
          'application/json',
        );
        pushToast({ type: 'success', title: 'JSON project file exported' });
      }
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Export failed',
        detail: err instanceof Error ? err.message : 'Unable to generate file.',
      });
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">
            Print & Export Sheet
          </h1>
          <p className="text-xs text-stone-600 mt-0.5">
            Choose any saved drawing guide below and export a sharp PDF, PNG, CSV, or print sheet.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDCD2] bg-white hover:bg-stone-50 px-3.5 py-2 text-xs font-semibold text-zinc-800 shadow-2xs"
          >
            <Printer className="w-3.5 h-3.5" /> Print Grid Sheet
          </button>
          <button
            type="button"
            onClick={handlePrimaryExport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white px-4 py-2 text-xs font-semibold shadow-sm"
          >
            <Download className="w-3.5 h-3.5" /> Download {options.format.toUpperCase()}
          </button>
        </div>
      </div>

      {/* Interactive Saved Pattern Switcher Strip */}
      {projects.length > 0 && (
        <div className="no-print paper-surface rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <Layers className="w-4 h-4 text-blue-600" />
            <span className="text-xs font-bold text-zinc-900">
              Pattern to Print / Export:
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 flex-1">
            {projects.map((p) => {
              const active = p.id === project.id;
              const thumb =
                p.thumbnailDataUrl ||
                renderPatternThumbnail(p.cells, p.cols, p.rows, 64);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProject(p.id)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left shrink-0 transition-all ${
                    active
                      ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs'
                      : 'border-[#E4E1D8] bg-[#FAF9F6] hover:bg-[#EFECE6] text-zinc-800'
                  }`}
                >
                  <span className="w-6 h-6 rounded-md bg-white border border-black/10 p-0.5 flex items-center justify-center shrink-0">
                    {thumb && (
                      <img src={thumb} alt={p.name} className="w-full h-full object-contain" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-semibold truncate max-w-[130px]">
                      {p.name}
                    </span>
                    <span
                      className={`block font-mono-coord text-[10px] ${
                        active ? 'text-stone-300' : 'text-stone-500'
                      }`}
                    >
                      {p.cols}×{p.rows}
                    </span>
                  </span>
                  {active && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Configuration Panel */}
        <div className="no-print lg:col-span-4 paper-surface rounded-2xl p-5 space-y-5">
          <div className="space-y-2">
            <span className="text-xs font-bold text-zinc-900">Export Format</span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['pdf', 'PDF Sheet', FileText],
                  ['png', 'PNG Image', ImageIcon],
                  ['jpg', 'JPG Image', ImageIcon],
                  ['csv', 'CSV Coords', Table2],
                  ['json', 'JSON Project', FileJson],
                ] as const
              ).map(([fmt, label, Icon]) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setOptions((o) => ({ ...o, format: fmt }))}
                  className={`rounded-xl border p-2.5 text-left flex items-center gap-2 transition-all ${
                    options.format === fmt
                      ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs'
                      : 'border-[#E4E1D8] bg-[#FAF9F6] hover:bg-[#EFECE6] text-zinc-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-semibold">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {options.format === 'pdf' && (
            <div className="space-y-3 pt-3 border-t border-[#E4E1D8]">
              <span className="text-xs font-bold text-zinc-900">PDF Page Layout</span>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] font-medium text-stone-600">Paper Size</span>
                  <select
                    value={options.paperSize}
                    onChange={(e) =>
                      setOptions((o) => ({ ...o, paperSize: e.target.value as PaperSize }))
                    }
                    className="mt-1 w-full rounded-lg border border-[#DFDCD2] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-medium"
                  >
                    <option value="a4">A4 (210 × 297 mm)</option>
                    <option value="a3">A3 (297 × 420 mm)</option>
                    <option value="letter">Letter (8.5 × 11 in)</option>
                    <option value="custom">Custom (mm)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] font-medium text-stone-600">Orientation</span>
                  <select
                    value={options.orientation}
                    onChange={(e) =>
                      setOptions((o) => ({
                        ...o,
                        orientation: e.target.value as PaperOrientation,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-[#DFDCD2] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-medium"
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </label>
              </div>

              {options.paperSize === 'custom' && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] text-stone-600">Width (mm)</span>
                    <input
                      type="number"
                      min={80}
                      max={1000}
                      value={options.customWidthMm}
                      onChange={(e) =>
                        setOptions((o) => ({
                          ...o,
                          customWidthMm: Math.max(80, Number(e.target.value) || 210),
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-[#DFDCD2] px-2.5 py-1 font-mono-coord text-xs"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-stone-600">Height (mm)</span>
                    <input
                      type="number"
                      min={80}
                      max={1000}
                      value={options.customHeightMm}
                      onChange={(e) =>
                        setOptions((o) => ({
                          ...o,
                          customHeightMm: Math.max(80, Number(e.target.value) || 297),
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-[#DFDCD2] px-2.5 py-1 font-mono-coord text-xs"
                    />
                  </label>
                </div>
              )}

              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-zinc-700 pt-1">
                <input
                  type="checkbox"
                  checked={options.splitPages}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, splitPages: e.target.checked }))
                  }
                  className="rounded border-stone-300 accent-zinc-900"
                />
                Split large pattern across multiple pages
              </label>

              {options.splitPages && (
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#FAF9F6] border border-[#E4E1D8] p-2.5">
                  <label className="block">
                    <span className="text-[11px] text-stone-600">Cols / page</span>
                    <input
                      type="number"
                      min={5}
                      max={80}
                      value={options.cellsPerPageCols}
                      onChange={(e) =>
                        setOptions((o) => ({
                          ...o,
                          cellsPerPageCols: Math.max(5, Number(e.target.value) || 25),
                        }))
                      }
                      className="mt-1 w-full rounded border border-[#DFDCD2] bg-white px-2 py-1 font-mono-coord text-xs"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-stone-600">Rows / page</span>
                    <input
                      type="number"
                      min={5}
                      max={80}
                      value={options.cellsPerPageRows}
                      onChange={(e) =>
                        setOptions((o) => ({
                          ...o,
                          cellsPerPageRows: Math.max(5, Number(e.target.value) || 35),
                        }))
                      }
                      className="mt-1 w-full rounded border border-[#DFDCD2] bg-white px-2 py-1 font-mono-coord text-xs"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {(options.format === 'png' || options.format === 'jpg') && (
            <div className="pt-3 border-t border-[#E4E1D8] space-y-2">
              <div className="flex justify-between text-xs text-zinc-700">
                <span className="font-bold">Resolution Scale</span>
                <span className="font-mono-coord font-semibold">{options.scaleFactor}x</span>
              </div>
              <input
                type="range"
                min={1}
                max={3}
                step={0.5}
                value={options.scaleFactor}
                onChange={(e) =>
                  setOptions((o) => ({ ...o, scaleFactor: Number(e.target.value) }))
                }
                className="w-full accent-zinc-900"
              />
            </div>
          )}

          <div className="pt-3 border-t border-[#E4E1D8] space-y-2">
            <span className="text-xs font-bold text-zinc-900">Include in Output</span>
            {(
              [
                ['includeRulers', 'Numbered Top & Left Rulers'],
                ['includeLegend', 'Colour Legend & Symbols'],
                ['includeGridLines', 'Crisp Grid & 5-cell Major Lines'],
                ['includeOriginal', 'Original Uploaded Artwork (PDF)'],
                ['includeCoordinates', 'Coordinate Labels Inside Cells'],
                ['includeProgress', 'Progress Completion Checkmarks'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-2 cursor-pointer text-xs text-zinc-700"
              >
                <input
                  type="checkbox"
                  checked={options[key]}
                  onChange={(e) => setOptions((o) => ({ ...o, [key]: e.target.checked }))}
                  className="rounded border-stone-300 accent-zinc-900"
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        {/* Live Sheet Preview */}
        <div className="lg:col-span-8 paper-surface rounded-2xl p-5 flex flex-col items-center">
          <div className="no-print w-full flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-zinc-900">
                Live Printable Proof
              </span>
              <span className="font-mono-coord text-[10px] font-semibold rounded bg-[#F3F1EC] px-2 py-0.5 text-stone-600">
                {project.name}
              </span>
            </div>
            <span className="font-mono-coord text-[11px] font-semibold text-stone-500">
              {project.cols}×{project.rows} ·{' '}
              {options.format === 'pdf'
                ? `${options.paperSize.toUpperCase()} ${options.orientation}`
                : options.format.toUpperCase()}
            </span>
          </div>
          <div className="w-full overflow-auto rounded-xl border border-[#E4E1D8] bg-drafting-desk p-5 flex justify-center">
            <canvas
              ref={previewRef}
              className="max-w-full h-auto bg-white shadow-lg rounded border border-[#DFDCD2]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
