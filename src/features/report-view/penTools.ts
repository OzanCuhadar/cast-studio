/** Helpers for the highlighter in the report views. */
import { markMap } from '../../model/highlights';
import type { Mark } from '../../model/highlights';
import type { Project } from '../../model/schema';
import { useProjectStore } from '../../store/projectStore';
import { useUiStore } from '../../store/uiStore';
import type { PenColour } from '../../store/uiStore';
import { PEN_TONE } from './documentTones';
import type { Tone, Underline } from './documentTones';
import type { TextSelection } from './PdfView';

/**
 * The highlighter for one report view. A click or drag is coloured as the bar says, then the
 * sentences (or, with the marker, the marked words) are picked, so they can be linked right
 * away. The eraser only erases. `pick` is the view's own "these sentences are picked".
 */
export function usePen() {
  const mode = useUiStore((s) => s.penMode);
  const colour = useUiStore((s) => s.penColour);
  const highlight = useProjectStore((s) => s.highlight);
  const mark = useProjectStore((s) => s.mark);
  const erase = useProjectStore((s) => s.erase);
  const clear = () => window.getSelection()?.removeAllRanges();

  /** The handlers for one report; `pick` is the view's own "these sentences are picked". */
  return (reportId: string | undefined, pick: (sel: TextSelection | null) => void) => {
    const onPick = (passageId: string) => {
      if (!reportId) return;
      if (colour === 'erase') return erase(reportId, [passageId]);
      if (mode === 'sentence' && colour) highlight(reportId, [passageId], colour);
      pick({ passageIds: [passageId] });
    };

    const onSelect = (sel: TextSelection) => {
      if (!reportId) return;
      const pieces = sel.pieces ?? [];
      if (colour === 'erase') {
        if (mode === 'marker') erase(reportId, sel.passageIds, pieces);
        else erase(reportId, sel.passageIds);
        clear();
        return;
      }
      if (mode === 'marker' && pieces.length > 0) {
        mark(reportId, pieces, colour ?? 'high');
        clear();
        const quote = pieces
          .map((p) => p.quote ?? '')
          .join(' ')
          .trim();
        pick({ passageIds: pieces.map((p) => p.passageId), quote: quote || undefined, pieces });
        return;
      }
      if (colour) highlight(reportId, sel.passageIds, colour);
      pick(sel);
    };

    /** A colour clicked in the bar while sentences are picked: colour them (sentence mode). */
    const onColour = (picked: string[]) => (c: PenColour) => {
      if (!reportId || picked.length === 0 || mode !== 'sentence') return;
      if (c === 'erase') erase(reportId, picked);
      else highlight(reportId, picked, c);
    };

    return { onPick, onSelect, onColour };
  };
}

/** Sentence colours as background tones. */
export function penTones(project: Project, reportId: string): Map<string, Tone> {
  const map = new Map<string, Tone>();
  for (const h of project.highlights) {
    if (h.reportId === reportId && h.start === undefined) map.set(h.passageId, PEN_TONE[h.level]);
  }
  return map;
}

/** Marked words per sentence. */
export function penMarks(project: Project, reportId: string): Map<string, Mark[]> {
  return markMap(project, reportId);
}

/** The green line under sentences the analysis uses. */
export function linkedUnderlines(project: Project, reportId: string): Map<string, Underline> {
  const map = new Map<string, Underline>();
  for (const e of project.evidence) {
    if (e.reportId === reportId && e.status === 'accepted') map.set(e.passageId, 'linked');
  }
  return map;
}
