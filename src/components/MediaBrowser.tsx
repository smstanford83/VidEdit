import { useState, type DragEvent } from 'react';
import { useMediaStore } from '../store/mediaStore';
import { useImportMedia } from '../hooks/useImportMedia';
import MediaItemCard from './MediaItemCard';

export default function MediaBrowser() {
  const items = useMediaStore((s) => s.items);
  const selectedId = useMediaStore((s) => s.selectedId);
  const selectItem = useMediaStore((s) => s.selectItem);
  const { importFiles, importViaDialog } = useImportMedia();
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const paths = Array.from(e.dataTransfer.files)
      .map((file) => (file as File & { path?: string }).path)
      .filter((p): p is string => Boolean(p));
    if (paths.length) void importFiles(paths);
  };

  return (
    <div
      className={`flex h-full min-h-0 flex-col ${isDragOver ? 'bg-surface' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
    >
      <div className="shrink-0 border-b border-border p-2">
        <button
          type="button"
          onClick={() => void importViaDialog()}
          className="w-full rounded bg-surface px-3 py-1.5 text-sm text-text-primary hover:bg-border"
        >
          Import Media
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {items.length === 0 ? (
          <p className="p-2 text-sm text-text-secondary">
            Drag and drop media files here, or click Import Media.
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {items.map((item) => (
              <MediaItemCard
                key={item.id}
                item={item}
                selected={item.id === selectedId}
                onSelect={() => selectItem(item.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
