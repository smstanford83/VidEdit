import { create } from 'zustand';

interface ProjectState {
  hasOpenProject: boolean;
  currentFilePath: string | null;
  setOpenProject: (filePath: string | null) => void;
  closeProject: () => void;
}

export const useProjectStore = create<ProjectState>((set) => ({
  hasOpenProject: false,
  currentFilePath: null,
  setOpenProject: (filePath) => set({ hasOpenProject: true, currentFilePath: filePath }),
  closeProject: () => set({ hasOpenProject: false, currentFilePath: null }),
}));
