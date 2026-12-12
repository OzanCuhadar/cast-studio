/**
 * Step 2: the safety control structure editor.
 *
 * The store is the single source of truth: diagram nodes and edges are derived from
 * the project on every render, and diagram changes (drag, connect, delete) are written
 * back to the store. Only selection and measured sizes live in this screen's state.
 */
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutGrid,
  Plus,
  PanelRightOpen,
  Route,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ConnectionMode, Controls, Panel, ReactFlow } from '@xyflow/react';
import type {
  Connection,
  EdgeChangeset,
  NodeChangeset,
  OnConnectEnd,
  ReactFlowInstance,
} from '@xyflow/react';
import { GapList } from '../../components/GapList';
import { InReportButton } from '../../components/InReportButton';
import { CommentButton } from '../../components/CommentButton';
import { downloadDiagramPng } from '../../export/diagramImage';
import { projectFileName } from '../../export/jsonIO';
import { Button, Code, Eyebrow, Label, Select, TextInput } from '../../components/ui';
import { COMPONENT_KIND_LABEL, LINK_KIND_LABEL, LINK_STATUS, STEP_NAMES } from '../../model/labels';
import {
  accidentPath,
  groupKey,
  groupLinks,
  groupOf,
  groupStatus,
  orderedAccidentPath,
  relationsOf,
} from '../../model/linkGroups';
import type { LabelMode, LinkGroup, OrderedAccidentPath } from '../../model/linkGroups';
import { beliefText } from '../../model/findingText';
import type {
  ComponentKind,
  FindingCategory,
  LinkKind,
  LinkStatus,
  Project,
} from '../../model/schema';
import { FocusCamera } from '../../components/FocusCamera';
import { checkProject } from '../../rules/completeness';
import { DiagramGrid } from '../../components/DiagramGrid';
import { ResizableAside } from '../../components/ResizableAside';
import { useLayoutStore } from '../../store/layoutStore';
import { useProject, useProjectStore } from '../../store/projectStore';
import { useUiStore } from '../../store/uiStore';
import { CastEdge } from './CastEdge';
import { ContextMenu } from './ContextMenu';
import type { MenuState } from './ContextMenu';
import type { CastFlowEdge } from './CastEdge';
import { CastNode } from './CastNode';
import type { CastFlowNode } from './CastNode';
import { LINK_STYLE } from './handles';
import { TEMPLATES } from '../../examples/templates';
import type { Template } from '../../examples/templates';
import { layoutArrows } from './edgeGeometry';
import { DraftTag } from '../../components/DraftTag';

const nodeTypes = { cast: CastNode };
const LINK_PLACEHOLDER: Record<LinkKind, string> = {
  control: 'e.g. Stop the process',
  feedback: 'e.g. Status reading',
  coordination: 'e.g. Shift handover',
  disturbance: 'e.g. Outside load',
};
const edgeTypes = { cast: CastEdge };

const LABEL_MODES: { mode: LabelMode; name: string; hint: string }[] = [
  { mode: 'full', name: 'Full', hint: 'Arrow labels with code and text' },
  { mode: 'codes', name: 'Codes', hint: 'Only the codes (CA-1, FB-2)' },
  { mode: 'off', name: 'Off', hint: 'No arrow labels' },
];

type Selection = { type: 'node' | 'edge'; id: string } | null;
type Size = { width: number; height: number };

