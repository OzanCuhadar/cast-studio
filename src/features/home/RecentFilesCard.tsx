/** The last saved or opened project files, reopened from the computer with one click. */
import { FileText, X } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button, Card, EmptyState } from '../../components/ui';
import { supportsFileAccess } from '../../export/fileAccess';
import { startPage } from '../../model/navigation';
import { useFileStore } from '../../store/fileStore';
import { useProjectStore } from '../../store/projectStore';

export function RecentFilesCard({ replaceGuard }: { replaceGuard: () => boolean }) {
  const recent = useFileStore((s) => s.recent);
  const openRecent = useFileStore((s) => s.openRecent);
  const forgetRecent = useFileStore((s) => s.forgetRecent);
  const navigate = useNavigate();

  if (!supportsFileAccess()) {
    return (
      <Card
        title="Recent files"
        description="Use Chrome or Edge to see your recent files here. In this browser, use Open file… in the sidebar."
      >
        <span />
      </Card>
    );
  }

  return (
    <Card
      title="Recent files"
      description="Projects you saved or opened on this computer. The browser may ask once to allow access to the file."
    >
      {recent.length === 0 ? (
        <EmptyState>
          No recent files yet. Use “Save” in the sidebar to save your analysis.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {recent.map((entry) => (
            <li
              key={`${entry.projectId}-${entry.fileName}`}
              className="flex items-center gap-3 py-2"
            >
              <span aria-hidden className="text-lg">
                <FileText size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{entry.fileName}</p>
                <p className="truncate text-xs text-ink-soft">
                  {entry.projectName} · {new Date(entry.at).toLocaleString()}
                </p>
              </div>
              <Button
                variant="primary"
                onClick={async () => {
                  if (!replaceGuard()) return;
                  const outcome = await openRecent(entry);
                  if (outcome === 'opened') navigate(startPage(useProjectStore.getState().project));
                  else if (outcome !== 'cancelled') window.alert(outcome.error);
                }}
              >
                Open
              </Button>
              <Button
                variant="ghost"
                aria-label={`Remove ${entry.fileName} from recent files`}
                title="Remove from this list (the file is not deleted)"
                onClick={() => void forgetRecent(entry)}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
