import { recordSessionId } from '../../inbox/recordSessionId';
import type { InboxRecord } from '../../inbox/types';
import type { AnswerTarget } from '../answer';

type Params = {
  readonly record: InboxRecord;
};

export const trackerItemTargetOf = ({ record }: Params): AnswerTarget => {
  const sessionId = recordSessionId({ record });
  if (sessionId === null) {
    return { kind: 'place', place: 'inbox' };
  }
  return record.kind === 'issue'
    ? { kind: 'session', sessionId }
    : { kind: 'pullRequest', sessionId };
};
