import type { SessionId } from '@goodboy/types';
import { folderWriterOf } from '../../../features/branch/folderWriterOf';
import type { GetFn } from '../../slice-types';
import { FolderBusyError } from './folderBusyError';
import type { FolderTarget } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly mountId: FolderTarget['mountId'] | null;
  readonly worktreePath: string;
};

export const ensureFolderFree = ({ get, sessionId, mountId, worktreePath }: Params): void => {
  const state = get();
  const mountIds = (state.sessionProjectMounts[sessionId] ?? [])
    .filter((mount) => mount.worktreePath === worktreePath)
    .map((mount) => mount.mountId);
  for (const id of new Set([...(mountId === null ? [] : [mountId]), ...mountIds])) {
    const writer = folderWriterOf({ state, sessionId, mountId: id });
    if (writer !== null) {
      throw new FolderBusyError({ writer });
    }
  }
};
