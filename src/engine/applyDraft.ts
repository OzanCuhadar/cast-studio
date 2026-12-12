/**
 * Turns a draft (from our offline rules or from Claude) into a CAST analysis: items for every
 * step, evidence links to the report sentences they come from, the control structure arranged
 * in levels, and suggestions for the report wording CAST questions. Pure, unit-tested.
 *
 * The draft is not trusted: unknown passage ids, box names and refs are dropped, never crash.
 *
 * With { merge: true } (drafting again on an analysis with items) an item that is already
 * there (same text, same box name, same arrow) is reused instead of added again, and only
 * new sentence links are added; links the engineer removed are not brought back.
 */
import type { Draft } from '../ai/draftSchema';
import { newId } from '../model/ids';
import { layoutByHierarchy } from '../model/layout';
import { addItem, createEmptyProject } from '../model/operations';
import { NEEDS_FIX } from '../rules/completeness';
import { critiqueOf, offlineDraft } from './offlineDraft';
import type { EvidenceLink, Project, Report, Suggestion } from '../model/schema';
import { markDrafted } from '../model/draftMarks';

/** At most this many evidence links per item, so a box doesn't light up half the report. */
const MAX_EVIDENCE = 6;

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/^the /, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export interface DraftOptions {
  /** Keep what is there; add only what is new. */
  merge?: boolean;
}

