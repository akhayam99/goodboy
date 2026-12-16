import type { AutoOutboxRow, AutoTree } from '@goodboy/db';
import { acceptedNotesOf } from './acceptedNotesOf';
import type { AutoReadMessage } from './state';

type Params = {
  readonly tree: AutoTree;
  readonly accepted: ReadonlyArray<AutoOutboxRow>;
};

export const requestMessagesOf = ({ tree, accepted }: Params): ReadonlyArray<AutoReadMessage> => {
  const opening = accepted
    .filter((row) => row.kind === 'user' && row.generation === tree.generation)
    .sort((first, second) => first.createdAt - second.createdAt)[0];
  return acceptedNotesOf({ tree, accepted }).filter(
    (message) => opening === undefined || message.rowId !== String(opening.id),
  );
};
