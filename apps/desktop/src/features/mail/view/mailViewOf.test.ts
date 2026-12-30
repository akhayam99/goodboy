// @vitest-environment node
import type { MailHide, MailMark, MailMessage } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { MAIL_CONTEXT } from '../rules/testing/MAIL_CONTEXT';
import { imitatedMailsOf } from './imitatedMailsOf';
import { mailRowHashOf } from './mailRowHashOf';
import type { MailView } from './mailViewTypes';
import { mailViewOf } from './mailViewOf';
import { MAIL_NOW, mailMessageOf } from './testing/mailMessageOf';

type ViewParams = {
  readonly messages: ReadonlyArray<MailMessage>;
  readonly marks?: ReadonlyArray<MailMark>;
  readonly hides?: ReadonlyArray<MailHide>;
  readonly now?: number;
};

const viewOf = ({ messages, marks = [], hides = [], now = MAIL_NOW }: ViewParams) =>
  mailViewOf({
    messages,
    marks,
    hides,
    now,
    context: MAIL_CONTEXT,
    imitated: imitatedMailsOf({ messages }),
  });

const ASK = mailMessageOf({ uid: 1, subject: 'Totals', text: 'Can you send the totals?' });
const PARCEL = mailMessageOf({
  uid: 2,
  from: 'shipment-tracking@amazon.it',
  name: 'Amazon',
  headers: { 'auto-submitted': 'auto-generated' },
  subject: 'Your parcel is out for delivery',
  text: 'It arrives today between 9:00 and 13:00.',
});
const RECEIPT = mailMessageOf({
  uid: 3,
  from: 'billing@cascadia.example',
  name: 'Cascadia',
  subject: 'Receipt 2026-77',
  text: 'You paid 24.90 € to Acme Cloud.',
});
const OLD_RECEIPT = mailMessageOf({
  uid: 4,
  from: 'receipts@acme.example',
  subject: 'Receipt 2026-12',
  text: 'Total 12.00 €',
  hoursAgo: 24 * 6,
});
const NEWS = mailMessageOf({
  uid: 5,
  from: 'news@northwind.example',
  subject: 'What changed in December',
  headers: { 'list-unsubscribe': '<mailto:stop@northwind.example>' },
});
const FAKE = mailMessageOf({
  uid: 6,
  from: 'alert@paypa1-help.example',
  name: 'PayPal Security',
  subject: 'Your account is limited',
  text: 'Can you confirm your details?',
  isReported: true,
  isVerified: true,
});
const INVITE = mailMessageOf({
  uid: 7,
  from: 'dana@cascadia.example',
  subject: 'Rollout check',
  text: 'Tuesday, 16:00 to 16:30.',
  invite: { uid: 'rollout', method: 'REQUEST' },
});
const MINE = mailMessageOf({
  uid: 8,
  box: 'sent',
  from: 'me@harborline.example',
  to: ['sam@acme.example'],
  subject: 'Access to notify-relay',
  text: 'Can you open it today?',
});

const ALL = [ASK, PARCEL, RECEIPT, OLD_RECEIPT, NEWS, FAKE, INVITE, MINE];

const pileOf = ({ view, name }: { readonly view: MailView; readonly name: string }) =>
  view.away.find((pile) => pile.name === name);

const uidsOfEveryPlace = (view: MailView): ReadonlyArray<number> =>
  [
    ...view.you,
    ...view.know.map(({ row }) => row),
    ...view.away.flatMap((pile) => pile.rows),
    ...view.hidden.piles.flatMap((pile) => pile.rows),
    ...view.warnings.map(({ row }) => row),
    ...view.done,
    ...view.later,
  ]
    .flatMap((row) => row.mails)
    .concat(view.hidden.mails)
    .map((mail) => mail.uid)
    .sort((left, right) => left - right);

describe('mailViewOf, the three zones', () => {
  it('puts what asks for you in the first zone', async () => {
    const view = await viewOf({ messages: ALL });

    expect(view.you.map((row) => row.mails[0]?.uid)).toEqual([1]);
  });

  it('keeps what is worth a glance with its fact', async () => {
    const view = await viewOf({ messages: ALL });

    expect(
      view.know.map(({ row, fact }) => [row.mails[0]?.uid, fact?.big, fact?.small, fact?.step]),
    ).toEqual(
      expect.arrayContaining([
        [2, 'Arrives today', '9:00 to 13:00', 3],
        [3, '\u221224.90 €', 'Paid to Acme Cloud', null],
        [7, 'Tue, 16:00', 'Rollout check', null],
      ]),
    );
    expect(view.know).toHaveLength(3);
  });

  it('puts the rest away in piles with counts and senders', async () => {
    const view = await viewOf({ messages: ALL });

    expect(pileOf({ view, name: 'news' })?.rows).toHaveLength(1);
    expect(pileOf({ view, name: 'waiting' })?.rows.map((row) => row.sender.address)).toEqual([
      'sam@acme.example',
    ]);
    expect(pileOf({ view, name: 'receipts' })?.senders.map((sender) => sender.address)).toEqual([
      'receipts@acme.example',
    ]);
    expect(pileOf({ view, name: 'receipts' })?.monthTotal).toEqual({
      cents: 3690,
      currency: 'EUR',
      label: '36.90 €',
    });
  });

  it('gives no month total when two currencies meet', async () => {
    const dollars = { ...OLD_RECEIPT, text: 'Total $12.00' };

    const view = await viewOf({ messages: [RECEIPT, dollars] });

    expect(pileOf({ view, name: 'receipts' })?.monthTotal).toBeNull();
  });

  it('keeps an imitation in the warnings and in no other zone', async () => {
    const view = await viewOf({ messages: ALL });

    expect(view.warnings.map(({ row, imitation }) => [row.mails[0]?.uid, imitation])).toEqual([
      [6, { of: 'PayPal', reason: 'letters' }],
    ]);
    expect(view.you.flatMap((row) => row.mails)).not.toContain(FAKE);
  });
});

