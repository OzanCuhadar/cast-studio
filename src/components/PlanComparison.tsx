/** What the free plan includes and what Pro adds, so the split is clear everywhere. */
import { Check, Sparkles } from 'lucide-react';
import { usePlanStore } from '../store/planStore';
import { Button } from './ui';

const FREE_FEATURES = [
  'All five CAST steps with guiding questions and live gap checks',
  'Control structure editor: control actions, feedback, coordination and disturbances',
  'Import PDF, Word or text reports; “Show in report” for every item',
  'Highlight report sentences yourself and link them to components, control actions, hazards …',
  'Check against report with our rules: covered, to check and missing, side by side',
  'Traceability from each loss to its recommendations',
  'Export: Markdown, Word, PDF, CSV of actions, diagram PNG',
  'Review comments saved in the file',
];

const PRO_FEATURES = [
  'Claude drafts the CAST analysis and control structure from your report',
  'Claude checks the analysis against the report and finds what is missing',
  'Claude’s reasoning for every suggestion it makes',
];

/** Shown instead of a feature that calls Claude while the plan is Free. */
export function ProNotice({ what }: { what: string }) {
  const setPlan = usePlanStore((s) => s.setPlan);
  return (
    <div className="space-y-2 rounded-xl border border-line bg-mist/50 p-3 text-sm">
      <p>
        <span className="font-semibold">{what} is part of Pro</span>, because it calls Claude. On
        Free you can draft with our rules, or highlight and link the report yourself.
      </p>
      <Button variant="primary" onClick={() => setPlan('pro')}>
        Preview Pro (demo)
      </Button>
    </div>
  );
}

export function ProTag() {
  return (
    <span className="bg-brand rounded-full px-1.5 py-px text-[10px] font-bold tracking-wide text-on-brand">
      PRO
    </span>
  );
}

export function PlanComparison() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-line bg-surface/80 p-4">
        <p className="text-sm font-bold">Free</p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {FREE_FEATURES.map((f) => (
            <li key={f} className="flex gap-2">
              <Check size={16} className="mt-0.5 shrink-0 text-ink-soft" />
              {f}
            </li>
          ))}
        </ul>
      </div>
      <div className="border-brand rounded-xl p-4">
        <p className="flex items-center gap-2 text-sm font-bold">
          Pro <ProTag />
        </p>
        <p className="mt-1 text-xs text-ink-soft">Everything in Free, plus:</p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {PRO_FEATURES.map((f) => (
            <li key={f} className="flex gap-2">
              <Sparkles size={16} className="mt-0.5 shrink-0 text-violet" />
              {f}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
