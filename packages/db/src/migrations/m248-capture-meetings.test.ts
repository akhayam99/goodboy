import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { foreignKeyViolations, insertRow, migrateThrough } from '../test-helpers/migration-rows';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { m248CaptureMeetings } from './m248-capture-meetings';

type DatabaseParams = {
  readonly db: Database;
};

type RowParams = {
  readonly overrides: Readonly<Record<string, unknown>>;
};

type ColumnsParams = DatabaseParams & {
  readonly table: string;
};

type ColumnRow = {
  readonly name: string;
};

const seedWorkspace = async ({ db }: DatabaseParams): Promise<void> => {
  await insertRow({
    db,
    table: 'workspaces',
    row: { id: 'w1', slug: '/tmp/harborline', name: 'Harborline', created_at: 1, updated_at: 1 },
  });
};

const reminderRow = ({ overrides }: RowParams) => ({
  id: 'rem-1',
  workspace_id: 'w1',
  text: 'Ping Teo about notify-relay',
  trigger_kind: 'time',
  due_at: 100,
  created_at: 1,
  updated_at: 1,
  ...overrides,
});

const sourceRow = ({ overrides }: RowParams) => ({
  id: 'src-1',
  kind: 'ics',
  label: 'Northwind team',
  host: 'calendar.northwind.example',
  created_at: 1,
  updated_at: 1,
  ...overrides,
});

const meetingRow = ({ overrides }: RowParams) => ({
  id: 'mtg-1',
  source_id: 'src-1',
  event_uid: 'standup@northwind.example',
  occurrence_date: 1000,
  title_snapshot: 'Standup',
  start_at: 1000,
  end_at: 2000,
  created_at: 1,
  updated_at: 1,
  ...overrides,
});

const captureRow = ({ overrides }: RowParams) => ({
  id: 'cap-1',
  meeting_id: 'mtg-1',
  state: 'stopped',
  started_at: 1000,
  created_at: 1000,
  updated_at: 1000,
  ...overrides,
});

const segmentRow = ({ overrides }: RowParams) => ({
  id: 'seg-1',
  capture_id: 'cap-1',
  seq: 0,
  channel: 'mic',
  start_ms: 0,
  end_ms: 900,
  text: 'Morning, ledger-core is green.',
  created_at: 1000,
  updated_at: 1000,
  ...overrides,
});

const speakerRow = ({ overrides }: RowParams) => ({
  id: 'spk-1',
  meeting_id: 'mtg-1',
  speaker_key: 'a',
  name: 'Teo',
  created_at: 1,
  updated_at: 1,
  ...overrides,
});

const reportRow = ({ overrides }: RowParams) => ({
  id: 'rep-1',
  meeting_id: 'mtg-1',
  provider: 'acme',
  model: 'acme-small',
  words_sent: 120,
  summary: 'Ship payments-api on Friday.',
  decisions_json: '[]',
  actions_json: '[]',
  created_at: 1,
  updated_at: 1,
  ...overrides,
});

const columnsOf = async ({ db, table }: ColumnsParams) =>
  (await db.select<ColumnRow>(`PRAGMA table_info(${table})`)).map((column) => column.name);

const seedMeetingTree = async ({ db }: DatabaseParams): Promise<void> => {
  await insertRow({ db, table: 'calendar_sources', row: sourceRow({ overrides: {} }) });
  await insertRow({ db, table: 'meetings', row: meetingRow({ overrides: {} }) });
  await insertRow({ db, table: 'meeting_captures', row: captureRow({ overrides: {} }) });
  await insertRow({ db, table: 'meeting_segments', row: segmentRow({ overrides: {} }) });
  await insertRow({
    db,
    table: 'meeting_speakers',
    row: speakerRow({ overrides: {} }),
  });
  await insertRow({
    db,
    table: 'meeting_reports',
    row: reportRow({ overrides: {} }),
  });
};

const countOf = async ({ db, table }: ColumnsParams): Promise<number> => {
  const rows = await db.select<{ readonly total: number }>(
    `SELECT COUNT(*) AS total FROM ${table}`,
  );
  return rows[0]?.total ?? 0;
};

