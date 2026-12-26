import type { RequestTargets } from '@goodboy/core/review-source';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { ProjectTarget } from './client';

export const gitlabProjectBranches = async ({
  projectId,
  ...project
}: ProjectTarget): Promise<RequestTargets> =>
  invokeCommand<RequestTargets>('gitlab_project_branches', {
    ...project,
    ...(projectId != null ? { projectId } : {}),
  });
