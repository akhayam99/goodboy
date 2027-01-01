import { listSessionEvents, listSessionMounts } from '@goodboy/db';
import type { ProjectId, SessionEventKind, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';

type Params = Readonly<{
  sessionId: SessionId;
  projectId: ProjectId;
}>;

const MOUNT_EVENT_KINDS: ReadonlyArray<SessionEventKind> = [
  'project_materialized',
  'worktree_created',
  'project_detached',
];

export const hasHadMountOf = async ({ sessionId, projectId }: Params): Promise<boolean> => {
  const mounts = await listSessionMounts({ db: tauriDatabase, sessionId });
  if (mounts.some((mount) => mount.projectId === projectId)) {
    return true;
  }
  const events = await listSessionEvents({ db: tauriDatabase, sessionId });
  return events.some(
    ({ kind, payload }) => MOUNT_EVENT_KINDS.includes(kind) && payload?.projectId === projectId,
  );
};
