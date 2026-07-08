import { useEffect, useState } from 'react';
import { useUiStore } from '../store/uiStore';
import { useProject } from '../hooks/useProject';
import { useTimelineStore, DEFAULT_SECONDS_PER_PIXEL } from '../store/timelineStore';
import { undo, redo } from '../store/historyStore';

const MENUS = ['File', 'Edit', 'View', 'Export', 'Help'] as const;

const SHORTCUT_ROWS: { key: string; action: string }[] = [
  { key: 'Space', action: 'Play / Pause' },
  { key: 'Left Arrow', action: 'Step one frame backward' },
  { key: 'Right Arrow', action: 'Step one frame forward' },
  { key: 'I', action: 'Set In point at playhead' },
  { key: 'O', action: 'Set Out point at playhead' },
  { key: 'Delete', action: 'Delete selected clip or overlay' },
  { key: 'Ctrl + Z', action: 'Undo' },
  { key: 'Ctrl + Y', action: 'Redo' },
  { key: 'Ctrl + S', action: 'Save project' },
  { key: 'Ctrl + Shift + S', action: 'Save project as…' },
  { key: 'Ctrl + E', action: 'Open Export dialog' },
  { key: 'Ctrl + I', action: 'Open Import file dialog' },
];

export default function MenuBar() {
  const setExportModalOpen = useUiStore((s) => s.setExportModalOpen);
  const { newProject, openProjectViaDialog, openProjectFromPath, saveProject, saveProjectAs } = useProject();
  const setZoom = useTimelineStore((s) => s.setZoom);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [recents, setRecents] = useState<string[]>([]);
  const [showShortcuts, setShowShortcuts] = useState(false);

  useEffect(() => {
    if (openMenu === 'File') {
      window.electronAPI.getRecentProjects().then(setRecents);
    }
  }, [openMenu]);

  const close = () => setOpenMenu(null);

  const handleMenuClick = (label: string) => {
    if (label === 'Export') {
      setExportModalOpen(true);
      close();
      return;
    }
    if (label === 'Help') {
      setShowShortcuts(true);
      close();
      return;
    }
    setOpenMenu((prev) => (prev === label ? null : label));
  };

  const fileNameFromPath = (filePath: string) => filePath.split(/[\\/]/).pop() ?? filePath;

  return (
    <div className="relative flex h-9 shrink-0 items-center gap-1 border-b border-border bg-panel px-2">
      {MENUS.map((label) => (
        <button
          key={label}
          type="button"
          onClick={() => handleMenuClick(label)}
          className="rounded px-3 py-1 text-sm text-text-primary hover:bg-surface"
        >
          {label}
        </button>
      ))}

      {openMenu && (
        <div className="fixed inset-0 z-40" onClick={close} />
      )}

      {openMenu === 'File' && (
        <div className="absolute left-2 top-9 z-50 flex w-56 flex-col rounded border border-border bg-panel py-1 shadow-lg">
          <MenuItem label="New Project" onClick={() => { newProject(); close(); }} />
          <MenuItem label="Open Project..." onClick={() => { openProjectViaDialog(); close(); }} />
          <MenuItem label="Save" shortcut="Ctrl+S" onClick={() => { saveProject(); close(); }} />
          <MenuItem label="Save As..." shortcut="Ctrl+Shift+S" onClick={() => { saveProjectAs(); close(); }} />
          {recents.length > 0 && (
            <>
              <div className="my-1 border-t border-border" />
              <span className="px-3 py-1 text-xs text-text-secondary">Recent Projects</span>
              {recents.map((filePath) => (
                <MenuItem
                  key={filePath}
                  label={fileNameFromPath(filePath)}
                  onClick={() => { openProjectFromPath(filePath); close(); }}
                />
              ))}
            </>
          )}
        </div>
      )}

      {openMenu === 'Edit' && (
        <div className="absolute left-14 top-9 z-50 flex w-48 flex-col rounded border border-border bg-panel py-1 shadow-lg">
          <MenuItem label="Undo" shortcut="Ctrl+Z" onClick={() => { undo(); close(); }} />
          <MenuItem label="Redo" shortcut="Ctrl+Y" onClick={() => { redo(); close(); }} />
        </div>
      )}

      {openMenu === 'View' && (
        <div className="absolute left-28 top-9 z-50 flex w-48 flex-col rounded border border-border bg-panel py-1 shadow-lg">
          <MenuItem label="Zoom In" onClick={() => { setZoom(useTimelineStore.getState().secondsPerPixel / 1.5); close(); }} />
          <MenuItem label="Zoom Out" onClick={() => { setZoom(useTimelineStore.getState().secondsPerPixel * 1.5); close(); }} />
          <MenuItem label="Reset Zoom" onClick={() => { setZoom(DEFAULT_SECONDS_PER_PIXEL); close(); }} />
        </div>
      )}

      {showShortcuts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="flex w-[420px] flex-col gap-4 rounded border border-border bg-panel p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-text-primary">Keyboard Shortcuts</h2>
              <button type="button" onClick={() => setShowShortcuts(false)} className="text-text-secondary hover:text-text-primary">✕</button>
            </div>
            <div className="flex flex-col divide-y divide-border">
              {SHORTCUT_ROWS.map(({ key, action }) => (
                <div key={key} className="flex items-center justify-between py-1.5">
                  <span className="text-xs text-text-secondary">{action}</span>
                  <span className="rounded bg-surface px-2 py-0.5 font-mono text-xs text-text-primary">{key}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface MenuItemProps {
  label: string;
  shortcut?: string;
  onClick: () => void;
}

function MenuItem({ label, shortcut, onClick }: MenuItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center justify-between gap-4 px-3 py-1.5 text-left text-sm text-text-primary hover:bg-surface"
    >
      <span className="truncate">{label}</span>
      {shortcut && <span className="text-xs text-text-secondary">{shortcut}</span>}
    </button>
  );
}
