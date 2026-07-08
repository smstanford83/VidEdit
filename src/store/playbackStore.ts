import { create } from 'zustand';

interface PlaybackState {
  isPlaying: boolean;
  masterVolume: number;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  setMasterVolume: (volume: number) => void;
}

export const usePlaybackStore = create<PlaybackState>((set) => ({
  isPlaying: false,
  masterVolume: 1,
  play: () => set({ isPlaying: true }),
  pause: () => set({ isPlaying: false }),
  togglePlay: () => set((s) => ({ isPlaying: !s.isPlaying })),
  setMasterVolume: (volume) => set({ masterVolume: volume }),
}));
