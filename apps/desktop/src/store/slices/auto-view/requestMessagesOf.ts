import { isUserPayload, storedDeliveryOf } from '@goodboy/core/auto';
import type { AutoOutboxRow, AutoTree } from '@goodboy/db';
import { noteTextOf } from './noteTextOf';
import type { AutoReadMessage } from './state';

type Params = {
  readonly tree: AutoTree;
  readonly accepted: ReadonlyArray<AutoOutboxRow>;
};

export const requestMessagesOf = ({ tree, accepted }: Params): ReadonlyArray<AutoReadMessage> => {
  const turnByRowId = new Map<string, number>();
  for (const row of accepted) {
    const stored = storedDeliveryOf({ value: row.payload });
    if (stored === null || stored.turn === undefined) {
      continue;
    }
    for (const rowId of stored.rowIds) {
      turnByRowId.set(rowId, stored.turn);
    }
  }
  const asked = accepted
    .filter((row) => row.kind === 'user' && row.generation === tree.generation)
    .sort((first, second) => first.createdAt - second.createdAt);
  const opening = asked[0];
  return asked.flatMap((row): ReadonlyArray<AutoReadMessage> => {
    const turn = turnByRowId.get(String(row.id));
    if (row === opening || turn === undefined || !isUserPayload(row.payload)) {
      return [];
    }
    const text = noteTextOf({ payload: row.payload });
    if (text === null) {
      return [];
    }
    return [{ rowId: String(row.id), createdAt: row.createdAt, text, turn }];
  });
};
