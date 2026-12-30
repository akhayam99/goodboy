import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { seedMeetingText } from '../test-helpers/meeting-seeds';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { searchMeetings } from './meetingSearch';

const DAY = 86_400_000;

type FindParams = {
  readonly db: Database;
  readonly query?: string;
  readonly from?: number;
  readonly to?: number;
};

const find = ({ db, query = '', from = 0, to = Number.MAX_SAFE_INTEGER }: FindParams) =>
  searchMeetings({ db, query, from, to, limit: 8 });

describe('searchMeetings', () => {
  it('finds a word in a title, a report and a transcript, best match first', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeetingText({
      db,
      id: 'said',
      title: 'Acme review',
      startAt: 3 * DAY,
      lines: [{ text: 'Harborline wants the limit' }],
    });
    await seedMeetingText({
      db,
      id: 'report',
      title: 'Harborline weekly',
      startAt: DAY,
      report: { summary: 'The refund limit counts per customer' },
    });

    const found = await find({ db, query: 'harborline refund limits' });

    expect(found.map(({ id, isFoundOnlyInTranscript }) => [id, isFoundOnlyInTranscript])).toEqual([
      ['report', false],
      ['said', true],
    ]);
    expect(found[0]?.reportText).toContain('refund limit');
    expect(found[1]).toMatchObject({ hasReport: false, hasTranscript: true, reportText: '' });
  });

  it('reads past accents on both sides', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeetingText({
      db,
      id: 'accents',
      title: 'Riunione',
      startAt: DAY,
      report: { summary: 'La qualità è più alta, perché Zoë ha chiuso' },
    });

    for (const query of ['qualita', 'QUALITÀ', 'zoe', 'Zoë', 'perché']) {
      expect(await find({ db, query })).toHaveLength(1);
    }
  });

  it('gives the newest eight of 300 and leaves out a meeting with nothing in it', async () => {
    const db = await makeMigratedTestDatabase();
    for (let index = 0; index < 300; index += 1) {
      await seedMeetingText({
        db,
        id: `m-${index}`,
        title: `Weekly ${index}`,
        startAt: index * DAY,
        report: { summary: 'Numbers' },
      });
    }
    await seedMeetingText({ db, id: 'empty', title: 'Weekly empty', startAt: 900 * DAY });

    const newest = ['m-299', 'm-298', 'm-297', 'm-296', 'm-295', 'm-294', 'm-293', 'm-292'];
    expect((await find({ db })).map(({ id }) => id)).toEqual(newest);
    expect((await find({ db, query: 'weekly' })).map(({ id }) => id)).toEqual(newest);
    expect((await find({ db, from: 3 * DAY, to: 5 * DAY })).map(({ id }) => id)).toEqual([
      'm-4',
      'm-3',
    ]);
  });

  it('takes quotes and operators as plain words', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeetingText({
      db,
      id: 'plain',
      title: 'Harborline "weekly"',
      startAt: DAY,
      report: { summary: 'Numbers' },
    });

    expect(await find({ db, query: '"weekly" OR body:NEAR(*' })).toHaveLength(1);
    expect(await find({ db, query: 'hiring' })).toEqual([]);
  });

  it('finds Korean, Japanese and Chinese in a title, a report and a transcript', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeetingText({
      db,
      id: 'title',
      title: '第三四半期会議メモ',
      startAt: DAY,
      report: { summary: 'Numbers' },
    });
    await seedMeetingText({
      db,
      id: 'report',
      title: 'Northwind',
      startAt: 2 * DAY,
      report: { summary: '신규채용 계획', decisions: ['新しいデザイナーを採用する'] },
    });
    await seedMeetingText({
      db,
      id: 'said',
      title: 'Acme',
      startAt: 3 * DAY,
      lines: [{ text: '来年的预算还没有决定' }, { text: '내년 예산을 정하자' }],
    });

    const wanted = [
      ['会議', 'title'],
      ['채용', 'report'],
      ['デザイナー', 'report'],
      ['デザイナー'.normalize('NFD'), 'report'],
      ['预算', 'said'],
      ['예산', 'said'],
      ['예산'.normalize('NFD'), 'said'],
    ] as const;
    for (const [query, id] of wanted) {
      expect((await find({ db, query })).map((row) => row.id)).toEqual([id]);
    }
    expect(await find({ db, query: '채용', from: 5 * DAY })).toEqual([]);
  });

  it('finds Greek and Cyrillic words with their marks', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeetingText({
      db,
      id: 'marks',
      title: 'Ομιλία',
      startAt: DAY,
      report: { summary: 'Новый рейс для Cascadia' },
    });

    for (const query of ['ομιλία', 'новый', 'НОВЫЙ']) {
      expect(await find({ db, query })).toHaveLength(1);
    }
  });

  it('keeps a short name and leaves out the small words of a question', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeetingText({
      db,
      id: 'leo',
      title: 'Leo 1:1',
      startAt: DAY,
      report: { summary: 'Growth plan' },
    });
    await seedMeetingText({
      db,
      id: 'launch',
      title: 'Planning the launch',
      startAt: 2 * DAY,
      report: { summary: 'All of it' },
    });

    expect((await find({ db, query: 'Leo budget' })).map(({ id }) => id)).toEqual(['leo']);
    expect(await find({ db, query: 'the budget' })).toEqual([]);
  });
});
