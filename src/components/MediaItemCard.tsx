import type { PointerEvent as ReactPointerEvent } from 'react';
import type { MediaItem } from '../store/mediaStore';
import { useTimelineStore, DEFAULT_IMAGE_DURATION } from '../store/timelineStore';
import { useDragStore } from '../store/dragStore';
import { toMediaUrl, formatDuration } from './mediaUtils';
import { isTrackCompatible, snapTime } from './timelineUtils';

interface MediaItemCardProps {
  item: MediaItem;
  selected: boolean;
  onSelect: () => void;
}

const DRAG_THRESHOLD_PX = 4;

export default function MediaItemCard({ item, selected, onSelect }: MediaItemCardProps) {
  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;

    const findTrackEl = (clientX: number, clientY: number) =>
      document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('[data-track-id]') ?? null;

    const handleMove = (ev: PointerEvent) => {
      if (!dragging) {
        const movedEnough = Math.abs(ev.clientX - startX) > DRAG_THRESHOLD_PX || Math.abs(ev.clientY - startY) > DRAG_THRESHOLD_PX;
        if (!movedEnough) return;
        dragging = true;
        useDragStore.getState().setDragging(item.id);
        document.body.style.cursor = 'grabbing';
      }
      const trackEl = findTrackEl(ev.clientX, ev.clientY);
      useDragStore.getState().setHoveredTrack(trackEl?.dataset.trackId ?? null);
    };

    const handleUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      document.body.style.cursor = '';
      useDragStore.getState().setDragging(null);
      useDragStore.getState().setHoveredTrack(null);
      if (!dragging) return;

      const trackEl = findTrackEl(ev.clientX, ev.clientY);
      if (!trackEl) return;
      const trackId = trackEl.dataset.trackId;
      const trackType = trackEl.dataset.trackType as 'video' | 'audio' | 'overlay' | undefined;
      if (!trackId || !trackType || !isTrackCompatible(trackType, item.type)) return;

      const state = useTimelineStore.getState();
      const rect = trackEl.getBoundingClientRect();
      const dropX = ev.clientX - rect.left;
      const rawStart = dropX * state.secondsPerPixel;
      const duration = item.duration > 0 ? item.duration : DEFAULT_IMAGE_DURATION;
      const clipsOnTrack = state.clips.filter((c) => c.trackId === trackId);
      const snapTargets = clipsOnTrack.flatMap((c) => [c.startTime, c.startTime + c.duration]);
      snapTargets.push(Math.round(rawStart));
      const startTime = snapTime(rawStart, snapTargets, 8, state.secondsPerPixel);

      state.addClip({ mediaItemId: item.id, trackId, startTime, duration, sourceIn: 0, sourceOut: duration });
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onClick={onSelect}
      className={`flex w-full items-center gap-2 rounded p-2 text-left ${
        selected ? 'bg-surface' : 'hover:bg-surface'
      }`}
    >
      <div className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded bg-bg">
        {item.thumbnailPath ? (
          <img
            src={toMediaUrl(item.thumbnailPath)}
            alt=""
            draggable={false}
            className="h-full w-full object-cover"
          />
        ) : (
          <WaveformIcon />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-text-primary">{item.fileName}</p>
        <p className="text-xs text-text-secondary">
          {formatDuration(item.duration)}
          {item.width && item.height ? ` · ${item.width}×${item.height}` : ''}
        </p>
      </div>
    </button>
  );
}

function WaveformIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 text-text-secondary" fill="currentColor">
      <rect x="2" y="9" width="2" height="6" />
      <rect x="6" y="5" width="2" height="14" />
      <rect x="10" y="2" width="2" height="20" />
      <rect x="14" y="6" width="2" height="12" />
      <rect x="18" y="9" width="2" height="6" />
      <rect x="22" y="11" width="2" height="2" />
    </svg>
  );
}
