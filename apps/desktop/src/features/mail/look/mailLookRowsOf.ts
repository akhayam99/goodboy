import type { MailView } from '../view/mailViewTypes';
import type { MailLookRow } from './mailLookTypes';

type Params = { readonly view: MailView };

export const mailLookRowsOf = ({ view }: Params): ReadonlyArray<MailLookRow> => [
  ...view.you.map((row) => ({ row, place: 'you' as const, imitation: null })),
  ...view.warnings.map(({ row, imitation }) => ({ row, place: 'warning' as const, imitation })),
  ...view.know.map(({ row }) => ({ row, place: 'know' as const, imitation: null })),
  ...[...view.away, ...view.hidden.piles].flatMap(({ rows }) =>
    rows.map((row) => ({ row, place: 'away' as const, imitation: null })),
  ),
  ...view.later.map((row) => ({ row, place: 'later' as const, imitation: null })),
  ...view.done.map((row) => ({ row, place: 'done' as const, imitation: null })),
];
