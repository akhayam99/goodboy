import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { isUndoableAccept } from '../../../bulkAccept';
import { fixFolderWaitOf } from '../../../fixFolderWaitOf';
import type { ReviewEntry } from '../useReviewEntries';

type Params = {
  readonly sessionId: SessionId;
  readonly entries: ReadonlyArray<ReviewEntry>;
  readonly acceptIds: ReadonlyArray<string>;
};

type BulkFixState = {
  readonly undoableCount: number;
  readonly acceptWait: string | null;
  readonly undoWait: string | null;
};

export const useBulkFixState = ({ sessionId, entries, acceptIds }: Params): BulkFixState => {
  const lastBulkAccept = useAppStore((s) => s.reviewBulkAccepts[sessionId] ?? null);
  const undoableIds = useMemo(
    () =>
      lastBulkAccept === null
        ? []
        : entries
            .filter(
              (entry) =>
                lastBulkAccept.itemIds.includes(entry.row.item.id) &&
                isUndoableAccept({ row: entry.row }),
            )
            .map((entry) => entry.threadId),
    [entries, lastBulkAccept],
  );
  const acceptWait = useAppStore((s) =>
    fixFolderWaitOf({ state: s, sessionId, threadIds: acceptIds }),
  );
  const undoWait = useAppStore((s) =>
    fixFolderWaitOf({ state: s, sessionId, threadIds: undoableIds }),
  );
  return { undoableCount: undoableIds.length, acceptWait, undoWait };
};
