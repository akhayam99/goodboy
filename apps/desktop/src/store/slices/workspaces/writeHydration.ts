import type { SessionId } from '@goodboy/types';
import type { MountRecords, SessionMountHydration } from './sessionMountHydration';

type Params = {
  readonly records: MountRecords;
  readonly sessionId: SessionId;
  readonly hydration: SessionMountHydration;
};

export const writeHydration = ({ records, sessionId, hydration }: Params): void => {
  records.sessionWorktreeRecords[sessionId] = hydration.rows;
  records.sessionProjectMounts[sessionId] = hydration.mounts;
  delete records.sessionWorktrees[sessionId];
  delete records.sessionActiveMount[sessionId];
  delete records.sessionActiveProject[sessionId];
  delete records.sessionBranches[sessionId];
  if (hydration.rows.length > 0) {
    records.sessionWorktrees[sessionId] = hydration.rows.map((row) => row.worktreePath);
  }
  if (hydration.activeMount !== undefined) {
    records.sessionActiveMount[sessionId] = hydration.activeMount;
  }
  if (hydration.activeProject !== undefined) {
    records.sessionActiveProject[sessionId] = hydration.activeProject;
  }
  if (hydration.branch !== undefined) {
    records.sessionBranches[sessionId] = hydration.branch;
  }
};
