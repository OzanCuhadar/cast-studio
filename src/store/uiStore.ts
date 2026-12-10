/**
 * Screen state shared across pages, not saved: the report panel on the right and the pen.
 * The panel can be open without an item ("browse": read the report, select sentences, link
 * them to anything), or for one item (its related sentences; new links go to that item).
 */
import { create } from 'zustand';
import type { HighlightLevel } from '../model/schema';

/** "select": clicking picks sentences. A level or "erase": clicking highlights right away. */
export type Pen = 'select' | HighlightLevel | 'erase';

interface UiState {
  /** Whether the report panel is shown on the right. */
  reportOpen: boolean;
  /** The CAST item the panel is about (its sentences, the target of "Link to"), or null. */
  reportItemId: string | null;
  /** Opens the panel for one item. */
  openReport: (itemId: string) => void;
  /** Opens the panel without an item: the full report, to read and link sentences. */
  browseReport: () => void;
  /** The Report panel button and the R key. */
  toggleReport: () => void;
  /** Keeps the panel open but stops linking to the item. */
  clearReportItem: () => void;
  /** Follows the selection (e.g. a box in Step 2) while the panel is open. */
  followItem: (itemId: string | null) => void;
  closeReport: () => void;
  /** The highlighter pen, the same in every report view. */
  pen: Pen;
  setPen: (pen: Pen) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  reportOpen: false,
  reportItemId: null,
  openReport: (itemId) => set({ reportOpen: true, reportItemId: itemId }),
  browseReport: () => set({ reportOpen: true, reportItemId: null }),
  toggleReport: () => set((s) => ({ reportOpen: !s.reportOpen })),
  clearReportItem: () => set({ reportItemId: null }),
  followItem: (itemId) => set((s) => (s.reportOpen && itemId ? { reportItemId: itemId } : s)),
  closeReport: () => set({ reportOpen: false, reportItemId: null }),
  pen: 'select',
  setPen: (pen) => set({ pen }),
}));
