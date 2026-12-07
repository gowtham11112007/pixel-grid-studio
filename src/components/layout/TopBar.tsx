import { useState } from 'react';
import {
  Undo2,
  Redo2,
  HelpCircle,
  Check,
  Loader2,
  Grid2x2,
  Upload,
  Compass,
  FolderKanban,
  Printer,
} from 'lucide-react';
import type { NavSection } from '../../types/project';
import { useStudioStore } from '../../store/useStudioStore';

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof Upload }[] = [
  { id: 'create', label: 'Upload & Verify', icon: Upload },
  { id: 'editor', label: 'Drawing Guide', icon: Compass },
  { id: 'projects', label: 'Saved Guides', icon: FolderKanban },
  { id: 'export', label: 'Print & Export', icon: Printer },
];

export function TopBar() {
  const activeNav = useStudioStore((s) => s.activeNav);
  const setNav = useStudioStore((s) => s.setNav);
  const currentProject = useStudioStore((s) => s.currentProject);
  const saveStatus = useStudioStore((s) => s.saveStatus);
  const undoCount = useStudioStore((s) => s.undoStack.length);
  const redoCount = useStudioStore((s) => s.redoStack.length);

  const renameCurrentProject = useStudioStore((s) => s.renameCurrentProject);
  const saveNow = useStudioStore((s) => s.saveNow);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const setHelpModalOpen = useStudioStore((s) => s.setHelpModalOpen);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');

  const commitName = () => {
    if (nameDraft.trim() && currentProject) {
      renameCurrentProject(nameDraft.trim());
    }
    setEditingName(false);
  };

  return (
    <header className="no-print border-b border-[#E4E1D8] bg-[#FAF9F6]/95 backdrop-blur-md z-30 shrink-0">
      <div className="h-14 px-3 sm:px-5 flex items-center justify-between gap-3">
        {/* Left: Brand + Active Project Pill */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setNav('create')}
            className="flex items-center gap-2.5 text-left group shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-zinc-900 flex items-center justify-center shadow-xs group-hover:bg-zinc-800 transition-colors">
              <Grid2x2 className="w-4 h-4 text-white" />
            </div>
            <div className="hidden sm:block">
              <div className="text-[13px] font-bold tracking-tight text-zinc-900 leading-none">
                PixelGrid Studio
              </div>
              <div className="text-[10px] font-medium text-stone-500 mt-0.5 leading-none">
                Paper Drawing Studio
              </div>
            </div>
          </button>

          {currentProject && (
            <div className="hidden xl:flex items-center gap-1.5 pl-2 border-l border-[#E4E1D8]">
              {editingName ? (
                <input
                  type="text"
                  value={nameDraft}
                  autoFocus
                  onChange={(e) => setNameDraft(e.target.value)}
                  onBlur={commitName}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitName();
                    if (e.key === 'Escape') setEditingName(false);
                  }}
                  className="text-xs font-semibold text-zinc-900 bg-white border border-blue-500 rounded-md px-2 py-1 focus:outline-none w-44"
                  aria-label="Guide name"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(currentProject.name);
                    setEditingName(true);
                  }}
                  title="Click to rename guide"
                  className="inline-flex items-center gap-1.5 rounded-lg hover:bg-[#EFECE6] px-2 py-1 transition-colors max-w-[210px]"
                >
                  <span className="text-xs font-semibold text-zinc-800 truncate">
                    {currentProject.name}
                  </span>
                  <span className="font-mono-coord text-[10px] font-medium rounded bg-[#EFECE6] px-1.5 py-0.5 text-stone-600 shrink-0">
                    {currentProject.cols}×{currentProject.rows}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Center: Primary 4-Step Studio Switcher */}
        <nav
          className="hidden md:flex items-center rounded-xl bg-[#ECE9E1] p-1 border border-[#E2DFD6]"
          aria-label="Primary studio navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setNav(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-stone-600 hover:text-zinc-900 hover:bg-white/50'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${active ? 'text-blue-600' : 'text-stone-500'}`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Save Status + Undo/Redo + Help */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {currentProject && (
            <button
              type="button"
              onClick={() => void saveNow()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-white px-2.5 py-1.5 text-[11px] font-medium text-stone-700 hover:bg-stone-50 transition-colors"
              title="Saved locally in browser"
            >
              {saveStatus === 'saving' ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
                  <span>Saving</span>
                </>
              ) : saveStatus === 'unsaved' ? (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  <span>Unsaved</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Saved</span>
                </>
              )}
            </button>
          )}

          <div className="flex items-center rounded-lg border border-[#E4E1D8] bg-white p-0.5">
            <button
              type="button"
              onClick={undo}
              disabled={undoCount === 0}
              className="rounded-md p-1.5 text-stone-600 hover:bg-stone-100 hover:text-zinc-900 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Undo (Cmd/Ctrl+Z)"
              aria-label="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={redoCount === 0}
              className="rounded-md p-1.5 text-stone-600 hover:bg-stone-100 hover:text-zinc-900 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Redo (Cmd/Ctrl+Shift+Z)"
              aria-label="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setHelpModalOpen(true)}
            className="rounded-lg border border-[#E4E1D8] bg-white p-1.5 text-stone-600 hover:bg-stone-100 hover:text-zinc-900 transition-colors"
            title="How to use your Paper Drawing Guide"
            aria-label="Help"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Compact Mobile Navigation Strip */}
      <nav
        className="md:hidden border-t border-[#E4E1D8] bg-[#FAF9F6] px-2 py-1.5 grid grid-cols-4 gap-1"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setNav(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-semibold transition-colors ${
                active ? 'bg-zinc-900 text-white' : 'text-stone-600 hover:bg-stone-200/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
