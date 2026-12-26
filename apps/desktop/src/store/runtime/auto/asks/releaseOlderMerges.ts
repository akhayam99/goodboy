import { pullRequestOfResult } from '@goodboy/core/auto';
import {
  listAutoDelegations,
  listAutoTreesOfSession,
  type AutoDelegation,
  type AutoTree,
} from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type { TurnOffAutoMergeOutcome } from '../ports';
import type { AgentVerbContext } from '../verbContext';
import { bumpTreeStatement } from './bumpTreeStatement';
import { isStatementsWritten } from './isStatementsWritten';
import { latestMergeOf, type LatestMerge } from './latestMergeOf';
import { pullRequestRecordStatement } from './pullRequestRecordStatement';
import { MERGE_ASKED, MERGE_WAS_OFF } from './runMergeResultOf';

const CLOSED_PHASES: ReadonlySet<string> = new Set(['stopping', 'stopped', 'finished']);

type Params = {
  readonly ctx: AgentVerbContext;
  readonly sessionId: SessionId;
  readonly mountId: string;
  readonly sha: string;
};

type OlderMerge = Readonly<{ tree: AutoTree; number: number; latest: LatestMerge }>;

type LiveParams = {
  readonly tree: AutoTree;
  readonly delegation: AutoDelegation;
};

const canStillAsk = ({ tree, delegation }: LiveParams): boolean =>
  tree.stopState === 'none' &&
  !CLOSED_PHASES.has(tree.phase) &&
  delegation.generation === tree.generation;

type HeldParams = {
  readonly tree: AutoTree;
  readonly latest: LatestMerge;
};

const isHeldByAPush = ({ tree, latest }: HeldParams): boolean =>
  latest.merge.state === 'on' ||
  (latest.merge.state === 'asked' && canStillAsk({ tree, delegation: latest.delegation }));

const olderMergesOf = async ({
  ctx,
  sessionId,
  mountId,
  sha,
}: Params): Promise<ReadonlyArray<OlderMerge>> => {
  const trees = await listAutoTreesOfSession({ db: ctx.db, sessionId });
  const perTree = await Promise.all(
    trees.map(async (tree): Promise<ReadonlyArray<OlderMerge>> => {
      const delegations = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
      const numbers = new Set(
        delegations.flatMap((delegation) => {
          const record = pullRequestOfResult({ result: delegation.result });
          return record?.mountId === mountId && record.number !== null ? [record.number] : [];
        }),
      );
      return [...numbers].flatMap((number): ReadonlyArray<OlderMerge> => {
        const latest = latestMergeOf({ delegations, mountId, number });
        return latest !== null && isHeldByAPush({ tree, latest }) && latest.merge.sha !== sha
          ? [{ tree, number, latest }]
          : [];
      });
    }),
  );
  return perTree.flat();
};

type SaveParams = {
  readonly ctx: AgentVerbContext;
  readonly older: OlderMerge;
  readonly sha: string;
  readonly outcome: TurnOffAutoMergeOutcome;
};

const saveReleased = async ({ ctx, older, sha, outcome }: SaveParams): Promise<void> => {
  const { tree, latest } = older;
  const { delegation, merge } = latest;
  const record = pullRequestOfResult({ result: delegation.result });
  if (record === null) {
    return;
  }
  const isAskedAgain = outcome === 'cancelled' && canStillAsk({ tree, delegation });
  await isStatementsWritten({
    ctx,
    statements: [
      pullRequestRecordStatement({
        delegation,
        record: {
          ...record,
          message: isAskedAgain ? MERGE_ASKED : MERGE_WAS_OFF,
          merge: isAskedAgain ? { ...merge, state: 'asked', sha } : { ...merge, state: 'off' },
        },
        fromState: 'opened',
        fromMerge: merge.state,
      }),
      bumpTreeStatement({ delegation, nowMs: ctx.now() }),
    ],
  });
};

type FailureParams = {
  readonly error: unknown;
};

const notPushedLineOf = ({ error }: FailureParams): string =>
  `Nothing was pushed: you said yes to merge an older commit, and that auto-merge could not be turned off. ${formatError(error)}`;

export const releaseOlderMerges = async ({
  ctx,
  sessionId,
  mountId,
  sha,
}: Params): Promise<string | null> => {
  try {
    for (const older of await olderMergesOf({ ctx, sessionId, mountId, sha })) {
      const outcome =
        older.latest.merge.state === 'asked'
          ? 'cancelled'
          : await ctx.ports.turnOffAutoMerge({ sessionId, mountId, number: older.number });
      await saveReleased({ ctx, older, sha, outcome });
    }
    return null;
  } catch (error) {
    return notPushedLineOf({ error });
  }
};
