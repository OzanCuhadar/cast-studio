/**
 * Screen state shared across pages, not saved: the report panel on the right, the pen and
 * which report is shown.
 * The panel can be open without an item ("browse": read the report, select sentences, link
 * them to anything), or for one item (its related sentences; new links go to that item).
 */
import { create } from 'zustand';
import type { HighlightLevel } from '../model/schema';

/** "sentence": a click or drag takes whole sentences. "marker": exactly the dragged words. */
export type PenMode = 'sentence' | 'marker';
/** The colour the pen puts on (null: none, only pick), or the eraser. */
export type PenColour = HighlightLevel | null | 'erase';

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
  /** The highlighter, the same in every report view. */
  penMode: PenMode;
  setPenMode: (mode: PenMode) => void;
  penColour: PenColour;
  setPenColour: (colour: PenColour) => void;
  /** The report shown where one report is read at a time (the side panel, the check page). */
  shownReportId: string | null;
  showReport: (reportId: string) => void;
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
  penMode: 'sentence',
  setPenMode: (penMode) =>
    // The marker always colours: it starts with Important.
    set((s) => ({
      penMode,
      penColour: penMode === 'marker' && s.penColour === null ? 'high' : s.penColour,
    })),
  penColour: null,
  setPenColour: (penColour) => set({ penColour }),
  shownReportId: null,
  showReport: (shownReportId) => set({ shownReportId }),
}));
