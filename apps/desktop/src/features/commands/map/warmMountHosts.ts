import { sessionMountViews } from '../../../store/slices/project-mounts/mountRowModel';
import { REMOTE_HOST_KINDS } from '../../worktree/remoteHostKinds';
import { resolveRemoteHostKind } from '../../worktree/resolveRemoteHostKind';
import type { PrepareParams } from '../voiceCommand';
import { gitlabHostsOf } from './gitlabHostsOf';

export const warmMountHosts = async ({ env }: PrepareParams): Promise<void> => {
  const state = env.getState();
  const workspaceId = state.currentWorkspaceId;
  const gitlabHosts = gitlabHostsOf({ state, workspaceId });
  const roots = new Set(
    state.sessions
      .filter((session) => session.workspaceId === workspaceId && session.deletedAt == null)
      .flatMap((session) => sessionMountViews({ state, sessionId: session.id }))
      .map((view) => view.repoRoot)
      .filter((root) => root !== '' && !REMOTE_HOST_KINDS.has(root)),
  );
  await Promise.allSettled(
    [...roots].map((rootPath) => resolveRemoteHostKind({ rootPath, gitlabHosts })),
  );
};
