import type { MailBoard } from './mailEntryTypes';
import type { MailGroup } from './mailGroupsOf';

type Params = { readonly board: MailBoard | null };

export const mailHiddenGroupsOf = ({ board }: Params): ReadonlyArray<MailGroup> =>
  (board?.hiddenPiles ?? []).map((pile) => ({
    key: pile.name,
    label: pile.label,
    entries: pile.entries,
  }));
