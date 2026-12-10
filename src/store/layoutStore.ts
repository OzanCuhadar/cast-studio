/**
 * How the screen is arranged: sidebar open or closed, and the sizes the engineer dragged
 * the panels to. Remembered in this browser; not part of the analysis file.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { LabelMode } from '../model/linkGroups';

/** Limits for the dragged sizes, so no panel can disappear completely. */
export const SPLIT_MIN = 20;
export const SPLIT_MAX = 80;
export const SIDE_PANEL_MIN = 320;
export const SIDE_PANEL_MAX = 900;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

interface LayoutState {
  sidebarOpen: boolean;
  /** Check against report: width of the report column, in % of the page. */
  checkSplit: number;
  /** Show in report: width of the right-hand panel, in px. */
  sidePanelWidth: number;
  toggleSidebar: () => void;
  setCheckSplit: (percent: number) => void;
  setSidePanelWidth: (px: number) => void;
  /** Name put on review comments written in this browser. */
  commentAuthor: string;
  setCommentAuthor: (name: string) => void;
  /** Step 2: arrow labels with full text, only codes, or hidden. */
  arrowLabels: LabelMode;
  setArrowLabels: (mode: LabelMode) => void;
  /** Step 2: highlight the boxes and arrows that played a part in the accident. */
  showAccidentPath: boolean;
  setShowAccidentPath: (on: boolean) => void;
  /** Step 2: the panel on the right (help, box and arrow editor) is shown. */
  step2PanelOpen: boolean;
  setStep2PanelOpen: (open: boolean) => void;
  /** Report page: mark blame, hindsight, single-cause and weak-fix wording in the report. */
  /** Other right-hand panels (e.g. the Step 2 help): width in px by panel name. */
  panelWidths: Record<string, number>;
  setPanelWidth: (key: string, px: number) => void;
  critiqueReport: boolean;
  setCritiqueReport: (on: boolean) => void;
}

export const useLayoutStore = create<LayoutState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      checkSplit: 50,
      sidePanelWidth: 416,
      commentAuthor: '',
      setCommentAuthor: (commentAuthor) => set({ commentAuthor }),
      arrowLabels: 'full',
      setArrowLabels: (arrowLabels) => set({ arrowLabels }),
      showAccidentPath: false,
      setShowAccidentPath: (showAccidentPath) => set({ showAccidentPath }),
      step2PanelOpen: true,
      setStep2PanelOpen: (step2PanelOpen) => set({ step2PanelOpen }),
      panelWidths: {},
      setPanelWidth: (key, px) =>
        set((s) => ({ panelWidths: { ...(s.panelWidths ?? {}), [key]: px } })),
      critiqueReport: false,
      setCritiqueReport: (critiqueReport) => set({ critiqueReport }),
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setCheckSplit: (percent) => set({ checkSplit: clamp(percent, SPLIT_MIN, SPLIT_MAX) }),
      setSidePanelWidth: (px) => set({ sidePanelWidth: clamp(px, SIDE_PANEL_MIN, SIDE_PANEL_MAX) }),
    }),
    { name: 'cast-studio:layout' },
  ),
);
