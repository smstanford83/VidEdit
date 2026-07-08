import { create } from 'zustand';

export type TrackType = 'video' | 'audio' | 'overlay';

export interface Track {
  id: string;
  type: TrackType;
  name: string;
}

export interface ClipCrop {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface ClipEffects {
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  opacity: number;
  flipHorizontal: boolean;
  flipVertical: boolean;
  rotation: 0 | 90 | 180 | 270;
  crop: ClipCrop;
}

export const DEFAULT_CLIP_EFFECTS: ClipEffects = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  opacity: 100,
  flipHorizontal: false,
  flipVertical: false,
  rotation: 0,
  crop: { left: 0, right: 0, top: 0, bottom: 0 },
};

export interface ClipAudio {
  volume: number;
  muted: boolean;
  fadeInSeconds: number;
  fadeOutSeconds: number;
}

export const DEFAULT_CLIP_AUDIO: ClipAudio = {
  volume: 100,
  muted: false,
  fadeInSeconds: 0,
  fadeOutSeconds: 0,
};

export interface ClipPlacement {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export const DEFAULT_CLIP_PLACEMENT: ClipPlacement = {
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
};

export type TransitionType = 'fadeIn' | 'fadeOut' | 'crossDissolve';

export interface ClipTransition {
  type: TransitionType;
  duration: number;
}

export const MIN_TRANSITION_DURATION = 0.1;
export const MAX_TRANSITION_DURATION = 5.0;
export const DEFAULT_TRANSITION_DURATION = 1.0;

export const SPEED_OPTIONS = [0.25, 0.5, 1, 2, 4] as const;
export type ClipSpeed = (typeof SPEED_OPTIONS)[number];

export interface TimelineClip {
  id: string;
  mediaItemId: string;
  trackId: string;
  startTime: number;
  duration: number;
  sourceIn: number;
  sourceOut: number;
  effects: ClipEffects;
  audio: ClipAudio;
  placement: ClipPlacement;
  transitionIn: ClipTransition | null;
  transitionOut: ClipTransition | null;
  speed: ClipSpeed;
  reversed: boolean;
}

export const MIN_SECONDS_PER_PIXEL = 0.05;
export const MAX_SECONDS_PER_PIXEL = 10;
export const DEFAULT_SECONDS_PER_PIXEL = 0.25;
export const DEFAULT_IMAGE_DURATION = 5;

interface AddClipInput {
  mediaItemId: string;
  trackId: string;
  startTime: number;
  duration: number;
  sourceIn: number;
  sourceOut: number;
}

interface TimelineState {
  tracks: Track[];
  clips: TimelineClip[];
  playhead: number;
  secondsPerPixel: number;
  selectedClipId: string | null;

