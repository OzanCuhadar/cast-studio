/**
 * Review comments on one item: a small speech-bubble button with the number of open
 * comments, which opens the thread. Comments are saved in the analysis file.
 */
import { Check, MessageSquare, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { commentsOn } from '../model/comments';
import { useLayoutStore } from '../store/layoutStore';
import { useProjectStore } from '../store/projectStore';
import { Button, TextArea, TextInput } from './ui';

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function CommentButton({ itemId, label }: { itemId: string; label?: string }) {
  const project = useProjectStore((s) => s.project);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const comments = project ? commentsOn(project, itemId) : [];
  const openCount = comments.filter((c) => !c.resolved).length;

  // Click outside or Esc closes the thread.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative shrink-0" ref={box}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        title="Review comments"
        aria-label={`Comments on ${label ?? 'this item'} (${openCount} open)`}
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition ${
          openCount > 0
            ? 'bg-badge border-transparent text-white'
            : 'border-line bg-surface text-ink-soft hover:border-ink hover:text-ink'
        }`}
      >
        <MessageSquare size={13} />
        {comments.length > 0 && <span>{openCount}</span>}
      </button>
      {open && <Thread itemId={itemId} label={label} />}
    </div>
  );
}

function Thread({ itemId, label }: { itemId: string; label?: string }) {
  const project = useProjectStore((s) => s.project);
  const addComment = useProjectStore((s) => s.addComment);
  const resolve = useProjectStore((s) => s.resolveComment);
  const remove = useProjectStore((s) => s.deleteComment);
  const author = useLayoutStore((s) => s.commentAuthor);
  const setAuthor = useLayoutStore((s) => s.setCommentAuthor);
  const [text, setText] = useState('');
  const comments = project ? commentsOn(project, itemId) : [];

  const submit = () => {
    if (!text.trim()) return;
    addComment(itemId, author, text);
    setText('');
  };

  return (
    <div
      role="dialog"
      aria-label={`Comments on ${label ?? 'this item'}`}
      className="absolute top-full right-0 z-40 mt-1 w-80 max-w-[calc(100vw-2rem)] space-y-3 rounded-2xl border border-line bg-surface p-3 text-left shadow-[0_18px_40px_-16px_rgb(23_24_28/0.35)]"
    >
      <p className="text-xs font-bold tracking-wide text-ink-soft uppercase">
        Comments {label ? `on ${label}` : ''}
      </p>
      {comments.length === 0 && (
        <p className="text-sm text-ink-soft">
          No comments yet. Ask a question or suggest a change.
        </p>
      )}
      <ul className="max-h-64 space-y-2 overflow-auto">
        {comments.map((c) => (
          <li
            key={c.id}
            className={`rounded-xl border p-2 text-sm ${c.resolved ? 'border-line bg-paper opacity-70' : 'border-violet/30 bg-focus-bg'}`}
          >
            <div className="flex items-center gap-1 text-xs text-ink-soft">
              <span className="font-semibold text-ink">{c.author}</span>
              <span>· {when(c.createdAt)}</span>
              {c.resolved && <span className="font-semibold">· resolved</span>}
              <span className="ml-auto flex gap-0.5">
                <button
                  type="button"
                  onClick={() => resolve(c.id, !c.resolved)}
                  title={c.resolved ? 'Reopen' : 'Mark resolved'}
                  aria-label={c.resolved ? 'Reopen comment' : 'Mark comment resolved'}
                  className="rounded p-1 hover:bg-ink/5 hover:text-ink"
                >
                  {c.resolved ? <RotateCcw size={13} /> : <Check size={13} />}
                </button>
                <button
                  type="button"
                  onClick={() => remove(c.id)}
                  title="Delete"
                  aria-label="Delete comment"
                  className="rounded p-1 hover:bg-ink/5 hover:text-missing"
                >
                  <Trash2 size={13} />
                </button>
              </span>
            </div>
            <p className={`mt-1 whitespace-pre-wrap ${c.resolved ? 'line-through' : ''}`}>
              {c.text}
            </p>
          </li>
        ))}
      </ul>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <TextInput
          aria-label="Your name"
          placeholder="Your name"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
        />
        <TextArea
          aria-label="New comment"
          placeholder="Write a comment…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-ink-soft">Saved in the analysis file</span>
          <Button type="submit" variant="primary" disabled={!text.trim()}>
            Comment
          </Button>
        </div>
      </form>
    </div>
  );
}
