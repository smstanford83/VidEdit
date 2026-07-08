import { useEffect, useMemo, useRef, useState } from 'react';
import { useTimelineStore } from '../store/timelineStore';
import { useTextOverlayStore } from '../store/textOverlayStore';
import { useMediaStore } from '../store/mediaStore';
import { usePlaybackStore } from '../store/playbackStore';
import { useAspectRatioStore, ASPECT_RATIO_PRESETS } from '../store/aspectRatioStore';
import { useTimelinePlayback } from '../hooks/useTimelinePlayback';
import { formatTimecode } from './mediaUtils';
import TimelineCompositePreview from './TimelineCompositePreview';
import ClipTransformOverlay from './ClipTransformOverlay';
import AspectRatioSelector from './AspectRatioSelector';

export default function PreviewPanel() {
  const clips = useTimelineStore((s) => s.clips);
  const overlays = useTextOverlayStore((s) => s.overlays);
  const playhead = useTimelineStore((s) => s.playhead);
  const setPlayhead = useTimelineStore((s) => s.setPlayhead);
  const mediaItems = useMediaStore((s) => s.items);

  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const pause = usePlaybackStore((s) => s.pause);
  const masterVolume = usePlaybackStore((s) => s.masterVolume);
  const setMasterVolume = usePlaybackStore((s) => s.setMasterVolume);

  const selectedPreset = useAspectRatioStore((s) => s.selectedPreset);
  const customWidth = useAspectRatioStore((s) => s.customWidth);
  const customHeight = useAspectRatioStore((s) => s.customHeight);

  const duration = useMemo(
    () =>
      Math.max(
        clips.reduce((max, c) => Math.max(max, c.startTime + c.duration), 0),
        overlays.reduce((max, o) => Math.max(max, o.startTime + o.duration), 0),
      ),
    [clips, overlays],
  );
  const isPlayable = duration > 0;

  useTimelinePlayback(duration);

  const activeVideoMedia = useMemo(() => {
    const active = clips.find((c) => {
      if (playhead < c.startTime || playhead >= c.startTime + c.duration) return false;
      const media = mediaItems.find((m) => m.id === c.mediaItemId);
      return media && media.type !== 'audio';
    });
    return active ? mediaItems.find((m) => m.id === active.mediaItemId) ?? null : null;
  }, [clips, mediaItems, playhead]);

  const fps = activeVideoMedia?.fps ?? 30;

  const originalRatio =
    activeVideoMedia?.width && activeVideoMedia?.height
      ? activeVideoMedia.width / activeVideoMedia.height
      : 16 / 9;

  const ratio = useMemo(() => {
    if (selectedPreset === 'Original') return originalRatio;
    if (selectedPreset === 'Custom') return (customWidth || 1) / (customHeight || 1);
    return ASPECT_RATIO_PRESETS.find((p) => p.name === selectedPreset)?.ratio ?? 16 / 9;
  }, [selectedPreset, customWidth, customHeight, originalRatio]);

  const letterboxRef = useRef<HTMLDivElement>(null);
  const [boxSize, setBoxSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = letterboxRef.current;
    if (!el) return;
    const compute = () => {
      const { width: cw, height: ch } = el.getBoundingClientRect();
      if (cw <= 0 || ch <= 0) return;
      if (cw / ch > ratio) setBoxSize({ width: ch * ratio, height: ch });
      else setBoxSize({ width: cw, height: cw / ratio });
    };
    compute();
    const observer = new ResizeObserver(compute);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ratio]);

  const togglePlayGuarded = () => {
    if (isPlayable) togglePlay();
  };

  const stop = () => {
    pause();
  };

  const skipToStart = () => setPlayhead(0);
  const skipToEnd = () => setPlayhead(duration);

  const stepFrame = (direction: 1 | -1) => {
    pause();
    const frameTime = 1 / fps;
    setPlayhead(Math.min(Math.max(playhead + direction * frameTime, 0), duration));
  };

  const handleFullscreen = () => {
    const el = letterboxRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen();
  };

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (!isPlayable) return;
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayGuarded();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        stepFrame(-1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        stepFrame(1);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg">
      <div
        ref={letterboxRef}
        className="relative flex flex-1 min-h-0 items-center justify-center overflow-hidden bg-bg"
      >
        {isPlayable ? (
          <div style={{ width: boxSize.width, height: boxSize.height }} className="relative">
            <TimelineCompositePreview />
            <ClipTransformOverlay canvasWidth={boxSize.width} canvasHeight={boxSize.height} />
          </div>
        ) : (
          <p className="text-sm text-text-secondary">Add clips to the timeline to preview</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-3 border-t border-border px-3 py-2">
        <TransportButton label="Skip to start" onClick={skipToStart} disabled={!isPlayable}>
          <SkipStartIcon />
        </TransportButton>
        <TransportButton label="Step backward one frame" onClick={() => stepFrame(-1)} disabled={!isPlayable}>
          <StepBackIcon />
        </TransportButton>
        <TransportButton label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlayGuarded} disabled={!isPlayable}>
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </TransportButton>
        <TransportButton label="Stop" onClick={stop} disabled={!isPlayable}>
          <StopIcon />
        </TransportButton>
        <TransportButton label="Step forward one frame" onClick={() => stepFrame(1)} disabled={!isPlayable}>
          <StepForwardIcon />
        </TransportButton>
        <TransportButton label="Skip to end" onClick={skipToEnd} disabled={!isPlayable}>
          <SkipEndIcon />
        </TransportButton>

        <span className="ml-2 font-mono text-xs text-text-secondary">{formatTimecode(playhead, fps)}</span>

        <div className="ml-auto flex items-center gap-3">
          <AspectRatioSelector />
          <TransportButton label="Fullscreen" onClick={handleFullscreen} disabled={!isPlayable}>
            <FullscreenIcon />
          </TransportButton>
          <div className="flex items-center gap-2">
            <VolumeIcon />
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={masterVolume}
              onChange={(e) => setMasterVolume(Number(e.target.value))}
              className="w-24 accent-accent"
              aria-label="Preview monitor volume"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface TransportButtonProps {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: React.ReactNode;
}

function TransportButton({ label, onClick, disabled, children }: TransportButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-7 w-7 items-center justify-center rounded text-text-primary hover:bg-surface disabled:text-text-disabled disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
      <path d="M3 1.5v13l11-6.5z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
      <rect x="3" y="2" width="4" height="12" />
      <rect x="9" y="2" width="4" height="12" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
      <rect x="3" y="3" width="10" height="10" />
    </svg>
  );
}

function SkipStartIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
      <rect x="3" y="2" width="2" height="12" />
      <path d="M14 2v12L6 8z" />
    </svg>
  );
}

function SkipEndIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
      <rect x="11" y="2" width="2" height="12" />
      <path d="M2 2v12l8-6z" />
    </svg>
  );
}

function StepBackIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
      <path d="M13 2v12L4 8z" />
      <rect x="2" y="2" width="1.5" height="12" />
    </svg>
  );
}

function StepForwardIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
      <path d="M3 2v12l9-6z" />
      <rect x="12.5" y="2" width="1.5" height="12" />
    </svg>
  );
}

function VolumeIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-text-secondary" fill="currentColor">
      <path d="M2 6h3l4-3v10l-4-3H2z" />
      <path d="M11 5.5a3 3 0 0 1 0 5" stroke="currentColor" strokeWidth="1" fill="none" />
    </svg>
  );
}

function FullscreenIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.4">
      <path d="M2 5.5V2h3.5M14 5.5V2h-3.5M2 10.5V14h3.5M14 10.5V14h-3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
