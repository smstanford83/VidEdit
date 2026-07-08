import { contextBridge, ipcRenderer, type OpenDialogOptions, type SaveDialogOptions } from 'electron';
import type { MediaMetadata } from './ffmpeg';
import type { ExportRequest } from './exportPipeline';

const electronAPI = {
  openFileDialog: (options?: Partial<OpenDialogOptions>): Promise<string[]> =>
    ipcRenderer.invoke('file:open-dialog', options),

  saveFileDialog: (options?: SaveDialogOptions): Promise<string | null> =>
    ipcRenderer.invoke('file:save-dialog', options),

  saveProject: (filePath: string, data: unknown): Promise<boolean> =>
    ipcRenderer.invoke('project:save', filePath, data),

  loadProject: <T = unknown>(filePath: string): Promise<T> => ipcRenderer.invoke('project:load', filePath),

  autosaveProject: (data: unknown): Promise<boolean> => ipcRenderer.invoke('project:autosave', data),

  getRecentProjects: (): Promise<string[]> => ipcRenderer.invoke('project:get-recents'),

  addRecentProject: (filePath: string): Promise<string[]> => ipcRenderer.invoke('project:add-recent', filePath),

  getMediaMetadata: (filePath: string): Promise<MediaMetadata> =>
    ipcRenderer.invoke('media:get-duration', filePath),

  getThumbnail: (filePath: string, atSeconds?: number): Promise<string> =>
    ipcRenderer.invoke('media:get-thumbnail', filePath, atSeconds),

  getWaveform: (filePath: string): Promise<string> => ipcRenderer.invoke('media:get-waveform', filePath),

  startExport: (request: ExportRequest): Promise<boolean> => ipcRenderer.invoke('ffmpeg:export', request),

  cancelExport: (): Promise<boolean> => ipcRenderer.invoke('ffmpeg:cancel'),

  onExportProgress: (callback: (percent: number) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, percent: number) => callback(percent);
    ipcRenderer.on('ffmpeg:progress', listener);
    return () => ipcRenderer.removeListener('ffmpeg:progress', listener);
  },
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);

export type ElectronAPI = typeof electronAPI;
