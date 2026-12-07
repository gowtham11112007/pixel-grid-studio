import { X, Compass, Sparkles } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

export function HelpModal() {
  const open = useStudioStore((s) => s.helpModalOpen);
  const setOpen = useStudioStore((s) => s.setHelpModalOpen);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E4E1D8] bg-[#FAF9F6] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E4E1D8] px-5 py-3.5 bg-white">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <h2 id="help-modal-title" className="text-sm font-bold text-zinc-900">
              How to Use Your Paper Drawing Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1 text-stone-500 hover:bg-stone-100 hover:text-zinc-900"
            aria-label="Close help dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-stone-600 leading-relaxed">
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5">
            <div className="flex items-center gap-2 font-semibold text-zinc-900 mb-1">
              <Compass className="w-4 h-4 text-blue-600" />
              1-Based Paper Coordinates
            </div>
            <p className="text-stone-700">
              Square <span className="font-mono-coord font-semibold text-blue-700">(1, 1)</span>{' '}
              is the top-left square on your physical sheet. Columns count{' '}
              <span className="font-mono-coord">1..N</span> left to right; rows count{' '}
              <span className="font-mono-coord">1..M</span> top to bottom.
            </p>
          </div>

          <ol className="list-decimal list-inside space-y-2 text-zinc-700">
            <li>
              <strong>Upload & Verify:</strong> Drop your drawing and set your paper grid (such as{' '}
              <span className="font-mono-coord font-semibold">21 × 30</span>). The studio
              verifies immediately if it fits 1:1, scales proportionally, or needs more squares.
            </li>
            <li>
              <strong>Row-by-Row Guide:</strong> Follow the visual row strip and left-to-right runs
              (e.g. <em>Cols 6–9 Off White</em>) with <em>Focus Row</em> enabled so you never lose
              your place.
            </li>
            <li>
              <strong>Colour Spotlight:</strong> Click any colour card in <em>Colours</em> to dim
              everything else and shade one colour cleanly across your sheet.
            </li>
            <li>
              <strong>Mark Drawn:</strong> Toggle <em>Mark Drawn</em> (or press{' '}
              <kbd className="font-mono-coord rounded border border-stone-300 bg-white px-1">
                P
              </kbd>
              ) to check off completed squares without altering colours.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
