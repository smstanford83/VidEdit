import { useEffect } from 'react';
import { useProjectStore } from '../store/projectStore';
import { useProject } from './useProject';

const AUTOSAVE_INTERVAL_MS = 2 * 60 * 1000;

export function useAutosave(): void {
  const hasOpenProject = useProjectStore((s) => s.hasOpenProject);
  const { serializeProject } = useProject();

  useEffect(() => {
    if (!hasOpenProject) return;
    const interval = setInterval(() => {
      window.electronAPI.autosaveProject(serializeProject());
    }, AUTOSAVE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [hasOpenProject, serializeProject]);
}