describe('mailViewOf, done, later and hidden', () => {
  it('takes a done row away until a newer mail arrives in it', async () => {
    const first = await viewOf({ messages: [ASK] });
    const [row] = first.you;
    const mark: MailMark = {
      rowHash: row?.hash ?? '',
      kind: 'done',
      lastMailAt: row?.lastMailAt ?? 0,
      until: null,
      createdAt: MAIL_NOW,
    };
    const reply = mailMessageOf({
      uid: 9,
      subject: 'Re: Totals',
      text: 'Can you send them today?',
      refs: [ASK.id],
      hoursAgo: 0,
    });

    const done = await viewOf({ messages: [ASK], marks: [mark] });
    const back = await viewOf({ messages: [ASK, reply], marks: [mark] });

    expect([done.you.length, done.done.length]).toEqual([0, 1]);
    expect([back.you.length, back.done.length]).toEqual([1, 0]);
  });

  it('hides a later row until its time', async () => {
    const hash = await mailRowHashOf({ key: `talk:${ASK.id}` });
    const mark: MailMark = {
      rowHash: hash,
      kind: 'later',
      lastMailAt: ASK.at,
      until: MAIL_NOW + 1000,
      createdAt: MAIL_NOW,
    };

    const before = await viewOf({ messages: [ASK], marks: [mark] });
    const after = await viewOf({ messages: [ASK], marks: [mark], now: MAIL_NOW + 1000 });

    expect([before.you.length, before.later.length]).toEqual([0, 1]);
    expect([after.you.length, after.later.length]).toEqual([1, 0]);
  });

  it('reads a row as unread until it is seen', async () => {
    const first = await viewOf({ messages: [ASK] });
    const seen: MailMark = {
      rowHash: first.you[0]?.hash ?? '',
      kind: 'seen',
      lastMailAt: ASK.at,
      until: null,
      createdAt: MAIL_NOW,
    };

    const after = await viewOf({ messages: [ASK], marks: [seen] });

    expect(first.you.filter((row) => row.isUnread)).toHaveLength(1);
    expect(after.you.filter((row) => row.isUnread)).toHaveLength(0);
    expect(after.you).toHaveLength(1);
  });

  it('counts hidden senders and piles and lists the folded zones', async () => {
    const view = await viewOf({
      messages: ALL,
      hides: [
        { kind: 'sender', value: 'amazon.it', createdAt: 1 },
        { kind: 'pile', value: 'news', createdAt: 1 },
        { kind: 'zone', value: 'know', createdAt: 1 },
      ],
    });

    expect(view.hidden.mails).toEqual([PARCEL]);
    expect(view.hidden.piles.map((pile) => pile.name)).toEqual(['news']);
    expect(view.away.map((pile) => pile.name)).not.toContain('news');
    expect(view.hidden.zones).toEqual(['know']);
    expect(
      view.hidden.piles.reduce((sum, pile) => sum + pile.rows.length, view.hidden.mails.length),
    ).toBe(2);
  });

  it('holds every mail in exactly one place, over a random mix', async () => {
    let seed = 7;
    const next = (limit: number): number => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed % limit;
    };
    for (let round = 0; round < 30; round += 1) {
      const messages = Array.from({ length: 40 }, (_, index) => {
        const shape = ALL[next(ALL.length)] ?? ASK;
        return {
          ...shape,
          uid: index + 1,
          id: `mail-${index + 1}`,
          at: MAIL_NOW - next(200) * 3_600_000,
        };
      });
      const hides: ReadonlyArray<MailHide> = [
        { kind: 'pile', value: 'receipts', createdAt: 1 },
        ...(next(2) === 0
          ? [{ kind: 'sender' as const, value: 'cascadia.example', createdAt: 1 }]
          : []),
      ];
      const first = await viewOf({ messages, hides });
      const marks = first.you.concat(first.know.map(({ row }) => row)).flatMap((row) =>
        next(3) === 0
          ? [
              {
                rowHash: row.hash,
                kind: next(2) === 0 ? ('done' as const) : ('later' as const),
                lastMailAt: row.lastMailAt,
                until: MAIL_NOW + 1,
                createdAt: MAIL_NOW,
              },
            ]
          : [],
      );

      const view = await viewOf({ messages, marks, hides });

      expect(uidsOfEveryPlace(view)).toEqual(messages.map((mail) => mail.uid));
    }
  });
});
