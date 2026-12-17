import {
  autoRefusalUserReason,
  autoRefusedBlockText,
  isAutoNoteCode,
  isRefusalPayload,
  refusalStreakOf,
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
  row.payload.isPartial !== true &&
  row.payload.isAcknowledged !== true;

export const refusalGateOf = async ({
  ctx,
  tree,
  rows,
}: RefusalGateParams): Promise<string | null> => {
  if (!rows.some((row) => isRefusalToCount({ row }))) {
    return null;
  }
  const streak = refusalStreakOf({
    rows: await listAutoOutbox({ db: ctx.db, treeId: tree.id }),
    generation: tree.generation,
  });
  if (!streak.isBroken) {
    return null;
  }
  const counted = streak.refusals;
  const reasons = counted.map((payload) => autoRefusalUserReason({ code: payload.code }));
  return autoRefusedBlockText({ reason: [...new Set(reasons)].join('; ') });
};
