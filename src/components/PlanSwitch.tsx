/** DEMO: switch between the Free and Pro plan until real accounts and payments exist. */
import { usePlanStore } from '../store/planStore';
import type { Plan } from '../store/planStore';

export function PlanSwitch() {
  const plan = usePlanStore((s) => s.plan);
  const setPlan = usePlanStore((s) => s.setPlan);
  return (
    <div className="pt-1">
      <p className="mb-1 text-[10px] font-bold tracking-wider text-ink-soft/70 uppercase">
        Plan (demo)
      </p>
      <div
        className="flex rounded-full border border-line bg-surface/70 p-0.5"
        role="radiogroup"
        aria-label="Plan"
      >
        {(['free', 'pro'] as Plan[]).map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={plan === p}
            onClick={() => setPlan(p)}
            className={`flex-1 rounded-full px-2 py-1 text-xs font-semibold transition ${
              plan === p
                ? p === 'pro'
                  ? 'bg-brand text-white shadow-sm'
                  : 'bg-ink text-paper shadow-sm'
                : 'text-ink-soft hover:text-ink'
            }`}
          >
            {p === 'free' ? 'Free' : 'Pro preview'}
          </button>
        ))}
      </div>
    </div>
  );
}
