import { useEffect, useRef } from 'react';
import type { SessionId, WorktreeStatus } from '@goodboy/types';
import { useAppStore } from '../../../../store';

type Params = {
  readonly sessionId: SessionId;
  readonly status: WorktreeStatus | null;
};

type StatusParams = Pick<Params, 'status'>;

const branchTipOf = ({ status }: StatusParams): string | null =>
  status === null
    ? null
    : JSON.stringify([status.branch, status.head, status.upstream, status.upstreamDistance]);

export const useRefreshLandings = ({ sessionId, status }: Params): void => {
  const refreshFixLandings = useAppStore((s) => s.refreshFixLandings);
  const hasUndo = useAppStore((s) =>
    (s.sessionResolveCandidates[sessionId] ?? []).some(({ undo }) => undo !== undefined),
  );
  const place = branchTipOf({ status });
  const seen = useRef(place);
  useEffect(() => {
    if (place === null || place === seen.current) {
      return;
    }
    const isFirst = seen.current === null;
    seen.current = place;
    if (isFirst || !hasUndo) {
      return;
    }
    refreshFixLandings({ sessionId }).catch((error: unknown) => {
      console.warn('[diff] the applied fixes were not read again', error);
    });
  }, [hasUndo, place, refreshFixLandings, sessionId]);
};
