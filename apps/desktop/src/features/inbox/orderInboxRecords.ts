import { compareIsoDesc } from '../../shared/utils/compareIsoDesc';
import { TASK_STEP_RANK, taskStepOf } from './taskStepOf';
import type { InboxRecord } from './types';

type Params = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly isByStep?: boolean;
};

type RankParams = {
  readonly record: InboxRecord;
};

const stepRankOf = ({ record }: RankParams): number => TASK_STEP_RANK[taskStepOf({ record })];

export const orderInboxRecords = ({
  records,
  isByStep = false,
}: Params): ReadonlyArray<InboxRecord> =>
  [...records].sort((left, right) => {
    const byStep = isByStep ? stepRankOf({ record: left }) - stepRankOf({ record: right }) : 0;
    if (byStep !== 0) {
      return byStep;
    }
    const byTime = compareIsoDesc({ left: left.updatedAt, right: right.updatedAt });
    return byTime === 0 ? left.key.localeCompare(right.key) : byTime;
  });
