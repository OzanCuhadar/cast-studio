/**
 * Right after "New analysis → Start": add the accident report now, or skip it. The report
 * can be added later from the report panel (📄 / R) or Report → "+ Add report…".
 */
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { FileText, Upload } from 'lucide-react';
import { Button } from '../../components/ui';
import { useProject } from '../../store/projectStore';
import { ImportReportDialog } from '../import/ImportReportDialog';

export function AddReportCard() {
  const project = useProject();
  const [params, setParams] = useSearchParams();
  const [importing, setImporting] = useState(false);
  const asked = params.get('addReport') === '1' && project.reports.length === 0;
  const skip = () => setParams({}, { replace: true });

  return (
    <>
      {asked && (
        <section
          aria-label="Add the accident report"
          className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm"
        >
          <FileText className="size-8 shrink-0 text-ink-soft" />
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">Add the accident report?</h2>
            <p className="mt-0.5 text-sm text-ink-soft">
              Import the investigation report (PDF, Word or text; free, nothing is uploaded). It
              opens on the right, where you highlight sentences and link them to your analysis. You
              can also add it later with the 📄 Report panel button.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={skip}>
              Skip for now
            </Button>
            <Button variant="primary" onClick={() => setImporting(true)}>
              <Upload /> Import report…
            </Button>
          </div>
        </section>
      )}
      {/* Outside the card: the dialog stays open after the report is added and the card goes. */}
      {importing && (
        <ImportReportDialog
          target="current"
          onClose={() => {
            setImporting(false);
            skip();
          }}
        />
      )}
    </>
  );
}
