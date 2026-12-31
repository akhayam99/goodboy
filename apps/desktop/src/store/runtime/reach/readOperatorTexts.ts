import { pullRequestOfResult, storedOwnTextOf } from '@goodboy/core/auto';
import {
  listAutoDelegations,
  listAutoOutbox,
  listAutoTreesOfSession,
  type Database,
} from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { isOperatorRow } from './isOperatorRow';

export const OPERATOR_TEXT_WINDOW = 5;

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export const readOperatorTexts = async ({
  db,
  sessionId,
}: Params): Promise<ReadonlyArray<string>> => {
  const trees = await listAutoTreesOfSession({ db, sessionId });
  const perTree = await Promise.all(
    trees.map(async ({ id }) => ({
      outbox: await listAutoOutbox({
        db,
        treeId: id,
        states: ['pending', 'claimed', 'accepted'],
        kinds: ['user'],
      }),
      delegations: await listAutoDelegations({ db, treeId: id }),
    })),
  );
  const openedAt = perTree
    .flatMap(({ delegations }) => delegations)
    .filter((delegation) => pullRequestOfResult({ result: delegation.result })?.state === 'opened')
    .reduce(
      (latest, delegation) => Math.max(latest, delegation.settledAt ?? delegation.createdAt),
      0,
    );
  return perTree
    .flatMap(({ outbox }) => outbox)
    .filter((row) => isOperatorRow({ row }) && row.createdAt > openedAt)
    .sort((left, right) => left.createdAt - right.createdAt)
    .map((row) => storedOwnTextOf({ value: row.payload }))
    .filter((text) => text !== '')
    .slice(-OPERATOR_TEXT_WINDOW);
};
