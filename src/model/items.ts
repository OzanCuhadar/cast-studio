/** Looking up any CAST item by id, whatever list it is in. Pure. */
import type { CollectionKey, Project } from './schema';
import {
  COMPONENT_KIND_LABEL,
  FINDING_CATEGORY,
  LINK_KIND_LABEL,
  SYSTEMIC_CATEGORY,
} from './labels';

export interface AnyItem {
  key: CollectionKey;
  id: string;
  code: string;
  /** The item's main words: name, text, description or arrow label. */
  label: string;
  /** Set for drafted items: who drafted it, and whether the engineer has checked it. */
  origin?: 'ai' | 'rules';
  checked?: boolean;
}

export const COLLECTION_KEYS: CollectionKey[] = [
  'losses',
  'hazards',
  'constraints',
  'events',
  'components',
  'links',
  'findings',
  'systemicFactors',
  'recommendations',
  'questions',
  'assumptions',
];

export function allItems(project: Project): AnyItem[] {
  return COLLECTION_KEYS.flatMap((key) =>
    (
      project[key] as { id: string; code: string; origin?: 'ai' | 'rules'; checked?: boolean }[]
    ).map((item) => ({
      key,
      id: item.id,
      code: item.code,
      label: labelOf(item),
      origin: item.origin,
      checked: item.checked,
    })),
  );
}

export function findItem(project: Project, id: string): AnyItem | undefined {
  return allItems(project).find((i) => i.id === id);
}

function labelOf(item: object): string {
  const i = item as { name?: string; text?: string; description?: string; label?: string };
  return i.name ?? i.text ?? i.description ?? i.label ?? '';
}

/** What an item is, for people: "Box · Human", "Arrow · Control action", "Finding of C-6 …". */
export interface ItemDescription {
  key: CollectionKey;
  id: string;
  code: string;
  /** "Box", "Arrow", "Finding", "Hazard" … */
  type: string;
  /** "Human", "Control action", "Process model flaw" … or ''. */
  kind: string;
  /** Name or text; for arrows "From → To: label". */
  text: string;
}

const TYPE_LABEL: Record<CollectionKey, string> = {
  losses: 'Loss',
  hazards: 'Hazard',
  constraints: 'Safety constraint',
  events: 'Event',
  components: 'Component',
  links: 'Control link',
  findings: 'Finding',
  systemicFactors: 'Systemic factor',
  recommendations: 'Recommendation',
  questions: 'Question',
  assumptions: 'Assumption',
};

export function describeItem(project: Project, id: string): ItemDescription | undefined {
  const item = findItem(project, id);
  if (!item) return undefined;
  const base = { key: item.key, id, code: item.code, type: TYPE_LABEL[item.key], kind: '' };
  const box = (boxId: string) => project.components.find((c) => c.id === boxId);
  if (item.key === 'components') {
    const c = box(id)!;
    return { ...base, kind: COMPONENT_KIND_LABEL[c.kind], text: c.name };
  }
  if (item.key === 'links') {
    const l = project.links.find((x) => x.id === id)!;
    const ends = `${box(l.sourceId)?.name ?? '?'} → ${box(l.targetId)?.name ?? '?'}`;
    return { ...base, type: LINK_KIND_LABEL[l.kind], text: l.label ? `${ends}: ${l.label}` : ends };
  }
  if (item.key === 'findings') {
    const f = project.findings.find((x) => x.id === id)!;
    const of = box(f.componentId);
    return {
      ...base,
      type: of ? `Finding of ${of.code} ${of.name}` : 'Finding',
      kind: FINDING_CATEGORY[f.category].title,
      text: f.text,
    };
  }
  if (item.key === 'systemicFactors') {
    const s = project.systemicFactors.find((x) => x.id === id)!;
    return { ...base, kind: SYSTEMIC_CATEGORY[s.category].title, text: item.label };
  }
  return { ...base, text: item.label };
}
