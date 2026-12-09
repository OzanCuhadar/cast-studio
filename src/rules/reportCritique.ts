/**
 * Report critique: the wording in an official accident report that CAST warns about,
 * such as blame, hindsight, one single cause, or a fix that only asks people to be more
 * careful. The MIT CAST tutorial reads official reports this way. Pure, unit-tested.
 *
 * Not critiqued: headings ("Probable Cause"), the agency's standard text about itself
 * ("determine the probable causes of accidents", "does not assign fault or blame") and the
 * list of references after a "References" heading.
 */
import { sectionOf } from '../import/splitPassages';
import type { Passage, Report } from '../model/schema';
import { lintBlame } from './blameLinter';
import type { BlameMatch, WordingKind } from './blameLinter';

export interface CritiquedSentence {
  passageId: string;
  matches: BlameMatch[];
}

/** The agency describing its own mandate, not this accident. */
const BOILERPLATE =
  /\b(?:mandated by Congress|Independent Safety Board Act|does not assign fault|not to assign fault|fault or blame|rights or liabilities|fact-finding proceedings?|may not be (?:entered|admitted) (?:as evidence|into evidence))\b/i;

/** A heading or label: short and without the end of a sentence. */
const isHeading = (text: string) =>
  !/[.!?]["”’)]?$/.test(text.trim()) && text.split(' ').length <= 8;

const REFERENCES = /^(?:references|bibliography|works cited|sources)$/i;

/** Passages that are part of the reference list (after a "References" heading, same section). */
function referencePassages(passages: Passage[]): Set<string> {
  const skip = new Set<string>();
  let section: string | null = null;
  for (const p of passages) {
    if (REFERENCES.test(p.text.trim())) section = sectionOf(p.id);
    else if (section !== null && sectionOf(p.id) === section) skip.add(p.id);
    else section = null;
  }
  return skip;
}

/** The sentences of the report with flagged wording, in report order. */
export function critiqueReport(report: Pick<Report, 'passages'>): CritiquedSentence[] {
  const references = referencePassages(report.passages);
  return report.passages
    .filter((p) => !references.has(p.id) && !isHeading(p.text) && !BOILERPLATE.test(p.text))
    .map((p) => ({ passageId: p.id, matches: lintBlame(p.text, { weakFixes: true }) }))
    .filter((s) => s.matches.length > 0);
}

/** How many flagged phrases of each kind. */
export function critiqueCounts(sentences: CritiquedSentence[]): Record<WordingKind, number> {
  const counts: Record<WordingKind, number> = { blame: 0, hindsight: 0, rootCause: 0, weakFix: 0 };
  for (const s of sentences) for (const m of s.matches) counts[m.kind]++;
  return counts;
}
