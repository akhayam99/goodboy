import type { AutoLevel } from '@goodboy/core/auto';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { writeAutoLevel } from '../../runtime/auto/level/writeAutoLevel';
import { createSerialQueue } from '../../runtime/state-writes/serialQueue';
import { announceWorkspaceChange } from './announceWorkspaceChange';
import { endBrowserCover } from './endBrowserCover';
import { loadWorkspaceValue } from './loadWorkspaceValue';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId | null;
  readonly level: AutoLevel;
};

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

const writes = createSerialQueue();

export const changeAutoLevel = ({ set, get }: Deps) => {
  const load = loadWorkspaceValue({ set });
  return ({ workspaceId, sessionId, level }: Params): Promise<void> =>
    writes.run({
      key: workspaceId,
      task: async () => {
        const raw = sessionId === null ? await load({ workspaceId, key: 'auto.level' }) : null;
        const endCover = (): Promise<void> =>
          endBrowserCover({ level, sessionId, workspaceId, sessions: get().sessions, raw });
        await endCover();
        const target = sessionId === null ? { workspaceId } : { sessionId };
        await writeAutoLevel({ db: tauriDatabase, target, level });
        await load({ workspaceId, key: 'auto.level' });
        announceWorkspaceChange({ get, workspaceId, key: 'auto.level' });
        await endCover();
      },
    });
};
