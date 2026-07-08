import { useEffect } from 'react';
import { useTimelineStore } from '../store/timelineStore';
import { usePlaybackStore } from '../store/playbackStore';

export function useTimelinePlayback(maxDuration: number): void {
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const pause = usePlaybackStore((s) => s.pause);

  useEffect(() => {
    if (!isPlaying) return;

    let rafId: number;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const deltaSeconds = (now - lastTime) / 1000;
      lastTime = now;
      const next = useTimelineStore.getState().playhead + deltaSeconds;

      if (next >= maxDuration) {
        useTimelineStore.getState().setPlayhead(maxDuration);
        pause();
        return;
      }

      useTimelineStore.getState().setPlayhead(next);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, maxDuration, pause]);
}
