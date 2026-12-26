import {
  pullRequestOfResult,
  type ResultMergeAsk,
  type ResultPullRequest,
} from '@goodboy/core/auto';
import {
  listAutoDelegations,
  type AutoDelegation,
  type AutoTree,
  type Database,
} from '@goodboy/db';
import { latestMergeOf } from '../latestMergeOf';

const CLOSED_PHASES: ReadonlySet<string> = new Set(['stopping', 'stopped', 'finished']);

export type MergeHold = Readonly<{
  delegation: AutoDelegation;
  record: ResultPullRequest;
  merge: ResultMergeAsk;
  mountId: string;
  number: number;
  sessionId: AutoTree['sessionId'];
  isLive: boolean;
}>;

type Params = {
  readonly db: Database;
  readonly trees: ReadonlyArray<AutoTree>;
};

export const mergeHoldsOf = async ({ db, trees }: Params): Promise<ReadonlyArray<MergeHold>> => {
  const holds: MergeHold[] = [];
  for (const tree of trees) {
    const delegations = await listAutoDelegations({ db, treeId: tree.id });
    for (const delegation of delegations) {
      const record = pullRequestOfResult({ result: delegation.result });
      if (record === null || record.number === null || record.merge === undefined) {
        continue;
      }
      const { mountId, number, merge } = record;
      if (latestMergeOf({ delegations, mountId, number })?.delegation.id !== delegation.id) {
        continue;
      }
      holds.push({
        delegation,
        record,
        merge,
        mountId,
        number,
        sessionId: tree.sessionId,
        isLive:
          tree.stopState === 'none' &&
          !CLOSED_PHASES.has(tree.phase) &&
          delegation.generation === tree.generation,
      });
    }
  }
  return holds;
};
