import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { fillMeetingSearch } from '../maintenance/meetingSearchFill';
import { deleteMeetingWithSnapshot, restoreMeetingSnapshot } from '../queries/meetingSnapshot';
import { purgeMeetingTranscripts } from '../queries/meetingText';
import { deleteMeetingReport } from '../queries/meetingReport';
import { seedMeetingText } from '../test-helpers/meeting-seeds';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { migrate } from './runner';

type DbParams = { readonly db: Database };

const textIn = async ({ db }: DbParams): Promise<ReadonlyArray<string>> =>
  (
    await db.select<{ readonly text: string }>(
      `SELECT trim(f.title || f.body) AS text FROM meeting_search f
       JOIN meeting_search_docs d ON d.fts_rowid = f.rowid ORDER BY d.id`,
    )
  ).map((row) => row.text.trim());

const countOf = async ({ db }: DbParams): Promise<number> =>
  (await db.select<{ readonly n: number }>('SELECT count(*) AS n FROM meeting_search'))[0]?.n ?? -1;

const rawIndexOf = async ({ db }: DbParams): Promise<string> =>
  (await db.select<{ readonly block: Uint8Array }>('SELECT block FROM meeting_search_data'))
    .map((row) => Buffer.from(row.block).toString('latin1'))
    .join();

const seedWeekly = ({ db }: DbParams) =>
  seedMeetingText({
    db,
    id: 'weekly',
    title: 'Harborline weekly',
    startAt: 1_000,
    lines: [{ text: 'The refund limit counts per customer' }, { text: 'Dana signs it' }],
    report: { summary: 'Refunds', decisions: ['Limit per customer'] },
  });

const WEEKLY = [
  'The refund limit counts per customer',
  'Dana signs it',
  'Refunds\nLimit per customer',
  'Harborline weekly',
];

describe('m274 meeting search', () => {
  it('starts empty on a database left at m273 and fills it a few meetings at a time', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 273 });
    await seedWeekly({ db });
    await seedMeetingText({ db, id: 'planning', title: 'Northwind planning', startAt: 2_000 });

    await migrate(db, migrations);

    expect(await textIn({ db })).toEqual([]);
    expect(await fillMeetingSearch({ db, batch: 1 })).toBe(false);
    expect(await textIn({ db })).toEqual(['Northwind planning']);
    expect(await fillMeetingSearch({ db, batch: 1 })).toBe(false);
    expect(await fillMeetingSearch({ db, batch: 1 })).toBe(true);
    expect(await textIn({ db })).toEqual([...WEEKLY.slice(0, 3), 'Northwind planning', WEEKLY[3]]);
  });

  it('writes an old meeting once when it changes before it is filled', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 273 });
    await seedWeekly({ db });
    await migrate(db, migrations);

    await db.execute("UPDATE meetings SET title_snapshot = 'Harborline sync'");
    await db.execute("UPDATE meeting_segments SET text = 'Dana signs on Friday' WHERE seq = 1");
    expect(await textIn({ db })).toEqual(['Dana signs on Friday']);
    await fillMeetingSearch({ db, batch: 5 });

    expect(await textIn({ db })).toEqual([
      WEEKLY[0],
      'Dana signs on Friday',
      WEEKLY[2],
      'Harborline sync',
    ]);
    expect(await countOf({ db })).toBe(4);
  });

  it('finds the lines of an old recording that moved to a meeting that is already searchable', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 273 });
    await seedWeekly({ db });
    await migrate(db, migrations);
    await seedMeetingText({ db, id: 'sync', title: 'Northwind sync', startAt: 3_000 });

    await db.execute("UPDATE meeting_captures SET meeting_id = 'sync'");
    while (!(await fillMeetingSearch({ db, batch: 1 }))) {
      expect(await countOf({ db })).toBeLessThanOrEqual(5);
    }

    expect(await textIn({ db })).toEqual([...WEEKLY.slice(0, 3), 'Northwind sync', WEEKLY[3]]);
  });

  it('follows a new title, a corrected line, a removed line and a new report', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWeekly({ db });
    expect(await textIn({ db })).toEqual(WEEKLY);

    await db.execute("UPDATE meetings SET title_snapshot = 'Harborline sync'");
    await db.execute("UPDATE meeting_segments SET text = 'Per shop' WHERE seq = 0");
    await db.execute('DELETE FROM meeting_segments WHERE seq = 1');
    await db.execute(
      `UPDATE meeting_reports SET sections = '[{"kind":"risks","items":[{"text":"Late","level":"high"}]}]'`,
    );

    expect(await textIn({ db })).toEqual(['Per shop', 'Late', 'Harborline sync']);
    expect(await countOf({ db })).toBe(3);
  });

  it('loses every word with the meeting and has them all back after Undo', async () => {
    const db = await makeMigratedTestDatabase();
    const meetingId = await seedWeekly({ db });

    expect(await rawIndexOf({ db })).toContain('refund');
    const deleted = await deleteMeetingWithSnapshot({ db, meetingId });
    expect(await countOf({ db })).toBe(0);
    expect(await rawIndexOf({ db })).not.toContain('refund');

    if (deleted.status !== 'deleted') {
      throw new Error('the meeting was not deleted');
    }
    await restoreMeetingSnapshot({ db, snapshot: deleted.snapshot });
    expect(await textIn({ db })).toEqual(WEEKLY);
  });

  it('loses the words with Delete all transcripts and with the report', async () => {
    const db = await makeMigratedTestDatabase();
    const meetingId = await seedWeekly({ db });

    await deleteMeetingReport({ db, meetingId });
    expect(await textIn({ db })).toEqual([WEEKLY[0], WEEKLY[1], WEEKLY[3]]);
    await seedMeetingText({
      db,
      id: 'kept',
      title: 'Acme review',
      startAt: 5_000,
      report: { summary: 'Numbers' },
    });
    expect(await purgeMeetingTranscripts({ db })).toBe(1);

    expect(await countOf({ db })).toBe(0);
    expect(await rawIndexOf({ db })).not.toContain('refund');
    await fillMeetingSearch({ db, batch: 5 });
    expect(await textIn({ db })).toEqual(['Numbers', 'Acme review']);
  });

  it('keeps meeting text out of the search of the app', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWeekly({ db });

    const rows = await db.select(
      "SELECT rowid FROM search_index WHERE search_index MATCH 'refund'",
    );
    expect(rows).toEqual([]);
  });
});
