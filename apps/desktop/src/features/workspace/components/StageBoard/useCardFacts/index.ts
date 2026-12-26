import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { SessionId } from '@goodboy/types';
import { useAppStore, useMountDiffStats } from '../../../../../store';
import { sessionStageRequestOf } from '../../../../../store/slices/session-view/sessionStageRequest';
import { checksRunsOf, checksSummaryOf } from '../../../../integrations/github/checksRollup';
import { requestChecksOf } from '../../../../board/mergeTrain/requestChecksOf';
import { cardChecksOf } from '../cardChecksOf';
import type { CardFacts } from '../CardFactsLine';

type Params = {
  readonly sessionId: SessionId;
  readonly isShown: boolean;
  readonly isFailureSaid: boolean;
};

export const useCardFacts = ({ sessionId, isShown, isFailureSaid }: Params): CardFacts => {
  const stats = useMountDiffStats(isShown ? sessionId : null);
  const github = useAppStore((state) => state.sessionGithub[sessionId]);
  const request = useAppStore(
    useShallow((state) => {
      if (!isShown) {
        return null;
      }
      const pr =
        sessionStageRequestOf({ state, sessionId })?.pr ?? state.sessionGithub[sessionId]?.pr;
      return {
        number: pr?.number,
        state: pr?.state,
        checks: requestChecksOf({ state, sessionId }),
      };
    }),
  );
  return useMemo(() => {
    const total = [...stats.values()].reduce(
      (sum, stat) => ({
        additions: sum.additions + stat.additions,
        deletions: sum.deletions + stat.deletions,
      }),
      { additions: 0, deletions: 0 },
    );
    const isSettled = request?.state === 'merged' || request?.state === 'closed';
    const runs = checksRunsOf({
      pr: github?.pr?.number === request?.number ? (github?.pr ?? null) : null,
      detail: github?.detail ?? null,
    });
    return {
      diff: total.additions + total.deletions === 0 ? null : total,
      checks:
        request === null || isSettled
          ? null
          : cardChecksOf({
              checks: request.checks,
              summary: checksSummaryOf({ runs }),
              isFailureSaid,
            }),
    };
  }, [stats, github, request, isFailureSaid]);
};
