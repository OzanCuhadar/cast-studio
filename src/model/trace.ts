/**
 * Traceability: for every loss, the chain down to the fixes.
 *   loss → hazards → violated safety constraints → findings (with their box)
 *        → systemic factors → recommendations
 * Breaks in the chain are listed on the node where they happen. `lossChains` gives the same
 * chain as flat rows (one per loss, hazard, constraint and finding). Pure, unit-tested.
 */
import type { CollectionKey, Finding, Project, RecommendationStatus } from './schema';

export interface TraceNode {
  id: string;
  key: CollectionKey;
  code: string;
  label: string;
  status?: RecommendationStatus;
  /** Findings: the box they are about. */
  box?: { id: string; code: string; name: string };
  /** What is missing at this point of the chain, e.g. "No safety constraint". */
  breaks: string[];
  children: TraceNode[];
}

/** Findings of these kinds describe something that went wrong, so they need a fix. */
const NEEDS_FIX = new Set(['contribution', 'processModelFlaw', 'physicalFailure']);

export function buildTraceTree(project: Project): TraceNode[] {
  const recNodes = (targetId: string): TraceNode[] =>
    project.recommendations
      .filter((r) => r.addressesIds.includes(targetId))
      .map((r) => ({
        id: r.id,
        key: 'recommendations',
        code: r.code,
        label: r.text,
        status: r.status,
        breaks: [],
        children: [],
      }));

  const findingNode = (finding: Finding): TraceNode => {
    const factors = project.systemicFactors.filter((s) => s.findingIds.includes(finding.id));
    const factorNodes = factors.map((s): TraceNode => ({
      id: s.id,
      key: 'systemicFactors',
      code: s.code,
      label: s.text,
      breaks: [],
      children: recNodes(s.id),
    }));
    const direct = recNodes(finding.id);
    const fixed = direct.length > 0 || factorNodes.some((n) => n.children.length > 0);
    const box = project.components.find((c) => c.id === finding.componentId);
    return {
      id: finding.id,
      key: 'findings',
      code: finding.code,
      label: finding.text,
      box: box && { id: box.id, code: box.code, name: box.name },
      breaks: NEEDS_FIX.has(finding.category) && !fixed ? ['No recommendation addresses this'] : [],
      children: [...factorNodes, ...direct],
    };
  };

  return project.losses.map((loss) => {
    const hazards = project.hazards.filter((h) => h.lossIds.includes(loss.id));
    return {
      id: loss.id,
      key: 'losses',
      code: loss.code,
      label: loss.text,
      breaks: hazards.length === 0 ? ['No hazard leads to this loss'] : [],
      children: hazards.map((hazard): TraceNode => {
        const constraints = project.constraints.filter((c) => c.hazardIds.includes(hazard.id));
        const findings = project.findings.filter((f) => f.hazardIds.includes(hazard.id));
        const breaks: string[] = [];
        if (constraints.length === 0) breaks.push('No safety constraint');
        if (findings.length === 0) breaks.push('No finding explains this hazard');
        return {
          id: hazard.id,
          key: 'hazards',
          code: hazard.code,
          label: hazard.text,
          breaks,
          children: [
            ...constraints.map((c): TraceNode => ({
              id: c.id,
              key: 'constraints',
              code: c.code,
              label: c.text,
              breaks: [],
              children: findings.filter((f) => f.constraintIds.includes(c.id)).map(findingNode),
            })),
            // Findings that name none of this hazard's constraints stay under the hazard.
            ...findings
              .filter((f) => !constraints.some((c) => f.constraintIds.includes(c.id)))
              .map((f) => {
                const node = findingNode(f);
                const unnamed =
                  NEEDS_FIX.has(f.category) && constraints.length > 0
                    ? ['No violated constraint']
                    : [];
                return { ...node, breaks: [...unnamed, ...node.breaks] };
              }),
          ],
        };
      }),
    };
  });
}

/**
 * Where in the control structure a systemic flaw shows: the boxes and arrows chosen for it,
 * plus the boxes and arrows of the findings that show it.
 */
