import { createLatestOnly } from '../../runtime/state-writes/latestOnly';

export const taskFindReads = {
  finds: createLatestOnly(),
  reads: createLatestOnly(),
};
