/**
 * Belief gaps: what each controller believed about the process, next to what was actually
 * true, and the feedback that should have told it. One row per process model flaw.
 * Pure, unit-tested; shown at the top of step 3 and in the exports.
 */
import type { Project } from './schema';

export interface BeliefGap {
  findingId: string;
  code: string;
  boxId: string;
  boxCode: string;
  boxName: string;
  believed: string;
  actually: string;
  /** Codes of the feedback arrows that should have corrected the belief. */
  feedback: string[];
}

export function beliefGaps(project: Project): BeliefGap[] {
  const boxOrder = new Map(project.components.map((c, i) => [c.id, i]));
  const rows: BeliefGap[] = [];
  for (const f of project.findings) {
    if (f.category !== 'processModelFlaw') continue;
    if (!f.believed.trim() && !f.actually.trim()) continue;
    const box = project.components.find((c) => c.id === f.componentId);
    if (!box) continue;
    const feedbackInto = project.links.filter(
      (l) => l.kind === 'feedback' && l.targetId === box.id,
    );
    // The arrows the finding names, if any are feedback; otherwise every feedback into the box.
    const named = feedbackInto.filter((l) => f.linkIds.includes(l.id));
    rows.push({
      findingId: f.id,
      code: f.code,
      boxId: box.id,
      boxCode: box.code,
      boxName: box.name,
      believed: f.believed,
      actually: f.actually,
      feedback: (named.length > 0 ? named : feedbackInto).map((l) => l.code),
    });
  }
  return rows.sort(
    (a, b) =>
      (boxOrder.get(a.boxId) ?? 0) - (boxOrder.get(b.boxId) ?? 0) ||
      a.code.localeCompare(b.code, undefined, { numeric: true }),
  );
}