describe('m248 capture and meetings', () => {
  it('keeps a CI, an agent, a call end and a time reminder with their targets on a copy saved at 247', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 247 });
    await seedWorkspace({ db });
    await insertRow({
      db,
      table: 'reminders',
      row: reminderRow({
        overrides: {
          id: 'rem-ci',
          trigger_kind: 'ci_green',
          due_at: null,
          target_kind: 'pull_request',
          target_id: 'ledger-core#18',
        },
      }),
    });
    await insertRow({
      db,
      table: 'reminders',
      row: reminderRow({
        overrides: {
          id: 'rem-agent',
          trigger_kind: 'agent_done',
          due_at: null,
          target_kind: 'session',
          target_id: 's1',
          snoozed_until: 50,
        },
      }),
    });
    await insertRow({
      db,
      table: 'reminders',
      row: reminderRow({
        overrides: {
          id: 'rem-call',
          trigger_kind: 'call_end',
          due_at: null,
          target_kind: 'event',
          target_id: 'standup@northwind.example',
          done_at: 90,
        },
      }),
    });
    await insertRow({
      db,
      table: 'reminders',
      row: reminderRow({ overrides: { id: 'rem-time' } }),
    });

    const result = await migrateThrough({ db, version: 248 });

    expect(result.applied).toEqual([248]);
    expect(
      await db.select(
        `SELECT id, workspace_id, text, trigger_kind, due_at, target_kind, target_id,
           snoozed_until, done_at, kind, body, offset_ms, meeting_id, repo_path
         FROM reminders ORDER BY id`,
      ),
    ).toEqual([
      {
        id: 'rem-agent',
        workspace_id: 'w1',
        text: 'Ping Teo about notify-relay',
        trigger_kind: 'agent_done',
        due_at: null,
        target_kind: 'session',
        target_id: 's1',
        snoozed_until: 50,
        done_at: null,
        kind: 'reminder',
        body: '',
        offset_ms: null,
        meeting_id: null,
        repo_path: null,
      },
      {
        id: 'rem-call',
        workspace_id: 'w1',
        text: 'Ping Teo about notify-relay',
        trigger_kind: 'call_end',
        due_at: null,
        target_kind: 'event',
        target_id: 'standup@northwind.example',
        snoozed_until: null,
        done_at: 90,
        kind: 'reminder',
        body: '',
        offset_ms: null,
        meeting_id: null,
        repo_path: null,
      },
      {
        id: 'rem-ci',
        workspace_id: 'w1',
        text: 'Ping Teo about notify-relay',
        trigger_kind: 'ci_green',
        due_at: null,
        target_kind: 'pull_request',
        target_id: 'ledger-core#18',
        snoozed_until: null,
        done_at: null,
        kind: 'reminder',
        body: '',
        offset_ms: null,
        meeting_id: null,
        repo_path: null,
      },
      {
        id: 'rem-time',
        workspace_id: 'w1',
        text: 'Ping Teo about notify-relay',
        trigger_kind: 'time',
        due_at: 100,
        target_kind: null,
        target_id: null,
        snoozed_until: null,
        done_at: null,
        kind: 'reminder',
        body: '',
        offset_ms: null,
        meeting_id: null,
        repo_path: null,
      },
    ]);
    expect(await foreignKeyViolations(db)).toEqual([]);
  });

  it('keeps the workspace index and drops the reminders of a deleted workspace', async () => {
    const db = await makeMigratedTestDatabase();
    await db.execute('PRAGMA foreign_keys = ON');
    await seedWorkspace({ db });
    await insertRow({ db, table: 'reminders', row: reminderRow({ overrides: {} }) });

    const indexes = await db.select<{ readonly name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'reminders' AND name LIKE 'idx_%' ORDER BY name",
    );
    await db.execute("DELETE FROM workspaces WHERE id = 'w1'");

    expect(indexes.map((index) => index.name)).toEqual([
      'idx_reminders_meeting',
      'idx_reminders_workspace',
    ]);
    expect(await countOf({ db, table: 'reminders' })).toBe(0);
  });

  it('gives the rebuilt reminders table the section 4 columns', async () => {
    const db = await makeMigratedTestDatabase();

    expect(await columnsOf({ db, table: 'reminders' })).toEqual([
      'id',
      'workspace_id',
      'text',
      'trigger_kind',
      'due_at',
      'target_kind',
      'target_id',
      'snoozed_until',
      'done_at',
      'created_at',
      'updated_at',
      'kind',
      'body',
      'offset_ms',
      'meeting_id',
      'repo_path',
      'repeat_rule',
    ]);
    expect(await columnsOf({ db, table: 'meetings' })).toEqual([
      'id',
      'source_id',
      'event_uid',
      'occurrence_date',
      'title_snapshot',
      'start_at',
      'end_at',
      'created_at',
      'updated_at',
    ]);
    expect(await columnsOf({ db, table: 'meeting_captures' })).toEqual([
      'id',
      'meeting_id',
      'state',
      'started_at',
      'ended_at',
      'engine',
      'model',
      'language',
      'created_at',
      'updated_at',
    ]);
    expect(await columnsOf({ db, table: 'meeting_segments' })).toEqual([
      'id',
      'capture_id',
      'seq',
      'channel',
      'start_ms',
      'end_ms',
      'text',
      'confidence',
      'speaker_key',
      'created_at',
      'updated_at',
    ]);
    expect(await columnsOf({ db, table: 'meeting_speakers' })).toEqual([
      'id',
      'meeting_id',
      'speaker_key',
      'name',
      'created_at',
      'updated_at',
    ]);
    expect(await columnsOf({ db, table: 'meeting_reports' })).toEqual([
      'id',
      'meeting_id',
      'provider',
      'model',
      'words_sent',
      'summary',
      'decisions_json',
      'actions_json',
      'created_at',
      'updated_at',
      'ask',
      'sections',
    ]);
  });

  it('stores no voiceprint table and no embedding column', async () => {
    const db = await makeMigratedTestDatabase();
    const tables = await db.select<{ readonly name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'meeting%'",
    );

    const columns = await Promise.all(tables.map((table) => columnsOf({ db, table: table.name })));

    expect(tables.map((table) => table.name).sort()).toEqual([
      'meeting_captures',
      'meeting_reports',
      'meeting_search',
      'meeting_search_config',
      'meeting_search_content',
      'meeting_search_data',
      'meeting_search_docs',
      'meeting_search_docsize',
      'meeting_search_idx',
      'meeting_segments',
      'meeting_speakers',
      'meetings',
    ]);
    expect(columns.flat().filter((column) => /embed|voice/i.test(column))).toEqual([]);
    expect(
      await db.select("SELECT name FROM sqlite_master WHERE name LIKE '%voiceprint%'"),
    ).toEqual([]);
  });

  it('exempts a none trigger from the targets and keeps the rest tied to theirs', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db });

    await insertRow({
      db,
      table: 'reminders',
      row: reminderRow({
        overrides: { id: 'todo-1', kind: 'todo', trigger_kind: 'none', due_at: null },
      }),
    });
    await insertRow({
      db,
      table: 'reminders',
      row: reminderRow({
        overrides: {
          id: 'note-1',
          kind: 'note',
          trigger_kind: 'none',
          due_at: null,
          target_kind: 'event',
          target_id: 'standup@northwind.example',
        },
      }),
    });
    await expect(
      insertRow({
        db,
        table: 'reminders',
        row: reminderRow({ overrides: { id: 'r2', due_at: null } }),
      }),
    ).rejects.toThrow();
    await expect(
      insertRow({
        db,
        table: 'reminders',
        row: reminderRow({ overrides: { id: 'r3', trigger_kind: 'ci_green', due_at: null } }),
      }),
    ).rejects.toThrow();
    await expect(
      insertRow({
        db,
        table: 'reminders',
        row: reminderRow({
          overrides: {
            id: 'r4',
            trigger_kind: 'agent_done',
            due_at: null,
            target_kind: 'pull_request',
            target_id: 'ledger-core#18',
          },
        }),
      }),
    ).rejects.toThrow();
    await expect(
      insertRow({
        db,
        table: 'reminders',
        row: reminderRow({
          overrides: { id: 'r5', trigger_kind: 'call_end', due_at: null },
        }),
      }),
    ).rejects.toThrow();
    await expect(
      insertRow({
        db,
        table: 'reminders',
        row: reminderRow({ overrides: { id: 'r6', trigger_kind: 'whenever' } }),
      }),
    ).rejects.toThrow();
    await expect(
      insertRow({
        db,
        table: 'reminders',
        row: reminderRow({ overrides: { id: 'r7', kind: 'memo' } }),
      }),
    ).rejects.toThrow();
  });

  it('keeps one meeting per source, event and occurrence, and one unbound meeting per event and occurrence', async () => {
    const db = await makeMigratedTestDatabase();
    await insertRow({ db, table: 'calendar_sources', row: sourceRow({ overrides: {} }) });
    await insertRow({
      db,
      table: 'calendar_sources',
      row: sourceRow({ overrides: { id: 'src-2', label: 'Acme team' } }),
    });
    await insertRow({ db, table: 'meetings', row: meetingRow({ overrides: {} }) });

    await expect(
      insertRow({ db, table: 'meetings', row: meetingRow({ overrides: { id: 'mtg-dup' } }) }),
    ).rejects.toThrow();
    await insertRow({
      db,
      table: 'meetings',
      row: meetingRow({ overrides: { id: 'mtg-moved', occurrence_date: 5000 } }),
    });
    await insertRow({
      db,
      table: 'meetings',
      row: meetingRow({ overrides: { id: 'mtg-other-source', source_id: 'src-2' } }),
    });
    await insertRow({
      db,
      table: 'meetings',
      row: meetingRow({ overrides: { id: 'mtg-unbound-1', source_id: null } }),
    });
    await expect(
      insertRow({
        db,
        table: 'meetings',
        row: meetingRow({ overrides: { id: 'mtg-unbound-2', source_id: null } }),
      }),
    ).rejects.toThrow();
    await insertRow({
      db,
      table: 'meetings',
      row: meetingRow({
        overrides: { id: 'mtg-unbound-3', source_id: null, occurrence_date: 5000 },
      }),
    });
    await expect(
      insertRow({
        db,
        table: 'meetings',
        row: meetingRow({ overrides: { id: 'mtg-bad', event_uid: '' } }),
      }),
    ).rejects.toThrow();
  });

  it('closes the capture states and the segment channels, and keeps one segment per sequence', async () => {
    const db = await makeMigratedTestDatabase();
    await seedMeetingTree({ db });

    await expect(
      insertRow({
        db,
        table: 'meeting_captures',
        row: captureRow({ overrides: { id: 'cap-bad', state: 'done' } }),
      }),
    ).rejects.toThrow();
    await insertRow({
      db,
      table: 'meeting_captures',
      row: captureRow({
        overrides: {
          id: 'cap-free',
          state: 'recording',
          engine: 'future-engine',
          model: 'future-model',
          language: 'xx',
        },
      }),
    });
    await expect(
      insertRow({
        db,
        table: 'meeting_segments',
        row: segmentRow({ overrides: { id: 'seg-bad', seq: 1, channel: 'room' } }),
      }),
    ).rejects.toThrow();
    await expect(
      insertRow({
        db,
        table: 'meeting_segments',
        row: segmentRow({ overrides: { id: 'seg-dup' } }),
      }),
    ).rejects.toThrow();
    await expect(
      insertRow({
        db,
        table: 'meeting_speakers',
        row: speakerRow({ overrides: { id: 'spk-dup' } }),
      }),
    ).rejects.toThrow();
    await expect(
      insertRow({
        db,
        table: 'meeting_reports',
        row: reportRow({ overrides: { id: 'rep-dup', summary: 'Again.' } }),
      }),
    ).rejects.toThrow();
  });

  it('deletes captures, segments, speakers and the report with their meeting and keeps the reminder', async () => {
    const db = await makeMigratedTestDatabase();
    await db.execute('PRAGMA foreign_keys = ON');
    await seedWorkspace({ db });
    await seedMeetingTree({ db });
    await insertRow({
      db,
      table: 'reminders',
      row: reminderRow({
        overrides: {
          id: 'todo-1',
          kind: 'todo',
          trigger_kind: 'none',
          due_at: null,
          meeting_id: 'mtg-1',
          offset_ms: 4000,
          repo_path: '/tmp/ledger-core',
        },
      }),
    });

    await db.execute("DELETE FROM meetings WHERE id = 'mtg-1'");

    expect(await countOf({ db, table: 'meeting_captures' })).toBe(0);
    expect(await countOf({ db, table: 'meeting_segments' })).toBe(0);
    expect(await countOf({ db, table: 'meeting_speakers' })).toBe(0);
    expect(await countOf({ db, table: 'meeting_reports' })).toBe(0);
    expect(await db.select('SELECT id, meeting_id, repo_path FROM reminders')).toEqual([
      { id: 'todo-1', meeting_id: null, repo_path: '/tmp/ledger-core' },
    ]);
    expect(await foreignKeyViolations(db)).toEqual([]);
  });

  it('never deletes a meeting when its calendar source goes', async () => {
    const db = await makeMigratedTestDatabase();
    await db.execute('PRAGMA foreign_keys = ON');
    await seedMeetingTree({ db });

    await db.execute("DELETE FROM calendar_sources WHERE id = 'src-1'");

    expect(await db.select('SELECT id, source_id FROM meetings')).toEqual([
      { id: 'mtg-1', source_id: null },
    ]);
    expect(await countOf({ db, table: 'meeting_segments' })).toBe(1);
    expect(await countOf({ db, table: 'meeting_reports' })).toBe(1);
  });

  it('keeps both meetings when two sources that hold the same occurrence are disconnected', async () => {
    const db = await makeMigratedTestDatabase();
    await db.execute('PRAGMA foreign_keys = ON');
    await insertRow({ db, table: 'calendar_sources', row: sourceRow({ overrides: {} }) });
    await insertRow({
      db,
      table: 'calendar_sources',
      row: sourceRow({ overrides: { id: 'src-2', label: 'Acme team' } }),
    });
    await insertRow({ db, table: 'meetings', row: meetingRow({ overrides: {} }) });
    await insertRow({
      db,
      table: 'meetings',
      row: meetingRow({ overrides: { id: 'mtg-2', source_id: 'src-2' } }),
    });
    await insertRow({ db, table: 'meeting_captures', row: captureRow({ overrides: {} }) });

    await db.execute("DELETE FROM calendar_sources WHERE id = 'src-1'");
    await db.execute("DELETE FROM calendar_sources WHERE id = 'src-2'");

    expect(await db.select('SELECT id, source_id, event_uid FROM meetings ORDER BY id')).toEqual([
      { id: 'mtg-1', source_id: null, event_uid: 'standup@northwind.example' },
      { id: 'mtg-2', source_id: null, event_uid: 'standup@northwind.example#mtg-2' },
    ]);
    expect(await countOf({ db, table: 'meeting_captures' })).toBe(1);
  });

  it('rolls the whole rebuild back when a table it adds already exists', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 247 });
    await seedWorkspace({ db });
    await insertRow({ db, table: 'reminders', row: reminderRow({ overrides: {} }) });
    await db.exec('CREATE TABLE meeting_reports (id TEXT PRIMARY KEY)');
    const before = await columnsOf({ db, table: 'reminders' });

    await expect(migrateThrough({ db, version: 248 })).rejects.toThrow();

    expect(await columnsOf({ db, table: 'reminders' })).toEqual(before);
    expect(await columnsOf({ db, table: 'meetings' })).toEqual([]);
    expect(await countOf({ db, table: 'reminders' })).toBe(1);
    expect(await db.select('SELECT version FROM schema_version WHERE version >= 248')).toEqual([]);
    expect(await db.select("SELECT name FROM sqlite_master WHERE name = 'reminders_new'")).toEqual(
      [],
    );
  });

  it('runs as one segment so a crash leaves 247 or 248 and nothing between', () => {
    const migration = migrations.find((candidate) => candidate.version === 248);

    expect(migration?.sql).toBe(m248CaptureMeetings);
    expect(m248CaptureMeetings.match(/PRAGMA\s+foreign_keys\s*=\s*OFF/gi)).toHaveLength(1);
    expect(m248CaptureMeetings.match(/PRAGMA\s+foreign_keys\s*=\s*ON/gi)).toHaveLength(1);
  });
});
