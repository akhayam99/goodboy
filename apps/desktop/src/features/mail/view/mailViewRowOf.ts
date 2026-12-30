import type { MailMark, MailMessage } from '@goodboy/types';
import type { MailRow } from '../rules/mailRuleTypes';
import { isMailRowUnread } from './isMailRowUnread';
import { mailMarkAtOf } from './mailMarkAtOf';
import { mailRowHashOf } from './mailRowHashOf';
import type { MailSender, MailViewRow } from './mailViewTypes';
import { oldMailHashesOf } from './oldMailHashesOf';

type Params = {
  readonly row: Omit<MailRow, 'mails'>;
  readonly mails: ReadonlyArray<MailMessage>;
  readonly marks: ReadonlyArray<MailMark>;
};

type SenderParams = { readonly mails: ReadonlyArray<MailMessage> };

const senderOf = ({ mails }: SenderParams): MailSender => {
  const incoming = mails.filter((mail) => mail.box === 'inbox').at(-1);
  return incoming?.from ?? { name: '', address: mails.at(-1)?.to[0] ?? '' };
};

export const mailViewRowOf = async ({ row, mails, marks }: Params): Promise<MailViewRow> => {
  const hash = await mailRowHashOf({ key: row.key });
  const oldHashes = await oldMailHashesOf({ row, mails });
  const lastMailAt = Math.max(...mails.map((mail) => mail.at));
  return {
    key: row.key,
    kind: row.kind,
    turn: row.turn,
    work: row.work,
    reason: row.reason,
    sessionId: row.sessionId,
    isFirstContact: row.isFirstContact,
    lockedIds: row.lockedIds,
    closedIds: [],
    hash,
    oldHashes,
    mails,
    sender: senderOf({ mails }),
    lastMailAt,
    isUnread: isMailRowUnread({
      hashes: [hash, ...oldHashes],
      mails,
      markAt: mailMarkAtOf({ row: { mails, lastMailAt } }),
      marks,
    }),
  };
};
