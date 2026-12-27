import type { WorkspaceId } from '@goodboy/types';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { createSerialQueue } from '../../runtime/state-writes/serialQueue';
import type { MailFilling } from './types';

export const mailWrites = {
  loads: createLatestOnly(),
  queue: createSerialQueue(),
  fillings: new Map<WorkspaceId, MailFilling>(),
  accountsKey: 'accounts',
  marksKey: 'marks',
  hidesKey: 'hides',
};
