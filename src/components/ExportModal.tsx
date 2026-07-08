import { useState } from 'react';
import { useUiStore } from '../store/uiStore';
import { useTimelineStore } from '../store/timelineStore';
import { useTextOverlayStore } from '../store/textOverlayStore';
import { useMediaStore } from '../store/mediaStore';
import { useAspectRatioStore, ASPECT_RATIO_PRESETS } from '../store/aspectRatioStore';
import type { ExportRequest } from '../renderer/electron-api';

interface Preset {
  name: string;
  width: number;
  height: number;
  codec: 'h264' | 'h265';
  format: 'mp4' | 'mov' | 'mkv';
  videoBitrate: string;
  notes: string;
}

const PRESETS: Preset[] = [
  { name: 'YouTube 1080p', width: 1920, height: 1080, codec: 'h264', format: 'mp4', videoBitrate: '8M', notes: 'High quality, 8Mbps' },
  { name: 'YouTube 4K', width: 3840, height: 2160, codec: 'h264', format: 'mp4', videoBitrate: '35M', notes: 'High quality, 35Mbps' },
  { name: 'Instagram Reel', width: 1080, height: 1920, codec: 'h264', format: 'mp4', videoBitrate: '10M', notes: 'Vertical 9:16' },
  { name: 'Twitter / X', width: 1280, height: 720, codec: 'h264', format: 'mp4', videoBitrate: '5M', notes: 'Max 512MB' },
];

type PresetName = (typeof PRESETS)[number]['name'] | 'Custom';

type ExportState = 'idle' | 'exporting' | 'done' | 'error';

