import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { insertRow, migrateThrough } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';

type DatabaseParams = {
  readonly db: Database;
};

type Row = Readonly<Record<string, unknown>>;

const STATES: ReadonlyArray<Row> = [
  { kind: 'todo', trigger_kind: 'none' },
  { kind: 'note', trigger_kind: 'none', text: 'First line\nsecond line' },
  { kind: 'reminder', trigger_kind: 'time', due_at: 100 },
  { kind: 'reminder', trigger_kind: 'time', due_at: 100, snoozed_until: 0 },
  { kind: 'reminder', trigger_kind: 'time', due_at: 100, snoozed_until: 900 },
  { kind: 'reminder', trigger_kind: 'time', due_at: 100, done_at: 200 },
  { kind: 'reminder', trigger_kind: 'ci_green', target_kind: 'pull_request', target_id: 'p/12' },
  { kind: 'todo', trigger_kind: 'none', body: 'x'.repeat(5_000), repo_path: '/tmp/ledger-core' },
];

const readAll = ({ db }: DatabaseParams): Promise<ReadonlyArray<Row>> =>
  db.select<Row>('SELECT * FROM reminders ORDER BY id');

const seed = async (): Promise<Database> => {
  const db = await makeMigratedTestDatabase({ throughVersion: 268 });
  await insertRow({
    db,
    table: 'workspaces',
    row: { id: 'w1', slug: '/tmp/harborline', name: 'Harborline', created_at: 1, updated_at: 1 },
  });
  for (const [index, state] of STATES.entries()) {
    await insertRow({
      db,
      table: 'reminders',
      row: {
        id: `old-${index}`,
        workspace_id: 'w1',
        text: `Line ${index}`,
        created_at: index,
        updated_at: index,
        ...state,
      },
    });
  }
  return db;
};

describe('m269 a reminder that repeats', () => {
  it('keeps every old row as it was, and none of them repeats', async () => {
    const db = await seed();
    const before = await readAll({ db });
    await migrateThrough({ db, version: 269 });

    expect(await readAll({ db })).toEqual(before.map((row) => ({ ...row, repeat_rule: null })));
  });

  it('keeps any word in the rule, one this version does not know too', async () => {
    const db = await seed();
    await migrateThrough({ db, version: 269 });
    await db.execute('UPDATE reminders SET repeat_rule = ? WHERE id = ?', ['moon:3@540', 'old-2']);

    expect(await db.select('SELECT repeat_rule FROM reminders WHERE id = ?', ['old-2'])).toEqual([
      { repeat_rule: 'moon:3@540' },
    ]);
  });
});
