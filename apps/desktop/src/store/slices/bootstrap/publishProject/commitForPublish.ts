import type { FirstCommitPlan, Project } from '@goodboy/types';
import { commitFolder, folderPublishPlan } from '../../../../shared/lib/folderGit';
import { isSamePlan } from './isSamePlan';
import type { PublishProgress } from './publishProgress';
import type { PublishProjectParams } from './publishTypes';
import { secretInHistoryLineOf } from './secretInHistoryLineOf';

type Params = Pick<PublishProjectParams, 'plan' | 'include' | 'leaveOut' | 'author'> & {
  readonly project: Project;
  readonly progress: PublishProgress;
  readonly throwIfLost: () => void;
};

export const commitForPublish = async ({
  project,
  progress,
  throwIfLost,
  plan,
  include,
  leaveOut,
  author,
}: Params): Promise<FirstCommitPlan | null> => {
  progress.step = 'read';
  const found = await folderPublishPlan({ path: project.rootPath });
  const secretLine = secretInHistoryLineOf({ names: found.secretsInHistory });
  if (secretLine !== null) {
    throw new Error(secretLine);
  }
  if (!isSamePlan({ shown: plan, found })) {
    return found;
  }
  progress.step = 'commit';
  throwIfLost();
  await commitFolder({
    path: project.rootPath,
    include,
    leaveOut,
    message: found.start === 'changes' ? `Update ${project.name}` : 'Initial commit',
    ...(author !== undefined && { author }),
  });
  return null;
};
