import { useEffect, useState } from 'react';
import { useProject } from '../hooks/useProject';

export default function StartScreen() {
  const { newProject, openProjectFromPath, openProjectViaDialog } = useProject();
  const [recents, setRecents] = useState<string[]>([]);

  useEffect(() => {
    window.electronAPI.getRecentProjects().then(setRecents);
  }, []);

  const fileNameFromPath = (filePath: string) => filePath.split(/[\\/]/).pop() ?? filePath;

  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center gap-8 bg-bg text-text-primary">
      <h1 className="text-xl font-semibold">VidEdit</h1>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={newProject}
          className="rounded bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          New Project
        </button>
        <button
          type="button"
          onClick={openProjectViaDialog}
          className="rounded border border-border px-4 py-2 text-sm text-text-primary hover:bg-surface"
        >
          Open Project
        </button>
      </div>

      {recents.length > 0 && (
        <div className="flex w-96 flex-col gap-2">
          <span className="text-xs text-text-secondary">Recent Projects</span>
          <div className="flex flex-col gap-1 rounded border border-border bg-panel p-2">
            {recents.map((filePath) => (
              <button
                key={filePath}
                type="button"
                onClick={() => openProjectFromPath(filePath)}
                className="truncate rounded px-2 py-1 text-left text-sm text-text-primary hover:bg-surface"
                title={filePath}
              >
                {fileNameFromPath(filePath)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
