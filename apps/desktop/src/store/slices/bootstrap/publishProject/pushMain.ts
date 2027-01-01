import type { Project } from '@goodboy/types';
import { pushAgreedCommit } from '../../../../shared/lib/folderPublish/pushAgreedCommit';
import type { PublishProgress } from './publishProgress';

type Params = {
  readonly project: Project;
  readonly progress: PublishProgress;
};

const HAS_FILES = 'This repository already has files. Pick an empty one.';

export const pushMain = async ({ project, progress }: Params): Promise<'up' | 'changed'> => {
  progress.step = 'push';
  const outcome = await pushAgreedCommit({
    projectPath: project.rootPath,
    commit: progress.commit ?? '',
    lookedAt: progress.lookedAt,
    workspaceId: project.workspaceId,
    projectId: project.id,
  });
  switch (outcome.kind) {
    case 'published':
      progress.isUp = true;
      return 'up';
    case 'changed':
      return 'changed';
    case 'remote-has-main':
      progress.step = 'check';
      progress.remoteUrl = null;
      throw new Error(HAS_FILES);
    case 'no-remote':
      progress.step = 'link';
      throw new Error('The address was not saved as a remote.');
    case 'nothing-to-publish':
      throw new Error('There is nothing to publish yet.');
    case 'failed':
      progress.step = outcome.step;
      progress.isUp = outcome.step === 'head';
      throw new Error(outcome.message);
    default: {
      const unreachable: never = outcome;
      return unreachable;
    }
  }
};
