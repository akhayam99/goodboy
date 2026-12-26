import { useCallback } from 'react';
import type { SessionId } from '@goodboy/types';
import { useToast } from '../../../../shared/components/Toast';
import { useAppStore } from '../../../../store';
import type { FixRun } from '../../../resolve/fixRun';
import { FIX_STOPPED_MESSAGE } from '../../../resolve/fixStoppedMessage';
import type { LaneStatus } from '../../../resolve/laneStatus';
import { stopFixWithResume } from '../../../resolve/stopFixWithResume';
import { offerResume } from '../../../session/offerResume';
import type { BranchCheckWork } from '../useBranchCheckStep';

export type BranchLiveWork = {
  readonly run: FixRun | null;
  readonly lane: LaneStatus | null;
};

type Params = BranchLiveWork & {
  readonly sessionId: SessionId;
  readonly checkWork: BranchCheckWork;
};

const CHECK_STOPPED = 'Stopped the agent. The check stays red.';

export const useBranchWorkStop = ({
  sessionId,
  run,
  lane,
  checkWork,
}: Params): (() => Promise<void>) | null => {
  const { showToast } = useToast();
  const fixAgentId = run !== null && run.isLive ? run.agentId : null;
  const agentId = fixAgentId ?? checkWork.agentId;
  const stop = useCallback(async (): Promise<void> => {
    const { getState } = useAppStore;
    if (agentId === null) {
      return;
    }
    if (fixAgentId !== null) {
      await stopFixWithResume({
        getState,
        showToast,
        sessionId,
        agentId,
        lane,
        message: FIX_STOPPED_MESSAGE,
      });
      return;
    }
    const { outcome } = await getState().cancelTurnConfirmed({
      sessionId,
      agentId,
      reason: 'user',
    });
    if (outcome !== 'exited') {
      return;
    }
    offerResume({
      getState,
      sessionId,
      agentIds: [agentId],
      message: CHECK_STOPPED,
      showToast,
    });
  }, [agentId, fixAgentId, lane, sessionId, showToast]);
  return agentId === null ? null : stop;
};
