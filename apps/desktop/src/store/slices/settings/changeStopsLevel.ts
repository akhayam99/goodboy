import type { AutoLevel } from '@goodboy/core/auto';
import type { WorkspaceId } from '@goodboy/types';
import type { GetFn } from './types';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly level: AutoLevel;
};

type Deps = {
  readonly get: GetFn;
};

export const changeStopsLevel =
  ({ get }: Deps) =>
  ({ workspaceId, level }: Params): Promise<void> =>
    get().changeAutoLevel({ workspaceId, sessionId: null, level });
