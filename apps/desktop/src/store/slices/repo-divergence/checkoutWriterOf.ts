import { brandId, type Project, type SessionId } from '@goodboy/types';
import { folderWriterOf } from '../../../features/branch/folderWriterOf';
import type { AppState } from '../../types';
import type { FolderWriter } from '../folder-writes/folderWriter';

type Params = {
  readonly state: AppState;
  readonly project: Project;
};

export const checkoutWriterOf = ({ state, project }: Params): FolderWriter | null => {
  const report = state.repoDivergence[project.id];
  const branch = report?.checkoutBranch ?? null;
  if (branch !== null && branch !== report?.base) {
    return null;
  }
  for (const [id, mounts] of Object.entries(state.sessionProjectMounts)) {
    const sessionId = brandId<SessionId>({ value: id });
    for (const mount of mounts) {
      if (mount.worktreePath !== project.rootPath) {
        continue;
      }
      const writer = folderWriterOf({ state, sessionId, mountId: mount.mountId });
      if (writer !== null) {
        return writer;
      }
    }
  }
  return null;
};
