import type { SessionId } from '@goodboy/types';
import { folderWriterAtOf } from '../../../features/branch/folderWriterAtOf';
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
  const writer = folderWriterAtOf({ state: get(), sessionId, mountId, worktreePath });
  if (writer !== null) {
    throw new FolderBusyError({ writer });
  }
};