export function involvedIn(project: Project, factorId: string): Set<string> {
  const factor = project.systemicFactors.find((s) => s.id === factorId);
  if (!factor) return new Set();
  const ids = new Set(factor.involvedIds);
  for (const f of project.findings) {
    if (!factor.findingIds.includes(f.id)) continue;
    ids.add(f.componentId);
    for (const l of f.linkIds) ids.add(l);
  }
  return ids;
}

/** All breaks in the tree, for a count in the page header. */
export function countBreaks(nodes: TraceNode[]): number {
  return nodes.reduce((n, node) => n + node.breaks.length + countBreaks(node.children), 0);
}

/** One cell of the loss chain: the items at that point (several flaws or fixes are possible). */
export interface ChainItem {
  key: CollectionKey;
  id: string;
  code: string;
  label: string;
}

export const CHAIN_COLUMNS = [
  'loss',
  'hazard',
  'constraint',
  'box',
  'finding',
  'flaw',
  'fix',
] as const;
export type ChainColumn = (typeof CHAIN_COLUMNS)[number];

export const CHAIN_LABEL: Record<ChainColumn, string> = {
  loss: 'Loss',
  hazard: 'Hazard',
  constraint: 'Violated constraint',
  box: 'Component',
  finding: 'Finding',
  flaw: 'Systemic factor',
  fix: 'Recommendation',
};

export interface ChainRow {
  cells: Record<ChainColumn, ChainItem[]>;
  /** The first point where the chain breaks, and why. */
  missing?: { column: ChainColumn; text: string };
}

/**
 * The loss chain as rows, read left to right:
 * loss → hazard → violated constraint → box → finding → systemic flaw → fix.
 * One row per path down to a finding that needs a fix; a path that stops early is one row
 * that says where it stops.
 */
export function lossChains(project: Project): ChainRow[] {
  const item = (key: CollectionKey, x: { id: string; code: string }, label: string): ChainItem => ({
    key,
    id: x.id,
    code: x.code,
    label,
  });
  const rows: ChainRow[] = [];
  const row = (cells: Partial<Record<ChainColumn, ChainItem[]>>, missing?: ChainRow['missing']) => {
    const full = Object.fromEntries(CHAIN_COLUMNS.map((c) => [c, cells[c] ?? []])) as Record<
      ChainColumn,
      ChainItem[]
    >;
    rows.push({ cells: full, missing });
  };
  const fixesOf = (ids: string[]) =>
    project.recommendations
      .filter((r) => r.addressesIds.some((a) => ids.includes(a)))
      .map((r) => item('recommendations', r, r.text));

  for (const loss of project.losses) {
    const L = [item('losses', loss, loss.text)];
    const hazards = project.hazards.filter((h) => h.lossIds.includes(loss.id));
    if (hazards.length === 0) {
      row({ loss: L }, { column: 'hazard', text: 'No hazard leads to this loss' });
      continue;
    }
    for (const hazard of hazards) {
      const H = [item('hazards', hazard, hazard.text)];
      const constraints = project.constraints.filter((c) => c.hazardIds.includes(hazard.id));
      if (constraints.length === 0) {
        row({ loss: L, hazard: H }, { column: 'constraint', text: 'No safety constraint' });
        continue;
      }
      for (const constraint of constraints) {
        const C = [item('constraints', constraint, constraint.text)];
        const findings = project.findings.filter(
          (f) => NEEDS_FIX.has(f.category) && f.constraintIds.includes(constraint.id),
        );
        if (findings.length === 0) {
          row(
            { loss: L, hazard: H, constraint: C },
            { column: 'finding', text: 'No finding shows how this constraint was violated' },
          );
          continue;
        }
        for (const finding of findings) {
          const box = project.components.find((c) => c.id === finding.componentId);
          const flaws = project.systemicFactors.filter((s) => s.findingIds.includes(finding.id));
          const fixes = fixesOf([finding.id, ...flaws.map((s) => s.id)]);
          row(
            {
              loss: L,
              hazard: H,
              constraint: C,
              box: box ? [item('components', box, box.name)] : [],
              finding: [item('findings', finding, finding.text)],
              flaw: flaws.map((s) => item('systemicFactors', s, s.text)),
              fix: fixes,
            },
            fixes.length === 0
              ? { column: 'fix', text: 'No recommendation addresses this' }
              : undefined,
          );
        }
      }
    }
  }
  return rows;
}
