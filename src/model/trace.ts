/**
 * Traceability: for every loss, the chain down to the fixes.
 *   loss → hazards → safety constraints and findings → systemic factors → recommendations
 * Breaks in the chain are listed on the node where they happen. Pure, unit-tested.
 */
import type { CollectionKey, Project, RecommendationStatus } from './schema';

export interface TraceNode {
  id: string;
  key: CollectionKey;
  code: string;
  label: string;
  status?: RecommendationStatus;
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
              children: [],
            })),
            ...findings.map((finding): TraceNode => {
              const factors = project.systemicFactors.filter((s) =>
                s.findingIds.includes(finding.id),
              );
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
              return {
                id: finding.id,
                key: 'findings',
                code: finding.code,
                label: finding.text,
                breaks:
                  NEEDS_FIX.has(finding.category) && !fixed ? ['No recommendation fixes this'] : [],
                children: [...factorNodes, ...direct],
              };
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
