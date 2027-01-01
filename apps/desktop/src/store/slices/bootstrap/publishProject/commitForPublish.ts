import type { Project } from '@goodboy/types';
import { commitPublishList } from '../../../../shared/lib/folderPublish/commitPublishList';
import type { PublishPlan } from '../../../../shared/lib/folderPublish/publishPlan';
import { readPublishPlan } from '../../../../shared/lib/folderPublish/readPublishPlan';
import { CommandError } from '../../../../shared/lib/invokeCommand';
import type { PublishProgress } from './publishProgress';
import type { PublishProjectParams } from './publishTypes';
import { secretInHistoryLineOf } from './secretInHistoryLineOf';

type Params = Pick<PublishProjectParams, 'plan' | 'include' | 'leaveOut' | 'author' | 'commit'> & {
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
  commit,
}: Params): Promise<PublishPlan | null> => {
  const path = project.rootPath;
  progress.step = 'read';
  const found = await readPublishPlan({ path });
  const secretLine = secretInHistoryLineOf({ names: found.secretsInHistory });
  if (secretLine !== null) {
    throw new Error(secretLine);
  }
  if (commit !== undefined && found.settledCommit === commit) {
    progress.commit = commit;
    return null;
  }
  if (commit !== undefined || found.listId !== plan.listId) {
    return found;
  }
  progress.step = 'commit';
  throwIfLost();
  try {
    const made = await commitPublishList({
      path,
      listId: plan.listId,
      include,
      leaveOut,
      message: found.start === 'changes' ? `Update ${project.name}` : 'Initial commit',
      ...(author !== undefined && { author }),
    });
    progress.commit = made.commit;
    return null;
  } catch (error) {
    if (error instanceof CommandError && error.kind === 'list_changed') {
      return readPublishPlan({ path });
    }
    throw error;
  }
};
