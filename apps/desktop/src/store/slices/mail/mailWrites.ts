import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { createSerialQueue } from '../../runtime/state-writes/serialQueue';

export const mailWrites = {
  loads: createLatestOnly(),
  queue: createSerialQueue(),
  accountsKey: 'accounts',
  marksKey: 'marks',
  hidesKey: 'hides',
};