  addClip: (input: AddClipInput) => void;
  removeClip: (id: string) => void;
  moveClip: (id: string, newStartTime: number, newTrackId?: string) => void;
  trimClip: (id: string, edge: 'start' | 'end', newTime: number) => void;
  splitClipAt: (id: string, atTime: number) => void;
  updateClipEffects: (id: string, partial: Partial<ClipEffects>) => void;
  updateClipAudio: (id: string, partial: Partial<ClipAudio>) => void;
  updateClipPlacement: (id: string, partial: Partial<ClipPlacement>) => void;
  detachAudio: (id: string) => void;
  setClipTransition: (id: string, edge: 'in' | 'out', transition: ClipTransition | null) => void;
  applyCrossDissolve: (clipId: string, edge: 'in' | 'out', duration: number) => void;
  setClipSpeed: (id: string, speed: ClipSpeed) => void;
  setClipReversed: (id: string, reversed: boolean) => void;
  setPlayhead: (time: number) => void;
  setZoom: (secondsPerPixel: number) => void;
  selectClip: (id: string | null) => void;
  loadTimeline: (data: { tracks: Track[]; clips: TimelineClip[] }) => void;
  restoreClipsAndTracks: (tracks: Track[], clips: TimelineClip[]) => void;
  reset: () => void;
}

const initialTracks: Track[] = [
  { id: 'video-1', type: 'video', name: 'Video 1' },
  { id: 'video-2', type: 'video', name: 'Video 2' },
  { id: 'audio-1', type: 'audio', name: 'Audio 1' },
  { id: 'audio-2', type: 'audio', name: 'Audio 2' },
  { id: 'overlay-1', type: 'overlay', name: 'Overlay 1' },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function clipsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export const useTimelineStore = create<TimelineState>((set) => ({
  tracks: initialTracks,
  clips: [],
  playhead: 0,
  secondsPerPixel: DEFAULT_SECONDS_PER_PIXEL,
  selectedClipId: null,

  addClip: (input) => {
    const id = `clip-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    set((state) => ({
      clips: [
        ...state.clips,
        {
          id,
          ...input,
          effects: { ...DEFAULT_CLIP_EFFECTS },
          audio: { ...DEFAULT_CLIP_AUDIO },
          placement: { ...DEFAULT_CLIP_PLACEMENT },
          transitionIn: null,
          transitionOut: null,
          speed: 1,
          reversed: false,
        },
      ],
    }));
  },

  removeClip: (id) =>
    set((state) => ({
      clips: state.clips.filter((c) => c.id !== id),
      selectedClipId: state.selectedClipId === id ? null : state.selectedClipId,
    })),

  moveClip: (id, newStartTime, newTrackId) =>
    set((state) => {
      const clip = state.clips.find((c) => c.id === id);
      if (!clip) return state;
      const trackId = newTrackId ?? clip.trackId;
      const requestedStart = Math.max(0, newStartTime);
      const others = state.clips.filter((c) => c.id !== id && c.trackId === trackId);

      let start = requestedStart;
      for (let i = 0; i < others.length; i++) {
        const end = start + clip.duration;
        const blocking = others.find((c) => clipsOverlap(start, end, c.startTime, c.startTime + c.duration));
        if (!blocking) break;
        const clampBefore = blocking.startTime - clip.duration;
        const clampAfter = blocking.startTime + blocking.duration;
        start =
          Math.abs(clampBefore - requestedStart) <= Math.abs(clampAfter - requestedStart)
            ? Math.max(0, clampBefore)
            : clampAfter;
      }

      return {
        clips: state.clips.map((c) => (c.id === id ? { ...c, startTime: start, trackId } : c)),
      };
    }),

  trimClip: (id, edge, newTime) =>
    set((state) => {
      const clip = state.clips.find((c) => c.id === id);
      if (!clip) return state;

      if (edge === 'start') {
        const maxStart = clip.startTime + clip.duration - 0.1;
        const clampedNewStart = clamp(newTime, 0, maxStart);
        const timelineDelta = clampedNewStart - clip.startTime;
        const newSourceIn = clamp(clip.sourceIn + timelineDelta * clip.speed, 0, clip.sourceOut - 0.1);
        const actualSourceDelta = newSourceIn - clip.sourceIn;
        const actualTimelineDelta = actualSourceDelta / clip.speed;
        const newStartTime = clip.startTime + actualTimelineDelta;
        const newDuration = clip.duration - actualTimelineDelta;
        return {
          clips: state.clips.map((c) =>
            c.id === id ? { ...c, startTime: newStartTime, duration: newDuration, sourceIn: newSourceIn } : c,
          ),
        };
      } else {
        const minEnd = clip.startTime + 0.1;
        const newEndTime = Math.max(newTime, minEnd);
        const newDuration = newEndTime - clip.startTime;
        const newSourceOut = clip.sourceIn + newDuration * clip.speed;
        return {
          clips: state.clips.map((c) => (c.id === id ? { ...c, duration: newDuration, sourceOut: newSourceOut } : c)),
        };
      }
    }),

  splitClipAt: (id, atTime) =>
    set((state) => {
      const clip = state.clips.find((c) => c.id === id);
      if (!clip) return state;
      const localOffsetTimeline = atTime - clip.startTime;
      if (localOffsetTimeline <= 0.05 || localOffsetTimeline >= clip.duration - 0.05) return state;
      const localOffsetSource = localOffsetTimeline * clip.speed;

      const secondId = `clip-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const first: TimelineClip = {
        ...clip,
        duration: localOffsetTimeline,
        sourceOut: clip.sourceIn + localOffsetSource,
        transitionOut: null,
      };
      const second: TimelineClip = {
        ...clip,
        id: secondId,
        startTime: clip.startTime + localOffsetTimeline,
        duration: clip.duration - localOffsetTimeline,
        sourceIn: clip.sourceIn + localOffsetSource,
        transitionIn: null,
      };

      return {
        clips: state.clips.flatMap((c) => (c.id === clip.id ? [first, second] : [c])),
      };
    }),

  updateClipEffects: (id, partial) =>
    set((state) => ({
      clips: state.clips.map((c) => (c.id === id ? { ...c, effects: { ...c.effects, ...partial } } : c)),
    })),

  updateClipAudio: (id, partial) =>
    set((state) => ({
      clips: state.clips.map((c) => (c.id === id ? { ...c, audio: { ...c.audio, ...partial } } : c)),
    })),

  updateClipPlacement: (id, partial) =>
    set((state) => ({
      clips: state.clips.map((c) => (c.id === id ? { ...c, placement: { ...c.placement, ...partial } } : c)),
    })),

  detachAudio: (id) =>
    set((state) => {
      const clip = state.clips.find((c) => c.id === id);
      if (!clip) return state;

      const audioTracks = state.tracks.filter((t) => t.type === 'audio');
      if (audioTracks.length === 0) return state;
      const freeTrack =
        audioTracks.find(
          (t) =>
            !state.clips.some(
              (c) =>
                c.trackId === t.id &&
                clipsOverlap(clip.startTime, clip.startTime + clip.duration, c.startTime, c.startTime + c.duration),
            ),
        ) ?? audioTracks[0];

      const newAudioClip: TimelineClip = {
        ...clip,
        id: `clip-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        trackId: freeTrack.id,
        audio: { ...clip.audio, muted: false },
      };

      return {
        clips: [
          ...state.clips.map((c) => (c.id === id ? { ...c, audio: { ...c.audio, muted: true } } : c)),
          newAudioClip,
        ],
      };
    }),

  setClipTransition: (id, edge, transition) =>
    set((state) => ({
      clips: state.clips.map((c) =>
        c.id === id ? { ...c, [edge === 'in' ? 'transitionIn' : 'transitionOut']: transition } : c,
      ),
    })),

  applyCrossDissolve: (clipId, edge, duration) =>
    set((state) => {
      const clip = state.clips.find((c) => c.id === clipId);
      if (!clip) return state;
      const sameTrack = state.clips.filter((c) => c.trackId === clip.trackId && c.id !== clip.id);
      const neighbor =
        edge === 'in'
          ? sameTrack
              .filter((c) => c.startTime + c.duration <= clip.startTime + 0.05)
              .sort((a, b) => b.startTime - a.startTime)[0]
          : sameTrack
              .filter((c) => c.startTime >= clip.startTime + clip.duration - 0.05)
              .sort((a, b) => a.startTime - b.startTime)[0];
      if (!neighbor) return state;

      const transition: ClipTransition = { type: 'crossDissolve', duration };
      return {
        clips: state.clips.map((c) => {
          if (c.id === clip.id) return { ...c, [edge === 'in' ? 'transitionIn' : 'transitionOut']: transition };
          if (c.id === neighbor.id) return { ...c, [edge === 'in' ? 'transitionOut' : 'transitionIn']: transition };
          return c;
        }),
      };
    }),

  setClipSpeed: (id, speed) =>
    set((state) => ({
      clips: state.clips.map((c) =>
        c.id === id ? { ...c, speed, duration: (c.sourceOut - c.sourceIn) / speed } : c,
      ),
    })),

  setClipReversed: (id, reversed) =>
    set((state) => ({
      clips: state.clips.map((c) => (c.id === id ? { ...c, reversed } : c)),
    })),

  setPlayhead: (time) => set({ playhead: Math.max(0, time) }),
  setZoom: (secondsPerPixel) =>
    set({ secondsPerPixel: clamp(secondsPerPixel, MIN_SECONDS_PER_PIXEL, MAX_SECONDS_PER_PIXEL) }),
  selectClip: (id) => set({ selectedClipId: id }),

  loadTimeline: ({ tracks, clips }) =>
    set({ tracks, clips, playhead: 0, selectedClipId: null, secondsPerPixel: DEFAULT_SECONDS_PER_PIXEL }),

  restoreClipsAndTracks: (tracks, clips) => set({ tracks, clips }),

  reset: () =>
    set({
      tracks: initialTracks,
      clips: [],
      playhead: 0,
      secondsPerPixel: DEFAULT_SECONDS_PER_PIXEL,
      selectedClipId: null,
    }),
}));
