import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { useTimelineStore } from '../store/timelineStore';
import { useMediaStore } from '../store/mediaStore';
import { containFit } from './mediaUtils';

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

interface ClipTransformOverlayProps {
  canvasWidth: number;
  canvasHeight: number;
}

const HANDLE_POSITIONS: { key: string; top: string; left: string }[] = [
  { key: 'nw', top: '0%', left: '0%' },
  { key: 'n', top: '0%', left: '50%' },
  { key: 'ne', top: '0%', left: '100%' },
  { key: 'e', top: '50%', left: '100%' },
  { key: 'se', top: '100%', left: '100%' },
  { key: 's', top: '100%', left: '50%' },
  { key: 'sw', top: '100%', left: '0%' },
  { key: 'w', top: '50%', left: '0%' },
];

export default function ClipTransformOverlay({ canvasWidth, canvasHeight }: ClipTransformOverlayProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const selectedClipId = useTimelineStore((s) => s.selectedClipId);
  const clips = useTimelineStore((s) => s.clips);
  const playhead = useTimelineStore((s) => s.playhead);
  const mediaItems = useMediaStore((s) => s.items);
  const updateClipPlacement = useTimelineStore((s) => s.updateClipPlacement);

  const clip = clips.find((c) => c.id === selectedClipId) ?? null;
  const media = clip ? mediaItems.find((m) => m.id === clip.mediaItemId) ?? null : null;
  const isActive = clip !== null && playhead >= clip.startTime && playhead < clip.startTime + clip.duration;

  if (!clip || !media || !isActive || media.type === 'audio' || canvasWidth <= 0 || canvasHeight <= 0) {
    return null;
  }

  const base = containFit(canvasWidth, canvasHeight, media.width || 16, media.height || 9);
  const boxWidth = base.width * clip.placement.scale;
  const boxHeight = base.height * clip.placement.scale;
  const centerX = canvasWidth / 2 + (clip.placement.x / 100) * canvasWidth;
  const centerY = canvasHeight / 2 + (clip.placement.y / 100) * canvasHeight;

  const getScreenCenter = () => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: rect.left + centerX, y: rect.top + centerY };
  };

  const handleBodyPointerDown = (e: ReactPointerEvent) => {
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const initial = { ...clip.placement };

    const move = (ev: PointerEvent) => {
      const dx = ((ev.clientX - startX) / canvasWidth) * 100;
      const dy = ((ev.clientY - startY) / canvasHeight) * 100;
      updateClipPlacement(clip.id, { x: initial.x + dx, y: initial.y + dy });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const handleScalePointerDown = (e: ReactPointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const { x: screenCenterX, y: screenCenterY } = getScreenCenter();
    const dist0 = Math.hypot(e.clientX - screenCenterX, e.clientY - screenCenterY) || 1;
    const initialScale = clip.placement.scale;

    const move = (ev: PointerEvent) => {
      const dist1 = Math.hypot(ev.clientX - screenCenterX, ev.clientY - screenCenterY);
      updateClipPlacement(clip.id, { scale: clamp(initialScale * (dist1 / dist0), 0.1, 5) });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const handleRotatePointerDown = (e: ReactPointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const { x: screenCenterX, y: screenCenterY } = getScreenCenter();

    const SNAP_THRESHOLD_DEG = 4;

    const move = (ev: PointerEvent) => {
      const angle = (Math.atan2(ev.clientY - screenCenterY, ev.clientX - screenCenterX) * 180) / Math.PI;
      const rawRotation = angle - 90;
      const nearestSnap = Math.round(rawRotation / 90) * 90;
      const rotation = Math.abs(rawRotation - nearestSnap) <= SNAP_THRESHOLD_DEG ? nearestSnap : rawRotation;
      updateClipPlacement(clip.id, { rotation });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <div ref={overlayRef} className="pointer-events-none absolute inset-0">
      <div
        className="pointer-events-auto absolute"
        style={{
          left: centerX - boxWidth / 2,
          top: centerY - boxHeight / 2,
          width: boxWidth,
          height: boxHeight,
          transform: `rotate(${clip.placement.rotation}deg)`,
        }}
      >
        <div
          onPointerDown={handleBodyPointerDown}
          className="absolute inset-0 cursor-move border border-accent"
        />

        <div className="absolute left-1/2 top-full h-7 w-px -translate-x-1/2 bg-accent" />
        <button
          type="button"
          onPointerDown={handleRotatePointerDown}
          aria-label="Rotate clip"
          className="absolute left-1/2 top-full flex h-4 w-4 -translate-x-1/2 translate-y-7 cursor-grab items-center justify-center rounded-full border border-accent bg-panel"
        >
          <RotateIcon />
        </button>

        {HANDLE_POSITIONS.map((handle) => (
          <div
            key={handle.key}
            onPointerDown={handleScalePointerDown}
            style={{ top: handle.top, left: handle.left, cursor: `${handle.key}-resize` }}
            className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 border border-accent bg-white"
          />
        ))}
      </div>
    </div>
  );
}

function RotateIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-2.5 w-2.5 text-accent" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M3 8a5 5 0 1 1 1.5 3.5" strokeLinecap="round" />
      <path d="M3 11.5V8h3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
