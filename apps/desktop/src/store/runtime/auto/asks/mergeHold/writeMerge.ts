import type { ResultMergeAsk } from '@goodboy/core/auto';
import type { GuardedStatement } from '@goodboy/db';
import type { AgentVerbContext } from '../../verbContext';
import { bumpTreeStatement } from '../bumpTreeStatement';
import { isStatementsWritten } from '../isStatementsWritten';
import { pullRequestRecordStatement } from '../pullRequestRecordStatement';
import type { MergeHold } from './mergeHoldsOf';
import { AUTO_MERGE_ON, mergeMessageOf } from './mergeMessageOf';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly hold: Pick<MergeHold, 'delegation' | 'record' | 'merge'>;
  readonly next: ResultMergeAsk | null;
  readonly message?: string;
  readonly guards?: ReadonlyArray<GuardedStatement>;
  readonly isForced?: boolean;
};

export const writeMerge = ({
  ctx,
  hold,
  next,
  message = next === null ? AUTO_MERGE_ON : mergeMessageOf({ state: next.state }),
  guards = [],
  isForced = false,
}: Params): Promise<boolean> => {
  const { merge: _merge, ...record } = hold.record;
  return isStatementsWritten({
    ctx,
    statements: [
      ...guards,
      pullRequestRecordStatement({
        delegation: hold.delegation,
        record: { ...record, message, ...(next !== null && { merge: next }) },
        fromState: 'opened',
        ...(!isForced && { fromMerge: hold.merge }),
      }),
      bumpTreeStatement({ delegation: hold.delegation, nowMs: ctx.now() }),
    ],
  });
};
