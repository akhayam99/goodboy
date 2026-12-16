import { OPEN_RECORD_TARGETS } from './openRecordTargetMap';
import type { RecordActionTarget } from './types';

type Params = {
  readonly key: string;
  readonly read: () => RecordActionTarget;
};

export const registerOpenRecord = ({ key, read }: Params): (() => void) => {
  OPEN_RECORD_TARGETS.set(key, read);
  return () => {
    if (OPEN_RECORD_TARGETS.get(key) === read) {
      OPEN_RECORD_TARGETS.delete(key);
    }
  };
};
