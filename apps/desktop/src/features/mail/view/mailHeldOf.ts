import type { MailMessage } from '@goodboy/types';
import type { MailEntry } from './mailEntryTypes';
import type { MailGroup } from './mailGroupsOf';
import { mailIndexIn } from './mailIndexIn';

type Params = {
  readonly groups: ReadonlyArray<MailGroup>;
  readonly message: MailMessage;
};

export type MailHeld = {
  readonly group: MailGroup;
  readonly entry: MailEntry;
  readonly index: number;
};

export const mailHeldOf = ({ groups, message }: Params): MailHeld | null => {
  for (const group of groups) {
    const index = group.entries.findIndex(
      ({ row }) => mailIndexIn({ mails: row.mails, message }) >= 0,
    );
    const entry = group.entries[index];
    if (entry !== undefined) {
      return { group, entry, index };
    }
  }
  return null;
};
