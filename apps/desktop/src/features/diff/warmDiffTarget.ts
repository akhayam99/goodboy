import type { GitlabIntegrationBinding, SessionId } from '@goodboy/types';
import { ensure, worktreeStatusKey } from '../../store/runtime/worktreeStatuses/cache';
import { selectDisplayedMount } from '../../store/slices/project-mounts/selectors';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../store/store';
import { resolveRemoteHostKind } from '../worktree/resolveRemoteHostKind';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

const FRESH_MS = 5_000;

export const warmDiffTarget = async ({ state, sessionId }: Params): Promise<void> => {
  const mount = selectDisplayedMount({ state, sessionId });
  if (mount === null) {
    return;
  }
  const workspaceId = sessionById(state.sessions, sessionId)?.workspaceId ?? null;
  const gitlabHosts = (workspaceId === null ? [] : (state.workspaceIntegrations[workspaceId] ?? []))
    .filter((binding): binding is GitlabIntegrationBinding => binding.provider === 'gitlab')
    .map((binding) => binding.config.host);
  const baseBranch = mount.baseBranch ?? undefined;
  await Promise.allSettled([
    ensure({
      key: worktreeStatusKey({ worktreePath: mount.worktreePath, baseBranch }),
      worktreePath: mount.worktreePath,
      baseBranch,
      maxAgeMs: FRESH_MS,
    }),
    resolveRemoteHostKind({ rootPath: mount.repoRoot, gitlabHosts }),
  ]);
};
