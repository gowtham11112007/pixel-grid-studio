import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useStudioStore } from './store/useStudioStore';
import { TopBar } from './components/layout/TopBar';
import { HelpModal } from './components/layout/HelpModal';
import { ToastContainer } from './components/layout/ToastContainer';
import { ProjectsView } from './views/ProjectsView';
import { CreatePatternView } from './views/CreatePatternView';
import { EditorView } from './views/EditorView';
import { ExportView } from './views/ExportView';

export function App() {
  const initialized = useStudioStore((s) => s.initialized);
  const activeNav = useStudioStore((s) => s.activeNav);
  const bootstrap = useStudioStore((s) => s.bootstrap);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      const store = useStudioStore.getState();

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (inInput) return;
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
        return;
      }

      if (inInput || store.activeNav !== 'editor' || !store.currentProject) return;

      const key = e.key.toLowerCase();
      if (key === 'v') store.setActiveTool('select');
      else if (key === 'h') store.setActiveTool('pan');
      else if (key === 'p') store.setActiveTool('progress');
      else if (
        key === 'arrowleft' ||
        key === 'arrowright' ||
        key === 'arrowup' ||
        key === 'arrowdown'
      ) {
        e.preventDefault();
        const cur = store.selectedCoord ?? { col: 1, row: 1 };
        const { cols, rows } = store.currentProject;
        let nextCol = cur.col;
        let nextRow = cur.row;
        if (key === 'arrowleft') nextCol = Math.max(1, cur.col - 1);
        if (key === 'arrowright') nextCol = Math.min(cols, cur.col + 1);
        if (key === 'arrowup') nextRow = Math.max(1, cur.row - 1);
        if (key === 'arrowdown') nextRow = Math.min(rows, cur.row + 1);
        store.setSelectedCoord({ col: nextCol, row: nextRow });
        store.setSelectionBounds({
          minCol: nextCol,
          maxCol: nextCol,
          minRow: nextRow,
          maxRow: nextRow,
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!initialized) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-drafting-desk gap-3 text-stone-600">
        <Loader2 className="w-6 h-6 animate-spin text-zinc-900" />
        <p className="text-xs font-medium">Opening drafting studio...</p>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-drafting-desk text-zinc-900 overflow-hidden">
      <TopBar />

      <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden">
        {activeNav === 'create' && <CreatePatternView />}
        {activeNav === 'editor' && <EditorView />}
        {activeNav === 'projects' && <ProjectsView />}
        {activeNav === 'export' && <ExportView />}
        {activeNav !== 'create' &&
          activeNav !== 'editor' &&
          activeNav !== 'projects' &&
          activeNav !== 'export' && <CreatePatternView />}
      </main>

      <HelpModal />
      <ToastContainer />
    </div>
  );
}

export default App;
