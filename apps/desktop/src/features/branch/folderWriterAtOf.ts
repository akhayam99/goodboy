import type { MountId, SessionId } from '@goodboy/types';
import type { FolderWriter } from '../../store/slices/folder-writes/folderWriter';
import { folderWriterOf, type WriterState } from './folderWriterOf';

type Params = {
  readonly state: WriterState;
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly worktreePath: string;
};

export const folderWriterAtOf = ({
  state,
  sessionId,
  mountId,
  worktreePath,
}: Params): FolderWriter | null => {
  const mountIds = (state.sessionProjectMounts[sessionId] ?? [])
    .filter((mount) => mount.worktreePath === worktreePath)
    .map((mount) => mount.mountId);
  for (const id of new Set([...(mountId === null ? [] : [mountId]), ...mountIds])) {
    const writer = folderWriterOf({ state, sessionId, mountId: id });
    if (writer !== null) {
      return writer;
    }
  }
  return null;
};