export function applyDraft(
  start: Project,
  reports: Report[],
  draft: Draft,
  source: 'ai' | 'rules',
  options: DraftOptions = {},
): Project {
  let project = start;
  const merge = options.merge === true;
  /** Items already in the analysis, by their normalized text (only when merging). */
  const known = <T extends { id: string }>(list: T[], key: (item: T) => string) =>
    new Map(merge ? list.map((item) => [key(item), item.id] as const) : []);
  const sameLoss = known(start.losses, (l) => norm(l.text));
  const sameHazard = known(start.hazards, (h) => norm(h.text));
  const sameConstraint = known(start.constraints, (c) => norm(c.text));
  const sameEvent = known(start.events, (e) => norm(`${e.time} ${e.description}`));
  const sameFinding = known(start.findings, (f) => `${f.componentId}|${norm(f.text)}`);
  const sameSystemic = known(start.systemicFactors, (s) => norm(s.text));
  const sameRec = known(start.recommendations, (r) => norm(r.text));
  // An item links to a sentence once; a link the engineer dismissed stays dismissed.
  const linked = new Set(start.evidence.map((e) => `${e.itemId}|${e.passageId}`));
  // Passage id → its report (ids are unique across reports: "A2.1", "B2.1" …).
  const passages = new Map(reports.flatMap((r) => r.passages.map((p) => [p.id, r.id] as const)));
  const evidence: EvidenceLink[] = [];
  const fallback = source === 'ai' ? 'Drafted by Claude' : 'Drafted by rules';
  /** Links the item to its sentences, each with its own reason (the note) when the draft gives one. */
  const cite = (itemId: string, ids: string[], reasons: string[] = []) => {
    const why = new Map<string, string>();
    ids.forEach((id, i) => {
      const r = reasons[i]?.trim();
      if (r && !why.has(id)) why.set(id, r);
    });
    const valid = [...new Set(ids)].filter((id) => passages.has(id)).slice(0, MAX_EVIDENCE);
    for (const passageId of valid) {
      if (linked.has(`${itemId}|${passageId}`)) continue;
      linked.add(`${itemId}|${passageId}`);
      evidence.push({
        id: newId(),
        itemId,
        reportId: passages.get(passageId)!,
        passageId,
        // Both are drafts the engineer must check; "ai" marks them as not their own decision.
        source: 'ai',
        status: 'accepted',
        note: why.get(passageId) ?? fallback,
      });
    }
  };
  const refs = new Map<string, string>();
  const byRef = (list: string[]) =>
    list.map((r) => refs.get(r.trim())).filter((id): id is string => Boolean(id));

  if (!project.system.name && draft.system.name) {
    project = { ...project, system: { ...project.system, ...draft.system } };
  }

  /** When merging: the item already there, which gets the ref and any new sentence links. */
  const reuse = (id: string | undefined, ref: string | undefined, ids: string[], why: string[]) => {
    if (!id) return false;
    if (ref) refs.set(ref, id);
    cite(id, ids, why);
    return true;
  };

  for (const loss of draft.losses) {
    if (!loss.text.trim()) continue;
    if (reuse(sameLoss.get(norm(loss.text)), loss.ref, loss.passageIds, loss.reasons)) continue;
    const r = addItem(project, 'losses', { text: loss.text });
    project = r.project;
    refs.set(loss.ref, r.item.id);
    cite(r.item.id, loss.passageIds, loss.reasons);
  }
  for (const hazard of draft.hazards) {
    if (!hazard.text.trim()) continue;
    if (reuse(sameHazard.get(norm(hazard.text)), hazard.ref, hazard.passageIds, hazard.reasons))
      continue;
    const r = addItem(project, 'hazards', { text: hazard.text, lossIds: byRef(hazard.lossRefs) });
    project = r.project;
    refs.set(hazard.ref, r.item.id);
    cite(r.item.id, hazard.passageIds, hazard.reasons);
  }
  for (const c of draft.constraints) {
    if (!c.text.trim()) continue;
    if (reuse(sameConstraint.get(norm(c.text)), undefined, c.passageIds, c.reasons)) continue;
    const r = addItem(project, 'constraints', { text: c.text, hazardIds: byRef(c.hazardRefs) });
    project = r.project;
    cite(r.item.id, c.passageIds, c.reasons);
  }
  for (const e of draft.events) {
    if (!e.description.trim()) continue;
    const eventKey = norm(`${e.time} ${e.description}`);
    if (reuse(sameEvent.get(eventKey), undefined, e.passageIds, e.reasons)) continue;
    const r = addItem(project, 'events', {
      time: e.time,
      actor: e.actor,
      description: e.description,
    });
    project = r.project;
    cite(r.item.id, e.passageIds, e.reasons);
  }

  // Boxes: one per name (existing boxes with the same name are reused).
  const boxes = new Map(project.components.map((c) => [norm(c.name), c.id]));
  for (const c of draft.components) {
    const key = norm(c.name);
    if (!key) continue;
    if (boxes.has(key)) {
      if (merge) cite(boxes.get(key)!, c.passageIds, c.reasons);
      continue;
    }
    const r = addItem(project, 'components', {
      name: c.name.trim(),
      kind: c.kind,
      position: { x: 0, y: 0 },
    });
    project = r.project;
    boxes.set(key, r.item.id);
    cite(r.item.id, c.passageIds, c.reasons);
    if (c.responsibilities.trim()) {
      const f = addItem(project, 'findings', {
        componentId: r.item.id,
        category: 'responsibility',
        text: c.responsibilities.trim(),
        hazardIds: [],
      });
      project = f.project;
    }
  }
  /** A box by name; also "Uber ATG" for "Uber Advanced Technologies Group (ATG)" and back. */
  const box = (name: string): string | undefined => {
    const key = norm(name);
    if (!key) return undefined;
    const exact = boxes.get(key);
    if (exact) return exact;
    const near = [...boxes.entries()].find(([k]) => k.includes(key) || key.includes(k));
    if (near) return near[1];
    // "Uber Technologies, Inc., Advanced Technologies Group" names the box "Uber Advanced
    // Technologies Group (ATG)": every word of the box's name is in it.
    const words = new Set(key.split(' '));
    const named = project.components.find((c) => {
      const own = norm(c.name.replace(/\([^)]*\)/g, ''))
        .split(' ')
        .filter((w) => w.length > 2);
      return own.length >= 2 && own.every((w) => words.has(w));
    });
    return named?.id;
  };

  // Arrows: one per kind, source and target (when merging, also the arrows already drawn).
  const arrows = new Map<string, string>(
    merge ? start.links.map((l) => [`${l.kind}:${l.sourceId}:${l.targetId}`, l.id] as const) : [],
  );
  for (const l of draft.links) {
    const sourceId = box(l.from);
    const targetId = box(l.to);
    const key = `${l.kind}:${sourceId}:${targetId}`;
    if (!sourceId || !targetId || sourceId === targetId) continue;
    const same = arrows.get(key);
    if (same) {
      if (l.ref) refs.set(l.ref, same);
      if (merge) cite(same, l.passageIds, l.reasons);
      continue;
    }
    const r = addItem(project, 'links', {
      kind: l.kind,
      sourceId,
      targetId,
      label: l.label,
      status: l.status,
      statusNote: l.status === 'worked' ? '' : l.statusNote,
    });
    project = r.project;
    arrows.set(key, r.item.id);
    if (l.ref) refs.set(l.ref, r.item.id);
    cite(r.item.id, l.passageIds, l.reasons);
  }

  for (const f of draft.findings) {
    const componentId = box(f.component);
    if (!componentId || !f.text.trim()) continue;
    const findingKey = `${componentId}|${norm(f.text)}`;
    if (reuse(sameFinding.get(findingKey), f.ref, f.passageIds, f.reasons)) continue;
    const isFlaw = f.category === 'processModelFlaw';
    const r = addItem(project, 'findings', {
      componentId,
      category: f.category,
      text: f.text,
      hazardIds: byRef(f.hazardRefs),
      believed: isFlaw ? f.believed : '',
      actually: isFlaw ? f.actually : '',
      linkIds: byRef(f.arrowRefs ?? []),
    });
    project = r.project;
    refs.set(f.ref, r.item.id);
    cite(r.item.id, f.passageIds, f.reasons);
  }

  project = explainBrokenArrows(project);
  project = violatedConstraints(project, start);

  for (const s of draft.systemicFactors) {
    if (!s.text.trim()) continue;
    if (reuse(sameSystemic.get(norm(s.text)), s.ref, s.passageIds, s.reasons)) continue;
    const findingIds = byRef(s.findingRefs);
    const involvedIds = [
      ...new Set(
        project.findings.filter((f) => findingIds.includes(f.id)).map((f) => f.componentId),
      ),
    ];
    const r = addItem(project, 'systemicFactors', {
      category: s.category,
      text: s.text,
      findingIds,
      involvedIds,
    });
    project = r.project;
    refs.set(s.ref, r.item.id);
    cite(r.item.id, s.passageIds, s.reasons);
  }

  for (const rec of draft.recommendations) {
    if (!rec.text.trim()) continue;
    if (reuse(sameRec.get(norm(rec.text)), undefined, rec.passageIds, rec.reasons)) continue;
    const r = addItem(project, 'recommendations', {
      text: rec.text,
      addressesIds: byRef(rec.addressesRefs),
      priority: 'medium',
      owner: rec.owner,
    });
    project = r.project;
    cite(r.item.id, rec.passageIds, rec.reasons);
  }

  project = fixByOwner(project, box);

  // The same wording question on the same sentence is not asked twice.
  const asked = new Set(project.suggestions.map((s) => `${s.passageId}|${s.title}`));
  const suggestions = toSuggestions(draft.critique, passages, source).filter(
    (s) => !asked.has(`${s.passageId}|${s.title}`),
  );

  const positions = layoutByHierarchy(project.components, project.links);
  // When merging, the boxes already drawn keep their place; only new ones are placed.
  const placed = new Set(merge ? start.components.map((c) => c.id) : []);
  const marked = markDrafted(start, project, source);
  return {
    ...marked,
    components: marked.components.map((c) =>
      placed.has(c.id) ? c : { ...c, position: positions[c.id] ?? c.position },
    ),
    evidence: [...project.evidence, ...evidence],
    suggestions: [...project.suggestions, ...suggestions],
  };
}

