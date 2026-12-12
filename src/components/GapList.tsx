/**
 * A list of completeness gaps with an icon and a word, so colour is never the only signal.
 * The → button on each gap opens the step and lights up the place to fix (model/gapTarget).
 * More than GROUP_AFTER gaps (rules/groupGaps) of the same rule fold into one row with "Show all", so one
 * repeated problem does not hide the others.
 */
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router';
import { gapLink } from '../model/gapTarget';
import type { Gap } from '../rules/completeness';
import { useProject } from '../store/projectStore';
import { GAP_STYLE } from './gapStyle';
import { groupGaps } from '../rules/groupGaps';
import { plural } from '../model/labels';

export function GapList({
  gaps,
  emptyText = 'No gaps found in this step.',
}: {
  gaps: Gap[];
  emptyText?: string;
}) {
  const project = useProject();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  if (gaps.length === 0) {
    return (
      <p className="rounded-md bg-ok-bg px-3 py-2 text-sm text-ok">
        <span className="font-bold">✓ Covered.</span> {emptyText}
      </p>
    );
  }
  return (
    <ul className="space-y-1.5">
      {groupGaps(gaps, expanded).map(({ gap, more }) => {
        const style = GAP_STYLE[gap.severity];
        return (
          <li
            key={gap.key}
            className={`flex items-start gap-2 rounded-md py-2 pr-1.5 pl-3 text-sm ${style.className}`}
          >
            <span className="min-w-0 flex-1">
              <span className="font-bold">
                {style.icon} {style.word}:
              </span>{' '}
              {gap.message}
              {more > 0 && (
                <>
                  {' '}
                  <button
                    type="button"
                    onClick={() => setExpanded((e) => new Set(e).add(gap.rule))}
                    className="font-semibold underline underline-offset-2"
                  >
                    and {plural(more, 'more like it', 'more like it')} · Show all
                  </button>
                </>
              )}
            </span>
            <button
              type="button"
              onClick={() => navigate(gapLink(project, gap))}
              title="Go to it"
              aria-label={`Go to it: ${gap.message}`}
              className="-my-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-surface/70 text-current shadow-xs ring-1 ring-current/20 transition hover:scale-110 hover:bg-surface"
            >
              <ArrowRight size={15} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
