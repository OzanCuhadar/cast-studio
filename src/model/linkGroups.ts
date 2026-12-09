/**
 * Arrows between the same two boxes with the same type are drawn as one arrow that lists
 * its actions, as is usual in CAST/STPA control structures ("Open valve / Close valve").
 * Each action stays its own item with its own code. Pure, unit-tested.
 */
import { hierarchyLevels } from './layout';
import type { ControlLink, LinkKind, LinkStatus, Project } from './schema';

export interface LinkGroup {
  /** The id of the first link, used as the id of the drawn arrow. */
  id: string;
  kind: LinkKind;
  sourceId: string;
  targetId: string;
  links: ControlLink[];
}

/** Coordination runs both ways, so A↔B and B↔A are the same arrow. */
export function groupKey(l: Pick<ControlLink, 'kind' | 'sourceId' | 'targetId'>): string {
  const [a, b] =
    l.kind === 'coordination' ? [l.sourceId, l.targetId].sort() : [l.sourceId, l.targetId];
  return `${l.kind}:${a}>${b}`;
}

export function groupLinks(links: ControlLink[]): LinkGroup[] {
  const groups = new Map<string, LinkGroup>();
  for (const l of links) {
    const key = groupKey(l);
    const group = groups.get(key);
    if (group) group.links.push(l);
    else {
      groups.set(key, {
        id: l.id,
        kind: l.kind,
        sourceId: l.sourceId,
        targetId: l.targetId,
        links: [l],
      });
    }
  }
  return [...groups.values()];
}

/** The group a link belongs to. */
export function groupOf(links: ControlLink[], linkId: string): LinkGroup | undefined {
  return groupLinks(links).find((g) => g.links.some((l) => l.id === linkId));
}

/** "CA-1 · Open valve" */
export const linkText = (l: Pick<ControlLink, 'code' | 'label'>) =>
  `${l.code}${l.label ? ` · ${l.label}` : ''}`;

/** The lines on a grouped arrow's label: at most `max`, then "+n more". */
export function groupLabelLines(group: LinkGroup, max = 3): string[] {
  const lines = group.links.map(linkText);
  return lines.length <= max ? lines : [...lines.slice(0, max), `+${lines.length - max} more`];
}

/** How arrow labels are shown: full text, only codes, or not at all. */
export type LabelMode = 'full' | 'codes' | 'off';

/** The label lines for an arrow in the chosen mode. */
export function labelLinesFor(group: LinkGroup, mode: LabelMode): string[] {
  if (mode === 'off') return [];
  if (mode === 'codes') return [group.links.map((l) => l.code).join(', ')];
  return groupLabelLines(group);
}

const STATUS_RANK: Record<LinkStatus, number> = { worked: 0, inadequate: 1, missing: 2 };

/** The worst status of the actions on an arrow (missing > inadequate > worked). */
export function groupStatus(group: LinkGroup): LinkStatus {
  return group.links.reduce<LinkStatus>(
    (worst, l) => (STATUS_RANK[l.status] > STATUS_RANK[worst] ? l.status : worst),
    'worked',
  );
}

/**
 * A box's relations: its arrows (in and out) and the boxes at their other ends.
 * Used to light up one control loop and fade the rest of the diagram.
 */
export function relationsOf(
  boxId: string,
  links: Pick<ControlLink, 'id' | 'sourceId' | 'targetId'>[],
): { boxes: Set<string>; links: Set<string> } {
  const mine = links.filter((l) => l.sourceId === boxId || l.targetId === boxId);
  return {
    boxes: new Set([boxId, ...mine.flatMap((l) => [l.sourceId, l.targetId])]),
    links: new Set(mine.map((l) => l.id)),
  };
}

/** Findings of these kinds say a box played a part in the accident. */
const PART_IN_ACCIDENT = new Set(['contribution', 'processModelFlaw', 'physicalFailure']);

/**
 * Accident path: the boxes the findings say played a part, the arrows that did not work
 * at the time (or that those findings are about), and the boxes at both ends of them.
 */
export function accidentPath(project: {
  links: Pick<ControlLink, 'id' | 'sourceId' | 'targetId' | 'status'>[];
  findings: { componentId: string; category: string; linkIds: string[] }[];
}): { boxes: Set<string>; links: Set<string> } {
  const involved = project.findings.filter((f) => PART_IN_ACCIDENT.has(f.category));
  const named = new Set(involved.flatMap((f) => f.linkIds));
  const links = project.links.filter((l) => l.status !== 'worked' || named.has(l.id));
  return {
    boxes: new Set([
      ...involved.map((f) => f.componentId),
      ...links.flatMap((l) => [l.sourceId, l.targetId]),
    ]),
    links: new Set(links.map((l) => l.id)),
  };
}

