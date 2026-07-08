import { useCallback } from 'react';
import { useMediaStore, type MediaItem, type MediaType } from '../store/mediaStore';

const VIDEO_EXTS = new Set(['mp4', 'mov', 'mkv', 'avi']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'aac']);
const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif']);

function classify(filePath: string): MediaType | null {
  const ext = filePath.split('.').pop()?.toLowerCase() ?? '';
  if (VIDEO_EXTS.has(ext)) return 'video';
  if (AUDIO_EXTS.has(ext)) return 'audio';
  if (IMAGE_EXTS.has(ext)) return 'image';
  return null;
}

function fileNameFromPath(filePath: string): string {
  return filePath.split(/[\\/]/).pop() ?? filePath;
}

export function useImportMedia() {
  const addItems = useMediaStore((s) => s.addItems);

  const importFiles = useCallback(
    async (filePaths: string[]) => {
      const validPaths = filePaths.filter((p) => classify(p) !== null);

      const items = await Promise.all(
        validPaths.map(async (filePath): Promise<MediaItem> => {
          const type = classify(filePath) as MediaType;
          const id = `${filePath}-${Date.now()}-${Math.random().toString(36).slice(2)}`;

          let duration = 0;
          let width: number | null = null;
          let height: number | null = null;
          let fps = 30;
          let hasAudio = type === 'audio';
          let thumbnailPath: string | null = type === 'image' ? filePath : null;
          let waveformPath: string | null = null;

          try {
            const metadata = await window.electronAPI.getMediaMetadata(filePath);
            duration = metadata.duration;
            width = metadata.width;
            height = metadata.height;
            fps = metadata.fps ?? 30;
            hasAudio = metadata.hasAudio;
          } catch {
            // ffprobe failed to read this file; keep the defaults above.
          }

          if (type === 'video') {
            try {
              thumbnailPath = await window.electronAPI.getThumbnail(filePath, Math.min(1, duration / 2));
            } catch {
              thumbnailPath = null;
            }
          }

          if (type === 'audio') {
            try {
              waveformPath = await window.electronAPI.getWaveform(filePath);
            } catch {
              waveformPath = null;
            }
          }

          return {
            id,
            filePath,
            fileName: fileNameFromPath(filePath),
            type,
            duration,
            width,
            height,
            fps,
            thumbnailPath,
            waveformPath,
            hasAudio,
          };
        }),
      );

      addItems(items);
    },
    [addItems],
  );

  const importViaDialog = useCallback(async () => {
    const filePaths = await window.electronAPI.openFileDialog();
    if (filePaths.length) await importFiles(filePaths);
  }, [importFiles]);

  return { importFiles, importViaDialog };
}
