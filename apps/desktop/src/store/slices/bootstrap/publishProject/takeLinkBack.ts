import type { LinkedRemote, Project } from '@goodboy/types';
import { projectUnlinkRemote } from '../../../../shared/lib/projectUnlinkRemote';
import type { GetFn } from '../../../slice-types';
import { CHECK_STATE } from '../../notifications/errorRecovery';

type Params = {
  readonly get: GetFn;
  readonly project: Project;
  readonly link: LinkedRemote;
};

export const takeLinkBack = async ({ get, project, link }: Params): Promise<void> => {
  await projectUnlinkRemote({
    path: project.rootPath,
    remoteUrl: link.remoteUrl,
    previousUrl: link.previousUrl,
  }).catch((error: unknown) =>
    get().reportError({
      recovery: CHECK_STATE,
      title: `The address of the repository stays in ${project.name}`,
      error,
      severity: 'warning',
      workspaceId: project.workspaceId,
    }),
  );
};
