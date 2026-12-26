import { useCallback, useMemo, useRef } from 'react';
import type { DiffThread } from '../../components/DiffView/types';
import { nextStopOf } from '../../lib/nextStopOf';
import type { FileReview } from '../useFileReview';

type ThreadParams = {
  readonly thread: DiffThread;
};

type Params = {
  readonly review: Pick<FileReview, 'activePath' | 'allFiles' | 'steps' | 'viewed' | 'fileViewed'>;
  readonly waiting: ReadonlyArray<DiffThread>;
  readonly isReadOnly: boolean;
  readonly pickFile: (path: string) => void;
  readonly onThread: (params: ThreadParams) => void;
};

export type NextStopState = {
  readonly left: number | null;
  readonly isDone: boolean;
  readonly next: () => void;
};

export const useNextStop = ({
  review,
  waiting,
  isReadOnly,
  pickFile,
  onThread,
}: Params): NextStopState => {
  const { activePath, allFiles, steps, viewed, fileViewed } = review;
  const { onToggle, stateOf } = viewed;
  const seenThreadIds = useRef<ReadonlySet<string>>(new Set());
  const left = useMemo(() => {
    const states = allFiles.map((file) => fileViewed.stateOf(file));
    return states.includes('checking') ? null : states.filter((state) => state !== 'viewed').length;
  }, [allFiles, fileViewed]);
  const next = useCallback(() => {
    const active = steps.find((file) => file.path === activePath) ?? null;
    const stop = nextStopOf({
      files: steps,
      waiting,
      seenThreadIds: seenThreadIds.current,
      stateOf,
      active: activePath,
    });
    const target = stop?.kind === 'thread' ? stop.thread.filePath : (stop?.path ?? null);
    const isHeldByThread = waiting.some((thread) => thread.filePath === activePath);
    const isUnread = active !== null && ['none', 'stale'].includes(stateOf(active));
    if (active !== null && isUnread && !isReadOnly && !isHeldByThread && target !== active.path) {
      onToggle(active, true);
    }
    if (stop === null) {
      return;
    }
    if (stop.kind === 'file') {
      pickFile(stop.path);
      return;
    }
    const known = new Set(waiting.map((thread) => thread.id));
    const kept = [...seenThreadIds.current].filter((id) => known.has(id));
    seenThreadIds.current = kept.includes(stop.thread.id)
      ? new Set([stop.thread.id])
      : new Set([...kept, stop.thread.id]);
    onThread({ thread: stop.thread });
  }, [activePath, isReadOnly, onThread, onToggle, pickFile, stateOf, steps, waiting]);
  return { left, isDone: left === 0 && waiting.length === 0, next };
};
