import type { SessionId } from '@goodboy/types';
import { agentPlace, sessionPlace, useAppStore } from '../../../../store';
import { openAskedTab } from '../../../browser/openAskedTab';
import type { WaitItem } from './waitRowsOf';

type Params = {
  readonly sessionId: SessionId;
  readonly item: WaitItem;
};

export const openWait = ({ sessionId, item }: Params): void => {
  const { navigate } = useAppStore.getState();
  switch (item.kind) {
    case 'permission':
      navigate({ to: agentPlace({ sessionId, agentId: item.permission.agentId }) });
      return;
    case 'lead':
      navigate({ to: agentPlace({ sessionId, agentId: item.wait.rootAgentId }) });
      return;
    case 'browser':
      openAskedTab({ sessionId });
      return;
    case 'move':
    case 'unsent':
      navigate({ to: sessionPlace({ sessionId }) });
      return;
    default: {
      const exhaustive: never = item;
      return exhaustive;
    }
  }
};
