import { brandId, type SessionId } from '@goodboy/types';
import type { PortActionTarget } from '../actions/types';
import type { SessionGroup } from './monitorItem';
import { stoppableItemsOf } from './stoppableItemsOf';

type Params = {
  readonly group: SessionGroup;
};

export const groupTargetOf = ({ group }: Params): PortActionTarget => ({
  kind: 'port',
  facts: {
    port: null,
    layer: 'goodboy',
    description: '',
    folder: group.mount.worktreePath,
    sessionId: brandId<SessionId>({ value: group.sessionId }),
    group: {
      key: group.key,
      title: group.title,
      members: stoppableItemsOf({ items: group.items }).map((item) => ({
        pid: item.pid,
        spawnId: item.spawnId,
        name: item.name,
      })),
    },
  },
});
