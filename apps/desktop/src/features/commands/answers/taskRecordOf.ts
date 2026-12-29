import type { AppStore } from '../../../store/store';
import { indexedRecordOf } from '../../inbox/indexedRecordOf';
import type { InboxRecord } from '../../inbox/types';
import { trackerItemsOf } from './trackerItemsOf';

type Params = {
  readonly state: AppStore;
  readonly id: string;
};

export const taskRecordOf = ({ state, id }: Params): InboxRecord | null =>
  trackerItemsOf({ state }).find(({ record }) => record.key === id)?.record ??
  indexedRecordOf({ state, recordKey: id })?.record ??
  null;