/** One box on the accident path, in the order the accident went through the structure. */
export interface PathStep {
  /** 1, 2, 3 … */
  n: number;
  boxId: string;
  /** Its findings that say it played a part (contribution, process model flaw, failure). */
  findingIds: string[];
  /** Path arrows that leave this box: they did not work, or its findings are about them. */
  brokenLinkIds: string[];
}

export interface OrderedAccidentPath {
  steps: PathStep[];
  /** Path arrow → the step of the box it leaves. */
  linkStep: Map<string, number>;
  /** Hazards named by the involved findings, then the losses those hazards lead to. */
  hazardIds: string[];
  lossIds: string[];
}

/** "Level sensor" names "Level sensor 2" and the other way round; case does not matter. */
function names(actor: string, name: string): boolean {
  const [a, b] = [actor.trim().toLowerCase(), name.trim().toLowerCase()];
  return a !== '' && b !== '' && (a.includes(b) || b.includes(a));
}

/**
 * The accident path as numbered steps: top of the structure first (regulator → company →
 * operator → automation → process). An environment box comes right before the process it
 * disturbs. Boxes on the same level go in the order they first act in the timeline, then
 * left to right. Pure, unit-tested.
 */
export function orderedAccidentPath(
  project: Pick<Project, 'components' | 'links' | 'findings' | 'events' | 'hazards' | 'losses'>,
): OrderedAccidentPath {
  const path = accidentPath(project);
  const byId = new Map(project.components.map((c) => [c.id, c]));
  const level = hierarchyLevels(project.components, project.links);
  const isEnv = (id: string) => byId.get(id)?.kind === 'environment';

  /** Index of the first timeline event whose actor names the box. */
  const firstEvent = (id: string) => {
    const i = project.events.findIndex((e) => names(e.actor, byId.get(id)?.name ?? ''));
    return i === -1 ? Infinity : i;
  };
  const byTimeThenX = (a: string, b: string) =>
    firstEvent(a) - firstEvent(b) || byId.get(a)!.position.x - byId.get(b)!.position.x;

  const boxes = [...path.boxes].filter((id) => byId.has(id));
  const order = boxes
    .filter((id) => !isEnv(id))
    .sort((a, b) => level.get(a)! - level.get(b)! || byTimeThenX(a, b));

  // Environment boxes go right before the box they disturb (the first one on the path).
  for (const env of boxes.filter(isEnv).sort(byTimeThenX)) {
    const disturbed = project.links
      .filter((l) => l.sourceId === env && byId.has(l.targetId) && !isEnv(l.targetId))
      .map((l) => l.targetId);
    const onPath = order.findIndex((id) => disturbed.includes(id));
    if (onPath !== -1) {
      order.splice(onPath, 0, env);
      continue;
    }
    // Disturbs a box off the path: after the boxes on or above that box's level.
    const lv = disturbed.length > 0 ? level.get(disturbed[0]!)! : Infinity;
    const after = order.findIndex((id) => !isEnv(id) && level.get(id)! > lv);
    order.splice(after === -1 ? order.length : after, 0, env);
  }

  const involved = project.findings.filter((f) => PART_IN_ACCIDENT.has(f.category));
  const pathLinks = project.links.filter((l) => path.links.has(l.id));
  const steps = order.map((boxId, i) => ({
    n: i + 1,
    boxId,
    findingIds: involved.filter((f) => f.componentId === boxId).map((f) => f.id),
    brokenLinkIds: pathLinks.filter((l) => l.sourceId === boxId).map((l) => l.id),
  }));

  const linkStep = new Map<string, number>();
  for (const s of steps) for (const id of s.brokenLinkIds) linkStep.set(id, s.n);

  const hazardSet = new Set(involved.flatMap((f) => f.hazardIds));
  const hazards = project.hazards.filter((h) => hazardSet.has(h.id));
  const lossSet = new Set(hazards.flatMap((h) => h.lossIds));
  return {
    steps,
    linkStep,
    hazardIds: hazards.map((h) => h.id),
    lossIds: project.losses.filter((l) => lossSet.has(l.id)).map((l) => l.id),
  };
}
