import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import {
  pushFixStateOf,
  type PushFixState,
} from '../../../store/slices/history/pushFix/pushFixStateOf';
import type { PushContinuation } from '../../../store/slices/history/types';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly onSettled?: PushContinuation['resume'];
};

const NONE: PushFixState = { kind: 'none' };

export const usePushFix = ({ sessionId, mountId, onSettled }: Params): PushFixState => {
  const state = useAppStore(
    useShallow((current) =>
      mountId === null
        ? NONE
        : pushFixStateOf({
            fixes: current.branchPushFixes,
            outcomes: current.pushFixOutcomes,
            agents: current.sessionPhaseRuns[sessionId],
            sessionId,
            mountId,
            rebaseFixerId: current.historyRuns[mountId]?.pushFix?.agentId ?? null,
          }),
    ),
  );
  const latest = useRef(onSettled);

  useEffect(() => {
    latest.current = onSettled;
  }, [onSettled]);

  const unclaimedAgentId = state.kind === 'pushed' && !state.isClaimed ? state.agentId : null;

  useEffect(() => {
    if (unclaimedAgentId === null || mountId === null || latest.current === undefined) {
      return;
    }
    const isClaimed = useAppStore
      .getState()
      .claimPushFixOutcome({ mountId, agentId: unclaimedAgentId });
    if (!isClaimed) {
      return;
    }
    const agentId = unclaimedAgentId;
    const resume = latest.current;
    const run = async (): Promise<void> => {
      try {
        const followUp = await resume();
        useAppStore
          .getState()
          .completePushFixOutcome({ mountId, agentId, followUp: followUp ?? null });
      } catch (error: unknown) {
        useAppStore.getState().releasePushFixClaim({ mountId, agentId });
        await useAppStore.getState().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't continue after the fix.",
          error,
          sessionId,
        });
      }
    };
    void run();
  }, [unclaimedAgentId, mountId, sessionId]);

  return state;
};
