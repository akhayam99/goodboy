// @vitest-environment node
import type { MailMark, MailMessage } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { mailGroupOf } from '../rules/mailGroupOf';
import type { MailKind } from '../rules/mailRuleTypes';
import { MAIL_CONTEXT } from '../rules/testing/MAIL_CONTEXT';
import { mailRowHashOf } from './mailRowHashOf';
import { mailRowsIn } from './mailRowsIn';
import { mailViewOf } from './mailViewOf';
import { MAIL_NOW, mailMessageOf } from './testing/mailMessageOf';

type ViewParams = {
  readonly messages: ReadonlyArray<MailMessage>;
  readonly marks: ReadonlyArray<MailMark>;
};

type MarkParams = Pick<MailMark, 'kind'> & {
  readonly mail: MailMessage;
  readonly as: MailKind;
};

const viewOf = ({ messages, marks }: ViewParams) =>
  mailViewOf({
    messages,
    marks,
    hides: [],
    now: MAIL_NOW,
    context: MAIL_CONTEXT,
    imitated: new Map(),
  });

const markOf = async ({ kind, mail, as }: MarkParams): Promise<MailMark> => ({
  rowHash: await mailRowHashOf({ key: mailGroupOf({ mail, kind: as }).key }),
  kind,
  lastMailAt: mail.at,
  until: kind === 'later' ? MAIL_NOW + 60_000 : null,
  createdAt: MAIL_NOW,
});

const NOTICE = mailMessageOf({
  uid: 1,
  from: 'No-Reply@Acme.example',
  name: 'Acme',
  subject: 'New terms',
  text: 'The terms change in March.',
  hoursAgo: 30,
});
const INVOICE = mailMessageOf({
  uid: 2,
  from: 'Billing@Northwind.example',
  name: 'Northwind',
  subject: 'Invoice 8842',
  text: 'Your invoice 8842 of 12.00 EUR is attached.',
  hoursAgo: 30,
});

describe('a mark kept under the address as it was written', () => {
  it.each([
    ['notice', NOTICE],
    ['money', INVOICE],
  ] as const)('still counts for a %s', async (as, mail) => {
    const viewWith = async (kind: MailMark['kind']) =>
      viewOf({ messages: [mail], marks: [await markOf({ kind, mail, as })] });
    const unmarked = mailRowsIn({ view: await viewOf({ messages: [mail], marks: [] }) });

    expect(unmarked).toMatchObject([{ kind: as, isUnread: true }]);
    expect(mailRowsIn({ view: await viewWith('seen') })).toMatchObject([{ isUnread: false }]);
    expect((await viewWith('done')).done).toHaveLength(1);
    expect((await viewWith('later')).later).toHaveLength(1);
  });

  it('does not hide a newer mail of the same group', async () => {
    const newer = {
      ...NOTICE,
      id: 'mail-9',
      uid: 9,
      at: NOTICE.at + 60_000,
      from: { ...NOTICE.from, address: 'no-reply@acme.example' },
    };
    const marks = [await markOf({ kind: 'done', mail: NOTICE, as: 'notice' })];

    const view = await viewOf({ messages: [NOTICE, newer], marks });

    expect(view.done).toEqual([]);
    expect(mailRowsIn({ view }).map(({ mails }) => mails.length)).toEqual([2]);
  });
});
