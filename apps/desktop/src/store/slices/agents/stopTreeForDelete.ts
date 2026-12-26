import type { AutoTree } from '@goodboy/db';
import { currentTreeStopPort } from '../../../features/auto/treeStopPort';
import { AUTO_STARTING_SENTENCE } from '../../../features/auto/autoStartingSentence';

type Params = {
  readonly tree: AutoTree;
  readonly subject: 'agent' | 'session';
};

export const stopTreeForDelete = async ({ tree, subject }: Params): Promise<void> => {
  if (tree.phase === 'finished' || tree.phase === 'stopped') {
    return;
  }
  const port = currentTreeStopPort();
  if (port === null) {
    throw new Error(AUTO_STARTING_SENTENCE);
  }
  const result = await port({ treeId: tree.id });
  if (result === 'stuck') {
    throw new Error(
      `Some agents of this Auto tree are still running. Delete this ${subject} again to retry.`,
    );
  }
  if (result === 'not_owner') {
    throw new Error(`Another window runs this conversation. Delete this ${subject} there.`);
  }
};
