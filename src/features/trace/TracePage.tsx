/**
 * Traceability: each loss with its chain down to the fixes, so the engineer can follow
 * why a recommendation exists and see where the chain is broken.
 */
import { useMemo } from 'react';
import { Link } from 'react-router';
import { InReportButton } from '../../components/InReportButton';
import { Code, EmptyState, PageHeader } from '../../components/ui';
import { STATUS_LABEL } from '../../model/labels';
import { itemPath } from '../../model/navigation';
import type { RecommendationStatus } from '../../model/schema';
import { buildTraceTree, countBreaks } from '../../model/trace';
import type { TraceNode } from '../../model/trace';
import { useProject } from '../../store/projectStore';

const KIND_WORD: Record<TraceNode['key'], string> = {
  losses: 'Loss',
  hazards: 'Hazard',
  constraints: 'Safety constraint',
  findings: 'Finding',
  systemicFactors: 'Systemic factor',
  recommendations: 'Recommendation',
  events: 'Event',
  components: 'Box',
  links: 'Arrow',
  questions: 'Question',
};

const STATUS_STYLE: Record<RecommendationStatus, string> = {
  open: 'bg-check-bg text-check',
  inProgress: 'bg-chip-box-bg text-chip-box',
  done: 'bg-ok-bg text-ok',
};

export function TracePage() {
  const project = useProject();
  const tree = useMemo(() => buildTraceTree(project), [project]);
  const breaks = countBreaks(tree);

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-8">
      <PageHeader
        step="Traceability"
        title="From each loss to its fixes"
        description={`Follow every loss down through its hazards, constraints, findings and systemic factors to the recommendations that fix it. ${
          breaks === 0
            ? 'The chain has no breaks.'
            : `${breaks} break(s) in the chain are marked “! Missing”.`
        }`}
      />
      {tree.length === 0 && (
        <EmptyState>
          Add losses in{' '}
          <Link to="/step/1" className="font-semibold underline">
            step 1
          </Link>{' '}
          to see the chain.
        </EmptyState>
      )}
      <ul className="space-y-3">
        {tree.map((node) => (
          <li key={node.id} className="rounded-xl border border-line bg-surface p-4 shadow-sm">
            <TraceItem node={node} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function TraceItem({ node }: { node: TraceNode }) {
  const project = useProject();
  const row = (
    <div className="flex flex-wrap items-center gap-2 py-1">
      <Link to={itemPath(project, node.key, node.id)} title={`Open ${node.code}`}>
        <Code>{node.code}</Code>
      </Link>
      <span className="text-xs font-semibold text-ink-soft">{KIND_WORD[node.key]}</span>
      <span className="min-w-0 flex-[1_1_14rem] text-sm">{node.label || 'Unnamed'}</span>
      {node.status && (
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[node.status]}`}
        >
          {STATUS_LABEL[node.status]}
        </span>
      )}
      <InReportButton itemId={node.id} label={node.code} />
      {node.breaks.map((b) => (
        <span
          key={b}
          className="rounded-md bg-missing-bg px-2 py-0.5 text-xs font-semibold text-missing"
        >
          ! Missing: {b}
        </span>
      ))}
    </div>
  );

  if (node.children.length === 0) return row;
  return (
    <details open className="group">
      <summary className="cursor-pointer list-none marker:hidden [&::-webkit-details-marker]:hidden">
        <span className="flex items-start gap-1">
          <span
            className="mt-1.5 text-xs text-ink-soft transition group-open:rotate-90"
            aria-hidden
          >
            ▶
          </span>
          <span className="min-w-0 flex-1">{row}</span>
        </span>
      </summary>
      <ul className="ml-3 border-l-2 border-line pl-4">
        {node.children.map((child) => (
          <li key={`${node.id}-${child.id}`}>
            <TraceItem node={child} />
          </li>
        ))}
      </ul>
    </details>
  );
}
