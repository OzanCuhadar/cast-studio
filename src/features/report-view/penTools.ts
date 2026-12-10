/** Helpers for the highlighter pen in the report views. */
import type { Project } from '../../model/schema';
import { useProjectStore } from '../../store/projectStore';
import { useUiStore } from '../../store/uiStore';
import { PEN_TONE } from './documentTones';
import type { Tone, Underline } from './documentTones';

/**
 * For report views: while a pen is chosen, a click or a selection colours the sentences
 * (and returns true); with "Select" it returns false and the view picks them as usual.
 */
export function usePenAction() {
  const pen = useUiStore((s) => s.pen);
  const highlight = useProjectStore((s) => s.highlight);
  return (reportId: string | undefined, passageIds: string[]): boolean => {
    if (pen === 'select' || !reportId || passageIds.length === 0) return false;
    highlight(reportId, passageIds, pen === 'erase' ? null : pen);
    window.getSelection()?.removeAllRanges();
    return true;
  };
}

/** Pen levels as background tones, and the green line under sentences the analysis uses. */
export function penTones(project: Project, reportId: string): Map<string, Tone> {
  const map = new Map<string, Tone>();
  for (const h of project.highlights) {
    if (h.reportId === reportId) map.set(h.passageId, PEN_TONE[h.level]);
  }
  return map;
}

export function linkedUnderlines(project: Project, reportId: string): Map<string, Underline> {
  const map = new Map<string, Underline>();
  for (const e of project.evidence) {
    if (e.reportId === reportId && e.status === 'accepted') map.set(e.passageId, 'linked');
  }
  return map;
}
