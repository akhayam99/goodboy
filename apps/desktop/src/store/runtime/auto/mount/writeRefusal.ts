import { isAutoMountedCode, type MountNote, type RefusalPayload } from '@goodboy/core/auto';
import { insertAutoOutbox, listAutoOutbox, type AutoTree } from '@goodboy/db';
import { brandId, type AutoOutboxId } from '@goodboy/types';
import type { AgentVerbContext } from '../verbContext';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly runId: string;
  readonly action: string;
  readonly code: string;
  readonly text: string;
  readonly roles: ReadonlyArray<string>;
  readonly mount?: MountNote;
  readonly joinKey?: string;
};

export const writeRefusal = async ({
  ctx,
  tree,
  runId,
  action,
  code,
  text,
  roles,
  mount,
  joinKey = `refusal:${runId}`,
}: Params): Promise<void> => {
  const earlier = await listAutoOutbox({ db: ctx.db, treeId: tree.id, kinds: ['refusal'] });
  const noted = isAutoMountedCode({ code })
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
  };
  await insertAutoOutbox({
    db: ctx.db,
    outbox: {
      id: brandId<AutoOutboxId>({ value: ctx.ports.newId() }),
      treeId: tree.id,
      generation: tree.generation,
      kind: 'refusal',
      joinKey,
      payload,
      nowMs: ctx.now(),
    },
  });
};
