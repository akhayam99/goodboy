import type { SessionId } from '@goodboy/types';
import type { PortActionTarget } from '../../actions/types';
import { portItemsOf } from '../../monitoring/portItemsOf';
import { stoppableItemsOf } from '../../monitoring/stoppableItemsOf';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const portGroupTargetOf = ({ state, sessionId }: Params): PortActionTarget => {
  const items = stoppableItemsOf({
    items: portItemsOf({ state }).filter((item) => item.mount?.sessionId === sessionId),
  });
  return {
    kind: 'port',
    facts: {
      port: null,
      layer: 'goodboy',
      description: '',
      sessionId,
      group: {
        key: sessionId,
        title: '',
        members: items.map((item) => ({
          pid: item.pid,
          spawnId: item.spawnId,
          name: item.name,
        })),
      },
    },
  };
};
