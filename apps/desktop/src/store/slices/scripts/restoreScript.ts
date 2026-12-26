import type { ProjectScript, WorkspaceId } from '@goodboy/types';
import { upsertProjectScript } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import type { GetFn } from './types';

type Deps = {
  readonly get: GetFn;
};

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly script: ProjectScript;
};

export const restoreScript = ({ get }: Deps) => {
  return async ({ workspaceId, script }: Params): Promise<void> => {
    await upsertProjectScript({ db: tauriDatabase, script });
    await get().loadScripts(workspaceId);
  };
};
