import {
  AUTO_TREE_LIMITS,
  autoRefusalUserReason,
  autoRefusedBlockText,
  isAutoNoteCode,
  isRefusalPayload,
  storedUserOriginOf,
} from '@goodboy/core/auto';
import { listAutoOutbox, type AutoOutboxRow, type AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';

export type RefusalGateParams = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  rows: ReadonlyArray<AutoOutboxRow>;
}>;

type CountedParams = {
  readonly row: AutoOutboxRow;
};

const isRefusalToCount = ({ row }: CountedParams): boolean =>
  row.kind === 'refusal' &&
  isRefusalPayload(row.payload) &&
  !isAutoNoteCode({ code: row.payload.code }) &&
  row.payload.isAcknowledged !== true;

export const refusalGateOf = async ({
  ctx,
  tree,
  rows,
}: RefusalGateParams): Promise<string | null> => {
  if (!rows.some((row) => isRefusalToCount({ row }))) {
    return null;
  }
  const all = (await listAutoOutbox({ db: ctx.db, treeId: tree.id })).filter(
    (row) => row.generation === tree.generation,
  );
  const latestUserAt = all
    .filter((row) => {
      const origin = storedUserOriginOf({ value: row.payload });
      return row.kind === 'user' && (origin === 'operator' || origin === null);
    })
    .reduce((latest, row) => Math.max(latest, row.createdAt), 0);
  const counted = all.filter((row) => row.createdAt >= latestUserAt && isRefusalToCount({ row }));
  if (counted.length < AUTO_TREE_LIMITS.refusalsPerUserMessage) {
    return null;
  }
  const reasons = counted.flatMap((row) =>
    isRefusalPayload(row.payload) ? [autoRefusalUserReason({ code: row.payload.code })] : [],
  );
  return autoRefusedBlockText({ reason: [...new Set(reasons)].join('; ') });
};
