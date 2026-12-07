import { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Printer,
  Table2,
  FileJson,
  Download,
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

export function ExportView() {
  const project = useStudioStore((s) => s.currentProject);
  const setNav = useStudioStore((s) => s.setNav);
  const pushToast = useStudioStore((s) => s.pushToast);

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
      <div className="p-8 max-w-xl mx-auto text-center space-y-3">
        <Printer className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900">No Pattern Selected for Export</h2>
        <p className="text-xs text-slate-500">
          Open a project or create a new pattern to export sharp PDFs, PNGs, CSVs, or print
          sheets.
        </p>
        <button
          type="button"
          onClick={() => setNav('create')}
          className="rounded-lg bg-indigo-600 text-white px-4 py-2 text-xs font-medium"
        >
          Upload & Verify Drawing
        </button>
      </div>
    );
  }

  const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'pixelgrid';

  const handlePrimaryExport = () => {
    try {
      if (options.format === 'pdf') {
        exportProjectAsPdf(project, options);
        pushToast({ type: 'success', title: 'PDF exported successfully' });
      } else if (options.format === 'png' || options.format === 'jpg') {
        exportProjectAsImage(project, options);
        pushToast({
          type: 'success',
          title: `${options.format.toUpperCase()} image exported`,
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
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Export & Print Studio</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {project.name} • {project.cols} × {project.rows} pattern
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700"
          >
            <Printer className="w-3.5 h-3.5" /> Print Grid Sheet
          </button>
          <button
            type="button"
            onClick={handlePrimaryExport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold shadow-xs"
          >
            <Download className="w-3.5 h-3.5" /> Download {options.format.toUpperCase()}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Configuration Panel */}
        <div className="no-print lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
          {/* Format Selector */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-800">Export Format</span>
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
                  className={`rounded-xl border p-2.5 text-left flex items-center gap-2 transition-colors ${
                    options.format === fmt
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-medium">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Paper & PDF Options */}
          {options.format === 'pdf' && (
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-800">PDF Page Layout</span>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] text-slate-600">Paper Size</span>
                  <select
                    value={options.paperSize}
                    onChange={(e) =>
                      setOptions((o) => ({ ...o, paperSize: e.target.value as PaperSize }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="a4">A4 (210 × 297 mm)</option>
                    <option value="a3">A3 (297 × 420 mm)</option>
                    <option value="letter">Letter (8.5 × 11 in)</option>
                    <option value="custom">Custom (mm)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] text-slate-600">Orientation</span>
                  <select
                    value={options.orientation}
                    onChange={(e) =>
                      setOptions((o) => ({
                        ...o,
                        orientation: e.target.value as PaperOrientation,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </label>
              </div>

              {options.paperSize === 'custom' && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] text-slate-600">Width (mm)</span>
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
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1 font-mono-coord text-xs"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-slate-600">Height (mm)</span>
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
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1 font-mono-coord text-xs"
                    />
                  </label>
                </div>
              )}

              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={options.splitPages}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, splitPages: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-indigo-600"
                />
                Split large pattern across multiple printable pages
              </label>

              {options.splitPages && (
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <label className="block">
                    <span className="text-[11px] text-slate-600">Cols / page</span>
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
                      className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono-coord text-xs"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-slate-600">Rows / page</span>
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
                      className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono-coord text-xs"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {(options.format === 'png' || options.format === 'jpg') && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex justify-between text-xs text-slate-700">
                <span className="font-semibold">Resolution Scale</span>
                <span className="font-mono-coord">{options.scaleFactor}x</span>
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
                className="w-full accent-indigo-600"
              />
            </div>
          )}

          {/* Included Elements */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <span className="text-xs font-semibold text-slate-800">Include in Output</span>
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
              <label key={key} className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={options[key]}
                  onChange={(e) => setOptions((o) => ({ ...o, [key]: e.target.checked }))}
                  className="rounded border-slate-300 text-indigo-600"
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        {/* Live Sheet Preview (Also serves as Printable Grid Sheet) */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 flex flex-col items-center">
          <div className="no-print w-full flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-700">
              Live Printable Sheet Preview
            </span>
            <span className="font-mono-coord text-[11px] text-slate-500">
              {project.cols}×{project.rows} • {project.sheetConfig.unit}
            </span>
          </div>
          <div className="w-full overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-4 flex justify-center">
            <canvas
              ref={previewRef}
              className="max-w-full h-auto bg-white shadow-xs rounded"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
