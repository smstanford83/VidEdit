import { create } from 'zustand';

export interface AspectRatioPreset {
  name: string;
  ratio: number | null;
}

export const ASPECT_RATIO_PRESETS: AspectRatioPreset[] = [
  { name: 'Original', ratio: null },
  { name: 'Custom', ratio: null },
  { name: '16:9', ratio: 16 / 9 },
  { name: '4:3', ratio: 4 / 3 },
  { name: '2.35:1', ratio: 2.35 },
  { name: '2:1', ratio: 2 },
  { name: '1.85:1', ratio: 1.85 },
  { name: '9:16', ratio: 9 / 16 },
  { name: '3:4', ratio: 3 / 4 },
  { name: '5.8-inch', ratio: 9 / 19.5 },
  { name: '1:1', ratio: 1 },
];

interface AspectRatioState {
  selectedPreset: string;
  customWidth: number;
  customHeight: number;
  setPreset: (name: string) => void;
  setCustomRatio: (width: number, height: number) => void;
}

export const useAspectRatioStore = create<AspectRatioState>((set) => ({
  selectedPreset: '16:9',
  customWidth: 16,
  customHeight: 9,
  setPreset: (name) => set({ selectedPreset: name }),
  setCustomRatio: (width, height) => set({ customWidth: width, customHeight: height }),
}));
