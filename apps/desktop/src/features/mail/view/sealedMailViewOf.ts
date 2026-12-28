import type { MailLock } from '../rules/mailRuleTypes';
import { isMailRowClosed } from './isMailRowClosed';
import { mailUidKeyOf } from './mailUidKeyOf';
import type { MailView, MailViewRow } from './mailViewTypes';

type Params = {
  readonly view: MailView;
  readonly sealed: Readonly<Partial<Record<string, MailLock>>>;
};

type RowParams = { readonly row: MailViewRow };

type RowsParams = { readonly rows: ReadonlyArray<MailViewRow> };

export const sealedMailViewOf = ({ view, sealed }: Params): MailView => {
  if (Object.keys(sealed).length === 0) {
    return view;
  }
  const rowOf = ({ row }: RowParams): MailViewRow => {
    const found = row.mails.flatMap((message) => {
      const lock = sealed[mailUidKeyOf({ message })];
      return lock === undefined ? [] : [{ id: message.id, lock }];
    });
    if (found.length === 0) {
      return row;
    }
    const lockedIds = [...new Set([...row.lockedIds, ...found.map(({ id }) => id)])];
    const closedIds = found.filter(({ lock }) => lock === 'certain').map(({ id }) => id);
    if (closedIds.length > 0) {
      return {
        ...row,
        closedIds,
        lockedIds: row.mails.map(({ id }) => id),
        kind: isMailRowClosed({ mails: row.mails, closedIds }) ? 'private' : row.kind,
        work: 'openMail',
      };
    }
    const last = row.mails.filter((message) => message.box === 'inbox').at(-1);
    const isHeld = last !== undefined && lockedIds.includes(last.id);
    const isOffered = row.turn === 'yours' && row.kind !== 'meeting';
    return { ...row, lockedIds, work: isHeld && isOffered ? 'openMail' : row.work };
  };
  const rowsOf = ({ rows }: RowsParams) => rows.map((row) => rowOf({ row }));
  return {
    you: rowsOf({ rows: view.you }),
    know: view.know.map(({ row, fact }) => {
      const next = rowOf({ row });
      return { row: next, fact: next.kind === 'private' ? null : fact };
    }),
    away: view.away.map((pile) => ({ ...pile, rows: rowsOf(pile) })),
    warnings: view.warnings.map((warning) => ({ ...warning, row: rowOf(warning) })),
    done: rowsOf({ rows: view.done }),
    later: rowsOf({ rows: view.later }),
    senders: view.senders,
    hidden: {
      ...view.hidden,
      piles: view.hidden.piles.map((pile) => ({ ...pile, rows: rowsOf(pile) })),
    },
  };
};
