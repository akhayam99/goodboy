// @vitest-environment node
import type { MailMessage } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { MAIL_CONTEXT } from '../rules/testing/MAIL_CONTEXT';
import { mailBoardOf } from './mailBoardOf';
import { mailViewOf } from './mailViewOf';
import { MAIL_NOW, mailMessageOf } from './testing/mailMessageOf';

type BoardParams = {
  readonly messages: ReadonlyArray<MailMessage>;
  readonly search?: string;
};

const boardOf = async ({ messages, search = '' }: BoardParams) =>
  mailBoardOf({
    view: await mailViewOf({
      messages,
      marks: [],
      hides: [],
      now: MAIL_NOW,
      context: MAIL_CONTEXT,
      imitated: new Map(),
    }),
    hides: [],
    search,
    now: MAIL_NOW,
  });

const BACKUPS = [1, 2, 3].map((uid) =>
  mailMessageOf({
    uid,
    from: 'no-reply@cascadia.example',
    name: 'Cascadia',
    subject: `Backup ${uid} finished`,
    text: 'It took two minutes.',
    hoursAgo: 90,
  }),
);
const PLAIN = mailMessageOf({
  uid: 4,
  from: 'no-reply@acme.example',
  name: 'Acme',
  subject: 'New terms',
  text: 'The terms change in March.',
  hoursAgo: 90,
});
const ZOE = mailMessageOf({
  uid: 5,
  from: 'zoe@acme.example',
  name: 'Zoë Brûlé',
  subject: 'Perché no',
  text: 'Can you call me today?',
});

describe('the counts of the mail page', () => {
  it('counts the rows a pile holds, as its list and its search do', async () => {
    const messages = [...BACKUPS, PLAIN];

    const board = await boardOf({ messages });
    const found = await boardOf({ messages, search: 'example' });

    expect(board.piles.map(({ name, count }) => [name, count])).toEqual([['notices', 2]]);
    expect(board.piles[0]?.entries).toHaveLength(2);
    expect(board.awayCount).toBe(2);
    expect(found.awayCount).toBe(2);
  });

  it('counts a sender once however the address is written', async () => {
    const from = { name: '', address: 'No-Reply@Acme.example' };

    const board = await boardOf({ messages: [PLAIN, { ...PLAIN, id: 'mail-6', uid: 6, from }] });

    expect(board.piles[0]?.note).toBe('1 sender');
  });
});

describe('the search of the mail page', () => {
  it.each(['zoe brule', 'ZOË', 'perche', 'zoe@acme'])('finds an accent with %s', async (search) => {
    const board = await boardOf({ messages: [ZOE, PLAIN], search });

    expect(board.you.map(({ title }) => title)).toEqual(['Zoë Brûlé']);
    expect(board.piles).toEqual([]);
  });

  it.each([
    ['terms acme', ['Acme']],
    ['ACME  new', ['Acme']],
    ['terms zoe', []],
  ])('looks for each word on its own, in any order, with %s', async (search, titles) => {
    const board = await boardOf({ messages: [ZOE, PLAIN, ...BACKUPS], search });

    expect(board.you).toEqual([]);
    expect(board.piles.flatMap(({ entries }) => entries.map(({ title }) => title))).toEqual(titles);
  });
});
