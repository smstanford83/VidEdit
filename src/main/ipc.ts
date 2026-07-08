import { app, ipcMain, dialog, type OpenDialogOptions, type SaveDialogOptions } from 'electron';
import fs from 'fs/promises';
import path from 'path';
import { getMediaMetadata, generateThumbnail, generateWaveform } from './ffmpeg';
import { runTimelineExport, cancelExport, type ExportRequest } from './exportPipeline';
import { getRecentProjects, addRecentProject } from './recentProjects';

function autosavePath(): string {
  return path.join(app.getPath('temp'), 'videdit-autosave.vep');
}

const IMPORT_FILTERS = [
  {
    name: 'Media Files',
    extensions: ['mp4', 'mov', 'mkv', 'avi', 'mp3', 'wav', 'aac', 'png', 'jpg', 'jpeg', 'gif'],
  },
];

export function registerIpcHandlers(): void {
  ipcMain.handle('file:open-dialog', async (_event, options?: Partial<OpenDialogOptions>) => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: IMPORT_FILTERS,
      ...options,
    });
    return result.canceled ? [] : result.filePaths;
  });

  ipcMain.handle('file:save-dialog', async (_event, options?: SaveDialogOptions) => {
    const result = await dialog.showSaveDialog(options ?? {});
    return result.canceled ? null : result.filePath ?? null;
  });

  ipcMain.handle('project:save', async (_event, filePath: string, data: unknown) => {
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  });

  ipcMain.handle('project:load', async (_event, filePath: string) => {
    const contents = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(contents);
  });

  ipcMain.handle('project:autosave', async (_event, data: unknown) => {
    await fs.writeFile(autosavePath(), JSON.stringify(data, null, 2), 'utf-8');
    return true;
  });

  ipcMain.handle('project:get-recents', async () => {
    return getRecentProjects();
  });

  ipcMain.handle('project:add-recent', async (_event, filePath: string) => {
    return addRecentProject(filePath);
  });

  ipcMain.handle('media:get-duration', async (_event, filePath: string) => {
    return getMediaMetadata(filePath);
  });

  ipcMain.handle('media:get-thumbnail', async (_event, filePath: string, atSeconds?: number) => {
    return generateThumbnail(filePath, atSeconds ?? 0);
  });

  ipcMain.handle('media:get-waveform', async (_event, filePath: string) => {
    return generateWaveform(filePath);
  });

  ipcMain.handle('ffmpeg:export', async (event, request: ExportRequest) => {
    const sender = event.sender;
    await runTimelineExport(request, (percent) => {
      sender.send('ffmpeg:progress', percent);
    });
    return true;
  });

  ipcMain.handle('ffmpeg:cancel', async () => {
    return cancelExport();
  });
}
