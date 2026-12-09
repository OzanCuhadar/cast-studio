/**
 * The control structure drawn read-only, for the print page and Step 4.
 * Boxes and arrows can glow (hover / focus) and fade; nothing can be moved or edited.
 */
import { useMemo, useState } from 'react';
import { ConnectionMode, ReactFlow } from '@xyflow/react';
import type { NodeChangeset } from '@xyflow/react';
import type { Project } from '../model/schema';
import { CastEdge } from '../features/step2-structure/CastEdge';
import type { CastFlowEdge } from '../features/step2-structure/CastEdge';
import { CastNode } from '../features/step2-structure/CastNode';
import type { CastFlowNode } from '../features/step2-structure/CastNode';
import { layoutArrows } from '../features/step2-structure/edgeGeometry';
import { groupStatus } from '../model/linkGroups';
import { DiagramGrid } from './DiagramGrid';
import { FocusCamera } from './FocusCamera';

const nodeTypes = { cast: CastNode };
const edgeTypes = { cast: CastEdge };

type Glow = 'soft' | 'strong' | undefined;

export function ReadOnlyDiagram({
  project,
  glowOf = () => undefined,
  dimOf = () => false,
  onHoverItem,
  onClickItem,
  interactive = true,
  focusKey = null,
  focusIds = [],
}: {
  project: Project;
  glowOf?: (id: string) => Glow;
  dimOf?: (id: string) => boolean;
  onHoverItem?: (id: string | null) => void;
  onClickItem?: (id: string) => void;
  /** false for printing: no zoom or pan. */
  interactive?: boolean;
  /** When this changes, the view moves (same zoom) so the focused items are in the middle. */
  focusKey?: string | null;
  focusIds?: string[];
}) {
  const [measured, setMeasured] = useState<Record<string, { width: number; height: number }>>({});

  const nodes: CastFlowNode[] = useMemo(
    () =>
      project.components.map((c) => ({
        id: c.id,
        type: 'cast',
        position: c.position,
        measured: measured[c.id],
        draggable: false,
        data: {
          code: c.code,
          name: c.name,
          kind: c.kind,
          findingCount: project.findings.filter((f) => f.componentId === c.id).length,
          glow: glowOf(c.id),
          dim: dimOf(c.id),
        },
      })),
    [project.components, project.findings, measured, glowOf, dimOf],
  );

  // One arrow per pair of boxes and type; it glows if any of its actions glows.
  const edges: CastFlowEdge[] = useMemo(
    () =>
      layoutArrows(project.components, project.links, measured).map(
        ({ group, lines, labelAt, bend, ...ends }) => {
          const glows = group.links.map((l) => glowOf(l.id));
          return {
            id: group.id,
            type: 'cast',
            source: group.sourceId,
            target: group.targetId,
            ...ends,
            data: {
              kind: group.kind,
              lines,
              labelAt,
              bend,
              status: groupStatus(group),
              glow: glows.includes('strong')
                ? 'strong'
                : glows.includes('soft')
                  ? 'soft'
                  : undefined,
              dim: group.links.every((l) => dimOf(l.id)),
            },
          };
        },
      ),
    [project.components, project.links, measured, glowOf, dimOf],
  );

  // Only measured sizes are kept from React Flow; nothing can be moved here.
  const onNodesChange = (changes: NodeChangeset<CastFlowNode>) => {
    const sizes = changes.getByType('dimensions').filter((c) => c.dimensions);
    if (sizes.length === 0) return;
    setMeasured((prev) => {
      const next = { ...prev };
      for (const c of sizes) if (c.dimensions) next[c.id] = c.dimensions;
      return next;
    });
  };

  return (
    <ReactFlow<CastFlowNode, CastFlowEdge>
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onNodeMouseEnter={(_, n) => onHoverItem?.(n.id)}
      onNodeMouseLeave={() => onHoverItem?.(null)}
      onNodeClick={(_, n) => onClickItem?.(n.id)}
      onEdgeMouseEnter={(_, e) => onHoverItem?.(e.id)}
      onEdgeMouseLeave={() => onHoverItem?.(null)}
      onEdgeClick={(_, e) => onClickItem?.(e.id)}
      // Every connection dot is a "source" dot (see CastNode), so arrows need Loose mode.
      connectionMode={ConnectionMode.Loose}
      nodesConnectable={false}
      nodesDraggable={false}
      elementsSelectable={false}
      zoomOnScroll={interactive}
      panOnDrag={interactive}
      zoomOnDoubleClick={false}
      fitView
      fitViewOptions={{ padding: 0.15, maxZoom: 1 }}
      proOptions={{ hideAttribution: true }}
    >
      {interactive && <DiagramGrid />}
      <FocusCamera focusKey={focusKey} ids={focusIds} />
    </ReactFlow>
  );
}
