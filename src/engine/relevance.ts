/**
 * Our own report search engine. It runs in the browser, costs nothing and sends nothing
 * anywhere. For one CAST item (a box, hazard, event …) it ranks every sentence of the
 * imported reports:
 *
 *   green  · Important      – linked to the item (by the engineer or the AI check)
 *   orange · Maybe important – strong match, not linked yet
 *   grey   · Mentioned       – weaker match
 *   Not relevant             – the engineer said so for this item
 *
 * It learns from the engineer: words of sentences marked important are added to the
 * item's search profile, so similar sentences move up.
 *
 * Ranking: BM25, a standard search formula. Words that are rare in the report count more,
 * and very long sentences don't win just by being long.
 */
import { findItem } from '../model/items';
import type { Passage, Project } from '../model/schema';

export type RelevanceLevel = 'important' | 'maybe' | 'mentioned' | 'notRelevant';

export interface RankedPassage {
  reportId: string;
  passage: Passage;
  level: RelevanceLevel;
  score: number;
  /** Stemmed words that matched; use `stem()` on a word to test it for highlighting. */
  matched: string[];
}

const STOP_WORDS = new Set(
  (
    'a an and are as at be been being but by can could did do does for from had has have he her his ' +
    'how i if in into is it its may might more most no not of on or our out she should so such than ' +
    'that the their them then there these they this those through to too under up was we were what ' +
    'when where which while who why will with would you your also after before during about above ' +
    'below between both each few other same some any all only own very just new one two'
  ).split(' '),
);

/** Very light stemming, so "sensors", "sensor" and "filling", "fill" match. */
export function stem(word: string): string {
  let w = word.toLowerCase();
  // Plural first ("readings" → "reading"), then the verb ending ("reading" → "read").
  if (w.length > 4 && w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  return w;
}

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
    .map(stem);
}

/** Search words for an item with weights: own words strongly, related words less, learned words in between. */
export function itemProfile(project: Project, itemId: string): Map<string, number> {
  const profile = new Map<string, number>();
  const add = (text: string, weight: number) => {
    for (const t of tokenize(text)) profile.set(t, Math.max(profile.get(t) ?? 0, weight));
  };

  const item = findItem(project, itemId);
  if (!item) return profile;
  add(item.label, 3);

  if (item.key === 'components') {
    for (const l of project.links) {
      if (l.sourceId === itemId || l.targetId === itemId) add(l.label, 1);
    }
  }
  if (item.key === 'links') {
    const link = project.links.find((l) => l.id === itemId);
    for (const c of project.components) {
      if (c.id === link?.sourceId || c.id === link?.targetId) add(c.name, 1);
    }
  }
  if (item.key === 'events') {
    const event = project.events.find((e) => e.id === itemId);
    if (event) add(event.actor, 2);
  }
  if (item.key === 'findings') {
    // Words of the arrows and events the finding is about, and of its box.
    const finding = project.findings.find((f) => f.id === itemId);
    for (const l of project.links) if (finding?.linkIds.includes(l.id)) add(l.label, 1);
    for (const e of project.events) if (finding?.eventIds.includes(e.id)) add(e.description, 1);
    const box = project.components.find((c) => c.id === finding?.componentId);
    if (box) add(box.name, 1);
  }

  // Learned: the words of sentences linked to this item.
  for (const e of project.evidence) {
    if (e.itemId !== itemId || e.status !== 'accepted') continue;
    const passage = findPassage(project, e.reportId, e.passageId);
    if (passage) add(passage.text, 1.5);
  }
  return profile;
}

function findPassage(project: Project, reportId: string, passageId: string): Passage | undefined {
  return project.reports.find((r) => r.id === reportId)?.passages.find((p) => p.id === passageId);
}

const K1 = 1.2;
const B = 0.75;
/** A sentence is "maybe important" when it scores at least this share of the best unlinked one. */
const MAYBE_SHARE = 0.5;

export function rankPassages(project: Project, itemId: string): RankedPassage[] {
  const profile = itemProfile(project, itemId);
  const all = project.reports.flatMap((r) =>
    r.passages.map((p) => ({ reportId: r.id, passage: p, tokens: tokenize(p.text) })),
  );
  if (all.length === 0) return [];

  // Document frequency and average length, for BM25.
  const df = new Map<string, number>();
  for (const { tokens } of all) for (const t of new Set(tokens)) df.set(t, (df.get(t) ?? 0) + 1);
  const avgLength = all.reduce((s, p) => s + p.tokens.length, 0) / all.length || 1;
  const n = all.length;

  /** The engineer's (or AI's) decision for this item and sentence, if any. */
  const decision = (reportId: string, passageId: string) => {
    const links = project.evidence.filter(
      (e) => e.itemId === itemId && e.reportId === reportId && e.passageId === passageId,
    );
    if (links.some((e) => e.status === 'accepted')) return 'accepted';
    if (links.some((e) => e.status === 'dismissed')) return 'dismissed';
    return undefined;
  };

  const scored = all.map(({ reportId, passage, tokens }) => {
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    const matched: string[] = [];
    for (const [term, weight] of profile) {
      const f = tf.get(term);
      if (!f) continue;
      const idf = Math.log(1 + (n - (df.get(term) ?? 0) + 0.5) / ((df.get(term) ?? 0) + 0.5));
      score +=
        weight * idf * ((f * (K1 + 1)) / (f + K1 * (1 - B + (B * tokens.length) / avgLength)));
      matched.push(term);
    }
    const status = decision(reportId, passage.id);
    return { reportId, passage, score, matched, status };
  });

  const best = Math.max(
    0,
    ...scored
      .filter((s) => s.status !== 'accepted' && s.status !== 'dismissed')
      .map((s) => s.score),
  );

  const ranked: RankedPassage[] = [];
  for (const s of scored) {
    let level: RelevanceLevel | undefined;
    if (s.status === 'accepted') level = 'important';
    else if (s.status === 'dismissed') level = 'notRelevant';
    else if (s.score > 0 && s.score >= best * MAYBE_SHARE) level = 'maybe';
    else if (s.score > 0) level = 'mentioned';
    if (level) {
      ranked.push({
        reportId: s.reportId,
        passage: s.passage,
        level,
        score: s.score,
        matched: s.matched,
      });
    }
  }

  const order: Record<RelevanceLevel, number> = {
    important: 0,
    maybe: 1,
    mentioned: 2,
    notRelevant: 3,
  };
  return ranked.sort((a, b) => order[a.level] - order[b.level] || b.score - a.score);
}
