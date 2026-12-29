import type { ProjectId, SessionId } from '@goodboy/types';
import { listBranchNames } from '../../../../features/worktree/worktree';
import { projectById } from '../../../slices/projects/projectIndex';
import { resolveRequestedBranchName } from '../../../slices/project-mounts/resolveMountNaming';
import { sessionById } from '../../../slices/sessions/sessionIndex';
import type { GetFn } from '../../../slice-types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly projectId: ProjectId;
  readonly branch: string;
};

export const existingBranchOf = async ({
  get,
  sessionId,
  projectId,
  branch,
}: Params): Promise<string | null> => {
  const session = sessionById(get().sessions, sessionId);
  const project = projectById(get().projects, projectId);
  if (session === undefined || project === undefined) {
    return null;
  }
  const names = await listBranchNames({ repoPath: project.rootPath });
  if (names.includes(branch)) {
    return branch;
  }
  const prefixed = resolveRequestedBranchName({ get, session, project, requested: branch });
  return names.includes(prefixed) ? prefixed : null;
};
