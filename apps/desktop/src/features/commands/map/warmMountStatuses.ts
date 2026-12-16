import { ensure } from '../../../store/runtime/worktreeStatuses/cache';
import { sessionMountViews } from '../../../store/slices/project-mounts/mountRowModel';
import type { PrepareParams } from '../voiceCommand';
import { mountStatusKeyOf } from './mountStatusKeyOf';

const MAX_AGE_MS = 10_000;

export const warmMountStatuses = async ({ env }: PrepareParams): Promise<void> => {
  const state = env.getState();
  const workspaceId = state.currentWorkspaceId;
  const keys = state.sessions
    .filter((session) => session.workspaceId === workspaceId && session.deletedAt == null)
    .flatMap((session) => sessionMountViews({ state, sessionId: session.id }))
    .flatMap((view) => {
      const statusKey = mountStatusKeyOf({ state, view });
      return statusKey === null ? [] : [statusKey];
    });
  await Promise.all(
    keys.map(({ key, worktreePath, baseBranch }) =>
      ensure({
        key,
        worktreePath,
        ...(baseBranch === null ? {} : { baseBranch }),
        maxAgeMs: MAX_AGE_MS,
      }),
    ),
  );
};
