/** Right side of the check page: the CAST analysis as a diagram or as a list, with marks. */
import { useMemo, useState } from 'react';
import { ConnectionMode, Controls, ReactFlow } from '@xyflow/react';
import type { NodeChangeset } from '@xyflow/react';
import { itemMark } from '../../model/evidence';
import { COMPONENT_KIND_LABEL } from '../../model/labels';
import type { ComponentKind, Project } from '../../model/schema';
import { CastEdge } from '../step2-structure/CastEdge';
import type { CastFlowEdge } from '../step2-structure/CastEdge';
import { CastNode } from '../step2-structure/CastNode';
import type { CastFlowNode } from '../step2-structure/CastNode';
import { FocusCamera } from '../../components/FocusCamera';
import { DiagramGrid } from '../../components/DiagramGrid';
import { edgeEnds, MISSING_COLOR } from '../step2-structure/handles';
import { boxRects, layoutArrows } from '../step2-structure/edgeGeometry';
import { groupStatus } from '../../model/linkGroups';
import { ghostId, ghostSuggestions, glowLevel, isDimmed, passagesIn } from './highlight';
import type { Highlight, PointerHandlers } from './highlight';
import { DIM, ITEM_MARK, PASSAGE_MARK, glowClass } from './markStyles';
import { WhyButton } from './marks';

const nodeTypes = { cast: CastNode };
const edgeTypes = { cast: CastEdge };

type Tab = 'diagram' | 'items';

interface PanelProps {
  project: Project;
  highlight: Highlight;
  handlers: PointerHandlers;
  /** The shown report: the list shows its questions and the sentences of it each item uses. */
  reportId?: string;
  /** Changes when the user focuses something new; the diagram then moves it to the middle. */
  focusKey?: string | null;
}