/** Draft every report of the project with the offline rules, one after the other. */
export function draftOffline(project: Project, options: DraftOptions = {}): Project {
  return project.reports.reduce(
    (p, report) => applyDraft(p, [report], offlineDraft(report), 'rules', options),
    project,
  );
}

/**
 * A finding whose hazards have exactly one safety constraint violated that constraint. Findings
 * with several candidates keep the gap: the engineer picks which rule was not enforced.
 */
export function violatedConstraints(project: Project, before?: Project): Project {
  const old = new Set(before?.findings.map((f) => f.id) ?? []);
  return {
    ...project,
    findings: project.findings.map((f) => {
      if (old.has(f.id) || f.constraintIds.length > 0) return f;
      const candidates = project.constraints.filter((c) =>
        c.hazardIds.some((h) => f.hazardIds.includes(h)),
      );
      return candidates.length === 1 ? { ...f, constraintIds: [candidates[0]!.id] } : f;
    }),
  };
}

/** "Replace the analysis": the same analysis and reports, with every item and link removed. */
export function clearedForDraft(project: Project): Project {
  return {
    ...createEmptyProject(project.name),
    id: project.id,
    system: project.system,
    reports: project.reports,
    highlights: project.highlights,
  };
}

/** Report wording to question → check-page suggestions that "Add to CAST" turns into questions. */
function toSuggestions(
  critique: Draft['critique'],
  passages: Map<string, string>,
  source: 'ai' | 'rules',
): Suggestion[] {
  return critique
    .filter((c) => passages.has(c.passageId) && c.question.trim())
    .map((c) => ({
      id: newId(),
      reportId: passages.get(c.passageId)!,
      passageId: c.passageId,
      severity: 'check' as const,
      title: c.title || 'Report wording to question',
      reasoning: c.why,
      proposal: {
        key: 'questions' as const,
        fields: { text: c.question, eventIds: [], answeredByIds: [] },
      },
      status: 'open' as const,
      source,
    }));
}

