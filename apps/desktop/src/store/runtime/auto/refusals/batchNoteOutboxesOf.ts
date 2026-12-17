import { AUTO_NOTED_CODE, describeAutoRefusal, type RefusalChild } from '@goodboy/core/auto';
import type { AutoTree, NewAutoOutbox } from '@goodboy/db';
import { batchNoteKeysOf } from './batchNoteKeysOf';
import { refusalOutboxOf } from '../mount/writeRefusal';
import type { AgentVerbContext } from '../verbContext';

export type BatchNoteOutboxesParams = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  runId: string;
  requestId: string;
  action: string;
  notes: ReadonlyArray<string>;
  refusals: ReadonlyArray<RefusalChild>;
}>;

export const batchNoteOutboxesOf = async ({
  ctx,
  tree,
  runId,
  requestId,
  action,
  notes,
  refusals,
}: BatchNoteOutboxesParams): Promise<ReadonlyArray<NewAutoOutbox>> => {
  const keys = batchNoteKeysOf({ runId, requestId });
  const outboxes: NewAutoOutbox[] = [];
  if (notes.length > 0) {
    outboxes.push(
      await refusalOutboxOf({
        ctx,
        tree,
        runId,
        action,
        code: AUTO_NOTED_CODE,
        text: notes.join('\n'),
        roles: [],
        joinKey: keys.notes,
      }),
    );
  }
  const first = refusals[0];
  if (first === undefined) {
    return outboxes;
  }
  outboxes.push(
    await refusalOutboxOf({
      ctx,
      tree,
      runId,
      action,
      code: first.code,
      text: describeAutoRefusal({ code: first.code, message: first.message, perChild: refusals }),
      roles: [],
      joinKey: keys.partial,
      isPartial: true,
      children: refusals,
    }),
  );
  return outboxes;
};
