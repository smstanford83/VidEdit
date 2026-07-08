import type { PointerEvent as ReactPointerEvent } from 'react';
import { useTimelineStore, DEFAULT_TRANSITION_DURATION, type TransitionType } from '../store/timelineStore';

const TRANSITIONS: { type: TransitionType; label: string }[] = [
  { type: 'fadeIn', label: 'Fade In' },
  { type: 'fadeOut', label: 'Fade Out' },
  { type: 'crossDissolve', label: 'Cross-dissolve' },
];

const DRAG_THRESHOLD_PX = 4;

export default function TransitionsPanel() {
  const handlePointerDown = (type: TransitionType) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;

    const findClipEl = (clientX: number, clientY: number) =>
      document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('[data-clip-id]') ?? null;

    const handleMove = (ev: PointerEvent) => {
      if (!dragging) {
        const movedEnough =
          Math.abs(ev.clientX - startX) > DRAG_THRESHOLD_PX || Math.abs(ev.clientY - startY) > DRAG_THRESHOLD_PX;
        if (!movedEnough) return;
        dragging = true;
        document.body.style.cursor = 'grabbing';
      }
    };

    const handleUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      document.body.style.cursor = '';
      if (!dragging) return;

      const clipEl = findClipEl(ev.clientX, ev.clientY);
      if (!clipEl?.dataset.clipId) return;
      const clipId = clipEl.dataset.clipId;
      const rect = clipEl.getBoundingClientRect();
      const edge: 'in' | 'out' = ev.clientX - rect.left < rect.width / 2 ? 'in' : 'out';

      if (type === 'fadeIn') {
        useTimelineStore.getState().setClipTransition(clipId, 'in', {
          type: 'fadeIn',
          duration: DEFAULT_TRANSITION_DURATION,
        });
      } else if (type === 'fadeOut') {
        useTimelineStore.getState().setClipTransition(clipId, 'out', {
          type: 'fadeOut',
          duration: DEFAULT_TRANSITION_DURATION,
        });
      } else {
        useTimelineStore.getState().applyCrossDissolve(clipId, edge, DEFAULT_TRANSITION_DURATION);
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  return (
    <div className="flex flex-col gap-2 p-3">
      <p className="text-xs text-text-secondary">
        Drag a transition onto a clip on the timeline. Fade In/Out apply to that clip; Cross-dissolve applies to the
        nearest cut point.
      </p>
      {TRANSITIONS.map(({ type, label }) => (
        <button
          key={type}
          type="button"
          onPointerDown={handlePointerDown(type)}
          className="cursor-grab rounded border border-border bg-surface px-3 py-2 text-left text-sm text-text-primary hover:bg-bg active:cursor-grabbing"
        >
          {label}
        </button>
      ))}
    </div>
  );
}
