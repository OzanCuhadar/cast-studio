/** Picks the shown report when an analysis has several (nothing with only one). */
import type { Report } from '../../model/schema';

export function ReportTabs({
  reports,
  shownId,
  onShow,
  className = '',
}: {
  reports: Report[];
  shownId: string | undefined;
  onShow: (reportId: string) => void;
  className?: string;
}) {
  if (reports.length < 2) return null;
  return (
    <div className={`flex flex-wrap gap-1 ${className}`} role="tablist" aria-label="Report">
      {reports.map((rep) => (
        <button
          key={rep.id}
          type="button"
          role="tab"
          aria-selected={rep.id === shownId}
          onClick={() => onShow(rep.id)}
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            rep.id === shownId ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5'
          }`}
        >
          {rep.name}
        </button>
      ))}
    </div>
  );
}
