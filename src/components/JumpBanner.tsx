/**
 * After "Go to it" on a gap (see model/gapTarget.ts): scroll to the item and let it glow,
 * and say at the top what to fix. Once the gap is gone the banner turns green.
 */
import { useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { checkProject } from '../rules/completeness';
import { useProjectStore } from '../store/projectStore';
import { GAP_STYLE } from './gapStyle';

/** Scrolls to the element with data-item = ?item= and lights it up for a moment. */
function useJumpTo(): void {
  const [params] = useSearchParams();
  const item = params.get('item');
  const gap = params.get('gap');
  useEffect(() => {
    if (!item) return;
    let tries = 0;
    let frame = 0;
    let timer = 0;
    // The page may still be rendering (e.g. step 3 switching boxes): look a few frames.
    const find = () => {
      const el = document.querySelector<HTMLElement>(`[data-item="${CSS.escape(item)}"]`);
      if (!el) {
        if (tries++ < 30) frame = requestAnimationFrame(find);
        return;
      }
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el.querySelector<HTMLElement>('textarea, input[type="text"], input:not([type])')?.focus({
        preventScroll: true,
      });
      el.removeAttribute('data-jump');
      void el.offsetWidth; // restart the glow when jumping to the same item again
      el.setAttribute('data-jump', '');
      timer = window.setTimeout(() => el.removeAttribute('data-jump'), 2700);
    };
    find();
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [item, gap]);
}

export function JumpBanner() {
  const [params, setParams] = useSearchParams();
  const key = params.get('gap');
  const project = useProjectStore((s) => s.project);
  const gaps = useMemo(() => (project && key ? checkProject(project) : []), [project, key]);
  const gap = gaps.find((g) => g.key === key);
  useJumpTo();
  if (!key || !project) return null;

  const close = () => {
    const next = new URLSearchParams(params);
    next.delete('gap');
    next.delete('item');
    setParams(next, { replace: true });
  };

  const style = gap ? GAP_STYLE[gap.severity] : undefined;
  return (
    <div
      className={`sticky top-0 z-30 flex items-start gap-3 border-b border-line px-6 py-2 text-sm backdrop-blur print:hidden ${
        style ? style.className : 'bg-ok-bg text-ok'
      }`}
      role="status"
    >
      <span className="min-w-0 flex-1">
        {gap ? (
          <>
            <span className="font-bold">{style!.icon} To fix here:</span> {gap.message}
          </>
        ) : (
          <span className="font-bold">✓ Fixed. The gap you came here for is gone.</span>
        )}
      </span>
      <button
        type="button"
        onClick={close}
        className="rounded-full p-0.5 transition hover:bg-ink/10"
        aria-label="Close"
        title="Close"
      >
        <X size={16} />
      </button>
    </div>
  );
}
