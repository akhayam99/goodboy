import { formatError } from '@goodboy/ui';
import type { GetFn, SetFn } from '../../../slice-types';
import { READ_FAILED } from '../../notifications/errorRecovery';
import { projectById } from '../../projects/projectIndex';
import { withFolderLease } from '../../turn/folderLease/withFolderLease';
import { publishHeldFolder } from './publishHeldFolder';
import type { PublishFailure, PublishProjectParams, PublishResult } from './publishTypes';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type NothingDoneParams = {
  readonly message: string;
};

const nothingDone = ({ message }: NothingDoneParams): PublishFailure => ({
  kind: 'failed',
  step: 'read',
  message,
  remoteUrl: null,
});

export const publishProject = ({ set, get }: Deps) => {
  return async ({ projectId, ...request }: PublishProjectParams): Promise<PublishResult> => {
    const project = projectById(get().projects, projectId);
    if (project === undefined) {
      return nothingDone({ message: 'This folder is no longer in a workspace' });
    }
    try {
      const outcome = await withFolderLease({
        get,
        projectId,
        holder: `publish:${projectId}`,
        run: ({ throwIfLost }) =>
          publishHeldFolder({ ...request, projectId, set, get, project, throwIfLost }),
      });
      if (outcome.kind === 'busy') {
        return nothingDone({
          message: `${outcome.writer ?? 'A session'} is writing in ${project.name}. Publish it once that turn ends.`,
        });
      }
      if (outcome.value.kind === 'published') {
        await Promise.all([
          get().loadProjectGitStatus({ projectId }),
          get().probeFolderGit({ projectId }),
        ]).catch((error: unknown) =>
          get().reportError({
            recovery: READ_FAILED,
            title: `Couldn't read git in ${project.name}`,
            error,
            severity: 'warning',
            workspaceId: project.workspaceId,
          }),
        );
      }
      return outcome.value;
    } catch (error) {
      return nothingDone({ message: formatError(error) });
    }
  };
};
