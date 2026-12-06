import type { AgentId, SessionId } from '@goodboy/types';
import type { ShowToastParams } from '../../shared/components/Toast/toastContext';
import { FOLLOW_LABEL, followDedupeKey } from '../../shared/lib/followToast';
import { agentPlace } from '../../store/slices/navigation/place';
import type { AppStore } from '../../store/store';
import type { RunPlanResult } from '../../store/slices/plans/types';

type Params = Readonly<{
  result: RunPlanResult;
  sessionId: SessionId;
  navigate: AppStore['navigate'];
}>;

type StartedParams = Readonly<{
  agentId: AgentId;
  sessionId: SessionId;
  navigate: AppStore['navigate'];
}>;

const STARTED_TITLE = 'Implementer started';
const STARTED_MESSAGE = 'An agent is running this plan. You can keep working.';

const startedToast = ({ agentId, sessionId, navigate }: StartedParams): ShowToastParams => {
  return {
    kind: 'info',
    title: STARTED_TITLE,
    message: STARTED_MESSAGE,
    dedupeKey: followDedupeKey({ startKey: agentId }),
    action: {
      label: FOLLOW_LABEL,
      onClick: () => navigate({ to: agentPlace({ sessionId, agentId }) }),
    },
  };
};

export const planRunToast = ({ result, sessionId, navigate }: Params): ShowToastParams | null => {
  switch (result.kind) {
    case 'started':
      return startedToast({ agentId: result.agentId, sessionId, navigate });
    case 'refused': {
      const { reason } = result;
      if (reason === null) {
        return null;
      }
      return { kind: 'warning', title: 'Plan not started', message: reason };
    }
    default: {
      const exhaustive: never = result;
      return exhaustive;
    }
  }
};
