import { useEffect, useMemo, useRef } from 'react';
import { appScrollIntoView } from '@goodboy/ui';
import { goneThreadsOf } from '../../lib/goneThreads';
import { CommentThread } from './CommentThread';
import type { DiffComments, DiffThread } from './types';

type Props = {
  readonly comments: DiffComments | null;
  readonly focusThreadId: string | null;
  readonly onFocusHandled?: (() => void) | undefined;
};

const GONE_FILE_LABEL = 'No longer in this diff';
const NO_THREADS: ReadonlyArray<DiffThread> = [];

export const GoneFileThreads = ({ comments, focusThreadId, onFocusHandled }: Props) => {
  const host = useRef<HTMLElement | null>(null);
  const allThreads = comments?.threads ?? NO_THREADS;
  const allPaths = comments?.allPaths ?? null;
  const threads = useMemo(
    () => goneThreadsOf({ threads: allThreads, allPaths }),
    [allPaths, allThreads],
  );

  useEffect(() => {
    if (focusThreadId === null || !threads.some((thread) => thread.id === focusThreadId)) {
      return;
    }
    const target =
      host.current?.querySelector<HTMLElement>(`[data-thread-id="${CSS.escape(focusThreadId)}"]`) ??
      null;
    if (target === null) {
      return;
    }
    appScrollIntoView({ element: target, block: 'center' });
    target.focus({ preventScroll: true });
    onFocusHandled?.();
  }, [focusThreadId, onFocusHandled, threads]);

  if (comments === null || threads.length === 0) {
    return null;
  }

  return (
    <section
      ref={host}
      aria-label={GONE_FILE_LABEL}
      data-slot="diff-gone-threads"
      className="flex min-w-0 flex-col gap-tight rounded-md bg-subtle p-default"
    >
      <h3 className="text-meta text-muted-foreground">{GONE_FILE_LABEL}</h3>
      <ul className="flex min-w-0 flex-col gap-tight">
        {threads.map((thread) => (
          <li key={thread.id} className="flex min-w-0 list-none flex-col gap-1">
            <span className="min-w-0 truncate text-meta text-muted-foreground">
              {thread.filePath}
            </span>
            <CommentThread thread={thread} comments={comments} />
          </li>
        ))}
      </ul>
    </section>
  );
};
