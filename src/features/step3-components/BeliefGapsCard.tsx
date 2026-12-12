/**
 * Belief gaps: every controller's wrong belief in one table (what it believed, what was
 * actually true, and the feedback that should have told it). Collapsible, above step 3.
 */
import { useMemo } from 'react';
import { Link } from 'react-router';
import { Code } from '../../components/ui';
import { beliefGaps } from '../../model/beliefGaps';
import { useProject } from '../../store/projectStore';

export function BeliefGapsCard() {
  const project = useProject();
  const rows = useMemo(() => beliefGaps(project), [project]);

  return (
    <details
      open={rows.length > 0}
      className="mb-5 rounded-2xl border border-line/80 bg-surface/90 px-5 py-3 shadow-xs"
    >
      <summary className="cursor-pointer text-lg font-bold tracking-tight">
        Process model flaws: overview{' '}
        <span className="text-sm font-semibold text-ink-soft">
          · what each controller believed vs. what was true ({rows.length})
        </span>
      </summary>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">
          Write what a controller believed and what was actually true in its{' '}
          <span className="font-semibold text-ink">Process model flaws</span> findings. They are
          collected here.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-ink-soft">
              <tr>
                <th className="py-1 pr-3 font-semibold">Component</th>
                <th className="py-1 pr-3 font-semibold">It believed…</th>
                <th className="py-1 pr-3 font-semibold">But actually…</th>
                <th className="py-1 font-semibold">Feedback that should have told it</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.findingId} className="border-t border-line/60 align-top">
                  <td className="py-1.5 pr-3">
                    <Link
                      to={`/step/3?component=${r.boxId}`}
                      className="font-semibold hover:underline"
                    >
                      <Code>{r.code}</Code> {r.boxCode} {r.boxName || 'Unnamed'}
                    </Link>
                  </td>
                  <td className="py-1.5 pr-3">{r.believed || '–'}</td>
                  <td className="py-1.5 pr-3">{r.actually || '–'}</td>
                  <td className="py-1.5">
                    {r.feedback.length > 0 ? r.feedback.join(', ') : 'No feedback'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}
