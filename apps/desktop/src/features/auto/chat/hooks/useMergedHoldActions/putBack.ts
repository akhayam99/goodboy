import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import type { AutoMergedHoldMessage } from '../../../../../store/slices/auto-view/state';

type Params = {
  readonly taken: ReadonlyArray<AutoMergedHoldMessage>;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

export const putBack = async ({ taken, sessionId, agentId }: Params): Promise<boolean> => {
  try {
    for (const message of taken) {
      const result = await useAppStore.getState().sendTurn({
        sessionId,
        agentId,
        content: message.text,
        origin: 'operator',
      });
      if (result.isBranchHeld !== true) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
};
