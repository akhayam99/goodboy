import { useEffect, useRef } from 'react';
import { announce } from '../../../../shared/lib/announcer';
import type { DiffThread } from '../../components/DiffView/types';
import { isWaitingThread } from '../../lib/isWaitingThread';

type Params = {
  readonly threads: ReadonlyArray<DiffThread>;
};

type ThreadParams = {
  readonly thread: DiffThread;
};

const spokenPlaceOf = ({ thread }: ThreadParams): string => {
  const name = thread.filePath.slice(thread.filePath.lastIndexOf('/') + 1);
  return thread.anchor === null ? name : `${name} line ${thread.anchor.lineNumber}`;
};

export const useAnnounceWaiting = ({ threads }: Params): void => {
  const known = useRef<ReadonlyMap<string, string> | null>(null);
  useEffect(() => {
    const waiting = new Map(
      threads
        .filter((thread) => isWaitingThread({ thread }))
        .map((thread) => [thread.id, thread.waiting ?? ''] as const),
    );
    const before = known.current;
    known.current = waiting;
    if (before === null) {
      return;
    }
    for (const thread of threads) {
      const now = waiting.get(thread.id);
      if (now !== undefined && now !== before.get(thread.id)) {
        announce({ message: `${thread.statusLabel}, ${spokenPlaceOf({ thread })}.` });
      }
    }
  }, [threads]);
};
