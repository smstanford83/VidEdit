import { create } from 'zustand';

interface DragState {
  draggingMediaItemId: string | null;
  hoveredTrackId: string | null;
  setDragging: (id: string | null) => void;
  setHoveredTrack: (id: string | null) => void;
}

export const useDragStore = create<DragState>((set) => ({
  draggingMediaItemId: null,
  hoveredTrackId: null,
  setDragging: (id) => set({ draggingMediaItemId: id }),
  setHoveredTrack: (id) => set({ hoveredTrackId: id }),
}));
