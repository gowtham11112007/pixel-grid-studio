import {
  Upload,
  Compass,
  FolderKanban,
  Printer,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import type { NavSection } from '../../types/project';
import { useStudioStore } from '../../store/useStudioStore';

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof Upload }[] = [
  { id: 'create', label: 'Upload & Verify', icon: Upload },
  { id: 'editor', label: 'Drawing Guide', icon: Compass },
  { id: 'projects', label: 'Saved Guides', icon: FolderKanban },
  { id: 'export', label: 'Print & Export', icon: Printer },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const activeNav = useStudioStore((s) => s.activeNav);
  const setNav = useStudioStore((s) => s.setNav);
  const currentProject = useStudioStore((s) => s.currentProject);
  const compact = useStudioStore((s) => s.settings.compactSidebar);
  const updateSettings = useStudioStore((s) => s.updateSettings);

  const handleSelect = (id: NavSection) => {
    setNav(id);
    onCloseMobile();
  };

  const navContent = (isCompact: boolean) => (
    <div className="flex flex-col h-full justify-between py-3 px-2.5 bg-white">
      <div className="space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={isCompact ? item.label : undefined}
              className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  active ? 'text-indigo-600' : 'text-slate-500'
                }`}
              />
              {!isCompact && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </div>

      <div className="space-y-2 pt-3 border-t border-slate-100">
        {!isCompact && currentProject && (
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Active Paper Guide
            </div>
            <div className="text-xs font-semibold text-slate-800 truncate mt-0.5">
              {currentProject.name}
            </div>
            <div className="font-mono-coord text-[11px] text-slate-500 mt-0.5">
              {currentProject.cols} × {currentProject.rows} squares
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => void updateSettings({ compactSidebar: !compact })}
          className="hidden lg:flex w-full items-center justify-center gap-2 rounded-lg py-1.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
          title={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCompact ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <>
              <PanelLeftClose className="w-4 h-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`no-print hidden lg:block border-r border-slate-200 shrink-0 transition-all duration-150 ${
          compact ? 'w-16' : 'w-52'
        }`}
      >
        {navContent(compact)}
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-60 max-w-[80vw] h-full border-r border-slate-200 bg-white z-50 flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200">
              <span className="text-sm font-semibold text-slate-900">Menu</span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{navContent(false)}</div>
          </aside>
        </div>
      )}
    </>
  );
}
