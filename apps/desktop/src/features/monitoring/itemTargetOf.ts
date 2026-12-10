import { brandId, type SessionId } from '@goodboy/types';
import type { PortActionTarget } from '../actions/types';
import type { MonitorItem } from './monitorItem';
import { portLabel } from './portLabel';

type Params = {
  readonly item: MonitorItem;
};

export const itemTargetOf = ({ item }: Params): PortActionTarget => {
  const row = item.ports[0];
  return {
    kind: 'port',
    facts: {
      port: row?.port ?? null,
      layer: item.mount === null ? 'listening' : 'goodboy',
      description: row === undefined ? '' : portLabel({ row }),
      holder: {
        pid: item.pid,
        name: item.name,
        spawnId: item.spawnId,
        owner: item.started === null ? null : `${item.started.kindWord} · ${item.started.where}`,
      },
      folder: item.mount?.worktreePath ?? item.process?.cwd ?? null,
      sessionId: item.mount === null ? null : brandId<SessionId>({ value: item.mount.sessionId }),
    },
  };
};
