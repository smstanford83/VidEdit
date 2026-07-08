import { useCallback } from 'react';
import { useMediaStore, type MediaItem } from '../store/mediaStore';
import { useTimelineStore, type Track, type TimelineClip, DEFAULT_CLIP_PLACEMENT } from '../store/timelineStore';
import { useTextOverlayStore, type TextOverlay } from '../store/textOverlayStore';
import { useProjectStore } from '../store/projectStore';
import { clearHistory } from '../store/historyStore';

export interface ProjectFile {
  version: 1;
  mediaItems: MediaItem[];
  tracks: Track[];
  clips: TimelineClip[];
  overlays: TextOverlay[];
}

function serializeProject(): ProjectFile {
  return {
    version: 1,
    mediaItems: useMediaStore.getState().items,
    tracks: useTimelineStore.getState().tracks,
    clips: useTimelineStore.getState().clips,
    overlays: useTextOverlayStore.getState().overlays,
  };
}

function hydrateProject(data: ProjectFile): void {
  useMediaStore.getState().loadItems(data.mediaItems ?? []);
  const clips = (data.clips ?? []).map((c) => ({ ...c, placement: c.placement ?? { ...DEFAULT_CLIP_PLACEMENT } }));
  useTimelineStore.getState().loadTimeline({ tracks: data.tracks ?? [], clips });
  useTextOverlayStore.getState().loadOverlays(data.overlays ?? []);
  refreshStaleThumbnails();
}

function refreshStaleThumbnails(): void {
  const { items, setItemThumbnail } = useMediaStore.getState();
  items.forEach(async (item) => {
    if (item.type !== 'video') return;
    try {
      const freshPath = await window.electronAPI.getThumbnail(item.filePath, Math.min(1, item.duration / 2));
      setItemThumbnail(item.id, freshPath);
    } catch {
      // ignore — clip block renders without thumbnail
    }
  });
}

export function useProject() {
  const currentFilePath = useProjectStore((s) => s.currentFilePath);
  const setOpenProject = useProjectStore((s) => s.setOpenProject);

  const newProject = useCallback(() => {
    useMediaStore.getState().reset();
    useTimelineStore.getState().reset();
    useTextOverlayStore.getState().reset();
    clearHistory();
    setOpenProject(null);
  }, [setOpenProject]);

  const openProjectFromPath = useCallback(
    async (filePath: string) => {
      const data = await window.electronAPI.loadProject<ProjectFile>(filePath);
      hydrateProject(data);
      clearHistory();
      setOpenProject(filePath);
      await window.electronAPI.addRecentProject(filePath);
    },
    [setOpenProject],
  );

  const openProjectViaDialog = useCallback(async () => {
    const filePaths = await window.electronAPI.openFileDialog({
      properties: ['openFile'],
      filters: [{ name: 'VidEdit Project', extensions: ['vep'] }],
    });
    if (filePaths[0]) await openProjectFromPath(filePaths[0]);
  }, [openProjectFromPath]);

  const saveProjectAs = useCallback(async () => {
    const filePath = await window.electronAPI.saveFileDialog({
      defaultPath: 'project.vep',
      filters: [{ name: 'VidEdit Project', extensions: ['vep'] }],
    });
    if (!filePath) return;
    await window.electronAPI.saveProject(filePath, serializeProject());
    setOpenProject(filePath);
    await window.electronAPI.addRecentProject(filePath);
  }, [setOpenProject]);

  const saveProject = useCallback(async () => {
    if (!currentFilePath) {
      await saveProjectAs();
      return;
    }
    await window.electronAPI.saveProject(currentFilePath, serializeProject());
  }, [currentFilePath, saveProjectAs]);

  return { newProject, openProjectFromPath, openProjectViaDialog, saveProject, saveProjectAs, serializeProject };
}
