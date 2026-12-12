/**
 * Blame-language checker. CAST asks *why* behaviour made sense at the time,
 * so wording that blames people, judges with hindsight or names one single cause is
 * flagged. Weak fixes ("retrain the operator") are only checked when asked for, e.g. when
 * critiquing an official accident report.
 */
export type WordingKind = 'blame' | 'hindsight' | 'rootCause' | 'weakFix';

export interface BlameMatch {
  start: number;
  end: number;
  phrase: string;
  kind: WordingKind;
  reason: string;
  suggestion: string;
}

interface Rule {
  pattern: RegExp;
  kind: WordingKind;
  suggestion: string;
}

export const WORDING_REASON: Record<WordingKind, string> = {
  blame: 'Blame: it stops the analysis at a person instead of asking why it made sense.',
  hindsight: 'Hindsight: it judges the decision with knowledge people did not have at the time.',
  rootCause: 'Root-cause seduction: CAST looks for many contributing factors, not one cause.',
  weakFix:
    'Weak recommendation: it relies on people being more careful instead of changing the system.',
};

const BLAME = 'blame';
const HINDSIGHT = 'hindsight';
const KNOWN_THEN = 'describe what was known at the time';
const FACTORS = 'list the contributing factors';

const RULES: Rule[] = [
  { pattern: /\bobvious(?:ly)?\b/gi, kind: HINDSIGHT, suggestion: KNOWN_THEN },
  { pattern: /\bit was (?:clear|evident) that\b/gi, kind: HINDSIGHT, suggestion: KNOWN_THEN },
  { pattern: /\b(?:the )?root causes?\b/gi, kind: 'rootCause', suggestion: FACTORS },
  {
    // "the probable cause of the crash was …", not "probable cause drug testing".
    pattern: /\b(?:the )?probable causes?(?= (?:of|was|is|were)\b|:)/gi,
    kind: 'rootCause',
    suggestion: FACTORS,
  },
  {
    pattern: /\bthe (?:direct|main|primary|real|only|single) cause\b/gi,
    kind: 'rootCause',
    suggestion: FACTORS,
  },
  {
    pattern: /\bthe cause (?:of (?:the |this )?(?:accident|loss|incident|event) )?was\b/gi,
    kind: 'rootCause',
    suggestion: FACTORS,
  },
  {
    pattern: /\bwas caused by (?:the )?(?:operator|pilot|crew|driver|human|user)s?\b/gi,
    kind: 'rootCause',
    suggestion: FACTORS,
  },
  { pattern: /\bfail(?:ed|s)? to\b/gi, kind: BLAME, suggestion: 'did not' },
  { pattern: /\bfailure to\b/gi, kind: BLAME, suggestion: 'did not' },
  {
    pattern: /\bshould(?: not|n't)? have\b/gi,
    kind: HINDSIGHT,
    suggestion: 'describe what was known at the time',
  },
  {
    // "could have prevented / noticed …" judges with hindsight; "could have affected" does not.
    pattern:
      /\bcould(?: not|n't)? have (?:easily )?(?:prevented|avoided|stopped|noticed|seen|detected|known|anticipated|recognized|recognised|predicted|caught|reacted|acted|responded|intervened|braked|steered|done)\b/gi,
    kind: HINDSIGHT,
    suggestion: 'describe what was known at the time',
  },
  {
    pattern: /\b(?:human|operator|pilot|crew|driver|user) error\b/gi,
    kind: BLAME,
    suggestion: 'describe the action and why it made sense',
  },
  {
    pattern: /\bcareless(?:ly|ness)?\b/gi,
    kind: BLAME,
    suggestion: 'describe the situation they were in',
  },
  { pattern: /\bnegligen(?:t|tly|ce)\b/gi, kind: BLAME, suggestion: 'describe what happened' },
  {
    pattern: /\binattenti(?:ve|on)\b/gi,
    kind: BLAME,
    suggestion: 'what drew their attention elsewhere?',
  },
  { pattern: /\bignored\b/gi, kind: BLAME, suggestion: 'did not act on' },
  { pattern: /\bmistakes?\b/gi, kind: BLAME, suggestion: 'describe the action itself' },
  {
    pattern: /\bto blame\b|\bat fault\b/gi,
    kind: BLAME,
    suggestion: 'describe the contribution',
  },
  {
    pattern: /\bcomplacen(?:t|cy)\b/gi,
    kind: BLAME,
    suggestion: 'what made the risk look small at the time?',
  },
  {
    pattern: /\bdid(?: not|n't) follow (?:the )?(?:procedures?|rules?|instructions?)\b/gi,
    kind: BLAME,
    suggestion: 'why did the procedure not fit the situation?',
  },
  {
    // Not a driving record ("traffic violations", "speed violation"): that is a fact.
    pattern:
      /(?<!\b(?:traffic|speed|speeding|moving|minor|major|driving) )\bviolat(?:ed|ion|ions)\b/gi,
    kind: BLAME,
    suggestion: 'describe what was done and why it made sense',
  },
  {
    pattern: /\black of (?:situational )?awareness\b/gi,
    kind: BLAME,
    suggestion: 'which information did they have, and which was missing?',
  },
  {
    pattern: /\bpoor judge?ment\b/gi,
    kind: HINDSIGHT,
    suggestion: 'describe the decision and what was known then',
  },
  {
    pattern: /\b(?:lazy|reckless(?:ly)?)\b/gi,
    kind: BLAME,
    suggestion: 'describe the situation',
  },
];

/** Only checked on request: our own recommendations already get the "only weak fixes" gap. */
const WEAK_FIX_RULES: Rule[] = [
  {
    pattern: /\bretrain(?:ing|ed|s)?\b/gi,
    kind: 'weakFix',
    suggestion: 'what in the system should change?',
  },
  {
    pattern:
      /\bremind(?:ed|ing|s)? (?:the |all )?(?:operators?|staff|crews?|pilots?|employees|workers)\b/gi,
    kind: 'weakFix',
    suggestion: 'what in the system should change?',
  },
  {
    pattern: /\bbe more (?:careful|vigilant|attentive)\b/gi,
    kind: 'weakFix',
    suggestion: 'what in the system should change?',
  },
];

/** All blame, hindsight or single-cause phrases in the text, in order, without overlaps. */
export function lintBlame(text: string, options: { weakFixes?: boolean } = {}): BlameMatch[] {
  const matches: BlameMatch[] = [];
  for (const rule of options.weakFixes ? [...RULES, ...WEAK_FIX_RULES] : RULES) {
    for (const m of text.matchAll(rule.pattern)) {
      const start = m.index ?? 0;
      matches.push({
        start,
        end: start + m[0].length,
        phrase: m[0],
        kind: rule.kind,
        reason: WORDING_REASON[rule.kind],
        suggestion: rule.suggestion,
      });
    }
  }
  matches.sort((a, b) => a.start - b.start || b.end - a.end);
  const result: BlameMatch[] = [];
  for (const match of matches) {
    const last = result[result.length - 1];
    if (!last || match.start >= last.end) result.push(match);
  }
  return result;
}
