import { useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useTimelineStore } from '../store/timelineStore';
import { useTextOverlayStore, type TextOverlay } from '../store/textOverlayStore';
import { snapTime } from './timelineUtils';

interface TextOverlayBlockProps {
  overlay: TextOverlay;
  otherOverlays: TextOverlay[];
}

export default function TextOverlayBlock({ overlay, otherOverlays }: TextOverlayBlockProps) {
  const secondsPerPixel = useTimelineStore((s) => s.secondsPerPixel);
  const selectClip = useTimelineStore((s) => s.selectClip);
  const selectedOverlayId = useTextOverlayStore((s) => s.selectedOverlayId);
  const selectOverlay = useTextOverlayStore((s) => s.selectOverlay);
  const moveOverlay = useTextOverlayStore((s) => s.moveOverlay);
  const trimOverlay = useTextOverlayStore((s) => s.trimOverlay);

  const [previewStartTime, setPreviewStartTime] = useState<number | null>(null);
  const [previewDuration, setPreviewDuration] = useState<number | null>(null);

  const isSelected = selectedOverlayId === overlay.id;
  const startTime = previewStartTime ?? overlay.startTime;
  const duration = previewDuration ?? overlay.duration;

  const left = startTime / secondsPerPixel;
  const width = Math.max(4, duration / secondsPerPixel);

  const snapTargets = otherOverlays.flatMap((o) => [o.startTime, o.startTime + o.duration]);

  const selectThis = () => {
    selectClip(null);
    selectOverlay(overlay.id);
  };

  const handleBodyPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).dataset.handle) return;
    e.stopPropagation();
    selectThis();
    const startClientX = e.clientX;
    const originalStart = overlay.startTime;
    let latestStart = originalStart;

    const handleMove = (ev: PointerEvent) => {
      const deltaPx = ev.clientX - startClientX;
      const rawStart = Math.max(0, originalStart + deltaPx * secondsPerPixel);
      const snapped = snapTime(rawStart, [...snapTargets, Math.round(rawStart)], 8, secondsPerPixel);
      latestStart = snapped;
      setPreviewStartTime(snapped);
    };
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      moveOverlay(overlay.id, latestStart);
      setPreviewStartTime(null);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleTrimStart = (edge: 'start' | 'end') => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    selectThis();
    const startClientX = e.clientX;
    const originalStart = overlay.startTime;
    const originalDuration = overlay.duration;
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
        latestDuration = snapped - originalStart;
        setPreviewDuration(latestDuration);
      }
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      if (edge === 'start') {
        trimOverlay(overlay.id, 'start', latestStart);
      } else {
        trimOverlay(overlay.id, 'end', originalStart + latestDuration);
      }
      setPreviewStartTime(null);
      setPreviewDuration(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  return (
    <div
      onPointerDown={handleBodyPointerDown}
      className={`absolute top-1 bottom-1 flex items-center overflow-hidden rounded border px-1 text-xs select-none ${
        isSelected ? 'border-accent bg-accent/20 text-text-primary' : 'border-border bg-surface text-text-secondary'
      }`}
      style={{ left, width }}
    >
      <div
        data-handle="start"
        onPointerDown={handleTrimStart('start')}
        className="absolute left-0 top-0 h-full w-1.5 cursor-ew-resize"
      />
      <span className="truncate px-1">T: {overlay.text}</span>
      <div
        data-handle="end"
        onPointerDown={handleTrimStart('end')}
        className="absolute right-0 top-0 h-full w-1.5 cursor-ew-resize"
      />
    </div>
  );
}
