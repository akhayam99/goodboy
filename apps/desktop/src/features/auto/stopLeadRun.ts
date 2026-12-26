import type { AutoTreeId } from '@goodboy/types';
import { AUTO_STARTING_SENTENCE } from './autoStartingSentence';
import { LeadElsewhereError } from './leadElsewhereError';
import { currentTreeStopPort } from './treeStopPort';

type Params = {
  readonly treeId: AutoTreeId;
};

const STUCK_MESSAGE = 'Some agents are still running. Press Stop again to retry.';

export const stopLeadRun = async ({ treeId }: Params): Promise<void> => {
  const port = currentTreeStopPort();
  if (port === null) {
    throw new Error(AUTO_STARTING_SENTENCE);
  }
  const result = await port({ treeId });
  if (result === 'stuck') {
    throw new Error(STUCK_MESSAGE);
  }
  if (result === 'not_owner') {
    throw new LeadElsewhereError();
  }
};
