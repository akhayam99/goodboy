import { isUserPayload } from '@goodboy/core/auto';
import { getAutoOutbox, type AutoTree } from '@goodboy/db';
import { brandId, type AutoOutboxId } from '@goodboy/types';
import type { AgentVerbContext } from '../verbContext';

type UserWordsParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly rowIds: ReadonlyArray<string>;
};

type UserWords = Readonly<{
  words: ReadonlyArray<string>;
  isAmbiguous: boolean;
  isUnknown: boolean;
}>;

export const userWordsOf = async ({ ctx, tree, rowIds }: UserWordsParams): Promise<UserWords> => {
  const words: string[] = [];
  let isAmbiguous = false;
  let isUnknown = false;
  for (const rowId of rowIds) {
    const row = await getAutoOutbox({
      db: ctx.db,
      outboxId: brandId<AutoOutboxId>({ value: rowId }),
    });
    if (row === null || row.treeId !== tree.id || !isUserPayload(row.payload)) {
      isUnknown = true;
      continue;
    }
    words.push(row.payload.text);
    const facts = row.payload.facts;
    if (facts.isAmbiguous && facts.explicitChange === null && facts.focusArtifactId === null) {
      isAmbiguous = true;
    }
  }
  return { words, isAmbiguous, isUnknown };
};
