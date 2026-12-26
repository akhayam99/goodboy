import { useEffect, useMemo, useRef, useState } from 'react';
import { goneThreadsOf } from '../../lib/goneThreads';
import { placeInView } from '../../lib/placeInView';
import { OutdatedThreads } from './OutdatedThreads';
import type { DiffComments, DiffThread } from './types';

type Props = {
  readonly comments: DiffComments | null;
  readonly focusThreadId: string | null;
  readonly onFocusHandled?: (() => void) | undefined;
};

const GONE_FILE_LABEL = 'Comments on files that are gone';
const NO_THREADS: ReadonlyArray<DiffThread> = [];

export const GoneFileThreads = ({ comments, focusThreadId, onFocusHandled }: Props) => {
  const host = useRef<HTMLElement | null>(null);
  const allThreads = comments?.threads ?? NO_THREADS;
  const allPaths = comments?.allPaths ?? null;
  const threads = useMemo(
    () => goneThreadsOf({ threads: allThreads, allPaths }),
    [allPaths, allThreads],
  );

  const [shownThreadId, setShownThreadId] = useState<string | null>(null);

  useEffect(() => {
    if (focusThreadId === null || !threads.some((thread) => thread.id === focusThreadId)) {
      return;
    }
    setShownThreadId(focusThreadId);
    onFocusHandled?.();
  }, [focusThreadId, onFocusHandled, threads]);

  useEffect(() => {
    if (shownThreadId === null) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      const target =
        host.current?.querySelector<HTMLElement>(
          `[data-thread-id="${CSS.escape(shownThreadId)}"]`,
        ) ?? null;
      if (target !== null) {
        placeInView({ element: target, section: null });
        target.focus({ preventScroll: true });
      }
      setShownThreadId(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [shownThreadId]);

  if (comments === null || threads.length === 0) {
    return null;
  }

  return (
    <section ref={host} aria-label={GONE_FILE_LABEL} data-slot="diff-gone-threads">
      <OutdatedThreads
        threads={threads}
        comments={comments}
        place="on files that are gone"
        shownThreadId={shownThreadId}
        hasPath
      />
    </section>
  );
};
