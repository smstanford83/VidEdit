import type { PointerEvent as ReactPointerEvent } from 'react';
import { useTimelineStore } from '../store/timelineStore';
import { formatRulerTime, pickTickInterval } from './timelineUtils';

interface TimelineRulerProps {
  widthPx: number;
}

export default function TimelineRuler({ widthPx }: TimelineRulerProps) {
  const secondsPerPixel = useTimelineStore((s) => s.secondsPerPixel);
  const setPlayhead = useTimelineStore((s) => s.setPlayhead);

  const totalSeconds = widthPx * secondsPerPixel;
  const interval = pickTickInterval(secondsPerPixel);
  const tickCount = Math.floor(totalSeconds / interval);
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => i * interval);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const update = (clientX: number) => setPlayhead(Math.max(0, (clientX - rect.left) * secondsPerPixel));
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
      className="relative h-6 shrink-0 cursor-pointer bg-panel"
      style={{ width: widthPx }}
      onPointerDown={handlePointerDown}
    >
      {ticks.map((t) => (
        <div key={t} className="absolute top-0" style={{ left: t / secondsPerPixel }}>
          <div className="h-1.5 w-px bg-text-disabled" />
          <span className="ml-1 text-[10px] leading-none text-text-disabled">{formatRulerTime(t)}</span>
        </div>
      ))}
    </div>
  );
}
