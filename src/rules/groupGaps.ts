/** Folding many gaps of the same rule into one row. Pure. */
import type { Gap } from './completeness';

/** A rule with more gaps than this shows the first one and a "Show all" button. */
export const GROUP_AFTER = 3;

/** Gaps in their order, with each large group of one rule folded behind its first gap. */
export function groupGaps(gaps: Gap[], expanded: Set<string>) {
  const count = new Map<string, number>();
  for (const g of gaps) count.set(g.rule, (count.get(g.rule) ?? 0) + 1);
  const seen = new Set<string>();
  const rows: { gap: Gap; more: number }[] = [];
  for (const g of gaps) {
    const n = count.get(g.rule)!;
    if (n <= GROUP_AFTER || expanded.has(g.rule)) rows.push({ gap: g, more: 0 });
    else if (!seen.has(g.rule)) rows.push({ gap: g, more: n - 1 });
    seen.add(g.rule);
  }
  return rows;
}
