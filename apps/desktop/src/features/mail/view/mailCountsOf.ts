import type { MailView } from './mailViewTypes';

type Params = { readonly view: MailView };

export type MailCounts = {
  readonly you: number;
  readonly unread: number;
  readonly know: number;
  readonly away: number;
  readonly warnings: number;
  readonly hidden: number;
};

export const mailCountsOf = ({ view }: Params): MailCounts => ({
  you: view.you.length,
  unread: view.you.filter((row) => row.isUnread).length,
  know: view.know.length,
  away: view.away.reduce((sum, pile) => sum + pile.count, 0),
  warnings: view.warnings.length,
  hidden: view.hidden.piles.reduce((sum, pile) => sum + pile.count, view.hidden.mails.length),
});
