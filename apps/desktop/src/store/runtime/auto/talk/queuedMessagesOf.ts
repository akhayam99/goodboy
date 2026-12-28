import type { AutoDelegation } from '@goodboy/db';
import { isRecord, textOf } from '@goodboy/types/helpers';

export type QueuedMessage = Readonly<{
  runId: string;
  text: string;
}>;

type Params = {
  readonly delegation: Pick<AutoDelegation, 'request'>;
};

export const queuedMessagesOf = ({ delegation }: Params): ReadonlyArray<QueuedMessage> => {
  const stored = delegation.request['messages'];
  if (!Array.isArray(stored)) {
    return [];
  }
  return stored.flatMap((entry: unknown) => {
    const runId = isRecord(entry) ? textOf({ value: entry['runId'] }) : null;
    const text = isRecord(entry) ? textOf({ value: entry['text'] }) : null;
    return runId === null || text === null ? [] : [{ runId, text }];
  });
};
