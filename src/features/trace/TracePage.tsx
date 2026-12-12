/**
 * Traceability: each loss with its chain down to the fixes, so the engineer can follow
 * why a recommendation exists and see where the chain is broken.
 */
import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { InReportButton } from '../../components/InReportButton';
import { Button, Code, EmptyState, PageHeader } from '../../components/ui';
import { lossChainCsv } from '../../export/csvExport';
import { downloadText } from '../../export/download';
import { projectFileName } from '../../export/jsonIO';
import { STATUS_LABEL } from '../../model/labels';
import { itemPath } from '../../model/navigation';
import type { RecommendationStatus } from '../../model/schema';
import {
  CHAIN_COLUMNS,
  CHAIN_LABEL,
  buildTraceTree,
  countBreaks,
  lossChains,
} from '../../model/trace';
import type { ChainRow, TraceNode } from '../../model/trace';
import { useProject } from '../../store/projectStore';
import { plural } from '../../model/labels';

const KIND_WORD: Record<TraceNode['key'], string> = {
  losses: 'Loss',
  hazards: 'Hazard',
  constraints: 'Safety constraint',
  findings: 'Finding',
  systemicFactors: 'Systemic factor',
  recommendations: 'Recommendation',
  events: 'Event',
  components: 'Component',
  links: 'Control link',
  questions: 'Question',
  assumptions: 'Assumption',
};

const STATUS_STYLE: Record<RecommendationStatus, string> = {
  open: 'bg-check-bg text-check',
  inProgress: 'bg-chip-box-bg text-chip-box',
  done: 'bg-ok-bg text-ok',
};

export function TracePage() {
  const project = useProject();
  const tree = useMemo(() => buildTraceTree(project), [project]);
  const [view, setView] = useState<'tree' | 'chain'>('tree');
  const chains = useMemo(() => lossChains(project), [project]);
  // The number says what the view below shows: breaks in the tree, or broken rows in the chain.
  const breaks = view === 'tree' ? countBreaks(tree) : chains.filter((r) => r.missing).length;

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-8">
      <PageHeader
        step="Traceability"
        title="From each loss to its recommendations"
        description={`Follow every loss down through its hazards, constraints, findings and systemic factors to the recommendations that address it. ${
          breaks === 0
            ? 'The chain has no breaks.'
            : `${plural(breaks, 'break')} in the chain ${breaks === 1 ? 'is' : 'are'} marked “! Missing”.`
        }`}
      />
      {tree.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="radiogroup"
            aria-label="View"
            className="inline-flex rounded-full border border-line bg-surface p-0.5 text-sm font-semibold"
          >
            {(['tree', 'chain'] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                onClick={() => setView(v)}
                className={`rounded-full px-3 py-1 transition ${
                  view === v ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {v === 'tree' ? 'Tree' : 'Loss chain'}
              </button>
            ))}
          </div>
          {view === 'chain' && (
            <>
              <p className="mr-auto text-xs text-ink-soft">
                One row per path: loss → hazard → the safety constraint that was not enforced → the
                component and finding that show how → systemic factor → recommendation.
              </p>
              <Button
                variant="ghost"
                onClick={() =>
                  downloadText(
                    `${projectFileName(project).replace(/\.cast\.json$/, '')}-loss-chain.csv`,
                    lossChainCsv(project),
                    'text/csv',
                  )
                }
              >
                <Download /> CSV
              </Button>
            </>
          )}
        </div>
      )}
      {view === 'chain' && tree.length > 0 && <ChainTable rows={chains} />}
      {tree.length === 0 && (
        <EmptyState>
          Add losses in{' '}
          <Link to="/step/1" className="font-semibold underline">
            step 1
          </Link>{' '}
          to see the chain.
        </EmptyState>
      )}
      <ul className={view === 'tree' ? 'space-y-3' : 'hidden'}>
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
      {node.box && (
        <Link
          to={itemPath(project, 'components', node.box.id)}
          title={`Open ${node.box.code}`}
          className="rounded-full bg-chip-box-bg px-2 py-0.5 text-xs font-semibold text-chip-box"
        >
          {node.box.name || node.box.code}
        </Link>
      )}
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

/** The loss chain: every path as one row, read left to right. */
function ChainTable({ rows }: { rows: ChainRow[] }) {
  const project = useProject();
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface shadow-sm">
      <table className="w-full min-w-[56rem] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-ink-soft">
            {CHAIN_COLUMNS.map((c) => (
              <th key={c} className="px-3 py-2 font-semibold">
                {CHAIN_LABEL[c]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-line align-top last:border-0">
              {CHAIN_COLUMNS.map((c) => (
                <td key={c} className="px-3 py-2">
                  <ChainCell row={row} column={c} project={project} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChainCell({
  row,
  column,
  project,
}: {
  row: ChainRow;
  column: (typeof CHAIN_COLUMNS)[number];
  project: ReturnType<typeof useProject>;
}) {
  const items = row.cells[column];
  if (items.length === 0) {
    return row.missing?.column === column ? (
      <Link
        to={fixPath(row, column)}
        title="Go to the step where this is added"
        className="inline-block rounded-md bg-missing-bg px-2 py-0.5 text-xs font-semibold text-missing hover:underline"
      >
        ! Missing: {row.missing.text} →
      </Link>
    ) : null;
  }
  return (
    <ul className="space-y-1">
      {items.map((it) => (
        <li key={it.id} className="flex items-start gap-1.5">
          <Link to={itemPath(project, it.key, it.id)} title={`Open ${it.code}`}>
            <Code>{it.code}</Code>
          </Link>
          <span className="line-clamp-3 text-xs" title={it.label}>
            {it.label || 'Unnamed'}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Where a missing link of the chain is added: the step for that column, at the item before it. */
const FIX_STEP: Record<(typeof CHAIN_COLUMNS)[number], number> = {
  loss: 1,
  hazard: 1,
  constraint: 1,
  box: 3,
  finding: 3,
  flaw: 4,
  fix: 5,
};

function fixPath(row: ChainRow, column: (typeof CHAIN_COLUMNS)[number]): string {
  const step = FIX_STEP[column];
  const before = CHAIN_COLUMNS.slice(0, CHAIN_COLUMNS.indexOf(column))
    .map((c) => row.cells[c][0])
    .filter(Boolean)
    .at(-1);
  return step === 1 && before ? `/step/1?item=${before.id}` : `/step/${step}`;
}
