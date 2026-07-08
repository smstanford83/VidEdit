import { useMemo, type PointerEvent as ReactPointerEvent } from 'react';
import { useTimelineStore, type Track } from '../store/timelineStore';
import { useTextOverlayStore } from '../store/textOverlayStore';
import { useDragStore } from '../store/dragStore';
import TimelineClipBlock from './TimelineClipBlock';
import TextOverlayBlock from './TextOverlayBlock';

interface TimelineTrackProps {
  track: Track;
  widthPx: number;
}

export default function TimelineTrack({ track, widthPx }: TimelineTrackProps) {
  const allClips = useTimelineStore((s) => s.clips);
  const clips = useMemo(() => allClips.filter((c) => c.trackId === track.id), [allClips, track.id]);
  const allOverlays = useTextOverlayStore((s) => s.overlays);
  const overlays = useMemo(
    () => allOverlays.filter((o) => o.trackId === track.id),
    [allOverlays, track.id],
  );
  const isHovered = useDragStore((s) => s.hoveredTrackId === track.id);

  const handleTrackPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const trackEl = e.currentTarget;
    const update = (clientX: number) => {
      const rect = trackEl.getBoundingClientRect();
      const secondsPerPixel = useTimelineStore.getState().secondsPerPixel;
      useTimelineStore.getState().setPlayhead((clientX - rect.left) * secondsPerPixel);
    };
    update(e.clientX);

    const handleMove = (ev: PointerEvent) => update(ev.clientX);
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  return (
    <div
      data-track-id={track.id}
      data-track-type={track.type}
      onPointerDown={handleTrackPointerDown}
      className={`relative h-14 shrink-0 border-b border-border ${isHovered ? 'bg-surface' : ''}`}
      style={{ width: widthPx }}
    >
      {track.type === 'overlay'
        ? overlays.map((overlay) => (
            <TextOverlayBlock
              key={overlay.id}
              overlay={overlay}
              otherOverlays={overlays.filter((o) => o.id !== overlay.id)}
            />
          ))
        : clips.map((clip) => (
            <TimelineClipBlock key={clip.id} clip={clip} otherClips={clips.filter((c) => c.id !== clip.id)} />
          ))}
    </div>
  );
}
