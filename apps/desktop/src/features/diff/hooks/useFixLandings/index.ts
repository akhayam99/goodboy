import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import type { CandidateLanding } from '../../../worktree/candidateLandings';

type Params = {
  readonly sessionId: SessionId;
};

export const useFixLandings = ({ sessionId }: Params): ReadonlyMap<string, CandidateLanding> => {
  const candidates = useAppStore((s) => s.sessionResolveCandidates[sessionId] ?? EMPTY_ARRAY);
  return useMemo(
    () =>
      new Map(
        candidates.flatMap(({ items, undo }) =>
          undo === undefined ? [] : items.map((item) => [item.queueItemId, undo] as const),
        ),
      ),
    [candidates],
  );
};
