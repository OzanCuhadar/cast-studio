/**
 * Pure functions that change a project. They never mutate their input and
 * contain no React code, so they are easy to unit test. The store calls them.
 */
import { newId, nextCode } from './ids';
import { ITEM_SCHEMA } from './schema';
import type {
  CollectionKey,
  ControlLink,
  ItemOf,
  LinkKind,
  NewItem,
  Project,
  SystemInfo,
} from './schema';
import { WORD_FIELDS } from './draftMarks';

/** Prefix of the human code for each list. Links use CA (control action) or FB (feedback). */
/** Code prefix of each arrow kind: CA-1, FB-1, CO-1, D-1. */
const LINK_PREFIX = {
  control: 'CA',
  feedback: 'FB',
  coordination: 'CO',
  disturbance: 'D',
} as const;

const CODE_PREFIX: Record<Exclude<CollectionKey, 'links'>, string> = {
  losses: 'L',
  hazards: 'H',
  constraints: 'SC',
  events: 'E',
  components: 'C',
  findings: 'F',
  systemicFactors: 'S',
  assumptions: 'A',
  recommendations: 'R',
  questions: 'Q',
};

function codePrefix<K extends CollectionKey>(key: K, fields: NewItem<K>): string {
  if (key === 'links') {
    return LINK_PREFIX[(fields as NewItem<'links'>).kind];
  }
  return CODE_PREFIX[key as Exclude<CollectionKey, 'links'>];
}

export function createEmptyProject(name: string): Project {
  return {
    schemaVersion: 1,
    id: newId(),
    name,
    updatedAt: new Date().toISOString(),
    system: { name: '', description: '', boundary: '' },
    losses: [],
    hazards: [],
    constraints: [],
    events: [],
    components: [],
    links: [],
    findings: [],
    systemicFactors: [],
    assumptions: [],
    recommendations: [],
    reports: [],
    evidence: [],
    suggestions: [],
    questions: [],
    comments: [],
    highlights: [],
  };
}

export function updateSystem(project: Project, patch: Partial<SystemInfo>): Project {
  return { ...project, system: { ...project.system, ...patch } };
}

/**
 * Adds an item with a fresh id and the next free code (e.g. "H-3").
 * The item is checked against its schema, which also fills in default fields.
 */
export function addItem<K extends CollectionKey>(
  project: Project,
  key: K,
  fields: NewItem<K>,
): { project: Project; item: ItemOf<K> } {
  const list = project[key] as ItemOf<K>[];
  const item = ITEM_SCHEMA[key].parse({
    ...fields,
    id: newId(),
    code: nextCode(codePrefix(key, fields), list),
  }) as ItemOf<K>;
  return { project: { ...project, [key]: [...list, item] }, item };
}

export function updateItem<K extends CollectionKey>(
  project: Project,
  key: K,
  id: string,
  patch: Partial<NewItem<K>>,
): Project {
  if (key === 'links' && 'kind' in patch) {
    return setLinkKind(
      project,
      [id],
      (patch as { kind: LinkKind }).kind,
      patch as Partial<NewItem<'links'>>,
    );
  }
  const list = project[key] as ItemOf<K>[];
  // Editing the words of a drafted item means the engineer has looked at it.
  const words = Object.keys(patch).some((field) => WORD_FIELDS.has(field));
  return {
    ...project,
    [key]: list.map((item) =>
      item.id !== id
        ? item
        : {
            ...item,
            ...patch,
            ...(words && 'origin' in item && item.origin ? { checked: true } : {}),
          },
    ),
  };
}

/**
 * Changes the type of arrows. The code follows the type, so a control action turned into
 * a disturbance becomes D-n instead of keeping its CA-n code. Other items refer to arrows
 * by id, so nothing else changes.
 */
export function setLinkKind(
  project: Project,
  ids: string[],
  kind: LinkKind,
  patch: Partial<NewItem<'links'>> = {},
): Project {
  const links: ControlLink[] = [...project.links];
  for (const id of ids) {
    const i = links.findIndex((l) => l.id === id);
    const old = links[i];
    if (!old) continue;
    const code = old.kind === kind ? old.code : nextCode(LINK_PREFIX[kind], links);
    links[i] = { ...old, ...patch, kind, code };
  }
  return { ...project, links };
}

/** Gives arrows whose code doesn't match their type (from older versions) a fitting code. */
export function fixLinkCodes(project: Project): Project {
  const wrong = project.links.filter((l) => !l.code.startsWith(`${LINK_PREFIX[l.kind]}-`));
  if (wrong.length === 0) return project;
  let links = project.links;
  for (const w of wrong) {
    const code = nextCode(LINK_PREFIX[w.kind], links);
    links = links.map((l) => (l.id === w.id ? { ...l, code } : l));
  }
  return { ...project, links };
}

/** Removes several items at once (e.g. all actions on one arrow). */
export function removeItems(project: Project, key: CollectionKey, ids: string[]): Project {
  return ids.reduce((p, id) => removeItem(p, key, id), project);
}

