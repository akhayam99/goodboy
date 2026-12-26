import { useEffect } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import {
  decisionChangesSince,
  hasDecisionChanges,
} from '../../../../../store/slices/contextDrawer/decisionChangesSince';
import { selectContextBaseline } from '../../../../../store/slices/contextDrawer/selectContextBaseline';
import { selectIsContextTabOpen } from '../../../../../store/slices/contextDrawer/selectIsContextTabOpen';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';

type Params = {
  readonly sessionId: SessionId;
};

export const useReadOnLeave = ({ sessionId }: Params): void => {
  useEffect(
    () => () => {
      const state = useAppStore.getState();
      const changes = decisionChangesSince({
        ledger: state.sessionDecisions[sessionId],
        since: selectContextBaseline({ state, sessionId }),
      });
      if (selectIsContextTabOpen({ state, sessionId }) || !hasDecisionChanges(changes)) {
        return;
      }
      state.markContextRead({ sessionId, readAt: nowIso({}) }).catch((error: unknown) => {
        void state.reportError({
          recovery: CHECK_STATE,
          title: "Couldn't mark the decisions as read",
          error,
          sessionId,
        });
      });
    },
    [sessionId],
  );
};