export default function ExportModal() {
  const isOpen = useUiStore((s) => s.exportModalOpen);
  const setExportModalOpen = useUiStore((s) => s.setExportModalOpen);

  const [selectedPreset, setSelectedPreset] = useState<PresetName>('YouTube 1080p');
  const [customWidth, setCustomWidth] = useState(1920);
  const [customHeight, setCustomHeight] = useState(1080);
  const [customCodec, setCustomCodec] = useState<'h264' | 'h265'>('h264');
  const [customFormat, setCustomFormat] = useState<'mp4' | 'mov' | 'mkv'>('mp4');
  const [customBitrate, setCustomBitrate] = useState('8M');

  const [exportState, setExportState] = useState<ExportState>('idle');
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  const canvasPreset = useAspectRatioStore((s) => s.selectedPreset);
  const canvasCustomW = useAspectRatioStore((s) => s.customWidth);
  const canvasCustomH = useAspectRatioStore((s) => s.customHeight);
  const mediaItems = useMediaStore((s) => s.items);

  const applyCanvasRatio = () => {
    const presetDef = ASPECT_RATIO_PRESETS.find((p) => p.name === canvasPreset);
    let ratio: number;
    if (canvasPreset === 'Custom') {
      ratio = (canvasCustomW || 1) / (canvasCustomH || 1);
    } else if (canvasPreset === 'Original' || !presetDef?.ratio) {
      const firstVideo = mediaItems.find((m) => m.type === 'video' || m.type === 'image');
      ratio = firstVideo?.width && firstVideo?.height ? firstVideo.width / firstVideo.height : 16 / 9;
    } else {
      ratio = presetDef.ratio;
    }
    const h = 1080;
    const w = Math.round((h * ratio) / 2) * 2;
    setSelectedPreset('Custom');
    setCustomWidth(w);
    setCustomHeight(h);
  };

  if (!isOpen) return null;

  const activePreset = PRESETS.find((p) => p.name === selectedPreset);
  const settings = activePreset ?? {
    width: customWidth,
    height: customHeight,
    codec: customCodec,
    format: customFormat,
    videoBitrate: customBitrate,
  };

  const close = () => {
    if (exportState === 'exporting') return;
    setExportModalOpen(false);
    setExportState('idle');
    setProgress(0);
    setErrorMessage('');
  };

  const handleExport = async () => {
    const outputPath = await window.electronAPI.saveFileDialog({
      defaultPath: `export.${settings.format}`,
      filters: [{ name: settings.format.toUpperCase(), extensions: [settings.format] }],
    });
    if (!outputPath) return;

    const { tracks, clips } = useTimelineStore.getState();
    const { overlays } = useTextOverlayStore.getState();
    const { items } = useMediaStore.getState();

    const request: ExportRequest = {
      outputPath,
      width: settings.width,
      height: settings.height,
      videoBitrate: settings.videoBitrate,
      codec: settings.codec,
      format: settings.format,
      mediaItems: items.map((m) => ({
        id: m.id,
        filePath: m.filePath,
        type: m.type,
        duration: m.duration,
        hasAudio: m.hasAudio,
      })),
      tracks: tracks.map((t) => ({ id: t.id, type: t.type })),
      clips,
      overlays,
    };

    setExportState('exporting');
    setProgress(0);
    setErrorMessage('');

    const unsubscribe = window.electronAPI.onExportProgress((percent) => setProgress(percent));

    try {
      await window.electronAPI.startExport(request);
      setExportState('done');
    } catch (err) {
      setExportState('error');
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      unsubscribe();
    }
  };

  const handleCancel = async () => {
    await window.electronAPI.cancelExport();
    setExportState('idle');
    setProgress(0);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="flex w-[480px] flex-col gap-4 rounded border border-border bg-panel p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-md font-semibold text-text-primary">Export</h2>
          <button
            type="button"
            onClick={close}
            disabled={exportState === 'exporting'}
            className="text-text-secondary hover:text-text-primary disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {exportState === 'exporting' ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-text-secondary">Exporting… {progress.toFixed(0)}%</p>
            <div className="h-2 w-full overflow-hidden rounded bg-surface">
              <div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} />
            </div>
            <button
              type="button"
              onClick={handleCancel}
              className="w-fit rounded border border-border px-3 py-1 text-xs text-text-primary hover:bg-surface"
            >
              Cancel
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between rounded border border-border bg-surface px-3 py-2">
              <span className="text-xs text-text-secondary">Preview canvas: <span className="text-text-primary">{canvasPreset}</span></span>
              <button
                type="button"
                onClick={applyCanvasRatio}
                className="rounded px-2 py-1 text-xs text-accent hover:bg-border"
              >
                Match canvas ratio
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {PRESETS.map((preset) => (
                <PresetRow
                  key={preset.name}
                  label={preset.name}
                  notes={`${preset.width}×${preset.height} · ${preset.codec.toUpperCase()} · ${preset.format.toUpperCase()} — ${preset.notes}`}
                  active={selectedPreset === preset.name}
                  onClick={() => setSelectedPreset(preset.name)}
                />
              ))}
              <PresetRow
                label="Custom"
                notes="Manual resolution, codec, and format"
                active={selectedPreset === 'Custom'}
                onClick={() => setSelectedPreset('Custom')}
              />
            </div>

            {selectedPreset === 'Custom' && (
              <div className="grid grid-cols-2 gap-3 rounded border border-border p-3">
                <label className="flex flex-col gap-1 text-xs text-text-secondary">
                  Width
                  <input
                    type="number"
                    value={customWidth}
                    onChange={(e) => setCustomWidth(Number(e.target.value))}
                    className="rounded border border-border bg-surface px-2 py-1 text-text-primary"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-text-secondary">
                  Height
                  <input
                    type="number"
                    value={customHeight}
                    onChange={(e) => setCustomHeight(Number(e.target.value))}
                    className="rounded border border-border bg-surface px-2 py-1 text-text-primary"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-text-secondary">
                  Codec
                  <select
                    value={customCodec}
                    onChange={(e) => setCustomCodec(e.target.value as 'h264' | 'h265')}
                    className="rounded border border-border bg-surface px-2 py-1 text-text-primary"
                  >
                    <option value="h264">H.264</option>
                    <option value="h265">H.265</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs text-text-secondary">
                  Format
                  <select
                    value={customFormat}
                    onChange={(e) => setCustomFormat(e.target.value as 'mp4' | 'mov' | 'mkv')}
                    className="rounded border border-border bg-surface px-2 py-1 text-text-primary"
                  >
                    <option value="mp4">MP4</option>
                    <option value="mov">MOV</option>
                    <option value="mkv">MKV</option>
                  </select>
                </label>
                <label className="col-span-2 flex flex-col gap-1 text-xs text-text-secondary">
                  Video Bitrate
                  <input
                    type="text"
                    value={customBitrate}
                    onChange={(e) => setCustomBitrate(e.target.value)}
                    className="rounded border border-border bg-surface px-2 py-1 text-text-primary"
                  />
                </label>
              </div>
            )}

            {exportState === 'done' && <p className="text-xs text-success">Export complete.</p>}
            {exportState === 'error' && <p className="text-xs text-error">Export failed: {errorMessage}</p>}

            <button
              type="button"
              onClick={handleExport}
              className="rounded bg-accent px-3 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              Choose Output Location & Export
            </button>
          </>
        )}
      </div>
    </div>
  );
}

interface PresetRowProps {
  label: string;
  notes: string;
  active: boolean;
  onClick: () => void;
}

function PresetRow({ label, notes, active, onClick }: PresetRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-start rounded border px-3 py-2 text-left ${
        active ? 'border-accent bg-accent/10' : 'border-border hover:bg-surface'
      }`}
    >
      <span className="text-sm text-text-primary">{label}</span>
      <span className="text-xs text-text-secondary">{notes}</span>
    </button>
  );
}