/** The item itself plus what goes with it: a box takes its arrows and findings along. */
function removalSet(project: Project, key: CollectionKey, id: string): Set<string> {
  const removed = new Set<string>([id]);
  if (key === 'components') {
    for (const link of project.links) {
      if (link.sourceId === id || link.targetId === id) removed.add(link.id);
    }
    for (const finding of project.findings) {
      if (finding.componentId === id) removed.add(finding.id);
    }
  }
  return removed;
}

/**
 * Removes an item and everything that only makes sense with it:
 * - removing a component also removes its arrows and its findings;
 * - every reference to a removed item (e.g. a hazard's link to a deleted loss) is dropped.
 */
export function removeItem(project: Project, key: CollectionKey, id: string): Project {
  const removed = removalSet(project, key, id);
  const keep = <T extends { id: string }>(items: T[]) => items.filter((i) => !removed.has(i.id));
  const without = (ids: string[]) => ids.filter((i) => !removed.has(i));

  return {
    ...project,
    losses: keep(project.losses),
    hazards: keep(project.hazards).map((h) => ({ ...h, lossIds: without(h.lossIds) })),
    constraints: keep(project.constraints).map((c) => ({
      ...c,
      hazardIds: without(c.hazardIds),
    })),
    events: keep(project.events),
    components: keep(project.components),
    links: keep(project.links),
    findings: keep(project.findings).map((f) => ({
      ...f,
      hazardIds: without(f.hazardIds),
      linkIds: without(f.linkIds),
      eventIds: without(f.eventIds),
      constraintIds: without(f.constraintIds),
    })),
    assumptions: keep(project.assumptions).map((a) => ({
      ...a,
      componentIds: without(a.componentIds),
      systemicFactorIds: without(a.systemicFactorIds),
    })),
    systemicFactors: keep(project.systemicFactors).map((s) => ({
      ...s,
      findingIds: without(s.findingIds),
      involvedIds: without(s.involvedIds),
    })),
    recommendations: keep(project.recommendations).map((r) => ({
      ...r,
      addressesIds: without(r.addressesIds),
    })),
    questions: keep(project.questions).map((q) => ({
      ...q,
      eventIds: without(q.eventIds),
      answeredByIds: without(q.answeredByIds),
    })),
    evidence: project.evidence.filter((e) => !removed.has(e.itemId)),
    comments: project.comments.filter((c) => !removed.has(c.itemId)),
    // A report check suggestion whose item is deleted is open again: its sentence asks again.
    suggestions: project.suggestions.map((s) =>
      s.status === 'added' && s.addedItemId && removed.has(s.addedItemId)
        ? { ...s, status: 'open', addedItemId: undefined }
        : s,
    ),
  };
}

/**
 * The "Are you sure?" text for deleting an item, or null when there is nothing to lose
 * (an empty item that nothing else uses).
 */
export function describeRemoval(project: Project, key: CollectionKey, id: string): string | null {
  const list = project[key] as { id: string; code: string }[];
  const item = list.find((i) => i.id === id);
  if (!item) return null;
  const removed = removalSet(project, key, id);
  const arrows = project.links.filter((l) => removed.has(l.id) && l.id !== id).length;
  const findings = project.findings.filter((f) => removed.has(f.id) && f.id !== id).length;

  const label = labelOf(item);
  const usedBy = countReferences(project, id);
  const parts: string[] = [];
  if (arrows > 0) parts.push(`${arrows} arrow${arrows === 1 ? '' : 's'}`);
  if (findings > 0) parts.push(`${findings} finding${findings === 1 ? '' : 's'}`);

  if (!label && parts.length === 0 && usedBy === 0) return null;
  let message = `Delete ${item.code}${label ? ` “${shorten(label)}”` : ''}?`;
  if (parts.length > 0) message += ` This also removes ${parts.join(' and ')}.`;
  if (usedBy > 0) message += ` ${usedBy} link${usedBy === 1 ? '' : 's'} to it will be removed.`;
  return message;
}

function labelOf(item: object): string {
  const i = item as { name?: string; text?: string; description?: string; label?: string };
  return (i.name ?? i.text ?? i.description ?? i.label ?? '').trim();
}

const shorten = (s: string) => (s.length > 50 ? `${s.slice(0, 49)}…` : s);

/** How many id lists in other items point at `id`. */
function countReferences(project: Project, id: string): number {
  const lists: string[][] = [
    ...project.hazards.map((h) => h.lossIds),
    ...project.constraints.map((c) => c.hazardIds),
    ...project.findings.flatMap((f) => [f.hazardIds, f.linkIds, f.eventIds, f.constraintIds]),
    ...project.systemicFactors.flatMap((s) => [s.findingIds, s.involvedIds]),
    ...project.assumptions.flatMap((a) => [a.componentIds, a.systemicFactorIds]),
    ...project.recommendations.map((r) => r.addressesIds),
    ...project.questions.flatMap((q) => [q.eventIds, q.answeredByIds]),
  ];
  return lists.filter((l) => l.includes(id)).length;
}

/** Adds the id to the list if it is missing, removes it if it is there. */
export function toggleId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id];
}
