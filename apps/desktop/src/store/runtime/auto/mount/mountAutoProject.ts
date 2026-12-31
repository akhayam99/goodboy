import { materializationGate } from '../../../slices/project-mounts/materializationGate';
import { isFolderOnBranch } from './isFolderOnBranch';
import { mountOnBranchOf } from './mountOnBranchOf';
import { openProjectBranch } from './openProjectBranch';
import { sessionById } from '../../../slices/sessions/sessionIndex';
import type { GetFn } from '../../../slice-types';
import type { MountProjectOutcome, MountProjectParams } from '../ports';

type Params = {
  readonly get: GetFn;
  readonly params: MountProjectParams;
};

export const mountAutoProject = async ({ get, params }: Params): Promise<MountProjectOutcome> => {
  const { sessionId, name, branch, reason, mode } = params;
  const state = get();
  const session = sessionById(state.sessions, sessionId);
  if (session === undefined) {
    return { kind: 'unknown' };
  }
  const wanted = name.trim().toLowerCase();
  const matches = state.projects.filter(
    (project) =>
      project.workspaceId === session.workspaceId &&
      project.disconnectedAt === undefined &&
      project.name.toLowerCase() === wanted,
  );
  const project = matches[0];
  if (project === undefined) {
    return { kind: 'unknown' };
  }
  if (matches.length > 1) {
    return { kind: 'ambiguous' };
  }
  if (project.kind === 'folder') {
    return { kind: 'in-folder', name: project.name, path: project.rootPath };
  }
  const existing = mountOnBranchOf({
    mounts: state.sessionProjectMounts[sessionId] ?? [],
    projectId: project.id,
    branch,
  });
  if (
    existing.kind === 'match' &&
    (branch === null || (await isFolderOnBranch({ folder: existing.mount })))
  ) {
    return { kind: 'mounted', name: project.name, branch: existing.mount.branch };
  }
  if (mode === 'ask') {
    return { kind: 'ask', name: project.name };
  }
  if (mode === 'allowance') {
    const decision = materializationGate({
      get,
      sessionId,
      project,
      immediateProjectIds: new Set(),
    });
    if (decision.kind === 'deferred') {
      return { kind: 'ask', name: project.name };
    }
  }
  return openProjectBranch({ get, sessionId, project, branch, reason });
};
