export interface MediaMetadata {
  duration: number;
  width: number | null;
  height: number | null;
  fps: number | null;
  hasAudio: boolean;
}

export type ExportMediaType = 'video' | 'audio' | 'image';

export interface ExportMediaItem {
  id: string;
  filePath: string;
  type: ExportMediaType;
  duration: number;
  hasAudio: boolean;
}

export type ExportTrackType = 'video' | 'audio' | 'overlay';

export interface ExportTrack {
  id: string;
  type: ExportTrackType;
}

export interface ExportClipCrop {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface ExportClipEffects {
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  opacity: number;
  flipHorizontal: boolean;
  flipVertical: boolean;
  rotation: 0 | 90 | 180 | 270;
  crop: ExportClipCrop;
}

export interface ExportClipAudio {
  volume: number;
  muted: boolean;
  fadeInSeconds: number;
  fadeOutSeconds: number;
}

export type ExportTransitionType = 'fadeIn' | 'fadeOut' | 'crossDissolve';

export interface ExportClipTransition {
  type: ExportTransitionType;
  duration: number;
}

export interface ExportClip {
  id: string;
  mediaItemId: string;
  trackId: string;
  startTime: number;
  duration: number;
  sourceIn: number;
  sourceOut: number;
  effects: ExportClipEffects;
  audio: ExportClipAudio;
  transitionIn: ExportClipTransition | null;
  transitionOut: ExportClipTransition | null;
  speed: number;
  reversed: boolean;
}

export type ExportVerticalPosition = 'top' | 'center' | 'bottom';

export interface ExportTextOverlay {
  id: string;
  trackId: string;
  startTime: number;
  duration: number;
  text: string;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  color: string;
  backgroundColor: string;
  backgroundOpacity: number;
  verticalPosition: ExportVerticalPosition;
}

export interface ExportRequest {
  outputPath: string;
  width: number;
  height: number;
  videoBitrate: string;
  codec: 'h264' | 'h265';
  format: 'mp4' | 'mov' | 'mkv';
  mediaItems: ExportMediaItem[];
  tracks: ExportTrack[];
  clips: ExportClip[];
  overlays: ExportTextOverlay[];
}

export interface ElectronAPI {
  openFileDialog(options?: { properties?: string[]; filters?: { name: string; extensions: string[] }[] }): Promise<string[]>;
  saveFileDialog(options?: { defaultPath?: string; filters?: { name: string; extensions: string[] }[] }): Promise<string | null>;
  saveProject(filePath: string, data: unknown): Promise<boolean>;
  loadProject<T = unknown>(filePath: string): Promise<T>;
  autosaveProject(data: unknown): Promise<boolean>;
  getRecentProjects(): Promise<string[]>;
  addRecentProject(filePath: string): Promise<string[]>;
  getMediaMetadata(filePath: string): Promise<MediaMetadata>;
  getThumbnail(filePath: string, atSeconds?: number): Promise<string>;
  getWaveform(filePath: string): Promise<string>;
  startExport(request: ExportRequest): Promise<boolean>;
  cancelExport(): Promise<boolean>;
  onExportProgress(callback: (percent: number) => void): () => void;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
