import { listAutoOutbox, type AutoDelegation, type Database, type Statement } from '@goodboy/db';
import { delegationIdsOfRow } from '../returns/delegationIdsOfRow';

type Params = {
  readonly db: Database;
  readonly delegation: Pick<AutoDelegation, 'id' | 'treeId'>;
};

export const dropHeldRowsStatements = async ({
  db,
  delegation,
}: Params): Promise<ReadonlyArray<Statement>> => {
  const pending = await listAutoOutbox({
    db,
    treeId: delegation.treeId,
    kinds: ['results'],
    states: ['pending'],
  });
  return pending
    .filter((row) => {
      const ids = delegationIdsOfRow({ row });
      return ids.length > 0 && ids.every((id) => id === delegation.id);
    })
    .map((row) => ({
      sql: `UPDATE auto_outbox SET state = 'dropped', dropped_reason = 'ask_answered'
        WHERE id = ? AND state = 'pending'`,
      params: [row.id],
    }));
};
