import { create } from 'zustand';

export type VerticalPosition = 'top' | 'center' | 'bottom';

export interface TextOverlay {
  id: string;
  trackId: string;
  startTime: number;
  duration: number;
  text: string;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  color: string;
  backgroundColor: string;
  backgroundOpacity: number;
  verticalPosition: VerticalPosition;
}

export type TextPresetName = 'Lower Third' | 'Title Card' | 'Caption';

export const TEXT_PRESETS: Record<TextPresetName, Omit<TextOverlay, 'id' | 'trackId' | 'startTime'>> = {
  'Lower Third': {
    duration: 4,
    text: 'Name / Title',
    fontFamily: 'Inter',
    fontSize: 28,
    bold: false,
    italic: false,
    color: '#ffffff',
    backgroundColor: '#000000',
    backgroundOpacity: 60,
    verticalPosition: 'bottom',
  },
  'Title Card': {
    duration: 3,
    text: 'Title',
    fontFamily: 'Inter',
    fontSize: 48,
    bold: true,
    italic: false,
    color: '#ffffff',
    backgroundColor: '#000000',
    backgroundOpacity: 0,
    verticalPosition: 'center',
  },
  Caption: {
    duration: 3,
    text: 'Caption text',
    fontFamily: 'Inter',
    fontSize: 24,
    bold: false,
    italic: false,
    color: '#ffffff',
    backgroundColor: '#000000',
    backgroundOpacity: 40,
    verticalPosition: 'bottom',
  },
};

interface AddOverlayInput {
  trackId: string;
  startTime: number;
  preset?: TextPresetName;
}

interface TextOverlayState {
  overlays: TextOverlay[];
  selectedOverlayId: string | null;

  addOverlay: (input: AddOverlayInput) => void;
  removeOverlay: (id: string) => void;
  moveOverlay: (id: string, newStartTime: number) => void;
  trimOverlay: (id: string, edge: 'start' | 'end', newTime: number) => void;
  updateOverlay: (id: string, partial: Partial<TextOverlay>) => void;
  applyPreset: (id: string, preset: TextPresetName) => void;
  selectOverlay: (id: string | null) => void;
  loadOverlays: (overlays: TextOverlay[]) => void;
  reset: () => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export const useTextOverlayStore = create<TextOverlayState>((set) => ({
  overlays: [],
  selectedOverlayId: null,

  addOverlay: ({ trackId, startTime, preset = 'Caption' }) => {
    const id = `overlay-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    set((state) => ({
      overlays: [...state.overlays, { id, trackId, startTime, ...TEXT_PRESETS[preset] }],
      selectedOverlayId: id,
    }));
  },

  removeOverlay: (id) =>
    set((state) => ({
      overlays: state.overlays.filter((o) => o.id !== id),
      selectedOverlayId: state.selectedOverlayId === id ? null : state.selectedOverlayId,
    })),

  moveOverlay: (id, newStartTime) =>
    set((state) => ({
      overlays: state.overlays.map((o) => (o.id === id ? { ...o, startTime: Math.max(0, newStartTime) } : o)),
    })),

  trimOverlay: (id, edge, newTime) =>
    set((state) => {
      const overlay = state.overlays.find((o) => o.id === id);
      if (!overlay) return state;

      if (edge === 'start') {
        const maxStart = overlay.startTime + overlay.duration - 0.2;
        const newStart = clamp(newTime, 0, maxStart);
        const newDuration = overlay.startTime + overlay.duration - newStart;
        return {
          overlays: state.overlays.map((o) =>
            o.id === id ? { ...o, startTime: newStart, duration: newDuration } : o,
          ),
        };
      } else {
        const minEnd = overlay.startTime + 0.2;
        const newEnd = Math.max(newTime, minEnd);
        return {
          overlays: state.overlays.map((o) => (o.id === id ? { ...o, duration: newEnd - o.startTime } : o)),
        };
      }
    }),

  updateOverlay: (id, partial) =>
    set((state) => ({
      overlays: state.overlays.map((o) => (o.id === id ? { ...o, ...partial } : o)),
    })),

  applyPreset: (id, preset) =>
    set((state) => ({
      overlays: state.overlays.map((o) =>
        o.id === id ? { ...o, ...TEXT_PRESETS[preset], id: o.id, trackId: o.trackId, startTime: o.startTime } : o,
      ),
    })),

  selectOverlay: (id) => set({ selectedOverlayId: id }),

  loadOverlays: (overlays) => set({ overlays, selectedOverlayId: null }),

  reset: () => set({ overlays: [], selectedOverlayId: null }),
}));
