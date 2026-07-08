import { useProjectStore } from '../store/projectStore';

export default function StatusBar() {
  const currentFilePath = useProjectStore((s) => s.currentFilePath);
  const projectName = currentFilePath ? (currentFilePath.split(/[\\/]/).pop() ?? currentFilePath) : 'Untitled Project';

  return (
    <div className="flex h-7 shrink-0 items-center justify-between border-t border-border bg-surface px-3 text-xs text-text-secondary">
      <span>{projectName}</span>
      <span>00:00:00:00</span>
      <span>Ready</span>
    </div>
  );
}
