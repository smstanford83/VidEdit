import { useTimelineStore, type Track, type TimelineClip } from './timelineStore';
import { useTextOverlayStore, type TextOverlay } from './textOverlayStore';

interface HistorySnapshot {
  tracks: Track[];
  clips: TimelineClip[];
  overlays: TextOverlay[];
}

const MAX_HISTORY = 50;

let undoStack: HistorySnapshot[] = [];
let redoStack: HistorySnapshot[] = [];
let isApplyingHistory = false;

let lastTracks = useTimelineStore.getState().tracks;
let lastClips = useTimelineStore.getState().clips;
let lastOverlays = useTextOverlayStore.getState().overlays;

function onPossibleChange(): void {
  const { tracks, clips } = useTimelineStore.getState();
  const { overlays } = useTextOverlayStore.getState();
  const changed = tracks !== lastTracks || clips !== lastClips || overlays !== lastOverlays;
  if (!changed) return;

  if (!isApplyingHistory) {
    undoStack.push({ tracks: lastTracks, clips: lastClips, overlays: lastOverlays });
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack = [];
  }

  lastTracks = tracks;
  lastClips = clips;
  lastOverlays = overlays;
}

useTimelineStore.subscribe(onPossibleChange);
useTextOverlayStore.subscribe(onPossibleChange);

function applySnapshot(snapshot: HistorySnapshot): void {
  isApplyingHistory = true;
  useTimelineStore.getState().restoreClipsAndTracks(snapshot.tracks, snapshot.clips);
  useTextOverlayStore.getState().loadOverlays(snapshot.overlays);
  isApplyingHistory = false;
  lastTracks = snapshot.tracks;
  lastClips = snapshot.clips;
  lastOverlays = snapshot.overlays;
}

export function undo(): void {
  const previous = undoStack.pop();
  if (!previous) return;
  redoStack.push({ tracks: lastTracks, clips: lastClips, overlays: lastOverlays });
  applySnapshot(previous);
}

export function redo(): void {
  const next = redoStack.pop();
  if (!next) return;
  undoStack.push({ tracks: lastTracks, clips: lastClips, overlays: lastOverlays });
  applySnapshot(next);
}

export function clearHistory(): void {
  undoStack = [];
  redoStack = [];
  lastTracks = useTimelineStore.getState().tracks;
  lastClips = useTimelineStore.getState().clips;
  lastOverlays = useTextOverlayStore.getState().overlays;
}
