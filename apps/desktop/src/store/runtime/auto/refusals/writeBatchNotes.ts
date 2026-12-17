import { AUTO_NOTED_CODE, describeAutoRefusal, type RefusalChild } from '@goodboy/core/auto';
import type { AutoTree } from '@goodboy/db';
import { writeRefusal } from '../mount/writeRefusal';
import type { AgentVerbContext } from '../verbContext';

export type WriteBatchNotesParams = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  runId: string;
  action: string;
  notes: ReadonlyArray<string>;
  refusals: ReadonlyArray<RefusalChild>;
}>;

export const writeBatchNotes = async ({
  ctx,
  tree,
  runId,
  action,
  notes,
  refusals,
}: WriteBatchNotesParams): Promise<void> => {
  if (notes.length > 0) {
    await writeRefusal({
      ctx,
      tree,
      runId,
      action,
      code: AUTO_NOTED_CODE,
      text: notes.join('\n'),
      roles: [],
      joinKey: `refusal:${runId}:notes`,
    });
  }
  const first = refusals[0];
  if (first === undefined) {
    return;
  }
  await writeRefusal({
    ctx,
    tree,
    runId,
    action,
    code: first.code,
    text: `${describeAutoRefusal({ code: first.code, message: first.message, perChild: refusals })}\nThe other children of this block were started.`,
    roles: [],
    joinKey: `refusal:${runId}:partial`,
  });
};
