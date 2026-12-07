import { useState } from 'react';
import {
  Undo2,
  Redo2,
  HelpCircle,
  Check,
  Loader2,
  Menu,
  Grid2x2,
  Upload,
} from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

interface TopBarProps {
  onToggleMobileMenu: () => void;
}

export function TopBar({ onToggleMobileMenu }: TopBarProps) {
  const currentProject = useStudioStore((s) => s.currentProject);
  const saveStatus = useStudioStore((s) => s.saveStatus);
  const undoCount = useStudioStore((s) => s.undoStack.length);
  const redoCount = useStudioStore((s) => s.redoStack.length);

  const renameCurrentProject = useStudioStore((s) => s.renameCurrentProject);
  const saveNow = useStudioStore((s) => s.saveNow);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const setHelpModalOpen = useStudioStore((s) => s.setHelpModalOpen);
  const setNav = useStudioStore((s) => s.setNav);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');

  const commitName = () => {
    if (nameDraft.trim() && currentProject) {
      renameCurrentProject(nameDraft.trim());
    }
    setEditingName(false);
  };

  return (
    <header className="no-print h-14 border-b border-slate-200 bg-white px-3 sm:px-4 flex items-center justify-between gap-3 shrink-0 z-30">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setNav('create')}
          className="flex items-center gap-2.5 text-left group shrink-0"
        >
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-xs group-hover:bg-indigo-700 transition-colors">
            <Grid2x2 className="w-4 h-4 text-white" />
          </div>
          <div className="hidden sm:block">
            <div className="text-sm font-semibold text-slate-900 leading-tight">
              PixelGrid Studio
            </div>
            <div className="text-[10px] text-slate-500 leading-tight">
              Paper Drawing Guide
            </div>
          </div>
        </button>

        {currentProject && (
          <>
            <span className="hidden md:inline-block text-slate-300">/</span>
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
                className="text-sm font-medium text-slate-900 border border-indigo-400 rounded-md px-2 py-0.5 focus:outline-none w-44 sm:w-64"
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
                className="text-sm font-medium text-slate-800 hover:text-indigo-600 hover:bg-slate-100 rounded-md px-2 py-1 truncate max-w-[160px] sm:max-w-[260px] transition-colors"
              >
                {currentProject.name}
              </button>
            )}
          </>
        )}
      </div>

      <div className="flex items-center gap-2">
        {currentProject && (
          <button
            type="button"
            onClick={() => void saveNow()}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            title="Saved locally in IndexedDB"
          >
            {saveStatus === 'saving' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                <span>Saving...</span>
              </>
            ) : saveStatus === 'unsaved' ? (
              <>
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>Unsaved</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Saved</span>
              </>
            )}
          </button>
        )}

        <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
          <button
            type="button"
            onClick={undo}
            disabled={undoCount === 0}
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none"
            title="Undo (Cmd/Ctrl+Z)"
            aria-label="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={redoCount === 0}
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none"
            title="Redo (Cmd/Ctrl+Shift+Z)"
            aria-label="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setNav('create')}
          className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 text-xs font-medium"
        >
          <Upload className="w-3.5 h-3.5" /> New Guide
        </button>

        <button
          type="button"
          onClick={() => setHelpModalOpen(true)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          title="How to use your Paper Drawing Guide"
          aria-label="Help"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
