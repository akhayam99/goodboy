import type { AutoOutboxRow } from '@goodboy/db';
import { acceptedNotesOf } from './acceptedNotesOf';
import type { AutoReadMessage } from './state';

type Params = {
  readonly accepted: ReadonlyArray<AutoOutboxRow>;
};

export const requestMessagesOf = ({ accepted }: Params): ReadonlyArray<AutoReadMessage> => {
  const ordered = [...accepted].sort((first, second) => first.createdAt - second.createdAt);
  const opening = ordered.find((row) => row.kind === 'user');
  return acceptedNotesOf({ accepted: ordered }).filter(
    (message) => opening === undefined || message.rowId !== String(opening.id),
  );
};
