import type { HandleTable } from '@goodboy/core/voice';
import type { ResolvedValue } from '../../commands/resolvedArgs';
import { mailAnswerRecordOf } from '../../mail/work/mailAnswerRecordOf';
import type { LookNeed, LookOffer } from '../work/threadLookTypes';
import { threadNeedsOf } from '../work/threadNeedsOf';
import { bugAccountFrom } from './bugAccountFrom';
import type { BugAccount } from './bugLookTypes';

type Params = {
  readonly answer: string;
  readonly offer: LookOffer;
  readonly handles: HandleTable<ResolvedValue>;
  readonly done: ReadonlySet<string>;
  readonly isLast: boolean;
};

type OpenNeed = Exclude<LookNeed, { readonly from: 'code' }>;

type BugSaid = {
  readonly account: BugAccount | null;
  readonly needs: ReadonlyArray<OpenNeed>;
};

export const bugSaidOf = ({ answer, offer, handles, done, isLast }: Params): BugSaid | null => {
  const record = mailAnswerRecordOf({ answer });
  if (record === null) {
    return null;
  }
  const account = bugAccountFrom({ told: record['account'] });
  const asked = record['needs'];
  const isAsking = Array.isArray(asked) && asked.length > 0;
  if (account === null && (isLast || !isAsking)) {
    return null;
  }
  const needs = threadNeedsOf({ asked, offer, handles }).flatMap((need) =>
    need.from === 'code' || done.has(JSON.stringify(need)) ? [] : [need],
  );
  return { account, needs: isLast ? [] : needs };
};
