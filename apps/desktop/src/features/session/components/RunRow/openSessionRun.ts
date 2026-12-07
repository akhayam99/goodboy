import type { SessionId } from '@goodboy/types';
import { agentPlace, useAppStore } from '../../../../store';
import { openAgentRevealEvent } from '../../../../shared/utils/openAgentReveal';
import type { SessionRun } from '../../sessionRunsOf';

type Params = {
  readonly sessionId: SessionId;
  readonly run: SessionRun;
};

export const openSessionRun = ({ sessionId, run }: Params): void => {
  const { navigate } = useAppStore.getState();
  switch (run.open.kind) {
    case 'auto':
      navigate({ to: agentPlace({ sessionId, agentId: run.open.agentId }) });
      return;
    case 'agent':
      navigate({ to: agentPlace({ sessionId, agentId: run.open.agentId }) });
      window.dispatchEvent(openAgentRevealEvent());
      return;
    default: {
      const unreachable: never = run.open;
      return unreachable;
    }
  }
};
