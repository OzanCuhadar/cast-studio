/**
 * Where to fix a gap: the step page, and on it the item to scroll to and light up.
 * "Go to it" on a gap (Review page, step pages) opens this link. Pure, unit-tested.
 *
 * The link carries ?item= (the element with data-item="…" that glows), ?component= on
 * step 3 (the box whose analysis is shown) and ?gap= (the banner that says what to fix).
 */
import type { Gap } from '../rules/completeness';
import { findItem } from './items';
import type { Project } from './schema';

export function gapLink(project: Project, gap: Gap): string {
  const params = new URLSearchParams();
  const item = gap.itemId ? findItem(project, gap.itemId) : undefined;
  // The item is only lit up on the step page that shows it.
  const shown = item && SHOWN_ON[gap.step].includes(item.key);
  if (item && shown) params.set('item', item.id);
  if (gap.step === 3 && item) {
    const component = componentOf(project, item.key, item.id);
    if (component) params.set('component', component);
  }
  params.set('gap', gap.key);
  return `/step/${gap.step}?${params.toString()}`;
}

/** The kinds of items each step page lists, i.e. that can be scrolled to there. */
const SHOWN_ON: Record<Gap['step'], string[]> = {
  1: ['losses', 'hazards', 'constraints', 'events', 'questions'],
  2: ['components', 'links'],
  3: ['components', 'findings'],
  4: ['systemicFactors'],
  5: ['recommendations'],
};

/**
 * Step 3 shows one box at a time: the box itself, a finding's box, or for an arrow the box
 * that should explain it (the sender of a control action, the receiver of feedback).
 */
function componentOf(project: Project, key: string, id: string): string | undefined {
  if (key === 'components') return id;
  if (key === 'findings') return project.findings.find((f) => f.id === id)?.componentId;
  if (key === 'links') {
    const link = project.links.find((l) => l.id === id);
    if (!link) return undefined;
    return link.kind === 'feedback' ? link.targetId : link.sourceId;
  }
  return undefined;
}
