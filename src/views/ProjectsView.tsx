import { useRef, useState } from 'react';
import {
  Search,
  Upload,
  Trash2,
  Download,
  FolderOpen,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  PATTERN_LIBRARY,
  createProjectFromTemplate,
  renderPatternThumbnail,
} from '../engine/patternLibrary';
import { computeProgressSummary } from '../engine/gridTransforms';
import { downloadTextFile, generateProjectJson } from '../engine/exportEngine';

export function ProjectsView() {
  const projects = useStudioStore((s) => s.projects);
  const openProject = useStudioStore((s) => s.openProject);
  const loadCreatedProject = useStudioStore((s) => s.loadCreatedProject);
  const deleteProjectById = useStudioStore((s) => s.deleteProjectById);
  const importProjectJson = useStudioStore((s) => s.importProjectJson);
  const setNav = useStudioStore((s) => s.setNav);
  const pushToast = useStudioStore((s) => s.pushToast);

  const [query, setQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = projects.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      await importProjectJson(text);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Import failed',
        detail: err instanceof Error ? err.message : 'Invalid project JSON file.',
      });
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">
            Saved Drawing Guides
          </h1>
          <p className="text-xs text-stone-600 mt-0.5">
            Resume your saved paper guides or open a starter motif on your sheet
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportJson(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDCD2] bg-white hover:bg-stone-50 px-3.5 py-2 text-xs font-semibold text-zinc-800 shadow-2xs"
          >
            <Upload className="w-3.5 h-3.5" /> Import JSON
          </button>
          <button
            type="button"
            onClick={() => setNav('create')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 px-4 py-2 text-xs font-semibold text-white shadow-sm"
          >
            Upload New Image
          </button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search saved guides..."
          className="w-full rounded-xl border border-[#DFDCD2] bg-white pl-10 pr-3 py-2 text-xs font-medium text-zinc-900 focus:outline-none focus:border-blue-500 shadow-2xs"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="paper-surface rounded-2xl p-10 text-center">
          <p className="text-sm font-bold text-zinc-900">
            {projects.length === 0 ? 'No saved drawing guides yet' : 'No matching guides found'}
          </p>
          <p className="text-xs text-stone-500 mt-1">
            Upload an image on Upload & Verify or open one of the starter motifs below.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((proj) => {
            const thumb =
              proj.thumbnailDataUrl ||
              renderPatternThumbnail(proj.cells, proj.cols, proj.rows, 160);
            const prog = computeProgressSummary(
              proj.progress,
              proj.cells,
              proj.cols,
              proj.rows,
            );
            return (
              <div
                key={proj.id}
                className="paper-surface rounded-2xl overflow-hidden flex flex-col hover:border-stone-400 transition-all"
              >
                <button
                  type="button"
                  onClick={() => openProject(proj.id)}
                  className="h-40 bg-checkerboard border-b border-[#E4E1D8] flex items-center justify-center p-4 group"
                >
                  {thumb && (
                    <img
                      src={thumb}
                      alt={proj.name}
                      className="max-h-full max-w-full object-contain group-hover:scale-[1.03] transition-transform"
                    />
                  )}
                </button>
                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between bg-white">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-zinc-900 truncate">
                        {proj.name}
                      </h3>
                      <span className="font-mono-coord text-[11px] font-semibold rounded-md bg-[#F3F1EC] px-1.5 py-0.5 text-zinc-700 shrink-0">
                        {proj.cols}×{proj.rows}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-1">
                      {proj.palette.length} colours · {prog.percent}% drawn
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-[#EFECE6]">
                    <button
                      type="button"
                      onClick={() => openProject(proj.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white px-3 py-1.5 text-xs font-semibold"
                    >
                      <FolderOpen className="w-3.5 h-3.5" /> Open Guide
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            generateProjectJson(proj),
                            `${proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pixelgrid.json`,
                            'application/json',
                          )
                        }
                        className="rounded-lg p-1.5 text-stone-500 hover:bg-[#F3F1EC] hover:text-zinc-900"
                        title="Backup JSON"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${proj.name}"?`)) {
                            void deleteProjectById(proj.id);
                          }
                        }}
                        className="rounded-lg p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-700"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Starter Sample Guides */}
      <section className="space-y-3 pt-4 border-t border-[#DFDCD2]">
        <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
          Starter Sample Motifs
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {PATTERN_LIBRARY.map((tpl) => {
            const thumb = renderPatternThumbnail(tpl.cells, tpl.cols, tpl.rows, 160);
            return (
              <div
                key={tpl.id}
                className="paper-surface rounded-2xl p-3.5 flex items-center gap-3.5 hover:border-stone-400 transition-all"
              >
                <div className="w-16 h-16 rounded-xl bg-checkerboard border border-[#E4E1D8] p-1.5 flex items-center justify-center shrink-0">
                  {thumb && (
                    <img src={thumb} alt={tpl.title} className="w-full h-full object-contain" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-600">
                    <Sparkles className="w-3 h-3" /> {tpl.category}
                  </div>
                  <h3 className="text-xs font-bold text-zinc-900 truncate mt-0.5">
                    {tpl.title}
                  </h3>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="font-mono-coord text-[11px] text-stone-500">
                      {tpl.cols}×{tpl.rows}
                    </span>
                    <button
                      type="button"
                      onClick={() => void loadCreatedProject(createProjectFromTemplate(tpl))}
                      className="inline-flex items-center gap-0.5 text-xs font-semibold text-zinc-900 hover:text-blue-700"
                    >
                      Open Guide <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
