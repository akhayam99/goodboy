import {
  isAutoNoteCode,
  type MountNote,
  type RefusalChild,
  type RefusalPayload,
} from '@goodboy/core/auto';
import { insertAutoOutbox, listAutoOutbox, type AutoTree, type NewAutoOutbox } from '@goodboy/db';
import { brandId, type AutoOutboxId } from '@goodboy/types';
import type { AgentVerbContext } from '../verbContext';

export type RefusalOutboxParams = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  runId: string;
  action: string;
  code: string;
  text: string;
  roles: ReadonlyArray<string>;
  mount?: MountNote;
  joinKey?: string;
  isPartial?: boolean;
  children?: ReadonlyArray<RefusalChild>;
}>;

export const refusalOutboxOf = async ({
  ctx,
  tree,
  runId,
  action,
  code,
  text,
  roles,
  mount,
  joinKey = `refusal:${runId}`,
  isPartial = false,
  children,
}: RefusalOutboxParams): Promise<NewAutoOutbox> => {
  const earlier = await listAutoOutbox({ db: ctx.db, treeId: tree.id, kinds: ['refusal'] });
  const noted = isAutoNoteCode({ code })
    ? text
    : (await import('./noteRepeatedRefusal')).noteRepeatedRefusal({
        payloads: earlier
          .filter((row) => row.generation === tree.generation && row.joinKey !== joinKey)
          .map((row) => row.payload),
        action,
        code,
        text,
      });
  const payload: RefusalPayload = {
    kind: 'refusal',
    runId,
    action,
    code,
    text: noted,
    roles,
    ...(mount === undefined ? {} : { mount }),
    ...(isPartial && { isPartial }),
    ...(children === undefined
      ? {}
      : {
          children: children.map((entry) => ({
            slot: entry.slot,
            code: entry.code,
            ...(entry.message === undefined ? {} : { message: entry.message }),
          })),
        }),
  };
  return {
    id: brandId<AutoOutboxId>({ value: ctx.ports.newId() }),
    treeId: tree.id,
    generation: tree.generation,
    kind: 'refusal',
    joinKey,
    payload,
    nowMs: ctx.now(),
  };
};

export const writeRefusal = async ({ ...params }: RefusalOutboxParams): Promise<void> => {
  await insertAutoOutbox({ db: params.ctx.db, outbox: await refusalOutboxOf(params) });
};
