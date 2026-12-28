import { mailUidKeyOf } from './mailUidKeyOf';
import type { MailView, MailViewRow } from './mailViewTypes';

type Params = {
  readonly view: MailView;
  readonly sealedKeys: ReadonlyArray<string>;
};

type RowParams = { readonly row: MailViewRow };

type RowsParams = { readonly rows: ReadonlyArray<MailViewRow> };

export const sealedMailViewOf = ({ view, sealedKeys }: Params): MailView => {
  if (sealedKeys.length === 0) {
    return view;
  }
  const sealed = new Set(sealedKeys);
  const rowOf = ({ row }: RowParams): MailViewRow =>
    row.mails.some((message) => sealed.has(mailUidKeyOf({ message })))
      ? { ...row, kind: 'private', work: 'openMail' }
      : row;
  const rowsOf = ({ rows }: RowsParams) => rows.map((row) => rowOf({ row }));
  return {
    you: rowsOf({ rows: view.you }),
    know: view.know.map(({ row, fact }) => {
      const next = rowOf({ row });
      return { row: next, fact: next === row ? fact : null };
    }),
    away: view.away.map((pile) => ({ ...pile, rows: rowsOf(pile) })),
    warnings: view.warnings.map((warning) => ({ ...warning, row: rowOf(warning) })),
    done: rowsOf({ rows: view.done }),
    later: rowsOf({ rows: view.later }),
    hidden: {
      ...view.hidden,
      piles: view.hidden.piles.map((pile) => ({ ...pile, rows: rowsOf(pile) })),
    },
  };
};
