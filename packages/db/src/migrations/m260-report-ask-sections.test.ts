import { describe, expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrate } from './runner';
import { migrations } from './index';

type ReportRow = {
  readonly ask: string;
  readonly sections: string;
  readonly summary: string;
};

const seedMeeting = async ({
  db,
}: {
  readonly db: Awaited<ReturnType<typeof makeMigratedTestDatabase>>;
}): Promise<void> => {
  await db.execute(
    `INSERT INTO meetings (id, event_uid, occurrence_date, title_snapshot, start_at, end_at, created_at, updated_at)
     VALUES ('mtg-northwind', 'sync@northwind.example', 0, 'Northwind sync', 0, 1, 1, 1)`,
  );
};

describe('m260 report ask and sections', () => {
  it('keeps a report written before the columns with no ask and no sections', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 259 });
    await seedMeeting({ db });
    await db.execute(
      `INSERT INTO meeting_reports
         (id, meeting_id, provider, model, words_sent, summary, decisions_json, actions_json, created_at, updated_at)
       VALUES ('rep-1', 'mtg-northwind', 'anthropic', 'opus-5.5', 10, 'Ship payments-api.', '[]', '[]', 1, 1)`,
    );

    await migrate(db, migrations);

    const [row] = await db.select<ReportRow>('SELECT ask, sections, summary FROM meeting_reports');
    expect(row).toEqual({ ask: '', sections: '[]', summary: 'Ship payments-api.' });
  });

  it('stores the question and the sections beside the old parts', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeeting({ db });
    await db.execute(
      `INSERT INTO meeting_reports
         (id, meeting_id, provider, model, words_sent, summary, decisions_json, actions_json, ask, sections, created_at, updated_at)
       VALUES ('rep-2', 'mtg-northwind', 'anthropic', 'opus-5.5', 10, '', '[]', '[]',
               'Decision log', '[{"kind":"summary","text":"Ship it."}]', 1, 1)`,
    );

    const [row] = await db.select<ReportRow>('SELECT ask, sections, summary FROM meeting_reports');
    expect(row?.ask).toBe('Decision log');
    expect(JSON.parse(row?.sections ?? '')).toEqual([{ kind: 'summary', text: 'Ship it.' }]);
  });

  it('refuses sections that are not a JSON array', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeeting({ db });
    const insert = (sections: string): Promise<unknown> =>
      db.execute(
        `INSERT INTO meeting_reports
           (id, meeting_id, provider, model, words_sent, summary, decisions_json, actions_json, sections, created_at, updated_at)
         VALUES ('rep-3', 'mtg-northwind', 'anthropic', 'opus-5.5', 10, '', '[]', '[]', ?, 1, 1)`,
        [sections],
      );

    await expect(insert('not json')).rejects.toThrow();
    await expect(insert('{"kind":"summary"}')).rejects.toThrow();
  });
});
