// @vitest-environment node
import type { MailMessage } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { MailLock } from '../rules/mailRuleTypes';
import { MAIL_CONTEXT } from '../rules/testing/MAIL_CONTEXT';
import { mailBoardOf } from './mailBoardOf';
import type { MailEntry } from './mailEntryTypes';
import { mailGroupsOf } from './mailGroupsOf';
import { mailUidKeyOf } from './mailUidKeyOf';
import { mailViewOf } from './mailViewOf';
import { sealedMailViewOf } from './sealedMailViewOf';
import { MAIL_NOW, mailMessageOf } from './testing/mailMessageOf';

type Params = {
  readonly messages: ReadonlyArray<MailMessage>;
  readonly sealed: ReadonlyArray<readonly [MailMessage, MailLock]>;
};

const NEWS = [1, 2, 3].map((uid) =>
  mailMessageOf({
    uid,
    from: 'news@acme.example',
    name: 'Acme Weekly',
    subject: `Notes ${uid}`,
    hoursAgo: uid,
    headers: { 'list-unsubscribe': '<https://acme.example/u>' },
  }),
);
const LETTER = mailMessageOf({
  uid: 9,
  from: 'nora@northwind.example',
  name: 'Nora Vale',
  subject: 'Lunch',
  text: 'Can you come?',
});

const entriesOf = async ({ messages, sealed }: Params): Promise<ReadonlyArray<MailEntry>> => {
  const view = await mailViewOf({
    messages,
    context: MAIL_CONTEXT,
    marks: [],
    hides: [],
    now: MAIL_NOW,
    imitated: new Map(),
  });
  const locks = Object.fromEntries(
    sealed.map(([message, lock]) => [mailUidKeyOf({ message }), lock]),
  );
  const board = mailBoardOf({
    view: sealedMailViewOf({ view, sealed: locks }),
    hides: [],
    search: '',
    now: MAIL_NOW,
  });
  return mailGroupsOf({ board }).flatMap(({ entries }) => entries);
};

describe('a lock found when a mail is opened', () => {
  it('closes the one newsletter that holds a code, in its place', async () => {
    const [, second] = NEWS;
    if (second === undefined) {
      throw new Error('no newsletter');
    }
    const before = await entriesOf({ messages: NEWS, sealed: [] });
    const after = await entriesOf({ messages: NEWS, sealed: [[second, 'certain']] });

    expect(after.map(({ key }) => key)).toEqual(before.map(({ key }) => key));
    expect(after.map(({ subject }) => subject)).toEqual([
      'Notes 1',
      'A code or a sign-in link',
      'Notes 3',
    ]);
    expect(after.map(({ isLocked }) => isLocked)).toEqual([false, true, false]);
  });

  it('leaves a possible lock its subject and its group', async () => {
    const [first] = NEWS;
    if (first === undefined) {
      throw new Error('no newsletter');
    }
    const after = await entriesOf({ messages: NEWS, sealed: [[first, 'possible']] });

    expect(after.map(({ subject }) => subject)).toEqual(['Notes 1', 'Notes 2', 'Notes 3']);
    expect(after.map(({ isLocked }) => isLocked)).toEqual([true, false, false]);
  });

  it('takes the draft away from a possible lock, and the subject from a certain one', async () => {
    const [open] = await entriesOf({ messages: [LETTER], sealed: [] });
    const [possible] = await entriesOf({ messages: [LETTER], sealed: [[LETTER, 'possible']] });
    const [certain] = await entriesOf({ messages: [LETTER], sealed: [[LETTER, 'certain']] });

    expect(open).toMatchObject({ isLocked: false, subject: 'Lunch', row: { work: 'reply' } });
    expect(possible).toMatchObject({
      isLocked: true,
      subject: 'Lunch',
      row: { work: 'openMail', kind: 'person' },
    });
    expect(certain).toMatchObject({
      isLocked: true,
      subject: 'A code or a sign-in link',
      row: { work: 'openMail', kind: 'private' },
    });
  });
});
