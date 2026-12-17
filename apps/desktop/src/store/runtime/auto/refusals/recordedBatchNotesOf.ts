import { isRefusalPayload, type RefusalChild } from '@goodboy/core/auto';
import { getAutoOutboxByJoinKey, type AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from '../verbContext';
import { batchNoteKeysOf } from './batchNoteKeysOf';

export type RecordedBatchNotesParams = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  runId: string;
  requestId: string;
}>;

export type RecordedBatchNotes = Readonly<{
  notes: ReadonlyArray<string>;
  refusals: ReadonlyArray<RefusalChild>;
}>;

export const recordedBatchNotesOf = async ({
  ctx,
  tree,
  runId,
  requestId,
}: RecordedBatchNotesParams): Promise<RecordedBatchNotes> => {
  const keys = batchNoteKeysOf({ runId, requestId });
  const [noted, partial] = await Promise.all([
    getAutoOutboxByJoinKey({ db: ctx.db, treeId: tree.id, joinKey: keys.notes }),
    getAutoOutboxByJoinKey({ db: ctx.db, treeId: tree.id, joinKey: keys.partial }),
  ]);
  const notes =
    noted !== null && isRefusalPayload(noted.payload) ? noted.payload.text.split('\n') : [];
  const children =
    partial !== null && isRefusalPayload(partial.payload) ? (partial.payload.children ?? []) : [];
  return {
    notes,
    refusals: children.map((entry) => ({
      slot: entry.slot,
      code: entry.code,
      ...(entry.message === undefined ? {} : { message: entry.message }),
    })),
  };
};
