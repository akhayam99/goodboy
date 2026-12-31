import { storedOwnTextOf } from '@goodboy/core/auto';
import { plainWordsOf } from '@goodboy/core/auto/site-words';
import {
  listAutoDelegations,
  listAutoOutbox,
  listAutoTreesOfSession,
  type AutoDelegation,
  type Database,
} from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { isOperatorRow } from '../../reach/isOperatorRow';
import { attachedPathsOf } from './attachedPathsOf';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export type OwnMessage = Readonly<{
  id: string;
  saidAt: number;
  text: string;
  files: ReadonlyArray<string>;
}>;

export type SessionWork = Readonly<{
  messages: ReadonlyArray<OwnMessage>;
  delegations: ReadonlyArray<AutoDelegation>;
}>;

export const readSessionWork = async ({ db, sessionId }: Params): Promise<SessionWork> => {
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
  return {
    messages: perTree
      .flatMap(({ outbox }) => outbox)
      .filter((row) => isOperatorRow({ row }))
      .sort((left, right) => left.createdAt - right.createdAt)
      .map((row) => ({
        id: row.id,
        saidAt: row.createdAt,
        text: plainWordsOf({ text: storedOwnTextOf({ value: row.payload }) }),
        files: attachedPathsOf({ row }),
      })),
    delegations: perTree.flatMap(({ delegations }) => delegations),
  };
};
