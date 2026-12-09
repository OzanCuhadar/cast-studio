/** Small "report n" button on an item row: opens "Show in report" for that item. Hidden without a report. */
import { FileText } from 'lucide-react';
import { useProjectStore } from '../store/projectStore';
import { useUiStore } from '../store/uiStore';

export function InReportButton({ itemId, label }: { itemId: string; label?: string }) {
  const hasReport = useProjectStore((s) => (s.project?.reports.length ?? 0) > 0);
  const linked = useProjectStore(
    (s) =>
      s.project?.evidence.filter((e) => e.itemId === itemId && e.status === 'accepted').length ?? 0,
  );
  const openReport = useUiStore((s) => s.openReport);
  if (!hasReport) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openReport(itemId);
      }}
      title="Show in report: sentences about this item"
      aria-label={`Show ${label ?? 'this item'} in the report (${linked} linked sentences)`}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-xs font-semibold text-ink-soft hover:border-ink hover:text-ink"
    >
      <FileText size={13} /> {linked}
    </button>
  );
}
