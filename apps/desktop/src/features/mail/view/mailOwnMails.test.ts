// @vitest-environment node
import type { MailMark, MailMessage } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { MAIL_CONTEXT } from '../rules/testing/MAIL_CONTEXT';
import { mailRowHashOf } from './mailRowHashOf';
import { mailRowsIn } from './mailRowsIn';
import { mailViewOf } from './mailViewOf';
import { MAIL_NOW, mailMessageOf } from './testing/mailMessageOf';

type ViewParams = {
  readonly messages: ReadonlyArray<MailMessage>;
  readonly marks?: ReadonlyArray<MailMark>;
};

type MarkParams = Pick<MailMark, 'kind'>;

const viewOf = ({ messages, marks = [] }: ViewParams) =>
  mailViewOf({
    messages,
    marks,
    hides: [],
    now: MAIL_NOW,
    context: MAIL_CONTEXT,
    imitated: new Map(),
  });

const ASK = mailMessageOf({
  uid: 1,
  subject: 'Totals',
  text: 'Can you send the totals?',
  hoursAgo: 5,
});
const ANSWER = mailMessageOf({
  uid: 2,
  box: 'sent',
  from: 'me@harborline.example',
  to: ['nora@northwind.example'],
  subject: 'Re: Totals',
  text: 'Here they are.',
  refs: [ASK.id],
  hoursAgo: 3,
});
const THANKS = mailMessageOf({
  uid: 3,
  subject: 'Re: Totals',
  text: 'Thank you, can you send June too?',
  refs: [ASK.id],
  hoursAgo: 1,
});

const markOf = async ({ kind }: MarkParams): Promise<MailMark> => ({
  rowHash: await mailRowHashOf({ key: `talk:${ASK.id}` }),
  kind,
  lastMailAt: ASK.at,
  until: null,
  createdAt: MAIL_NOW,
});

describe('a mail I wrote', () => {
  it('leaves the conversation read, and only their answer is new', async () => {
    const marks = [await markOf({ kind: 'seen' })];

    const answered = await viewOf({ messages: [ASK, ANSWER], marks });
    const theirs = await viewOf({ messages: [ASK, ANSWER, THANKS], marks });

    expect(mailRowsIn({ view: answered }).map((row) => row.isUnread)).toEqual([false]);
    expect(mailRowsIn({ view: theirs }).map((row) => row.isUnread)).toEqual([true]);
  });

  it('brings nothing back that is done, and their answer does', async () => {
    const marks = [await markOf({ kind: 'done' })];

    const answered = await viewOf({ messages: [ASK, ANSWER], marks });
    const theirs = await viewOf({ messages: [ASK, ANSWER, THANKS], marks });

    expect(answered.done).toHaveLength(1);
    expect(theirs.you).toHaveLength(1);
  });

  it('is mine however the address is written', async () => {
    const answer = { ...ANSWER, from: { name: 'Robin', address: 'Me@Harborline.example' } };

    const view = await viewOf({ messages: [ASK, answer] });

    expect(view.you).toEqual([]);
  });

  it('is asked of me however my address is written', async () => {
    const ask = { ...ASK, from: { name: '', address: 'lee@acme.example' } };

    const plain = await viewOf({ messages: [ask] });
    const capital = await viewOf({ messages: [{ ...ask, to: ['Me@Harborline.example'] }] });

    expect(plain.you).toHaveLength(1);
    expect(capital.you).toHaveLength(1);
  });

  it.each([
    ['inbox', 'sent'],
    ['sent', 'inbox'],
  ] as const)('to myself stays an incoming mail, %s first', async (first, second) => {
    const note = mailMessageOf({
      uid: 7,
      from: 'me@harborline.example',
      subject: 'Ticket for Friday',
      text: 'Seat 12.',
    });

    const view = await viewOf({
      messages: [
        { ...note, box: first },
        { ...note, box: second },
      ],
    });

    const rows = mailRowsIn({ view });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.mails.map(({ box }) => box)).toEqual(['inbox']);
  });
});
