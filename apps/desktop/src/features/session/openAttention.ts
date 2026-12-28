import type { Session, SessionAttentionReason } from '@goodboy/types';
import { useAppStore } from '../../store';
import { CHECK_STATE } from '../../store/slices/notifications/errorRecovery';
import type { AttentionTarget } from './attentionTarget';
import { openAttentionTarget } from './openAttentionTarget';

type Params = {
  readonly session: Session;
  readonly reason: SessionAttentionReason | null;
  readonly agentId?: AttentionTarget['agentId'];
  readonly place?: AttentionTarget['place'];
};

export const openAttention = async ({
  session,
  reason,
  agentId = null,
  place,
}: Params): Promise<void> => {
  try {
    await openAttentionTarget({
      target: {
        workspaceId: session.workspaceId,
        sessionId: session.id,
        reason,
        agentId,
        ...(place === undefined ? {} : { place }),
      },
    });
  } catch (error) {
    void useAppStore
      .getState()
      .reportError({ recovery: CHECK_STATE, title: "Couldn't open this session", error });
  }
};
