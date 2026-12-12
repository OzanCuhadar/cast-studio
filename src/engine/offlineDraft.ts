/**
 * A first CAST draft from an accident report without AI (free, offline). Rules that fit
 * official reports such as NTSB, BFU or BSU reports:
 * - organisations named with an abbreviation ("… Administration (NHTSA)") or as the
 *   addressee of a recommendation ("To the state of Arizona:") become organisation boxes;
 * - the most mentioned people, automation and the controlled vehicle become the boxes below;
 * - a usual control structure joins them (oversight down, reports up);
 * - sentences with a clock time or "x seconds before impact" become timeline events;
 * - the report's findings become findings on the box they name, its contributing factors
 *   become systemic factors, its recommendations become recommendations;
 * - single-cause, blame and hindsight wording becomes questions to check.
 * Everything is a draft for the engineer to check. Pure, unit-tested.
 */
import type { Draft } from '../ai/draftSchema';
import { emptyDraft } from '../ai/draftSchema';
import { sectionOf } from '../import/splitPassages';
import type { ComponentKind, Passage, Report, SystemicFactor } from '../model/schema';
import type { WordingKind } from '../rules/blameLinter';
import { critiqueReport } from '../rules/reportCritique';

interface Box {
  name: string;
  kind: ComponentKind;
  /** Words that name it in a sentence (lower case), e.g. the abbreviation. */
  terms: string[];
  role?: 'regulator' | 'company' | 'association';
  /** Named in "To …:" above the report's recommendations. */
  addressee?: boolean;
  count: number;
  passageIds: string[];
}

const CONNECTORS = new Set(['of', 'and', 'the', 'for', 'on', '&', 'in']);
const ORG_WORD =
  /\b(?:group|administration|department|agency|authority|board|company|corporation|inc|association|commission|office|ministry|bureau|council|technologies|airlines?|railways?)\b/i;
const NOT_IN_STRUCTURE = /\b(?:safety board|police|fire|medical|hospital|emergency)\b/i;
const REGULATOR =
  /\b(?:administration|department|agency|authority|commission|ministry|bureau|state of)\b/i;
const AUTOMATION =
  /\b(?:system|autopilot|controller|computer|software|braking|warning|avoidance|automation)\b/i;
const VEHICLE =
  /\b(?:vehicle|car|suv|truck|bus|train|aircraft|airplane|ship|vessel|plant|reactor|pipeline|tank)\b/i;

