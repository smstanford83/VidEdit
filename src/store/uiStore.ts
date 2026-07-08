import { create } from 'zustand';

interface UiState {
  exportModalOpen: boolean;
  setExportModalOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  exportModalOpen: false,
  setExportModalOpen: (open) => set({ exportModalOpen: open }),
}));
