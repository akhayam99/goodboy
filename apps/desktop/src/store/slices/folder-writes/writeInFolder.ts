import type { SessionId } from '@goodboy/types';
import type { PersonWrite } from '../../../features/worktree/personWrite';
import type { GetFn } from '../../slice-types';
import { ensureFolderFree } from './ensureFolderFree';
import { FolderBusyError } from './folderBusyError';
import type { FolderTarget } from './types';
import { writerOfHolder } from './writerOfHolder';

type Params<T> = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly mountId: FolderTarget['mountId'] | null;
  readonly worktreePath: string;
  readonly write: () => Promise<PersonWrite<T>>;
};

export const writeInFolder = async <T>({ get, write, ...folder }: Params<T>): Promise<T> => {
  ensureFolderFree({ get, ...folder });
  const written = await write();
  if (written.kind === 'busy') {
    throw new FolderBusyError({
      writer: writerOfHolder({ state: get(), holder: written.holder }),
    });
  }
  return written.outcome;
};
