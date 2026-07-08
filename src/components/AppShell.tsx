import { useEffect } from 'react';
import MenuBar from './MenuBar';
import LeftPanel from './LeftPanel';
import PreviewPanel from './PreviewPanel';
import Timeline from './Timeline';
import InspectorPanel from './InspectorPanel';
import StatusBar from './StatusBar';
import ExportModal from './ExportModal';
import { useAutosave } from '../hooks/useAutosave';
import { useProject } from '../hooks/useProject';
import { useImportMedia } from '../hooks/useImportMedia';
import { useUiStore } from '../store/uiStore';
import { undo, redo } from '../store/historyStore';

export default function AppShell() {
  useAutosave();
  const { saveProject, saveProjectAs } = useProject();
  const { importViaDialog } = useImportMedia();
  const setExportModalOpen = useUiStore((s) => s.setExportModalOpen);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return;
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;
      const key = e.key.toLowerCase();

      if (key === 's') {
        e.preventDefault();
        if (e.shiftKey) saveProjectAs();
        else saveProject();
      } else if (key === 'z') {
        e.preventDefault();
        undo();
      } else if (key === 'y') {
        e.preventDefault();
        redo();
      } else if (key === 'e') {
        e.preventDefault();
        setExportModalOpen(true);
      } else if (key === 'i') {
        e.preventDefault();
        importViaDialog();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [saveProject, saveProjectAs, importViaDialog, setExportModalOpen]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg text-text-primary">
      <MenuBar />
      <div className="flex flex-1 min-h-0 min-w-0">
        <LeftPanel />
        <div className="flex flex-1 min-h-0 min-w-0 flex-col">
          <div className="min-h-0 flex-1">
            <PreviewPanel />
          </div>
          <div className="min-h-0 min-w-0 flex-1">
            <Timeline />
          </div>
        </div>
        <InspectorPanel />
      </div>
      <StatusBar />
      <ExportModal />
    </div>
  );
}