export function CastPanel(props: PanelProps) {
  const [tab, setTab] = useState<Tab>('diagram');
  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-1 border-b border-line bg-surface/60 px-4 py-2" role="tablist">
        {(['diagram', 'items'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-full px-3 py-1 text-sm font-semibold transition ${
              tab === t ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5'
            }`}
          >
            {t === 'diagram' ? 'Control structure' : 'CAST items'}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        {tab === 'diagram' ? <DiagramView {...props} /> : <ItemsView {...props} />}
      </div>
    </div>
  );
}

function DiagramView({ project, highlight, handlers, reportId, focusKey = null }: PanelProps) {
  const [measured, setMeasured] = useState<Record<string, { width: number; height: number }>>({});
  const ghosts = useMemo(() => ghostSuggestions(project), [project]);

  const nodes: CastFlowNode[] = useMemo(() => {
    const real: CastFlowNode[] = project.components.map((c) => ({
      id: c.id,
      type: 'cast',
      position: c.position,
      measured: measured[c.id],
      draggable: false,
      data: {
        code: c.code,
        name: c.name,
        kind: c.kind,
        findingCount: 0,
        mark: itemMark(project, c.id),
        badges: passagesIn(project, c.id, reportId),
        glow: glowLevel(highlight, 'items', c.id),
        dim: isDimmed(highlight, 'items', c.id),
      },
    }));
    const proposed: CastFlowNode[] = ghosts.map((s) => {
      const f = s.proposal.fields as {
        name?: string;
        kind?: ComponentKind;
        position?: { x: number; y: number };
      };
      const id = ghostId(s);
      return {
        id,
        type: 'cast',
        position: f.position ?? { x: 0, y: 0 },
        measured: measured[id],
        draggable: false,
        data: {
          code: 'NEW',
          name: f.name ?? 'Proposed component',
          kind: f.kind ?? 'controller',
          findingCount: 0,
          mark: 'ghost',
          badges: [s.passageId],
          glow: glowLevel(highlight, 'items', id),
          dim: isDimmed(highlight, 'items', id),
        },
      };
    });
    return [...real, ...proposed];
  }, [project, ghosts, measured, highlight, reportId]);

  const edges: CastFlowEdge[] = useMemo(() => {
    // Real arrows: one per pair of boxes and type; it glows if any of its actions glows.
    const real: CastFlowEdge[] = layoutArrows(project.components, project.links, measured).map(
      ({ group, lines, labelAt, bend, ...ends }) => {
        const glows = group.links.map((l) => glowLevel(highlight, 'items', l.id));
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
            glow: glows.includes('strong') ? 'strong' : glows.includes('soft') ? 'soft' : undefined,
            dim: group.links.every((l) => isDimmed(highlight, 'items', l.id)),
          },
        };
      },
    );
    // Proposed arrows to or from proposed (ghost) boxes.
    const rects = boxRects(
      nodes.map((n) => ({ id: n.id, position: n.position })),
      measured,
    );
    const proposed = ghosts.flatMap((s): CastFlowEdge[] => {
      const link = s.proposal.link;
      if (!link) return [];
      const id = ghostId(s);
      const source = link.newIsSource ? id : link.otherId;
      const target = link.newIsSource ? link.otherId : id;
      return [
        {
          id: `${id}:link`,
          type: 'cast',
          source,
          target,
          ...edgeEnds(link.kind, rects.get(source), rects.get(target), MISSING_COLOR),
          data: {
            kind: link.kind,
            lines: [`NEW · ${link.label}`],
            ghost: true,
            glow: glowLevel(highlight, 'items', id),
            dim: isDimmed(highlight, 'items', id),
          },
        },
      ];
    });
    return [...real, ...proposed];
  }, [nodes, project.components, project.links, ghosts, highlight, measured]);

  // Only measured sizes are kept from React Flow; boxes cannot be moved on this page.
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
      onNodeMouseEnter={(_, node) => handlers.onHover({ type: 'item', id: node.id })}
      onNodeMouseLeave={() => handlers.onHover(null)}
      onNodeClick={(_, node) => {
        handlers.onPin({ type: 'item', id: node.id });
        handlers.onWhy({ type: 'item', id: node.id });
      }}
      onEdgeMouseEnter={(_, e) => handlers.onHover({ type: 'item', id: e.id })}
      onEdgeMouseLeave={() => handlers.onHover(null)}
      onEdgeClick={(_, e) => {
        handlers.onPin({ type: 'item', id: e.id });
        handlers.onWhy({ type: 'item', id: e.id });
      }}
      onPaneClick={handlers.onClear}
      // Every connection dot is a "source" dot (see CastNode), so arrows need Loose mode.
      connectionMode={ConnectionMode.Loose}
      nodesConnectable={false}
      nodesDraggable={false}
      elementsSelectable={false}
      fitView
      fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
      proOptions={{ hideAttribution: true }}
    >
      <DiagramGrid />
      <Controls showInteractive={false} />
      <FocusCamera focusKey={focusKey} ids={[...(highlight.strong?.items ?? [])]} />
    </ReactFlow>
  );
}

const GROUPS = [
  ['losses', 'Losses'],
  ['hazards', 'Hazards'],
  ['constraints', 'Safety constraints'],
  ['events', 'Timeline'],
  ['components', 'Control structure: components'],
  ['links', 'Control structure: control actions and feedback'],
  ['findings', 'Findings'],
  ['systemicFactors', 'Systemic factors'],
  ['recommendations', 'Recommendations'],
  ['questions', 'Questions to answer'],
] as const;

function ItemsView({ project, highlight, handlers, reportId }: PanelProps) {
  const fromReport = (s: { reportId: string }) => reportId === undefined || s.reportId === reportId;
  const ghosts = ghostSuggestions(project).filter(fromReport);
  const otherOpen = project.suggestions.filter(
    (s) => s.status === 'open' && s.proposal.key !== 'components' && fromReport(s),
  );

  const label = (item: { name?: string; text?: string; description?: string; label?: string }) =>
    item.name ?? item.text ?? item.description ?? item.label ?? '';

  return (
    <div
      className="h-full space-y-5 overflow-auto p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handlers.onClear();
      }}
    >
      {(ghosts.length > 0 || otherOpen.length > 0) && (
        <section>
          <h3 className="mb-2 text-sm font-bold">Suggested by the check (not in the CAST yet)</h3>
          <ul className="space-y-1.5">
            {[...ghosts, ...otherOpen].map((s) => {
              const target = { type: 'passage' as const, id: s.passageId };
              const mark = PASSAGE_MARK[s.severity];
              return (
                <li
                  key={s.id}
                  onMouseEnter={() => handlers.onHover(target)}
                  onMouseLeave={() => handlers.onHover(null)}
                  onClick={() => handlers.onPin(target)}
                  className={`flex cursor-pointer items-center gap-2 py-1.5 pr-3 pl-4 text-sm transition ${mark.row} ${glowClass(
                    glowLevel(highlight, 'passages', s.passageId),
                  )} ${isDimmed(highlight, 'passages', s.passageId) ? DIM : ''}`}
                >
                  <span className="font-bold">
                    {mark.icon} {mark.word}
                  </span>
                  <span className="flex-1">{s.title}</span>
                  <span className="font-mono text-xs">from {s.passageId}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {GROUPS.map(([key, title]) => {
        const items = project[key] as {
          id: string;
          code: string;
          name?: string;
          text?: string;
          description?: string;
          label?: string;
          kind?: string;
        }[];
        if (items.length === 0) return null;
        return (
          <section key={key}>
            <h3 className="mb-2 text-sm font-bold">{title}</h3>
            <ul className="space-y-1">
              {items.map((item) => {
                const mark = ITEM_MARK[itemMark(project, item.id)];
                const passages = passagesIn(project, item.id, reportId);
                const target = { type: 'item' as const, id: item.id };
                const kindLabel =
                  key === 'components' && item.kind
                    ? ` (${COMPONENT_KIND_LABEL[item.kind as ComponentKind]})`
                    : '';
                return (
                  <li
                    key={item.id}
                    id={`item-${item.id}`}
                    onMouseEnter={() => handlers.onHover(target)}
                    onMouseLeave={() => handlers.onHover(null)}
                    onClick={() => handlers.onPin(target)}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border border-line/70 bg-surface px-3 py-1.5 text-sm shadow-[0_1px_2px_rgb(23_24_28/0.04)] transition ${glowClass(
                      glowLevel(highlight, 'items', item.id),
                    )} ${isDimmed(highlight, 'items', item.id) ? DIM : ''}`}
                  >
                    <span className="w-12 shrink-0 font-mono text-xs font-bold">{item.code}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {label(item) || 'Unnamed'}
                      {kindLabel}
                    </span>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${mark.chip}`}
                    >
                      {mark.icon} {passages.length > 0 ? passages.join(', ') : mark.word}
                    </span>
                    <WhyButton
                      label={`Why is ${item.code} marked ${mark.word}?`}
                      onClick={() => handlers.onWhy(target)}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