/** The offline report critique of every report, as suggestions ("Run check again"). */
export function critiqueSuggestions(project: Project): Suggestion[] {
  return project.reports.flatMap((report) =>
    toSuggestions(
      critiqueOf(report),
      new Map(report.passages.map((p) => [p.id, report.id])),
      'rules',
    ),
  );
}

/**
 * Drafts without arrow refs (older answers, the offline rules): an arrow that did not work is
 * explained by a finding of the box it belongs to. A control action or coordination by its
 * sender's contribution, feedback by its receiver's process model flaw; else any finding of
 * that box that played a part. Boxes without such a finding keep the gap: a real question.
 */
export function explainBrokenArrows(project: Project): Project {
  let findings = project.findings;
  for (const link of project.links) {
    if (link.status === 'worked' || findings.some((f) => f.linkIds.includes(link.id))) continue;
    const feedback = link.kind === 'feedback';
    const boxId = feedback ? link.targetId : link.sourceId;
    const own = findings.filter((f) => f.componentId === boxId && NEEDS_FIX.has(f.category));
    const pick =
      own.find((f) => f.category === (feedback ? 'processModelFlaw' : 'contribution')) ?? own[0];
    if (!pick) continue;
    findings = findings.map((f) =>
      f.id === pick.id ? { ...f, linkIds: [...f.linkIds, link.id] } : f,
    );
  }
  return { ...project, findings };
}

/**
 * Recommendations and findings are joined through the box they are addressed to ("To NHTSA:
 * …" fixes NHTSA's findings): a recommendation that does not say what it fixes gets the
 * findings of its addressee, and a finding nothing fixes goes to its box's first
 * recommendation, else to one addressed to the box that controls it. Other findings keep their
 * gap.
 */
function fixByOwner(project: Project, box: (name: string) => string | undefined): Project {
  const needsFix = (boxId: string) =>
    project.findings.filter((f) => f.componentId === boxId && NEEDS_FIX.has(f.category));
  project = {
    ...project,
    recommendations: project.recommendations.map((r) => {
      const owner = r.owner ? box(r.owner) : undefined;
      if (r.addressesIds.length > 0 || !owner) return r;
      return { ...r, addressesIds: needsFix(owner).map((f) => f.id) };
    }),
  };
  const addressed = new Set(project.recommendations.flatMap((r) => r.addressesIds));
  const viaFactor = (id: string) =>
    project.systemicFactors.some((s) => addressed.has(s.id) && s.findingIds.includes(id));
  const extra = new Map<string, string[]>();
  for (const f of project.findings) {
    if (!NEEDS_FIX.has(f.category) || addressed.has(f.id) || viaFactor(f.id)) continue;
    const ownedBy = (boxId: string) =>
      project.recommendations.find((r) => r.owner && box(r.owner) === boxId);
    // Else the box's controller: "To Uber ATG: …" also fixes the operator ATG trains.
    const rec =
      ownedBy(f.componentId) ??
      project.links
        .filter((l) => l.kind === 'control' && l.targetId === f.componentId)
        .map((l) => ownedBy(l.sourceId))
        .find(Boolean);
    if (!rec) continue;
    extra.set(rec.id, [...(extra.get(rec.id) ?? []), f.id]);
  }
  if (extra.size === 0) return project;
  return {
    ...project,
    recommendations: project.recommendations.map((r) =>
      extra.has(r.id) ? { ...r, addressesIds: [...r.addressesIds, ...extra.get(r.id)!] } : r,
    ),
  };
}
