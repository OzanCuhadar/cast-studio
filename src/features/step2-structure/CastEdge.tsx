/**
 * An arrow in the control structure diagram.
 * The label sits at `labelAt` along the arrow (0.3 by default, so the labels of a control
 * action going down and its feedback going up never overlap). The diagram picks a spot
 * that stays clear of boxes, other arrows and labels (see model/labelPlacement.ts).
 * An arrow that would cross another box is drawn as a curve around it (`bend`).
 * Boxes are drawn above arrows and labels, so a box name is never covered.
 */
import { BaseEdge, EdgeLabelRenderer } from '@xyflow/react';
import type { Edge, EdgeProps } from '@xyflow/react';
import { pointAt } from '../../model/labelPlacement';
import type { LinkKind, LinkStatus } from '../../model/schema';
import { ACCIDENT_COLOR, BROKEN_COLOR, GLOW_COLOR, LINK_STYLE, MISSING_COLOR } from './handles';
import './accidentPath.css';

export type CastEdgeData = {
  /** One line per action: arrows between the same boxes are drawn once (model/linkGroups). */
  lines: string[];
  kind: LinkKind;
  /** Report check only. */
  ghost?: boolean;
  /** Soft on hover, strong when focused (clicked), amber on the accident path. */
  glow?: 'soft' | 'strong' | 'path';
  dim?: boolean;
  /** Where along the arrow the label sits, 0 = start, 1 = end. */
  labelAt?: number;
  /** Control point of the curve around a box in the way (canvas coordinates). */
  bend?: { x: number; y: number };
  /** Did this control action or feedback work at the time of the accident? */
  status?: LinkStatus;
  /** Accident path only: the step of the box this arrow leaves. Its dashes run forward. */
  step?: number;
};
export type CastFlowEdge = Edge<CastEdgeData, 'cast'>;

export function CastEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
  markerEnd,
  markerStart,
  selected,
}: EdgeProps<CastFlowEdge>) {
  const kind = data?.kind ?? 'control';
  const style = LINK_STYLE[kind];
  const broken = data?.status === 'inadequate' || data?.status === 'missing';
  const color = data?.ghost ? MISSING_COLOR : broken ? BROKEN_COLOR : style.color;
  const line = { x1: sourceX, y1: sourceY, x2: targetX, y2: targetY, bend: data?.bend };
  const path = data?.bend
    ? `M ${sourceX},${sourceY} Q ${data.bend.x},${data.bend.y} ${targetX},${targetY}`
    : `M ${sourceX},${sourceY} L ${targetX},${targetY}`;
  const { x, y } = pointAt(line, data?.labelAt ?? 0.3);
  const dash = data?.ghost || data?.status === 'missing' ? '4 4' : style.dash;
  const lines = data?.lines ?? [];
  const step = data?.step;

  return (
    <>
      {data?.glow && (
        <BaseEdge
          id={`${id}-glow`}
          path={path}
          className={step !== undefined ? 'cast-path-flow' : undefined}
          style={{
            stroke: data.glow === 'path' ? ACCIDENT_COLOR : GLOW_COLOR,
            strokeWidth: data.glow === 'soft' ? 6 : 10,
            strokeOpacity: data.glow === 'soft' ? 0.3 : 0.45,
          }}
        />
      )}
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        markerStart={markerStart}
        style={{
          stroke: color,
          strokeWidth: selected || data?.glow === 'strong' ? 3.5 : 2,
          strokeDasharray: dash,
          opacity: data?.dim ? 0.15 : 1,
          transition: 'opacity 150ms',
        }}
      />
      {(lines.length > 0 || step !== undefined) && (
        <EdgeLabelRenderer>
          <div
            className={`nodrag nopan absolute rounded-xl border bg-surface/95 px-2 py-0.5 text-center leading-[15px] shadow-xs text-[11px] font-semibold whitespace-nowrap transition ${
              data?.glow === 'path'
                ? 'border-amber'
                : selected || data?.glow
                  ? 'border-focus'
                  : broken
                    ? 'border-current'
                    : 'border-line/70'
            } ${data?.dim ? 'opacity-20' : ''}`}
            style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)`, color }}
          >
            {lines.length === 0 && step !== undefined && <StepChip n={step} />}
            {lines.map((text, i) => (
              <div key={i}>
                {i === 0 && step !== undefined && <StepChip n={step} />}
                {i === 0 && data?.status === 'inadequate' && '⚠ '}
                {i === 0 && data?.status === 'missing' && '✕ '}
                {text}
              </div>
            ))}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

/** The amber step number at the start of an accident path arrow's label. */
function StepChip({ n }: { n: number }) {
  return (
    <span
      title={`Step ${n} of the accident sequence`}
      className="mr-1 inline-flex size-4 items-center justify-center rounded-full bg-amber align-[-3px] text-[10px] font-bold text-[#17181c]"
    >
      {n}
    </span>
  );
}
