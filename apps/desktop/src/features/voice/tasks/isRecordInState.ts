import type { InboxRecord } from '../../inbox/types';
import type { TaskStateAsk } from './types';

type Params = {
  readonly record: InboxRecord;
  readonly state: TaskStateAsk;
};

export const isRecordInState = ({ record, state }: Params): boolean =>
  state === 'all' || (record.state === 'done') === (state === 'done');
