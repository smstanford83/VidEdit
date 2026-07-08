import { useEffect, useMemo, useRef, useState } from 'react';
import { useTimelineStore, MIN_SECONDS_PER_PIXEL, MAX_SECONDS_PER_PIXEL } from '../store/timelineStore';
import { useTextOverlayStore } from '../store/textOverlayStore';
import TimelineRuler from './TimelineRuler';
import TimelineTrack from './TimelineTrack';

const LABEL_WIDTH = 96;
const MIN_TIMELINE_SECONDS = 60;
const TRAILING_BUFFER_SECONDS = 30;

export default function Timeline() {
  const tracks = useTimelineStore((s) => s.tracks);
  const clips = useTimelineStore((s) => s.clips);
  const playhead = useTimelineStore((s) => s.playhead);
  const secondsPerPixel = useTimelineStore((s) => s.secondsPerPixel);
  const setZoom = useTimelineStore((s) => s.setZoom);
  const selectedClipId = useTimelineStore((s) => s.selectedClipId);
  const removeClip = useTimelineStore((s) => s.removeClip);
  const splitClipAt = useTimelineStore((s) => s.splitClipAt);
  const selectClip = useTimelineStore((s) => s.selectClip);
  const trimClip = useTimelineStore((s) => s.trimClip);

  const overlays = useTextOverlayStore((s) => s.overlays);
  const selectedOverlayId = useTextOverlayStore((s) => s.selectedOverlayId);
  const removeOverlay = useTextOverlayStore((s) => s.removeOverlay);
  const selectOverlay = useTextOverlayStore((s) => s.selectOverlay);
  const addOverlay = useTextOverlayStore((s) => s.addOverlay);

  const overlayTrack = tracks.find((t) => t.type === 'overlay');

  const maxClipEnd = useMemo(
    () =>
      Math.max(
        clips.reduce((max, c) => Math.max(max, c.startTime + c.duration), 0),
        overlays.reduce((max, o) => Math.max(max, o.startTime + o.duration), 0),
      ),
    [clips, overlays],
  );
  const totalSeconds = Math.max(MIN_TIMELINE_SECONDS, maxClipEnd + TRAILING_BUFFER_SECONDS);
  const contentWidthPx = totalSeconds / secondsPerPixel;

  const scrollRef = useRef<HTMLDivElement>(null);
  const [containerWidthPx, setContainerWidthPx] = useState(0);
  const widthPx = Math.max(contentWidthPx, containerWidthPx - LABEL_WIDTH);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setContainerWidthPx(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const handleWheelNative = (e: globalThis.WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.15 : 1 / 1.15;
      setZoom(useTimelineStore.getState().secondsPerPixel * factor);
    };
    el.addEventListener('wheel', handleWheelNative, { passive: false });
    return () => el.removeEventListener('wheel', handleWheelNative);
  }, [setZoom]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Delete') {
        if (selectedClipId) {
          e.preventDefault();
          removeClip(selectedClipId);
        } else if (selectedOverlayId) {
          e.preventDefault();
          removeOverlay(selectedOverlayId);
        }
      } else if ((e.key === 'i' || e.key === 'I') && selectedClipId) {
        e.preventDefault();
        trimClip(selectedClipId, 'start', useTimelineStore.getState().playhead);
      } else if ((e.key === 'o' || e.key === 'O') && selectedClipId) {
        e.preventDefault();
        trimClip(selectedClipId, 'end', useTimelineStore.getState().playhead);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedClipId, removeClip, selectedOverlayId, removeOverlay, trimClip]);

  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null;
  const canSplit =
    selectedClip !== null && playhead > selectedClip.startTime && playhead < selectedClip.startTime + selectedClip.duration;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col border-t border-border bg-panel">
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-2 py-1">
        <button
          type="button"
          disabled={!canSplit}
          onClick={() => selectedClipId && splitClipAt(selectedClipId, playhead)}
          className="rounded px-2 py-1 text-xs text-text-primary hover:bg-surface disabled:text-text-disabled disabled:hover:bg-transparent"
        >
          Split at Playhead
        </button>
        <button
          type="button"
          disabled={!overlayTrack}
          onClick={() => overlayTrack && addOverlay({ trackId: overlayTrack.id, startTime: playhead })}
          className="rounded px-2 py-1 text-xs text-text-primary hover:bg-surface disabled:text-text-disabled disabled:hover:bg-transparent"
        >
          Add Text
        </button>
        <button
          type="button"
          disabled={!selectedClipId && !selectedOverlayId}
          onClick={() => {
            if (selectedClipId) removeClip(selectedClipId);
            else if (selectedOverlayId) removeOverlay(selectedOverlayId);
          }}
          className="rounded px-2 py-1 text-xs text-text-primary hover:bg-surface disabled:text-text-disabled disabled:hover:bg-transparent"
        >
          Delete
        </button>

        <div className="ml-auto flex items-center gap-1.5">
          <ZoomIcon small />
          <input
            type="range"
            min={MIN_SECONDS_PER_PIXEL}
            max={MAX_SECONDS_PER_PIXEL}
            step={0.05}
            value={MAX_SECONDS_PER_PIXEL + MIN_SECONDS_PER_PIXEL - secondsPerPixel}
            onChange={(e) => setZoom(MAX_SECONDS_PER_PIXEL + MIN_SECONDS_PER_PIXEL - Number(e.target.value))}
            className="w-28 accent-accent"
            aria-label="Timeline zoom"
          />
          <ZoomIcon />
        </div>
      </div>

      <div
        ref={scrollRef}
        className="min-w-0 flex-1 overflow-auto"
        onPointerDown={() => {
          selectClip(null);
          selectOverlay(null);
        }}
      >
        <div className="relative" style={{ width: LABEL_WIDTH + widthPx }}>
          <div className="flex">
            <div className="sticky left-0 z-20 h-6 w-24 shrink-0 border-r border-b border-border bg-panel" />
            <TimelineRuler widthPx={widthPx} />
          </div>
          {tracks.map((track) => (
            <div key={track.id} className="flex">
              <div className="sticky left-0 z-10 flex h-14 w-24 shrink-0 items-center border-r border-b border-border bg-panel px-2 text-xs text-text-secondary">
                {track.name}
              </div>
              <TimelineTrack track={track} widthPx={widthPx} />
            </div>
          ))}
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-30 w-px bg-accent"
            style={{ left: LABEL_WIDTH + playhead / secondsPerPixel }}
          />
        </div>
      </div>
    </div>
  );
}

function ZoomIcon({ small }: { small?: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={`shrink-0 text-text-secondary ${small ? 'h-3 w-3' : 'h-3.5 w-3.5'}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      <circle cx="7" cy="7" r="5" />
      <path d="M11 11L14.5 14.5" strokeLinecap="round" />
      {small ? <path d="M5 7h4" strokeLinecap="round" /> : <path d="M7 5v4M5 7h4" strokeLinecap="round" />}
    </svg>
  );
}
