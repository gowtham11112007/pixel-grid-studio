import { X, Compass, Sparkles } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

export function HelpModal() {
  const open = useStudioStore((s) => s.helpModalOpen);
  const setOpen = useStudioStore((s) => s.setHelpModalOpen);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50/70">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <h2 id="help-modal-title" className="text-sm font-semibold text-slate-900">
              How to Use Your Paper Drawing Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
            aria-label="Close help dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-slate-600 leading-relaxed">
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5">
            <div className="flex items-center gap-2 font-semibold text-indigo-950 mb-1">
              <Compass className="w-4 h-4 text-indigo-600" />
              1-Based Paper Coordinates
            </div>
            <p className="text-indigo-900/80">
              Square <span className="font-mono-coord font-semibold">(1, 1)</span> is the top-left
              square on your paper. Columns run <span className="font-mono-coord">1..N</span> left
              to right; rows run <span className="font-mono-coord">1..M</span> top to bottom.
            </p>
          </div>

          <ol className="list-decimal list-inside space-y-2 text-slate-700">
            <li>
              <strong>Upload & Verify:</strong> Drop your drawing and type your physical paper
              columns & rows (like <span className="font-mono-coord">21 × 30</span>). PixelGrid
              checks immediately whether it fits 1:1, scales cleanly, or needs a larger sheet.
            </li>
            <li>
              <strong>Row-by-Row Guide:</strong> Open the <em>Row Guide</em> tab to read exact
              left-to-right spans (e.g., <em>Cols 1–4 Blank, Cols 5–12 Charcoal</em>) and focus one
              row at a time.
            </li>
            <li>
              <strong>Colour Spotlight:</strong> Open the <em>Colours</em> tab and click any color
              to dim everything else so you can shade one color across the whole paper without
              mistakes.
            </li>
            <li>
              <strong>Track & Print:</strong> Switch to <em>Mark Drawn</em> (or press{' '}
              <kbd className="font-mono-coord rounded border px-1">P</kbd>) to tick off finished
              squares without altering colors, or export a printable PDF sheet.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
