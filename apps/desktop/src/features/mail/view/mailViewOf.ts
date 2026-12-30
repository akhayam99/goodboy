import type { MailMessage } from '@goodboy/types';
import { mailLockOf } from '../rules/mailLockOf';
import { mailRowsOf } from '../rules/mailRowsOf';
import type { MailItem } from '../rules/mailRuleTypes';
import { foldedMailOf } from './foldedMailOf';
import { isFromHiddenSender } from './isFromHiddenSender';
import { isWorthKnowing } from './isWorthKnowing';
import { mailFactOf } from './mailFactOf';
import { mailNewestFirst } from './mailNewestFirst';
import { mailPileNameOf } from './mailPileNameOf';
import { mailPileOf } from './mailPileOf';
import { mailRowStateOf } from './mailRowStateOf';
import { mailSendersOf } from './mailSendersOf';
import { mailUidKeyOf } from './mailUidKeyOf';
import { mailViewRowOf } from './mailViewRowOf';
import { withoutOwnCopies } from './withoutOwnCopies';
import type {
  MailPileName,
  MailView,
  MailViewParams,
  MailWarning,
  MailZone,
} from './mailViewTypes';

const PILES: ReadonlyArray<MailPileName> = ['news', 'receipts', 'waiting', 'notices', 'other'];
const ZONES: ReadonlyArray<MailZone> = ['you', 'know', 'away'];

export const mailViewOf = async ({
  messages,
  context,
  marks,
  hides,
  now,
  imitated,
}: MailViewParams): Promise<MailView> => {
  const hiddenMails = messages.filter((message) => isFromHiddenSender({ message, hides }));
  const shown = messages.filter((message) => !isFromHiddenSender({ message, hides }));
  const honest = shown.filter((message) => !imitated.has(message));
  const byItem = new Map<MailItem, MailMessage>(
    withoutOwnCopies({ messages: honest }).map((message) => [foldedMailOf({ message }), message]),
  );
  const rows = await Promise.all(
    mailRowsOf({ mails: [...byItem.keys()], context }).map((row) =>
      mailViewRowOf({
        row,
        marks,
        mails: row.mails.flatMap((item) => byItem.get(item) ?? []),
      }),
    ),
  );
  const imitations = await Promise.all(
    shown.flatMap((message) => {
      const imitation = imitated.get(message);
      if (imitation === undefined) {
        return [];
      }
      const lock = mailLockOf({ mail: message });
      return [
        mailViewRowOf({
          marks,
          mails: [message],
          row: {
            key: `warning:${mailUidKeyOf({ message })}`,
            kind: lock === 'certain' ? 'private' : 'person',
            reason: 'alone',
            turn: 'done',
            work: 'openMail',
            sessionId: null,
            isFirstContact: false,
            lockedIds: lock === null ? [] : [message.id],
          },
        }).then((row): MailWarning => ({ row, imitation })),
      ];
    }),
  );
  const all = [...rows, ...imitations.map(({ row }) => row)].sort((left, right) =>
    mailNewestFirst({ left, right }),
  );
  const states = new Map(all.map((row) => [row, mailRowStateOf({ row, marks, now })]));
  const open = all.filter((row) => states.get(row) === 'open' && rows.includes(row));
  const you = open.filter((row) => row.turn === 'yours');
  const know = open.filter((row) => isWorthKnowing({ row, now }));
  const rest = open.filter((row) => row.turn !== 'yours' && !know.includes(row));
  const piles = PILES.map((name) =>
    mailPileOf({
      name,
      now,
      allRows: rows,
      rows: rest.filter((row) => mailPileNameOf({ row }) === name),
    }),
  );
  const hiddenPiles = new Set(
    hides.filter((hide) => hide.kind === 'pile').map((hide) => hide.value),
  );
  return {
    you,
    know: know.map((row) => ({ row, fact: mailFactOf({ row, now }) })),
    away: piles.filter((pile) => !hiddenPiles.has(pile.name)),
    warnings: imitations
      .filter(({ row }) => states.get(row) === 'open')
      .sort((left, right) => mailNewestFirst({ left: left.row, right: right.row })),
    done: all.filter((row) => states.get(row) === 'done'),
    later: all.filter((row) => states.get(row) === 'later'),
    senders: mailSendersOf({ rows }),
    hidden: {
      mails: hiddenMails,
      piles: piles.filter((pile) => hiddenPiles.has(pile.name)),
      zones: ZONES.filter((zone) => hides.some((h) => h.kind === 'zone' && h.value === zone)),
    },
  };
};
