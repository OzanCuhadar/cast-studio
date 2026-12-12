/**
 * Which report is shown where one report is read at a time (the report side panel, the check
 * page). The choice is shared (ui store), so both show the same report.
 */
import type { Report } from '../../model/schema';
import { useUiStore } from '../../store/uiStore';

/** The report with `id`, or the first one when there is no choice yet or it was removed. */
export function shownReport(reports: Report[], id: string | null): Report | undefined {
  return reports.find((r) => r.id === id) ?? reports[0];
}

/** The shown report and the function that shows another one. */
export function useShownReport(reports: Report[]): [Report | undefined, (id: string) => void] {
  const id = useUiStore((s) => s.shownReportId);
  const show = useUiStore((s) => s.showReport);
  return [shownReport(reports, id), show];
}
