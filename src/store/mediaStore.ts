import { create } from 'zustand';

export type MediaType = 'video' | 'audio' | 'image';

export interface MediaItem {
  id: string;
  filePath: string;
  fileName: string;
  type: MediaType;
  duration: number;
  width: number | null;
  height: number | null;
  fps: number;
  thumbnailPath: string | null;
  waveformPath: string | null;
  hasAudio: boolean;
}

interface MediaState {
  items: MediaItem[];
  selectedId: string | null;
  addItems: (items: MediaItem[]) => void;
  removeItem: (id: string) => void;
  selectItem: (id: string | null) => void;
  setItemThumbnail: (id: string, thumbnailPath: string) => void;
  loadItems: (items: MediaItem[]) => void;
  reset: () => void;
}

export const useMediaStore = create<MediaState>((set) => ({
  items: [],
  selectedId: null,
  addItems: (items) => set((state) => ({ items: [...state.items, ...items] })),
  removeItem: (id) =>
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
      selectedId: state.selectedId === id ? null : state.selectedId,
    })),
  selectItem: (id) => set({ selectedId: id }),
  setItemThumbnail: (id, thumbnailPath) =>
    set((state) => ({
      items: state.items.map((item) => (item.id === id ? { ...item, thumbnailPath } : item)),
    })),
  loadItems: (items) => set({ items, selectedId: null }),
  reset: () => set({ items: [], selectedId: null }),
}));
