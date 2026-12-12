/** One box in the control structure diagram. Also used, read-only, on the report check page. */
import { Handle, Position } from '@xyflow/react';
import type { Node, NodeProps } from '@xyflow/react';
import { COMPONENT_KIND_LABEL } from '../../model/labels';
import type { ComponentKind } from '../../model/schema';
import { SIDES, SLOTS, VISIBLE_HANDLES } from './handles';
import { plural } from '../../model/labels';

export type CastNodeData = {
  code: string;
  name: string;
  kind: ComponentKind;
  findingCount: number;
  /** Report check only: backed by the report, beyond it, or a proposed (ghost) box. */
  mark?: 'covered' | 'beyond' | 'ghost';
  /** Report check only: passage numbers shown as badges, e.g. ["2.3"]. */
  badges?: string[];
  /** Soft outline on hover, strong glow when focused (clicked), amber on the accident path. */
  glow?: 'soft' | 'strong' | 'path';
  dim?: boolean;
  /** Accident path only: the box's step number (1, 2, 3 …). */
  step?: number;
};

export type CastFlowNode = Node<CastNodeData, 'cast'>;

const KIND_STYLE: Record<ComponentKind, string> = {
  controller: 'bg-surface border-ink/80',
  process: 'bg-node-process border-azure',
  human: 'bg-node-human border-peach rounded-3xl',
  organization: 'bg-node-org border-violet border-dashed',
  environment: 'bg-node-env border-ink-soft/60 border-dashed rounded-[1.4rem]',
};

const MARK_STYLE = {
  covered: 'outline-2 outline-offset-3 outline-mint/70',
  beyond: '',
  ghost: '!border-missing !border-dashed !bg-missing-bg',
};

const handleClass = '!h-3.5 !w-3.5 !border-2 !border-surface !bg-ink-soft hover:!bg-focus';
/** Anchors that arrows attach to but that are not shown as dots. */
const hiddenClass = '!pointer-events-none !h-px !w-px !min-w-0 !border-0 !bg-transparent';

const POSITION = { t: Position.Top, b: Position.Bottom, l: Position.Left, r: Position.Right };

/** Connection points on all four sides (see handles.ts for the names). */
function Handles() {
  return (
    <>
      {SIDES.flatMap((side) =>
        SLOTS.map((slot) => {
          const id = `${side}${slot}`;
          const along = `${slot}%`;
          return (
            <Handle
              key={id}
              id={id}
              type="source"
              position={POSITION[side]}
              style={side === 't' || side === 'b' ? { left: along } : { top: along }}
              className={VISIBLE_HANDLES.has(id) ? handleClass : hiddenClass}
            />
          );
        }),
      )}
    </>
  );
}

function caption(data: CastNodeData): string {
  if (data.mark === 'ghost') return '! Missing: proposed by the check';
  if (data.mark === 'covered') return '✓ In the report';
  if (data.mark === 'beyond') return '○ Beyond the report';
  return data.findingCount === 0 ? 'no findings yet' : plural(data.findingCount, 'finding');
}

export function CastNode({ data, selected }: NodeProps<CastFlowNode>) {
  return (
    <div
      className={`relative min-w-44 rounded-xl border-2 px-4 py-2.5 text-center shadow-[0_6px_18px_-10px_rgb(23_24_28/0.35)] transition duration-150 ${KIND_STYLE[data.kind]} ${
        data.mark ? MARK_STYLE[data.mark] : ''
      } ${selected ? 'ring-4 ring-focus/50' : ''} ${
        data.glow === 'strong'
          ? 'scale-105 ring-4 ring-focus shadow-[0_0_26px_rgba(182,109,242,0.75)]'
          : data.glow === 'soft'
            ? 'ring-2 ring-focus/60'
            : data.glow === 'path'
              ? 'ring-4 ring-amber/70 shadow-[0_0_22px_rgba(245,165,36,0.55)]'
              : ''
      } ${data.dim ? 'opacity-35' : ''}`}
    >
      {data.step !== undefined && (
        <span
          title={`Step ${data.step} of the accident sequence`}
          className="absolute -top-3 left-2 flex size-6 items-center justify-center rounded-full border-2 border-surface bg-amber text-xs font-bold text-[#17181c] shadow-xs"
        >
          {data.step}
        </span>
      )}
      {data.badges && data.badges.length > 0 && (
        <div className="absolute -top-3 right-2 flex gap-1">
          {data.badges.map((b) => (
            <span
              key={b}
              className={`rounded-full px-1.5 font-mono text-[10px] font-bold text-white shadow-xs ${
                data.mark === 'ghost'
                  ? 'bg-linear-to-r from-pink to-orchid'
                  : 'bg-linear-to-r from-mint to-[#7cc8f5]'
              }`}
            >
              {b}
            </span>
          ))}
        </div>
      )}
      <p className="text-[10px] font-semibold tracking-wider text-ink-soft uppercase">
        {data.code} · {COMPONENT_KIND_LABEL[data.kind]}
      </p>
      <p className="mt-0.5 text-sm font-semibold text-ink">{data.name || 'Unnamed'}</p>
      <p
        className={`mt-0.5 text-[11px] ${
          data.mark === 'ghost'
            ? 'font-semibold text-missing'
            : data.mark === 'covered'
              ? 'font-semibold text-ok'
              : 'text-ink-soft'
        }`}
      >
        {caption(data)}
      </p>
      <Handles />
    </div>
  );
}
