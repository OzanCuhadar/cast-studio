/** Screen state shared across pages, not saved: which item the "Show in report" panel shows. */
import { create } from 'zustand';

interface UiState {
  /** The CAST item whose report sentences are shown on the right, or null when closed. */
  reportItemId: string | null;
  openReport: (itemId: string) => void;
  closeReport: () => void;
}

export const useUiStore = create<UiState>()((set) => ({
  reportItemId: null,
  openReport: (itemId) => set({ reportItemId: itemId }),
  closeReport: () => set({ reportItemId: null }),
}));