const isHeading = (text: string) =>
  !/[.!?]["”’)]?$/.test(text.trim()) && text.split(' ').length <= 8;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const clip = (s: string, n = 220) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "Advanced Technologies Group (ATG)" → name and abbreviation, by matching initials. */
function abbreviations(passages: Passage[]): Map<string, string> {
  const found = new Map<string, string>();
  for (const p of passages) {
    for (const m of p.text.matchAll(/\(([A-Z]{2,6})\)/g)) {
      const acr = m[1]!;
      if (found.has(acr)) continue;
      const words = p.text
        .slice(0, m.index)
        .trim()
        .split(/\s+/)
        .slice(-10)
        .map((w) => w.replace(/[,;:“”"]/g, ''));
      for (let start = words.length - 1; start >= 0; start--) {
        const phrase = words.slice(start);
        const first = (ws: string[]) => ws.map((w) => w.charAt(0).toUpperCase()).join('');
        // "Department of Transportation (DOT)" counts "of"; "(ATG)" for "… Group" does not.
        const initials = first(phrase.filter((w) => !CONNECTORS.has(w.toLowerCase())));
        const withConnectors = first(phrase);
        if (
          (initials === acr || withConnectors === acr) &&
          !CONNECTORS.has(phrase[0]!.toLowerCase())
        ) {
          found.set(acr, phrase.join(' '));
          break;
        }
        if (initials.length > acr.length) break;
      }
    }
  }
  return found;
}

function countIn(passages: Passage[], terms: string[]): { count: number; ids: string[] } {
  const patterns = terms.map((t) =>
    /^[A-Z]{2,6}$/.test(t) ? new RegExp(`\\b${escape(t)}\\b`) : new RegExp(`\\b${escape(t)}`, 'i'),
  );
  let count = 0;
  const ids: string[] = [];
  for (const p of passages) {
    const hit = patterns.some((re) => re.test(p.text));
    if (hit) {
      count++;
      if (ids.length < 4 && !isHeading(p.text)) ids.push(p.id);
    }
  }
  return { count, ids };
}

const GENERIC_ROLES = new Set(['Driver', 'Operator']);

const PEOPLE: { re: RegExp; name: string; kind: ComponentKind }[] = [
  { re: /\bvehicle operators?\b/i, name: 'Vehicle operator', kind: 'human' },
  { re: /\bsafety drivers?\b/i, name: 'Safety driver', kind: 'human' },
  { re: /\bdrivers?\b/i, name: 'Driver', kind: 'human' },
  { re: /\b(?:flight crew|pilots?|captain|first officer)\b/i, name: 'Flight crew', kind: 'human' },
  { re: /\bair traffic control(?:lers?)?\b/i, name: 'Air traffic control', kind: 'human' },
  { re: /\bdispatchers?\b/i, name: 'Dispatcher', kind: 'human' },
  { re: /\b(?:control room )?operators?\b/i, name: 'Operator', kind: 'human' },
  { re: /\bpedestrians?\b/i, name: 'Pedestrian', kind: 'environment' },
  { re: /\bbicyclists?\b/i, name: 'Bicyclist', kind: 'environment' },
  { re: /\b(?:weather|icing|wind shear|fog)\b/i, name: 'Weather', kind: 'environment' },
];

function detectBoxes(report: Report): Box[] {
  const passages = report.passages;
  const defined = abbreviations(passages);
  const boxes: Box[] = [];
  const add = (box: Omit<Box, 'count' | 'passageIds'>, min: number) => {
    const { count, ids } = countIn(passages, box.terms);
    if (count >= min) boxes.push({ ...box, count, passageIds: ids });
  };

  // Addressees of recommendations: "To the National Highway Traffic Safety Administration:"
  const addressees = new Map<string, string>();
  for (const p of passages) {
    const m = /^To (?:the )?(.{3,90}):$/.exec(p.text.trim());
    if (m?.[1]) addressees.set(cap(m[1]), p.id);
  }

  for (const [acr, name] of defined) {
    if (NOT_IN_STRUCTURE.test(name)) continue;
    const terms = [acr, name.toLowerCase()];
    if (ORG_WORD.test(name)) {
      const role = /association/i.test(name)
        ? 'association'
        : REGULATOR.test(name)
          ? 'regulator'
          : 'company';
      // "Uber Advanced Technologies Group": the word the report puts in front of the name.
      const owner = ownerWord(passages, name);
      const full = owner ? `${owner} ${name}` : cap(name);
      add({ name: `${full} (${acr})`, kind: 'organization', terms, role }, 4);
    } else if (AUTOMATION.test(name) && !VEHICLE.test(name.split(' ').pop() ?? '')) {
      add({ name: `${cap(name)} (${acr})`, kind: 'controller', terms }, 6);
    } else if (VEHICLE.test(name)) {
      add({ name: `${cap(name)} (${acr})`, kind: 'process', terms }, 4);
    }
  }
  for (const [name, passageId] of addressees) {
    if (NOT_IN_STRUCTURE.test(name)) continue;
    const lower = name.toLowerCase();
    // "Uber Technologies, Inc., Advanced Technologies Group" is the box "… (ATG)".
    const known = boxes.find((b) =>
      b.terms.some(
        (t) => t === lower || (t.length > 8 && (lower.includes(t) || t.includes(lower))),
      ),
    );
    if (known) {
      known.passageIds.unshift(passageId);
      known.addressee = true;
      continue;
    }
    const role = /association/i.test(name)
      ? 'association'
      : REGULATOR.test(name)
        ? 'regulator'
        : 'company';
    // "State of Arizona" is also named as just "Arizona".
    const terms = [lower, ...(/^state of /i.test(name) ? [lower.replace(/^state of /, '')] : [])];
    const { count, ids } = countIn(passages, terms);
    boxes.push({
      name,
      kind: 'organization',
      terms,
      role,
      addressee: true,
      count: count + 3,
      passageIds: [passageId, ...ids],
    });
  }

  // People and the environment: the most mentioned roles.
  const roles = PEOPLE.map((r) => ({ ...r, ...countRe(passages, r.re) }))
    .filter((r) => r.count >= 5)
    .sort((a, b) => b.count - a.count);
  const humans = roles.filter((r) => r.kind === 'human');
  // "Vehicle operator" and "Operator" are the same role; keep the more specific one.
  const keptHumans = humans
    .filter(
      (r, i) =>
        !humans.slice(0, i).some((h) => h.name.toLowerCase().includes(r.name.toLowerCase())),
    )
    // "Driver" or "Operator" in general is the same person as a more specific role.
    .filter(
      (r) =>
        !(
          GENERIC_ROLES.has(r.name) &&
          humans.some((h) => h !== r && !GENERIC_ROLES.has(h.name) && h.count >= r.count * 0.3)
        ),
    )
    .slice(0, 2);
  for (const r of [...keptHumans, ...roles.filter((r) => r.kind === 'environment').slice(0, 2)]) {
    boxes.push({
      name: r.name,
      kind: r.kind,
      terms: [r.re.source],
      count: r.count,
      passageIds: r.ids,
    });
  }

  // The controlled process: the vehicle (if no abbreviation named it).
  if (!boxes.some((b) => b.kind === 'process')) {
    const vehicle = ['vehicle', 'aircraft', 'airplane', 'train', 'ship', 'vessel', 'truck', 'bus']
      .map((w) => ({ w, ...countRe(passages, new RegExp(`\\b${w}\\b`, 'i')) }))
      .sort((a, b) => b.count - a.count)[0];
    if (vehicle && vehicle.count >= 5) {
      boxes.push({
        name: cap(vehicle.w),
        kind: 'process',
        terms: [vehicle.w],
        count: vehicle.count,
        passageIds: vehicle.ids,
      });
    }
  }

  // Keep the structure readable: the most mentioned of each kind, and a second one only if
  // the report talks about it almost as much as the first.
  const top = (kind: ComponentKind, n: number, share = 0) => {
    const list = boxes.filter((b) => b.kind === kind).sort((a, b) => b.count - a.count);
    const most = list[0]?.count ?? 0;
    return list.filter((b, i) => i === 0 || b.count >= most * share).slice(0, n);
  };
  // Organisations: those the report's findings, probable cause or recommendations name,
  // then the most mentioned others.
  const keyText = [...under(report, /^findings$/i), ...under(report, /^probable cause$/i)]
    .map((p) => p.text)
    .join(' ');
  const orgs = boxes
    .filter((b) => b.kind === 'organization')
    .map((b) => ({ b, key: b.addressee || mentionAt(b, keyText) >= 0 }))
    .sort((x, y) => Number(y.key) - Number(x.key) || y.b.count - x.b.count)
    .filter((x, i) => x.key || i < 3)
    .slice(0, 6)
    .map((x) => x.b);
  return [
    ...orgs,
    ...top('human', 2, 0.5),
    ...top('controller', 2, 0.5),
    ...top('process', 1),
    ...top('environment', 2, 0.5),
  ];
}

/** The capitalised word most often written right before a name ("Uber" in "Uber Advanced …"). */
function ownerWord(passages: Passage[], name: string): string | undefined {
  const counts = new Map<string, number>();
  const re = new RegExp(`\\b([A-Z][\\p{L}]+)\\s+${escape(name)}`, 'gu');
  for (const p of passages) {
    for (const m of p.text.matchAll(re)) {
      const w = m[1]!;
      if (!CONNECTORS.has(w.toLowerCase()) && w !== 'The') counts.set(w, (counts.get(w) ?? 0) + 1);
    }
  }
  const [word, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [];
  return word && n && n >= 3 ? word : undefined;
}

function countRe(passages: Passage[], re: RegExp) {
  let count = 0;
  const ids: string[] = [];
  for (const p of passages) {
    if (re.test(p.text)) {
      count++;
      if (ids.length < 4 && !isHeading(p.text)) ids.push(p.id);
    }
  }
  return { count, ids };
}

/** Where a box is first named in a text, or -1. */
function mentionAt(box: Box, text: string): number {
  let best = -1;
  for (const term of box.terms) {
    const re = /^[A-Z]{2,6}$/.test(term)
      ? new RegExp(`\\b${term}\\b`)
      : box.kind === 'human' || box.kind === 'environment'
        ? new RegExp(term, 'i')
        : new RegExp(escape(term), 'i');
    const i = text.search(re);
    if (i >= 0 && (best < 0 || i < best)) best = i;
  }
  return best;
}

function firstNamed(boxes: Box[], text: string): Box | undefined {
  return boxes
    .map((b) => ({ b, at: mentionAt(b, text) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)[0]?.b;
}

/** The usual control structure between the boxes found. */
function structure(boxes: Box[]): Draft['links'] {
  const links: Draft['links'] = [];
  const link = (kind: Draft['links'][number]['kind'], from: Box, to: Box, label: string) =>
    links.push({
      ref: `A${links.length + 1}`,
      kind,
      from: from.name,
      to: to.name,
      label,
      status: 'worked',
      statusNote: '',
      passageIds: [],
      reasons: [],
    });
  const orgs = boxes.filter((b) => b.kind === 'organization');
  const regulators = orgs.filter((b) => b.role === 'regulator');
  const companies = orgs.filter((b) => b.role === 'company').sort((a, b) => b.count - a.count);
  const associations = orgs.filter((b) => b.role === 'association');
  const main = companies[0];
  const humans = boxes.filter((b) => b.kind === 'human');
  const automation = boxes.filter((b) => b.kind === 'controller');
  const process = boxes.find((b) => b.kind === 'process');
  const road = process && /vehicle|car|suv|truck|bus/i.test(process.name);

  // A state and its own department: the state directs the department.
  const directed = new Set<Box>();
  for (const state of regulators.filter((r) => /^state of /i.test(r.name))) {
    const place = state.name.replace(/^state of /i, '').toLowerCase();
    for (const dept of regulators.filter(
      (r) => r !== state && r.name.toLowerCase().startsWith(place),
    )) {
      link('control', state, dept, 'Laws and executive orders');
      link('feedback', dept, state, 'Reports');
      directed.add(state);
    }
  }
  const below = main ?? humans[0] ?? automation[0];
  if (below) {
    for (const r of regulators.filter((r) => !directed.has(r))) {
      link('control', r, below, 'Rules, permits and oversight');
      link('feedback', below, r, 'Applications and safety reports');
    }
  }
  for (const a of associations) {
    const peer = regulators.find((r) => !directed.has(r)) ?? main;
    if (peer) link('coordination', a, peer, 'Guidance and information sharing');
  }
  for (const other of companies.slice(1)) {
    if (main) link('coordination', other, main, 'Vehicle and system integration');
  }
  if (main) {
    for (const h of humans) {
      link('control', main, h, 'Procedures, training and supervision');
      link('feedback', h, main, 'Reports and monitoring data');
    }
    for (const a of automation) {
      link('control', main, a, 'Design, software and test plans');
      link('feedback', a, main, 'Recorded data and event logs');
    }
  }
  const operator = humans[0];
  for (const a of automation) {
    if (operator) {
      link('control', operator, a, 'Engage, disengage, take over');
      link('feedback', a, operator, 'Displays and alerts');
    }
    if (process) {
      link('control', a, process, road ? 'Steering, braking and speed' : 'Control commands');
      link('feedback', process, a, 'Sensor data');
    }
  }
  if (operator && process) {
    link(
      'control',
      operator,
      process,
      road
        ? automation.length
          ? 'Take-over steering and braking'
          : 'Steering and braking'
        : 'Manual control',
    );
    link(
      'feedback',
      process,
      operator,
      road ? 'View of the road and the vehicle' : 'What they see and feel',
    );
  }
  for (const e of boxes.filter((b) => b.kind === 'environment')) {
    if (process)
      link('disturbance', e, process, e.name === 'Weather' ? 'Weather' : `${e.name} in the way`);
  }
  return links;
}

const TIME =
  /\b(\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:\s?(?:a\.m\.|p\.m\.|am|pm))?)|\b(\d+(?:\.\d+)?\s+seconds?\s+before\s+(?:the\s+)?(?:impact|crash|collision|the accident))/i;

function events(report: Report, boxes: Box[]): Draft['events'] {
  const seen = new Set<string>();
  const out: Draft['events'] = [];
  const body = report.passages.filter((p) => sectionOf(p.id) !== '0');
  for (const p of [...body, ...report.passages.filter((p) => sectionOf(p.id) === '0')]) {
    if (out.length >= 12) break;
    const m = TIME.exec(p.text);
    const time = (m?.[1] ?? m?.[2])?.replace(/\s+/g, ' ');
    // "5.6 seconds before impact" and "5.6 seconds before the crash" are the same moment.
    const key = time?.replace(/\s+before.*$/, '');
    if (!time || !key || seen.has(key) || isHeading(p.text)) continue;
    seen.add(key);
    out.push({
      time,
      actor: firstNamed(boxes, p.text)?.name ?? '',
      description: clip(p.text),
      passageIds: [p.id],
      reasons: [`Gives the time: ${time}`],
    });
  }
  return out;
}

/** The passages under a heading such as "Findings", from the numbered section or a label. */
function under(report: Report, heading: RegExp): Passage[] {
  const sections = Object.entries(report.sectionTitles)
    .filter(([, title]) => heading.test(title))
    .map(([s]) => s);
  if (sections.length > 0) {
    return report.passages.filter((p) => sections.includes(sectionOf(p.id)) && !isHeading(p.text));
  }
  const out: Passage[] = [];
  let inside = false;
  for (const p of report.passages) {
    if (isHeading(p.text) && !/^To /.test(p.text)) inside = heading.test(p.text.trim());
    else if (inside) out.push(p);
  }
  return out;
}

const FLAW =
  /\b(?:did not (?:adequately |correctly |accurately )?(?:recognize|detect|classify|predict|identify|know|perceive|notice|monitor)|never (?:accurately )?classified|misclassif\w*|unaware|believed|expected)\b/i;

function findings(report: Report, boxes: Box[]): Draft['findings'] {
  const out: Draft['findings'] = [];
  const seen = new Set<string>();
  for (const p of under(report, /^findings$/i)) {
    const text = p.text.replace(/^[•\-–]\s*/, '').replace(/^\d{1,2}\.\s+/, '');
    if (/^none of the following/i.test(text) || seen.has(text)) continue;
    const box = firstNamed(boxes, text);
    if (!box) continue;
    seen.add(text);
    const category =
      box.kind === 'process'
        ? 'physicalFailure'
        : FLAW.test(text) && (box.kind === 'human' || box.kind === 'controller')
          ? 'processModelFlaw'
          : box.kind === 'environment'
            ? 'context'
            : 'contribution';
    out.push({
      ref: `F${out.length + 1}`,
      component: box.name,
      category,
      text: neutral(text),
      believed: '',
      actually: '',
      hazardRefs: [],
      arrowRefs: [],
      passageIds: [p.id],
      reasons: ["One of the report's own findings"],
    });
  }
  return out;
}

/**
 * Blame-free wording where a plain replacement keeps the meaning ("failed to" → "did not").
 * Other blame or hindsight words stay; the review asks the engineer to rewrite them.
 */
export function neutral(text: string): string {
  return text
    .replace(/\bfailed to\b/gi, 'did not')
    .replace(/\bfails to\b/gi, 'does not')
    .replace(/\bfail to\b/gi, 'do not')
    .replace(/\bignored\b/gi, 'did not act on');
}

const SAYS_MISSING = /\b(?:no|lack of|lacked|without|absence of|did not have|never had)\b/i;

/**
 * The report's findings say which control did not work: each contribution or process model
 * flaw of a box marks that box's control action as inadequate (or missing, when the finding
 * says something was not there), preferring the arrow to a box the finding names. The finding
 * then explains the arrow. Arrows keep "worked" when no finding is about them.
 */
function markBrokenArrows(draft: Draft, boxes: Box[]): void {
  const byName = new Map(boxes.map((b) => [b.name, b]));
  const marked = new Set<string>();
  for (const f of draft.findings) {
    if (f.category !== 'contribution' && f.category !== 'processModelFlaw') continue;
    const out = draft.links.filter((l) => l.kind === 'control' && l.from === f.component);
    if (out.length === 0) continue;
    const named = out
      .map((l) => ({ l, at: byName.get(l.to) ? mentionAt(byName.get(l.to)!, f.text) : -1 }))
      .filter((x) => x.at >= 0)
      .sort((a, b) => a.at - b.at)[0]?.l;
    const arrow = named ?? out.find((l) => !marked.has(l.ref)) ?? out[0]!;
    if (!marked.has(arrow.ref)) {
      marked.add(arrow.ref);
      arrow.status = SAYS_MISSING.test(f.text) ? 'missing' : 'inadequate';
      arrow.statusNote = f.text.length > 140 ? `${f.text.slice(0, 137)}…` : f.text;
    }
    f.arrowRefs = [...f.arrowRefs, arrow.ref];
  }
}

const CATEGORY: [RegExp, SystemicFactor['category']][] = [
  [/culture/i, 'safetyCulture'],
  [/communicat|coordinat/i, 'communication'],
  [/pressure|cost|schedule|budget/i, 'economicPressure'],
  [/change|drift|over time|transition/i, 'changesOverTime'],
  [/information|data|feedback|report/i, 'safetyInformation'],
  [/oversight|risk|assessment|management|procedure|polic|regulat|mechanism/i, 'safetyManagement'],
];

const words = (s: string) => new Set(s.toLowerCase().match(/\p{L}{5,}/gu) ?? []);

/** "Contributing to the crash were X’s (1) a, (2) b, and (3) c—all a consequence of d." */
function systemicFactors(
  report: Report,
  found: Draft['findings'],
  boxes: Box[],
): Draft['systemicFactors'] {
  // Words of box names ("Advanced", "Technologies") say nothing about what a factor is about.
  const common = words(boxes.map((b) => b.name).join(' '));
  const topic = (s: string) => new Set([...words(s)].filter((x) => !common.has(x)));
  const out: Draft['systemicFactors'] = [];
  const seen = new Set<string>();
  const add = (text: string, passageId: string) => {
    const clean = text
      .replace(/^(?:and|or)\s+/i, '')
      .replace(/[,;.\s]+(?:and|or)?[,;.\s]*$/i, '')
      .trim();
    const key = clean.toLowerCase();
    if (clean.split(' ').length < 2 || seen.has(key)) return;
    seen.add(key);
    const w = topic(clean);
    out.push({
      ref: `S${out.length + 1}`,
      category: CATEGORY.find(([re]) => re.test(clean))?.[1] ?? 'other',
      text: cap(clean),
      findingRefs: found
        .filter((f) => [...topic(f.text)].filter((x) => w.has(x)).length >= 2)
        .map((f) => f.ref),
      passageIds: [passageId],
      reasons: ["Named in the report's probable cause"],
    });
  };
  for (const p of under(report, /^probable cause$/i)) {
    const m =
      /contribut\w* to the (?:crash|accident|collision|event|incident) (?:were|was)\s+(.*)$/i.exec(
        p.text,
      );
    if (!m?.[1]) continue;
    const [list, consequence] = m[1].split(/—all a consequence of (?:its )?/);
    const owner = /^(.*?’s?)\s*\(1\)/.exec(list ?? '')?.[1]?.replace(/^the /i, '') ?? '';
    for (const part of (list ?? '').split(/\(\d\)/).slice(1)) {
      add(owner && !/’s?$/.test(part) ? `${owner} ${part.trim()}` : part, p.id);
    }
    if (consequence) add(`${owner} ${consequence}`.trim(), p.id);
  }
  return out;
}

function recommendations(report: Report): Draft['recommendations'] {
  const out: Draft['recommendations'] = [];
  const seen = new Set<string>();
  let owner = '';
  for (const p of under(report, /^recommendations$/i).length
    ? report.passages.filter(
        (p) => under(report, /^recommendations$/i).includes(p) || /^To .+:$/.test(p.text.trim()),
      )
    : []) {
    const to = /^To (?:the )?(.+):$/.exec(p.text.trim());
    if (to?.[1]) {
      owner = cap(to[1]);
      continue;
    }
    if (!owner || !/\(\w{1,3}-\d{2}-\d{1,3}\)$/.test(p.text) || seen.has(p.text)) continue;
    seen.add(p.text);
    out.push({
      text: p.text,
      owner,
      addressesRefs: [],
      passageIds: [p.id],
      reasons: [`The report's own recommendation to ${owner}`],
    });
  }
  return out;
}

const QUESTION: Record<WordingKind, string> = {
  rootCause:
    'What else contributed, and why did the controls above the people involved not prevent it?',
  blame:
    'Why did this make sense to the person at the time, and what in the system made it likely?',
  hindsight: 'What did the people involved know at the time, before the outcome was known?',
  weakFix: 'Could a change to the system remove the need for people to be more careful?',
};

const TITLE: Record<WordingKind, string> = {
  rootCause: 'Single-cause wording',
  blame: 'Blame wording',
  hindsight: 'Hindsight wording',
  weakFix: 'Weak recommendation',
};

export function critiqueOf(report: Report): Draft['critique'] {
  // The report's own findings and probable cause come first: they shape the analysis most.
  const key = new Set(
    [...under(report, /^findings$/i), ...under(report, /^probable cause$/i)].map((p) => p.id),
  );
  const all = critiqueReport(report);
  const rows = [
    ...all.filter((r) => key.has(r.passageId)),
    ...all.filter((r) => !key.has(r.passageId)),
  ];
  // Single-cause wording first (CAST's main point about official reports), then the rest.
  const ordered = [
    ...rows.filter((r) => r.matches.some((m) => m.kind === 'rootCause')),
    ...rows.filter((r) => !r.matches.some((m) => m.kind === 'rootCause')),
  ].slice(0, 12);
  return ordered.map((r) => {
    const m = r.matches.find((x) => x.kind === 'rootCause') ?? r.matches[0]!;
    return {
      passageId: r.passageId,
      title: `${TITLE[m.kind]}: “${m.phrase}”`,
      question: QUESTION[m.kind],
      why: m.reason,
    };
  });
}

function losses(report: Report): Draft['losses'] {
  const out: Draft['losses'] = [];
  const life = report.passages.find((p) => /\b(?:died|killed|fatal(?:ly)?|death)\b/i.test(p.text));
  if (life) {
    out.push({
      ref: 'L1',
      text: 'Loss of human life or injury',
      passageIds: [life.id],
      reasons: ['Says someone died or was injured'],
    });
  }
  const damage = report.passages.find((p) => /\b(?:damaged?|destroyed)\b/i.test(p.text));
  if (damage) {
    out.push({
      ref: `L${out.length + 1}`,
      text: 'Damage to vehicles, equipment or property',
      passageIds: [damage.id],
      reasons: ['Says something was damaged or destroyed'],
    });
  }
  return out;
}

export function offlineDraft(report: Report): Draft {
  const draft = emptyDraft();
  const title = report.passages[0];
  const summary = report.passages.find((p) =>
    /\b(?:struck|collided|crashed|exploded|derailed|grounded|caught fire)\b/i.test(p.text),
  );
  draft.system = {
    // The report's title, e.g. "Collision Between Vehicle … and Pedestrian".
    name:
      title && !/[.!?]$/.test(title.text) && title.text.split(' ').length <= 20 ? title.text : '',
    description: summary ? clip(summary.text, 400) : '',
    boundary: '',
  };
  const boxes = detectBoxes(report);
  draft.components = boxes.map((b) => ({
    name: b.name,
    kind: b.kind,
    responsibilities: '',
    passageIds: b.passageIds,
    reasons: b.passageIds.map((_, i) =>
      b.addressee && i === 0
        ? 'The report addresses its recommendations to it'
        : `Mentions ${b.name.replace(/\s*\([A-Z]+\)$/, '')}`,
    ),
  }));
  draft.links = structure(boxes);
  draft.losses = losses(report);
  draft.events = events(report, boxes);
  draft.findings = findings(report, boxes);
  // A first hazard and safety constraint from the losses and the controlled process.
  const process = boxes.find((b) => b.kind === 'process');
  if (process && draft.losses.length > 0) {
    const what = process.name.replace(/\s*\([A-Z]+\)$/, '').toLowerCase();
    draft.hazards = [
      {
        ref: 'H1',
        text: `The ${what} does not keep a safe distance from people or objects`,
        lossRefs: draft.losses.map((l) => l.ref),
        passageIds: [],
        reasons: [],
      },
    ];
    draft.constraints = [
      {
        text: `The ${what} must keep a safe distance from people and objects, or stop in time`,
        hazardRefs: ['H1'],
        passageIds: [],
        reasons: [],
      },
    ];
    for (const f of draft.findings) if (f.category !== 'context') f.hazardRefs = ['H1'];
  }
  markBrokenArrows(draft, boxes);
  draft.systemicFactors = systemicFactors(report, draft.findings, boxes);
  draft.recommendations = recommendations(report);
  draft.critique = critiqueOf(report);
  return draft;
}
