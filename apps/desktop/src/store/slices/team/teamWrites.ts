import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { createSerialQueue } from '../../runtime/state-writes/serialQueue';

export const teamWrites = {
  queue: createSerialQueue(),
  presses: createLatestOnly(),
  settled: new Map<string, string>(),
  told: new Map<string, string>(),
  owed: new Map<string, string>(),
  prunedKey: 'pruned',
};