export function Step2Page() {
  const project = useProject();
  const add = useProjectStore((s) => s.add);
  const update = useProjectStore((s) => s.update);
  // Keyboard Delete removes right away (Ctrl+Z brings it back); menu Delete asks first.
  const remove = useProjectStore((s) => s.remove);
  const removeMany = useProjectStore((s) => s.removeMany);
  const removeWithConfirm = useProjectStore((s) => s.removeWithConfirm);
  const arrange = useProjectStore((s) => s.arrange);
  const applyTemplate = useProjectStore((s) => s.applyTemplate);

  const [selection, setSelection] = useState<Selection>(null);
  /** Shown for a moment after an arrow was dropped next to every box. */
  const [dropHint, setDropHint] = useState(false);
  /** The engineer chose to draw without a template. */
  const [blank, setBlank] = useState(false);
  // "Go to it" on a gap (?item=…): select that box or arrow once, and centre it below.
  const [params] = useSearchParams();
  const jumpItem = params.get('item');
  const jumpKey = jumpItem ? `jump:${jumpItem}:${params.get('gap') ?? ''}` : null;
  const [seenJump, setSeenJump] = useState<string | null>(null);
  if (jumpKey !== seenJump) {
    setSeenJump(jumpKey);
    if (jumpItem && project.components.some((c) => c.id === jumpItem)) {
      setSelection({ type: 'node', id: jumpItem });
    } else if (jumpItem && project.links.some((l) => l.id === jumpItem)) {
      setSelection({ type: 'edge', id: jumpItem });
    }
  }
  const [newArrowKind, setNewArrowKind] = useState<LinkKind>('control');
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [boxMenu, setBoxMenu] = useState(false);
  const [flow, setFlow] = useState<ReactFlowInstance<CastFlowNode, CastFlowEdge> | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const canvas = useRef<HTMLDivElement>(null);
  const openReport = useUiStore((s) => s.openReport);
  const followItem = useUiStore((s) => s.followItem);
  // While the report panel is open, the selected box or arrow is what sentences link to.
  useEffect(() => followItem(selection?.id ?? null), [selection, followItem]);
  const navigate = useNavigate();

  /** Right-click position relative to the diagram, so the menu appears under the mouse. */
  const menuPosition = (event: { clientX: number; clientY: number }) => {
    const box = canvas.current?.getBoundingClientRect();
    return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) };
  };
  const [measured, setMeasured] = useState<Record<string, Size>>({});
  const arrowLabels = useLayoutStore((s) => s.arrowLabels);
  const setArrowLabels = useLayoutStore((s) => s.setArrowLabels);
  const showAccidentPath = useLayoutStore((s) => s.showAccidentPath);
  const panelOpen = useLayoutStore((s) => s.step2PanelOpen);
  const setPanelOpen = useLayoutStore((s) => s.setStep2PanelOpen);
  // The box and arrow editor lives in the panel: selecting one opens it again.
  useEffect(() => {
    if (selection) setPanelOpen(true);
  }, [selection, setPanelOpen]);
  const setShowAccidentPath = useLayoutStore((s) => s.setShowAccidentPath);

  // Show relations: the hovered (or selected) box, its arrows and its neighbours stay
  // bright; everything else fades, like looking at one control loop at a time.
  const [hovered, setHovered] = useState<string | null>(null);
  const pinned = selection?.type === 'node' ? selection.id : null;
  const focusId = hovered ?? pinned;
  const relations = useMemo(
    () => (focusId ? relationsOf(focusId, project.links) : null),
    [focusId, project.links],
  );
  const pinnedBox = project.components.find((c) => c.id === pinned);
  // Accident path: the boxes and arrows the findings (and arrow status) say were involved.
  // Focus on a box wins over it; it comes back when the focus is cleared.
  const path = useMemo(
    () => (showAccidentPath ? accidentPath(project) : null),
    [showAccidentPath, project],
  );
  const shown = relations ?? path;
  const onPath = relations ? null : path;
  // The same path as numbered steps, top of the structure first.
  const story = useMemo(
    () => (showAccidentPath ? orderedAccidentPath(project) : null),
    [showAccidentPath, project],
  );
  const stepOf = useMemo(() => new Map((story?.steps ?? []).map((s) => [s.boxId, s.n])), [story]);
  // The step picked in the "How it happened" list (Previous / Next or a click).
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const active = story?.steps.find((s) => s.n === activeStep);

  const nodes: CastFlowNode[] = useMemo(
    () =>
      project.components.map((c) => ({
        id: c.id,
        type: 'cast',
        position: c.position,
        measured: measured[c.id],
        selected: selection?.type === 'node' && selection.id === c.id,
        data: {
          code: c.code,
          name: c.name,
          kind: c.kind,
          findingCount: project.findings.filter((f) => f.componentId === c.id).length,
          dim: shown ? !shown.boxes.has(c.id) : false,
          glow: !onPath?.boxes.has(c.id)
            ? undefined
            : active?.boxId === c.id
              ? ('strong' as const)
              : ('path' as const),
          step: onPath ? stepOf.get(c.id) : undefined,
        },
      })),
    [project.components, project.findings, measured, selection, shown, onPath, stepOf, active],
  );

  // Arrows between the same boxes with the same type are drawn once, listing their actions.
  const edges: CastFlowEdge[] = useMemo(
    () =>
      layoutArrows(project.components, project.links, measured, arrowLabels).map(
        ({ group, lines, labelAt, bend, ...ends }) => {
          const steps = group.links.flatMap((l) => story?.linkStep.get(l.id) ?? []);
          const step = onPath && steps.length > 0 ? Math.min(...steps) : undefined;
          const isActive = group.links.some((l) => active?.brokenLinkIds.includes(l.id));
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
              dim: shown ? !group.links.some((l) => shown.links.has(l.id)) : false,
              glow: !group.links.some((l) => onPath?.links.has(l.id))
                ? undefined
                : isActive
                  ? ('strong' as const)
                  : ('path' as const),
              step,
            },
            selected: selection?.type === 'edge' && group.links.some((l) => l.id === selection.id),
          };
        },
      ),
    [
      project.components,
      project.links,
      measured,
      selection,
      arrowLabels,
      shown,
      onPath,
      story,
      active,
    ],
  );

  const onNodesChange = (changes: NodeChangeset<CastFlowNode>) => {
    for (const change of changes.getByType('position')) {
      if (change.position) update('components', change.id, { position: change.position });
    }
    const sizes = changes.getByType('dimensions').filter((c) => c.dimensions);
    if (sizes.length > 0) {
      setMeasured((prev) => {
        const next = { ...prev };
        for (const c of sizes) if (c.dimensions) next[c.id] = c.dimensions;
        return next;
      });
    }
    for (const change of changes.getByType('select')) {
      if (change.selected) setSelection({ type: 'node', id: change.id });
      else setSelection((s) => (s?.type === 'node' && s.id === change.id ? null : s));
    }
  };

  const onEdgesChange = (changes: EdgeChangeset<CastFlowEdge>) => {
    for (const change of changes.getByType('select')) {
      if (change.selected) setSelection({ type: 'edge', id: change.id });
      else setSelection((s) => (s?.type === 'edge' && s.id === change.id ? null : s));
    }
  };

  /**
   * Draws a new arrow. The environment can only disturb, so an arrow from an environment
   * box is always a disturbance. If the same arrow already exists, the new action joins it
   * (unless it still has an empty action: then that one is selected to be filled in).
   */
  const createLink = (sourceId: string, targetId: string, chosen?: LinkKind) => {
    if (sourceId === targetId) return;
    const source = project.components.find((c) => c.id === sourceId);
    const kind: LinkKind =
      source?.kind === 'environment' ? 'disturbance' : (chosen ?? newArrowKind);
    const key = groupKey({ kind, sourceId, targetId });
    const existing = groupLinks(project.links).find((g) =>
      g.links.some((l) => groupKey(l) === key),
    );
    const empty = existing?.links.find((l) => !l.label.trim());
    if (empty) {
      setSelection({ type: 'edge', id: empty.id });
      return;
    }
    const id = add('links', { kind, sourceId, targetId, label: '' });
    setSelection({ type: 'edge', id });
  };

  const arrangeAndFit = () => {
    arrange();
    // Wait one frame so the boxes have moved before the view is fitted around them.
    requestAnimationFrame(() => void flow?.fitView({ padding: 0.25, maxZoom: 1.2, duration: 300 }));
  };

  /** Dropped on a connection dot. */
  const onConnect = (connection: Connection) => {
    if (connection.source && connection.target) createLink(connection.source, connection.target);
  };

  /** Dropped anywhere else: if it is on a box, connect to that box. */
  const onConnectEnd: OnConnectEnd = (event, state) => {
    if (state.isValid || !state.fromNode) return;
    const point = 'changedTouches' in event ? event.changedTouches[0] : event;
    if (!point) return;
    const box = document
      .elementFromPoint(point.clientX, point.clientY)
      ?.closest('.react-flow__node');
    const targetId = box?.getAttribute('data-id');
    if (targetId) createLink(state.fromNode.id, targetId);
    else {
      setDropHint(true);
      window.setTimeout(() => setDropHint(false), 3000);
    }
  };

  /** New boxes go to the right of the existing diagram, so they never cover another box. */
  const addComponent = (kind: ComponentKind) => {
    const xs = project.components.map((c) => c.position.x);
    const id = add('components', {
      name: `New ${COMPONENT_KIND_LABEL[kind].toLowerCase()}`,
      kind,
      position: {
        x: xs.length > 0 ? Math.max(...xs) + 280 : 0,
        y: project.components[0]?.position.y ?? 0,
      },
    });
    setSelection({ type: 'node', id });
    requestAnimationFrame(() => document.getElementById('node-name')?.focus());
  };

  return (
    <div className="flex h-full">
      <div className="relative min-w-0 flex-1" ref={canvas}>
        {menu && (
          <ContextMenu
            menu={menu}
            onClose={closeMenu}
            actions={[
              { label: 'Show in report', onSelect: () => openReport(menu.id) },
              ...(menu.type === 'node'
                ? [
                    {
                      label: 'Open analysis →',
                      onSelect: () => navigate(`/step/3?component=${menu.id}`),
                    },
                  ]
                : []),
              {
                label: menu.type === 'node' ? 'Delete box' : 'Delete arrow',
                danger: true,
                onSelect: () => {
                  if (menu.type === 'node') removeWithConfirm('components', menu.id);
                  else deleteGroup(project, menu.id, removeMany, removeWithConfirm);
                  setSelection(null);
                },
              },
            ]}
          />
        )}
        <ReactFlow<CastFlowNode, CastFlowEdge>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onConnectEnd={onConnectEnd}
          connectionRadius={36}
          onDelete={({ nodes: gone, edges: goneEdges }) => {
            for (const e of goneEdges) {
              const group = groupOf(project.links, e.id);
              removeMany('links', group ? group.links.map((l) => l.id) : [e.id]);
            }
            for (const n of gone) remove('components', n.id);
            setSelection(null);
          }}
          onPaneClick={() => setSelection(null)}
          onNodeMouseEnter={(_, node) => setHovered(node.id)}
          onNodeMouseLeave={() => setHovered(null)}
          onNodeDragStart={() => setHovered(null)}
          onNodeContextMenu={(event, node) => {
            event.preventDefault();
            setSelection({ type: 'node', id: node.id });
            setMenu({ ...menuPosition(event), type: 'node', id: node.id });
          }}
          onEdgeContextMenu={(event, edge) => {
            event.preventDefault();
            setSelection({ type: 'edge', id: edge.id });
            setMenu({ ...menuPosition(event), type: 'edge', id: edge.id });
          }}
          connectionMode={ConnectionMode.Loose}
          onInit={setFlow}
          fitView
          fitViewOptions={{ padding: 0.3, maxZoom: 1.2 }}
          proOptions={{ hideAttribution: true }}
        >
          <DiagramGrid />
          <Controls />
          <FocusCamera
            focusKey={active ? `path-step-${active.n}` : null}
            ids={active ? [active.boxId] : []}
          />
          <FocusCamera focusKey={jumpKey} ids={jumpItem ? [jumpItem] : []} />
          {dropHint && (
            <Panel position="bottom-center">
              <p
                role="status"
                className="rounded-full bg-ink px-3 py-1.5 text-xs text-paper shadow"
              >
                Drop the arrow on another component to connect them, or use “Connect to…”.
              </p>
            </Panel>
          )}
          {project.components.length === 0 && !blank && (
            <Panel position="top-center" className="!mt-20">
              <TemplatePicker
                onBlank={() => setBlank(true)}
                onPick={(template) => {
                  applyTemplate(template);
                  requestAnimationFrame(
                    () => void flow?.fitView({ padding: 0.25, maxZoom: 1.2, duration: 300 }),
                  );
                }}
              />
            </Panel>
          )}
          <Panel position="top-left">
            {/* select-none: dragging an arrow must not highlight the toolbar text. */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-line/80 bg-surface/90 p-1.5 shadow-[0_10px_30px_-14px_rgb(23_24_28/0.2)] backdrop-blur select-none">
              <div className="relative">
                <Button onClick={() => setBoxMenu((v) => !v)} aria-expanded={boxMenu}>
                  <Plus /> Box <ChevronDown />
                </Button>
                {boxMenu && (
                  <div
                    role="menu"
                    className="absolute top-full left-0 z-50 mt-1 w-48 rounded-xl border border-line bg-surface p-1 shadow-lg"
                    onMouseLeave={() => setBoxMenu(false)}
                  >
                    {(Object.keys(COMPONENT_KIND_LABEL) as ComponentKind[]).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        role="menuitem"
                        className="block w-full rounded-lg px-3 py-1.5 text-left text-sm hover:bg-mist"
                        onClick={() => {
                          addComponent(kind);
                          setBoxMenu(false);
                        }}
                      >
                        {COMPONENT_KIND_LABEL[kind]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div
                role="radiogroup"
                aria-label="Type of new arrows"
                className="flex rounded-full border border-line bg-surface p-0.5"
              >
                {(Object.keys(LINK_STYLE) as LinkKind[]).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    role="radio"
                    aria-checked={newArrowKind === kind}
                    title={`New arrows: ${LINK_STYLE[kind].name} (${LINK_STYLE[kind].hint})`}
                    onClick={() => setNewArrowKind(kind)}
                    className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                      newArrowKind === kind ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5'
                    }`}
                  >
                    <span
                      aria-hidden
                      className="h-0.5 w-3 rounded"
                      style={{ background: LINK_STYLE[kind].color }}
                    />
                    {LINK_STYLE[kind].name.replace(' action', '')}
                  </button>
                ))}
              </div>
              <Button
                onClick={arrangeAndFit}
                disabled={project.components.length < 2}
                title="Put controllers above what they control (Ctrl+Z to undo)"
              >
                <LayoutGrid /> Arrange
              </Button>
              <Button
                onClick={() => {
                  const el = canvas.current;
                  if (!el) return;
                  const name = projectFileName(project).replace(/\.cast\.json$/, '-diagram.png');
                  // The picture shows the whole diagram, not one box's relations.
                  setSelection(null);
                  requestAnimationFrame(() =>
                    downloadDiagramPng(el, nodes, name).catch((e: unknown) =>
                      window.alert(e instanceof Error ? e.message : 'Could not save the picture.'),
                    ),
                  );
                }}
                disabled={project.components.length === 0}
                title="Save the diagram as a picture"
              >
                <Download /> PNG
              </Button>
              <div
                role="radiogroup"
                aria-label="Arrow labels"
                title="Arrow labels"
                className="flex items-center rounded-full border border-line bg-surface p-0.5"
              >
                <span className="px-1.5 text-[11px] font-semibold text-ink-soft">Labels</span>
                {LABEL_MODES.map(({ mode, name, hint }) => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={arrowLabels === mode}
                    title={hint}
                    onClick={() => setArrowLabels(mode)}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                      arrowLabels === mode ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <Button
                aria-pressed={showAccidentPath}
                onClick={() => {
                  setShowAccidentPath(!showAccidentPath);
                  setActiveStep(null);
                }}
                title="Number the boxes and arrows your findings say played a part in the accident, in the order it happened"
                className={showAccidentPath ? 'ring-2 ring-amber' : ''}
              >
                <Route /> Accident sequence
              </Button>
              {!panelOpen && (
                <Button
                  onClick={() => setPanelOpen(true)}
                  title="Show the panel with help and the box and arrow editor"
                >
                  <PanelRightOpen /> Help
                </Button>
              )}
              {pinnedBox ? (
                <span className="flex items-center gap-1 rounded-full bg-focus/15 py-0.5 pr-1 pl-2.5 text-xs font-semibold text-ink">
                  Relations of {pinnedBox.code}
                  <button
                    type="button"
                    aria-label="Show all relations"
                    className="rounded-full p-0.5 hover:bg-ink/10"
                    onClick={() => setSelection(null)}
                  >
                    <X className="size-3.5" />
                  </button>
                </span>
              ) : path ? (
                <span className="flex items-center gap-1 rounded-full bg-amber/20 py-0.5 pr-1 pl-2.5 text-xs font-semibold text-ink">
                  {!story || story.steps.length === 0
                    ? 'Accident sequence: no findings yet'
                    : `Accident sequence · ${story.steps.length} steps`}
                  <button
                    type="button"
                    aria-label="Hide accident sequence"
                    className="rounded-full p-0.5 hover:bg-ink/10"
                    onClick={() => {
                      setShowAccidentPath(false);
                      setActiveStep(null);
                    }}
                  >
                    <X className="size-3.5" />
                  </button>
                </span>
              ) : (
                <span className="px-1 text-[11px] text-ink-soft">
                  Hover or click a box to see its relations
                </span>
              )}
            </div>
          </Panel>
        </ReactFlow>
      </div>
      {panelOpen && (
        <SidePanel
          selection={selection}
          onClear={() => setSelection(null)}
          onHide={() => {
            setSelection(null);
            setPanelOpen(false);
          }}
          story={story}
          activeStep={active?.n ?? null}
          onStep={setActiveStep}
          onConnect={(sourceId, targetId, kind) => createLink(sourceId, targetId, kind)}
        />
      )}
    </div>
  );
}

function SidePanel({
  selection,
  onClear,
  onHide,
  story,
  activeStep,
  onStep,
  onConnect,
}: {
  /** "Connect to…": draws an arrow without dragging. */
  onConnect: (sourceId: string, targetId: string, kind: LinkKind) => void;
  selection: Selection;
  onClear: () => void;
  /** Closes the panel, so the diagram gets the whole width. */
  onHide: () => void;
  story: OrderedAccidentPath | null;
  activeStep: number | null;
  onStep: (n: number) => void;
}) {
  const project = useProject();
  const update = useProjectStore((s) => s.update);
  const remove = useProjectStore((s) => s.removeWithConfirm);
  const navigate = useNavigate();
  const gaps = useMemo(() => checkProject(project).filter((g) => g.step === 2), [project]);

  const component =
    selection?.type === 'node' ? project.components.find((c) => c.id === selection.id) : undefined;
  const group = selection?.type === 'edge' ? groupOf(project.links, selection.id) : undefined;

  return (
    <ResizableAside
      panelKey="step2-help"
      label="Resize the Step 2 panel"
      defaultWidth={320}
      min={280}
      max={720}
      className="space-y-5 overflow-auto bg-surface/80 p-5 backdrop-blur"
    >
      <div className="relative pr-7">
        <button
          type="button"
          onClick={onHide}
          aria-label="Close this panel"
          title="Close this panel (the Help button brings it back)"
          className="absolute top-0 right-0 rounded-full p-1 text-ink-soft transition hover:bg-ink/5 hover:text-ink"
        >
          <X className="size-4" />
        </button>
        <Eyebrow>Step 2</Eyebrow>
        <h1 className="text-lg font-bold">{STEP_NAMES[2].full}</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Who controls what? Control actions go down, feedback goes up. The environment can only
          disturb a process.
        </p>
      </div>

      {component && (
        <div className="space-y-3 rounded-xl border border-line p-3">
          <div className="flex items-center gap-2">
            <Code>{component.code}</Code>
            <span className="text-sm font-semibold">Component</span>
            <span className="ml-auto">
              <span className="inline-flex gap-1">
                <DraftTag itemId={component.id} />
                <CommentButton itemId={component.id} label={component.name} />
                <InReportButton itemId={component.id} label={component.name} />
              </span>
            </span>
          </div>
          <div>
            <Label htmlFor="node-name">Name</Label>
            <TextInput
              id="node-name"
              value={component.name}
              onChange={(e) => update('components', component.id, { name: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="node-kind">Type</Label>
            <Select
              id="node-kind"
              value={component.kind}
              onChange={(e) =>
                update('components', component.id, { kind: e.target.value as ComponentKind })
              }
            >
              {(Object.keys(COMPONENT_KIND_LABEL) as ComponentKind[]).map((k) => (
                <option key={k} value={k}>
                  {COMPONENT_KIND_LABEL[k]}
                </option>
              ))}
            </Select>
          </div>
          <ConnectTo
            from={component.id}
            others={project.components.filter((c) => c.id !== component.id)}
            onConnect={onConnect}
          />
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => navigate(`/step/3?component=${component.id}`)}>
              Open analysis →
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                remove('components', component.id);
                onClear();
              }}
            >
              Delete
            </Button>
          </div>
        </div>
      )}

      {group && <ArrowPanel group={group} onClear={onClear} />}

      {!component && !group && story && (
        <HowItHappened story={story} activeStep={activeStep} onStep={onStep} />
      )}

      {!component && !group && !story && (
        <details className="space-y-2 rounded-xl bg-mist/60 p-3 text-sm text-ink-soft">
          <summary className="cursor-pointer font-semibold text-ink">How to draw</summary>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Add boxes with the buttons above the diagram.</li>
            <li>Choose the arrow type: control action, feedback, coordination or disturbance.</li>
            <li>
              Drag from a dot on one box to another box, or select a box and use “Connect to…”.
            </li>
            <li>Click a box or arrow to edit it. Press Delete to remove it.</li>
            <li>
              Several actions between the same boxes share one arrow: drag again or use “+ Add
              action”.
            </li>
            <li>Right-click a box or arrow for “Show in report”.</li>
            <li>Hover or click a box to see only its relations.</li>
            <li>
              Accident sequence numbers the boxes and arrows your findings say played a part in the
              accident, from the top of the structure down, and lists how it happened.
            </li>
            <li>
              Mark arrows that did not work at the time of the accident (inadequate or missing):
              they turn red.
            </li>
          </ol>
          <p className="pt-1">
            <span className="font-semibold text-ink">━ Control action</span> ·{' '}
            <span className="font-semibold text-azure">╍ Feedback</span> ·{' '}
            <span className="font-semibold text-violet">⇠⇢ Coordination</span> ·{' '}
            <span className="font-semibold text-arrow-disturbance">┅ Disturbance</span> ·{' '}
            <span className="font-semibold text-broken">⚠ Did not work at the time</span>
          </p>
        </details>
      )}

      <div>
        <h2 className="mb-2 text-sm font-semibold">Gaps in step 2</h2>
        <GapList gaps={gaps} />
      </div>
    </ResizableAside>
  );
}

/** Short names for the kinds of finding that put a box on the accident path. */
const PART_LABEL: Partial<Record<FindingCategory, string>> = {
  contribution: 'Did',
  processModelFlaw: 'Believed',
  physicalFailure: 'Failed',
};

/** At most `max` characters, cut at a word. */
function shorten(text: string, max = 90): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 40 ? cut.lastIndexOf(' ') : max)}…`;
}

/**
 * "How it happened": the accident path as a numbered list, one row per box, ending with the
 * hazards and losses. Previous / Next or a click picks a step; the diagram centres on it.
 */
function HowItHappened({
  story,
  activeStep,
  onStep,
}: {
  story: OrderedAccidentPath;
  activeStep: number | null;
  onStep: (n: number) => void;
}) {
  const project = useProject();
  const { steps } = story;

  if (steps.length === 0) {
    return (
      <div className="space-y-1 rounded-xl bg-amber/10 p-3 text-sm text-ink-soft">
        <p className="font-semibold text-ink">How it happened</p>
        <p>
          Nothing in the accident sequence yet. Add contributions, process model flaws or physical
          failures in step 3, or mark arrows that did not work at the time.
        </p>
      </div>
    );
  }

  const hazards = project.hazards.filter((h) => story.hazardIds.includes(h.id));
  const losses = project.losses.filter((l) => story.lossIds.includes(l.id));
  const at = activeStep ?? 0;

  return (
    <div className="space-y-2 rounded-xl border border-amber/60 bg-amber/5 p-3">
      <div className="flex items-center gap-1">
        <p className="mr-auto text-sm font-semibold">How it happened</p>
        <Button
          variant="ghost"
          aria-label="Previous step"
          title="Previous step"
          disabled={at <= 1}
          onClick={() => onStep(at - 1)}
        >
          <ChevronLeft />
        </Button>
        <span className="text-xs text-ink-soft tabular-nums">
          {at || '–'} / {steps.length}
        </span>
        <Button
          variant="ghost"
          aria-label="Next step"
          title="Next step"
          disabled={at >= steps.length}
          onClick={() => onStep(at + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
      <ol className="space-y-1.5">
        {steps.map((s) => {
          const box = project.components.find((c) => c.id === s.boxId);
          const findings = project.findings.filter((f) => s.findingIds.includes(f.id));
          const arrows = project.links.filter((l) => s.brokenLinkIds.includes(l.id));
          const isActive = s.n === activeStep;
          return (
            <li key={s.boxId}>
              <button
                type="button"
                aria-current={isActive ? 'step' : undefined}
                onClick={() => onStep(s.n)}
                className={`flex w-full gap-2 rounded-lg p-2 text-left text-xs transition ${
                  isActive ? 'bg-surface ring-2 ring-focus' : 'hover:bg-surface/80'
                }`}
              >
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-amber text-[11px] font-bold text-[#17181c]">
                  {s.n}
                </span>
                <span className="min-w-0 space-y-0.5">
                  <span className="block text-sm font-semibold text-ink">
                    <span className="font-mono text-[11px] text-ink-soft">{box?.code}</span>{' '}
                    {box?.name || 'Unnamed'}
                  </span>
                  {findings.map((f) => (
                    <span key={f.id} className="block text-ink-soft">
                      <span className="font-semibold text-ink">{PART_LABEL[f.category]}:</span>{' '}
                      {shorten(f.text || beliefText(f.believed, f.actually) || f.code)}
                    </span>
                  ))}
                  {arrows.map((l) => (
                    <span
                      key={l.id}
                      className={`block ${l.status === 'worked' ? 'text-ink-soft' : 'text-broken'}`}
                    >
                      {l.status === 'worked' ? '→' : '⚠'} {l.code}
                      {l.label ? ` ${l.label}` : ''}
                      {l.status !== 'worked' &&
                        `: ${shorten(l.statusNote, 60) || LINK_STATUS[l.status].short}`}
                    </span>
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {hazards.length + losses.length > 0 && (
        <div className="space-y-0.5 border-t border-amber/40 pt-2 text-xs text-ink-soft">
          {[...hazards, ...losses].map((x) => (
            <p key={x.id}>
              → <span className="font-semibold text-ink">{x.code}</span> {shorten(x.text, 70)}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/** Deletes an arrow with all its actions, asking first when that loses something. */
function deleteGroup(
  project: Project,
  linkId: string,
  removeMany: (key: 'links', ids: string[]) => void,
  removeWithConfirm: (key: 'links', id: string) => void,
) {
  const group = groupOf(project.links, linkId);
  if (!group) return;
  if (group.links.length === 1) {
    removeWithConfirm('links', group.links[0]!.id);
    return;
  }
  const codes = group.links.map((l) => l.code).join(', ');
  const message = `Delete this arrow with its ${group.links.length} actions (${codes})?`;
  if (window.confirm(`${message}\n\nYou can undo this with Ctrl+Z.`)) {
    removeMany(
      'links',
      group.links.map((l) => l.id),
    );
  }
}

/** The selected arrow: its type, and every action it carries. */
function ArrowPanel({ group, onClear }: { group: LinkGroup; onClear: () => void }) {
  const project = useProject();
  const add = useProjectStore((s) => s.add);
  const update = useProjectStore((s) => s.update);
  const setKind = useProjectStore((s) => s.setLinkKind);
  const removeMany = useProjectStore((s) => s.removeMany);
  const removeWithConfirm = useProjectStore((s) => s.removeWithConfirm);
  const nameOf = (id: string) => project.components.find((c) => c.id === id)?.name ?? '?';
  const fromEnvironment =
    project.components.find((c) => c.id === group.sourceId)?.kind === 'environment';
  const kinds = fromEnvironment
    ? (['disturbance'] as LinkKind[])
    : (Object.keys(LINK_STYLE) as LinkKind[]);
  const arrow = group.kind === 'coordination' ? '↔' : '→';

  return (
    <div className="space-y-3 rounded-xl border border-line p-3">
      <div>
        <p
          className="text-xs font-semibold tracking-wide uppercase"
          style={{ color: LINK_STYLE[group.kind].color }}
        >
          {LINK_STYLE[group.kind].name}
        </p>
        <p className="text-sm font-semibold">
          {nameOf(group.sourceId)} {arrow} {nameOf(group.targetId)}
        </p>
      </div>
      <div>
        <Label htmlFor="edge-kind">Type</Label>
        <Select
          id="edge-kind"
          value={group.kind}
          onChange={(e) =>
            setKind(
              group.links.map((l) => l.id),
              e.target.value as LinkKind,
            )
          }
        >
          {kinds.map((k) => (
            <option key={k} value={k}>
              {LINK_STYLE[k].name} ({LINK_STYLE[k].hint})
            </option>
          ))}
        </Select>
        {fromEnvironment && (
          <p className="mt-1 text-xs text-ink-soft">The environment can only disturb a process.</p>
        )}
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold text-ink-soft">
          {group.links.length === 1
            ? 'What is sent'
            : `${group.links.length} actions on this arrow`}
        </p>
        {group.links.map((link) => (
          <div key={link.id} className="space-y-1.5 rounded-lg bg-mist/50 p-2">
            <div className="flex items-center gap-1.5">
              <Code>{link.code}</Code>
              <TextInput
                aria-label={`${link.code} what is sent`}
                placeholder={LINK_PLACEHOLDER[link.kind]}
                value={link.label}
                onChange={(e) => update('links', link.id, { label: e.target.value })}
              />
              {group.links.length > 1 && (
                <Button
                  variant="ghost"
                  aria-label={`Delete ${link.code}`}
                  onClick={() => removeWithConfirm('links', link.id)}
                >
                  <X />
                </Button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <Select
                aria-label={`${link.code} at the time of the accident`}
                title="At the time of the accident"
                value={link.status}
                onChange={(e) => update('links', link.id, { status: e.target.value as LinkStatus })}
              >
                {(Object.keys(LINK_STATUS) as LinkStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {LINK_STATUS[s].label}
                  </option>
                ))}
              </Select>
              <DraftTag itemId={link.id} />
              <CommentButton itemId={link.id} label={link.code} />
              <InReportButton itemId={link.id} label={link.code} />
            </div>
            {link.status !== 'worked' && (
              <TextInput
                aria-label={`${link.code} what was wrong`}
                placeholder="What was wrong at the time? e.g. it came too late"
                value={link.statusNote}
                onChange={(e) => update('links', link.id, { statusNote: e.target.value })}
              />
            )}
          </div>
        ))}
        <Button
          onClick={() =>
            add('links', {
              kind: group.kind,
              sourceId: group.sourceId,
              targetId: group.targetId,
              label: '',
            })
          }
        >
          <Plus /> Add action
        </Button>
      </div>
      <Button
        variant="danger"
        onClick={() => {
          deleteGroup(project, group.id, removeMany, removeWithConfirm);
          onClear();
        }}
      >
        Delete arrow
      </Button>
    </div>
  );
}

/** An empty diagram: start from the usual controllers of a kind of accident. */
function TemplatePicker({
  onPick,
  onBlank,
}: {
  onPick: (template: Template) => void;
  onBlank: () => void;
}) {
  return (
    <section
      aria-label="Start from a template"
      className="w-[26rem] max-w-[calc(100vw-4rem)] rounded-2xl border border-line bg-surface/95 p-4 shadow-lg backdrop-blur"
    >
      <h2 className="text-sm font-bold">Start from a template</h2>
      <p className="mt-0.5 text-xs text-ink-soft">
        The usual controllers, control actions and feedback for this kind of accident. Rename,
        delete or add boxes afterwards.
      </p>
      <ul className="mt-3 space-y-1.5">
        {TEMPLATES.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => onPick(t)}
              className="block w-full rounded-xl border border-line px-3 py-2 text-left transition hover:bg-ink/5"
            >
              <span className="text-sm font-semibold">{t.title}</span>
              <span className="block text-xs text-ink-soft">{t.description}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex justify-end">
        <Button variant="ghost" onClick={onBlank}>
          Start blank
        </Button>
      </div>
    </section>
  );
}

/** Draws an arrow from the selected component without dragging (also by keyboard). */
function ConnectTo({
  from,
  others,
  onConnect,
}: {
  from: string;
  others: { id: string; code: string; name: string }[];
  onConnect: (sourceId: string, targetId: string, kind: LinkKind) => void;
}) {
  const [target, setTarget] = useState('');
  const [kind, setKind] = useState<LinkKind>('control');
  if (others.length === 0) return null;
  return (
    <div>
      <Label htmlFor="connect-to">Connect to…</Label>
      <div className="flex gap-1.5">
        <Select
          id="connect-to"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          aria-label="Component to connect to"
        >
          <option value="">Choose a component</option>
          {others.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} · {c.name}
            </option>
          ))}
        </Select>
        <Select
          value={kind}
          onChange={(e) => setKind(e.target.value as LinkKind)}
          aria-label="Type of the new arrow"
        >
          {(Object.keys(LINK_KIND_LABEL) as LinkKind[]).map((k) => (
            <option key={k} value={k}>
              {LINK_KIND_LABEL[k]}
            </option>
          ))}
        </Select>
        <Button
          disabled={!target}
          onClick={() => {
            onConnect(from, target, kind);
            setTarget('');
          }}
        >
          Add
        </Button>
      </div>
    </div>
  );
}
