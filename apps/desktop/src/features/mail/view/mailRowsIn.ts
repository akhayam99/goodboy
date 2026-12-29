import type { MailView, MailViewRow } from './mailViewTypes';

type Params = { readonly view: MailView };

export const mailRowsIn = ({ view }: Params): ReadonlyArray<MailViewRow> => [
  ...view.you,
  ...view.know.map(({ row }) => row),
  ...[...view.away, ...view.hidden.piles].flatMap(({ rows }) => rows),
  ...view.done,
  ...view.later,
];
