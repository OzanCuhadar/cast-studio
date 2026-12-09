/**
 * Apply to design: a recommendation becomes a new safety constraint in step 1, so the
 * lesson from the accident is kept as a rule the system must enforce from now on.
 * The constraint prevents the hazards of the findings the recommendation fixes (directly,
 * or through the systemic factors it fixes). Pure, unit-tested.
 */
import type { Project } from './schema';

/** "Show a warning" → "show a warning", but "PLC restarts" stays as it is. */
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);

/** Text that already reads as a rule ("must", "shall") is kept as it is. */
const READS_AS_RULE = /\b(must|shall|has to|have to)\b/i;

export function constraintFromRecommendation(
  project: Project,
  recommendationId: string,
): { text: string; hazardIds: string[] } | null {
  const rec = project.recommendations.find((r) => r.id === recommendationId);
  if (!rec) return null;
  const findingIds = new Set<string>();
  for (const id of rec.addressesIds) {
    if (project.findings.some((f) => f.id === id)) findingIds.add(id);
    const factor = project.systemicFactors.find((s) => s.id === id);
    factor?.findingIds.forEach((f) => findingIds.add(f));
  }
  const hazardIds = [
    ...new Set(project.findings.filter((f) => findingIds.has(f.id)).flatMap((f) => f.hazardIds)),
  ].filter((id) => project.hazards.some((h) => h.id === id));
  const text = rec.text.trim();
  return {
    text: !text || READS_AS_RULE.test(text) ? text : `The system must ensure: ${lowerFirst(text)}`,
    hazardIds,
  };
}
