import { formatError } from '@goodboy/ui';
import type { Project, SessionId } from '@goodboy/types';
import type { GetFn } from '../../../slice-types';
import type { MountProjectOutcome } from '../ports';
import { forkAutoBranch } from './forkAutoBranch';
import { isFolderOnBranch } from './isFolderOnBranch';
import { mountErrorCodeOf } from './mountErrorCodeOf';
import { mountOnBranchOf, type MountOnBranch } from './mountOnBranchOf';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly project: Project;
  readonly branch: string | null;
  readonly reason: string;
};

export type OpenProjectBranchOutcome = Extract<
  MountProjectOutcome,
  { kind: 'mounted' | 'held' | 'failed' }
>;

export const openProjectBranch = async ({
  get,
  sessionId,
  project,
  branch,
  reason,
}: Params): Promise<OpenProjectBranchOutcome> => {
  const { name } = project;
  const landed = (): MountOnBranch =>
    mountOnBranchOf({
      mounts: get().sessionProjectMounts[sessionId] ?? [],
      projectId: project.id,
      branch,
    });
  if (landed().kind === 'none') {
    try {
      await get().ensureProjectMounted({
        sessionId,
        projectId: project.id,
        reason,
        isReadyForAgent: true,
        ...(branch === null ? {} : { branch }),
      });
    } catch (error) {
      const detail = formatError(error);
      return branch !== null && mountErrorCodeOf({ error }) === 'branch-taken'
        ? { kind: 'held', name, branch, error: detail }
        : { kind: 'failed', name, error: detail };
    }
  }
  const found = landed();
  const isReady =
    found.kind === 'match' &&
    (branch === null || (await isFolderOnBranch({ folder: found.mount })));
  if (isReady) {
    return { kind: 'mounted', name, branch: found.mount.branch };
  }
  if (found.kind === 'none' || branch === null) {
    return { kind: 'mounted', name, branch: branch ?? '' };
  }
  const opened = await forkAutoBranch({
    get,
    params: { sessionId, projectId: project.id, branch, isNameExact: true },
  });
  switch (opened.kind) {
    case 'forked':
      return {
        kind: 'mounted',
        name,
        branch: opened.branch,
        ...(opened.isExisting && { isExisting: true }),
      };
    case 'held':
      return { kind: 'held', name, branch, error: opened.error };
    case 'failed':
      return { kind: 'failed', name, error: opened.error };
    default: {
      const unreachable: never = opened;
      return unreachable;
    }
  }
};
