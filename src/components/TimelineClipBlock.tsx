import { useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { useTimelineStore, type TimelineClip } from '../store/timelineStore';
import { useMediaStore } from '../store/mediaStore';
import { useTextOverlayStore } from '../store/textOverlayStore';
import { useDragStore } from '../store/dragStore';
import { snapTime, snapClipMove, isTrackCompatible } from './timelineUtils';
import { toMediaUrl } from './mediaUtils';

interface TimelineClipBlockProps {
  clip: TimelineClip;
  otherClips: TimelineClip[];
}

export default function TimelineClipBlock({ clip, otherClips }: TimelineClipBlockProps) {
  const secondsPerPixel = useTimelineStore((s) => s.secondsPerPixel);
  const selectedClipId = useTimelineStore((s) => s.selectedClipId);
  const selectClip = useTimelineStore((s) => s.selectClip);
  const moveClip = useTimelineStore((s) => s.moveClip);
  const trimClip = useTimelineStore((s) => s.trimClip);
  const mediaItem = useMediaStore((s) => s.items.find((i) => i.id === clip.mediaItemId));

  const [previewStartTime, setPreviewStartTime] = useState<number | null>(null);
  const [previewDuration, setPreviewDuration] = useState<number | null>(null);

  const isSelected = selectedClipId === clip.id;
  const startTime = previewStartTime ?? clip.startTime;
  const duration = previewDuration ?? clip.duration;

  const left = startTime / secondsPerPixel;
  const width = Math.max(4, duration / secondsPerPixel);

  const snapTargets = otherClips.flatMap((c) => [c.startTime, c.startTime + c.duration]);

  const waveformStyle: CSSProperties | undefined =
    mediaItem?.type === 'audio' && mediaItem.waveformPath && mediaItem.duration > 0
      ? {
          backgroundImage: `url(${toMediaUrl(mediaItem.waveformPath)})`,
          backgroundRepeat: 'no-repeat',
          backgroundSize: `${mediaItem.duration / secondsPerPixel}px 100%`,
          backgroundPosition: `${-(clip.sourceIn / secondsPerPixel)}px 0`,
        }
      : undefined;

  const thumbnailStyle: CSSProperties | undefined =
    mediaItem && mediaItem.type !== 'audio' && mediaItem.thumbnailPath
      ? {
          backgroundImage: `url(${toMediaUrl(mediaItem.thumbnailPath)})`,
          backgroundRepeat: 'repeat-x',
          backgroundSize: 'auto 100%',
          backgroundPosition: `${-(clip.sourceIn / secondsPerPixel)}px 0`,
        }
      : undefined;

  const handleBodyPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).dataset.handle) return;
    e.stopPropagation();
    selectClip(clip.id);
    useTextOverlayStore.getState().selectOverlay(null);
    const startClientX = e.clientX;
    const originalStart = clip.startTime;
    let latestStart = originalStart;
    let latestTrackId = clip.trackId;

    const findTrackEl = (clientX: number, clientY: number) =>
      document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('[data-track-id]') ?? null;

    const handleMove = (ev: PointerEvent) => {
      const deltaPx = ev.clientX - startClientX;
      const rawStart = Math.max(0, originalStart + deltaPx * secondsPerPixel);
      const snapped = snapClipMove(rawStart, clip.duration, [...snapTargets, Math.round(rawStart)], 8, secondsPerPixel);
      latestStart = snapped;
      setPreviewStartTime(snapped);

      const trackEl = findTrackEl(ev.clientX, ev.clientY);
      const trackType = trackEl?.dataset.trackType as 'video' | 'audio' | 'overlay' | undefined;
      if (trackEl?.dataset.trackId && trackType && mediaItem && isTrackCompatible(trackType, mediaItem.type)) {
        latestTrackId = trackEl.dataset.trackId;
        useDragStore.getState().setHoveredTrack(latestTrackId);
      } else {
        useDragStore.getState().setHoveredTrack(null);
      }
    };
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      useDragStore.getState().setHoveredTrack(null);
      moveClip(clip.id, latestStart, latestTrackId);
      setPreviewStartTime(null);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleTrimStart = (edge: 'start' | 'end') => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    selectClip(clip.id);
    const startClientX = e.clientX;
    const originalStart = clip.startTime;
    const originalDuration = clip.duration;
    const maxSourceRemaining = mediaItem && mediaItem.type !== 'image' ? mediaItem.duration - clip.sourceIn : Infinity;
    const maxDuration = maxSourceRemaining / clip.speed;
    let latestStart = originalStart;
    let latestDuration = originalDuration;

    const handleMove = (ev: PointerEvent) => {
      const deltaSeconds = (ev.clientX - startClientX) * secondsPerPixel;

      if (edge === 'start') {
        const maxStart = originalStart + originalDuration - 0.2;
        const candidate = Math.min(Math.max(0, originalStart + deltaSeconds), maxStart);
        const snapped = snapTime(candidate, snapTargets, 8, secondsPerPixel);
        latestStart = snapped;
        latestDuration = originalStart + originalDuration - snapped;
        setPreviewStartTime(snapped);
        setPreviewDuration(latestDuration);
      } else {
        const minEnd = originalStart + 0.2;
        const candidateEnd = Math.max(originalStart + originalDuration + deltaSeconds, minEnd);
        const snapped = snapTime(candidateEnd, snapTargets, 8, secondsPerPixel);
        latestDuration = Math.min(snapped - originalStart, maxDuration);
        setPreviewDuration(latestDuration);
      }
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      if (edge === 'start') {
        trimClip(clip.id, 'start', latestStart);
      } else {
        trimClip(clip.id, 'end', originalStart + latestDuration);
      }
      setPreviewStartTime(null);
      setPreviewDuration(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  return (
    <div
      data-clip-id={clip.id}
      onPointerDown={handleBodyPointerDown}
      className={`absolute top-1 bottom-1 flex items-center overflow-hidden rounded px-1 text-xs select-none ${
        isSelected ? 'ring-2 ring-accent bg-accent/20 text-text-primary' : 'bg-surface text-text-secondary'
      }`}
      style={{ left, width, ...(waveformStyle ?? thumbnailStyle) }}
    >
      <div
        data-handle="start"
        onPointerDown={handleTrimStart('start')}
        className="absolute left-0 top-0 h-full w-1.5 cursor-ew-resize"
      />
      {clip.transitionIn && <TransitionBadge transition={clip.transitionIn} side="left" />}
      <span className={`truncate rounded px-1 text-xs ${thumbnailStyle ? 'bg-black/40 text-white' : ''}`}>
        {mediaItem?.fileName ?? 'Clip'}
      </span>
      {clip.audio.muted && <MutedIcon />}
      {clip.transitionOut && <TransitionBadge transition={clip.transitionOut} side="right" />}
      <div
        data-handle="end"
        onPointerDown={handleTrimStart('end')}
        className="absolute right-0 top-0 h-full w-1.5 cursor-ew-resize"
      />
    </div>
  );
}

const TRANSITION_LABELS: Record<string, string> = {
  fadeIn: 'Fade In',
  fadeOut: 'Fade Out',
  crossDissolve: 'Cross-dissolve',
};

function TransitionBadge({
  transition,
  side,
}: {
  transition: { type: string; duration: number };
  side: 'left' | 'right';
}) {
  return (
    <div
      title={`${TRANSITION_LABELS[transition.type] ?? transition.type} (${transition.duration.toFixed(1)}s)`}
      className={`absolute top-0 bottom-0 z-10 w-3 bg-accent/50 ${side === 'left' ? 'left-1.5' : 'right-1.5'}`}
      style={{
        clipPath: side === 'left' ? 'polygon(0 0, 100% 50%, 0 100%)' : 'polygon(100% 0, 0 50%, 100% 100%)',
      }}
    />
  );
}

function MutedIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3 w-3 shrink-0 text-text-secondary" fill="currentColor">
      <path d="M2 6v4h3l4 3V3L5 6H2z" />
      <path d="M11 5l4 6M15 5l-4 6" stroke="currentColor" strokeWidth="1.3" fill="none" />
    </svg>
  );
}
