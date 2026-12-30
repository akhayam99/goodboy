import type { VoiceTurnRecord } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  deleteVoiceTurnsOfWorkspace,
  listVoiceTurns,
  saveVoiceTurn,
  stopRunningVoiceTurns,
} from './voice-turns';

const WORKSPACE = 'workspace-harborline';

const merge: VoiceTurnRecord = {
  id: 'turn-merge',
  threadId: 'thread-1',
  workspaceId: WORKSPACE,
  origin: 'user',
  source: 'voice',
  said: 'mergia la PR di payments-api e archivia la sessione',
  languages: ['it'],
  place: {
    label: 'Pull requests',
    refs: [{ kind: 'pullRequest', id: 'payments-api#318', label: 'payments-api#318' }],
  },
  status: 'done',
  outcome: '2 steps done',
  isTainted: false,
  steps: [
    {
      index: 0,
      commandId: 'pullRequest.merge',
      text: 'Merge pull request payments-api#318',
      status: 'done',
      reason: null,
      touched: [{ kind: 'pullRequest', id: 'payments-api#318' }],
      inverse: null,
    },
    {
      index: 1,
      commandId: 'session.archive',
      text: 'Archive session Retry webhooks without double credit',
      status: 'done',
      reason: null,
      touched: [{ kind: 'session', id: 'session-webhooks' }],
      inverse: { commandId: 'session.unarchive', args: { sessionId: 'session-webhooks' } },
    },
  ],
  items: [
    {
      kind: 'read',
      tool: 'look.pullRequest',
      label: 'Looked at the pull request',
      concluded: 'payments-api#318 is green',
      isUntrusted: false,
    },
    { kind: 'action', stepIndex: 0 },
    { kind: 'action', stepIndex: 1 },
    {
      kind: 'answer',
      markdown: 'Merged **payments-api#318**.',
      refs: [{ kind: 'pullRequest', id: 'payments-api#318', label: 'payments-api#318' }],
      asOf: '2026-12-15T11:06:00.000Z',
    },
    { kind: 'end', text: 'The rest did not work.', isStopped: true },
    { kind: 'end', text: 'Done.' },
  ],
  createdAt: '2026-12-15T11:06:00.000Z',
};

const typed: VoiceTurnRecord = {
  id: 'turn-theme',
  threadId: null,
  workspaceId: null,
  origin: 'user',
  source: 'typed',
  said: 'switch to light theme',
  languages: [],
  place: { label: '', refs: [] },
  status: 'done',
  outcome: 'Theme set to light',
  isTainted: false,
  steps: [
    {
      index: 0,
      commandId: 'theme.set',
      text: 'Switch to light theme',
      status: 'done',
      reason: null,
      touched: [],
      inverse: { commandId: 'theme.set', args: { theme: 'dark' } },
    },
  ],
  items: [],
  createdAt: '2026-12-15T11:12:00.000Z',
};

const seedWorkspace = async (): Promise<Awaited<ReturnType<typeof makeMigratedTestDatabase>>> => {
  const db = await makeMigratedTestDatabase();
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, 'Harborline', 'harborline', 1, 1)`,
    [WORKSPACE],
  );
  return db;
};

type AllParams = {
  readonly db: Awaited<ReturnType<typeof makeMigratedTestDatabase>>;
};

const savedTurns = async ({ db }: AllParams): Promise<ReadonlyArray<VoiceTurnRecord>> => [
  ...(await listVoiceTurns({ db, workspaceId: null })),
  ...(await listVoiceTurns({ db, workspaceId: WORKSPACE })),
];

describe('voice turns', () => {
  it('saves a turn with its place, steps and items and reads it back', async () => {
    const db = await seedWorkspace();
    await saveVoiceTurn({ db, record: merge });
    await saveVoiceTurn({ db, record: typed });

    expect(await savedTurns({ db })).toEqual([typed, merge]);
  });

  it('lists the turns of one workspace, and the turns with no workspace apart', async () => {
    const db = await seedWorkspace();
    await saveVoiceTurn({ db, record: merge });
    await saveVoiceTurn({ db, record: typed });
    await db.execute(
      `INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('workspace-northwind', 'Northwind', 'northwind', 1, 1)`,
    );
    await saveVoiceTurn({
      db,
      record: { ...merge, id: 'turn-other', workspaceId: 'workspace-northwind' },
    });

    const rows = await listVoiceTurns({ db, workspaceId: WORKSPACE });
    expect(rows.map((record) => record.id)).toEqual(['turn-merge']);
    const unowned = await listVoiceTurns({ db, workspaceId: null });
    expect(unowned.map((record) => record.id)).toEqual(['turn-theme']);
  });

  it('writes the same turn once when two windows save it', async () => {
    const db = await seedWorkspace();
    await Promise.all([
      saveVoiceTurn({ db, record: { ...merge, status: 'running', outcome: 'Step 1 of 2' } }),
      saveVoiceTurn({ db, record: { ...merge, status: 'running', outcome: 'Step 1 of 2' } }),
    ]);
    await saveVoiceTurn({ db, record: merge });

    const rows = await savedTurns({ db });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual(merge);
  });

  it('saves the longer words when a later save of the same turn joined more to them', async () => {
    const db = await seedWorkspace();
    await saveVoiceTurn({ db, record: { ...typed, said: 'switch to', status: 'running' } });
    await saveVoiceTurn({ db, record: typed });

    const rows = await savedTurns({ db });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.said).toBe('switch to light theme');
  });

  it('saves the question a step asked and reads it back', async () => {
    const db = await seedWorkspace();
    const [step] = typed.steps;
    const asked = {
      ...typed,
      steps: step === undefined ? [] : [{ ...step, askedText: 'Switch?' }],
    };
    await saveVoiceTurn({ db, record: asked });

    expect((await savedTurns({ db }))[0]?.steps[0]?.askedText).toBe('Switch?');
  });

  it('keeps the turn tainted once any round read untrusted text', async () => {
    const db = await seedWorkspace();
    await saveVoiceTurn({ db, record: { ...merge, isTainted: true } });
    await saveVoiceTurn({ db, record: { ...merge, isTainted: false } });

    expect((await savedTurns({ db }))[0]?.isTainted).toBe(true);
  });

  it('keeps the workspace a turn was first written with', async () => {
    const db = await seedWorkspace();
    await saveVoiceTurn({ db, record: merge });
    await saveVoiceTurn({ db, record: { ...merge, workspaceId: null, threadId: null } });

    const [row] = await savedTurns({ db });
    expect(row?.workspaceId).toBe(WORKSPACE);
    expect(row?.threadId).toBe('thread-1');
  });

  it('marks as stopped only a running turn last written before the given time', async () => {
    const db = await seedWorkspace();
    await saveVoiceTurn({ db, record: { ...merge, status: 'running' } });
    await saveVoiceTurn({ db, record: typed });

    await stopRunningVoiceTurns({ db, before: Date.now() - 60_000 });
    expect((await savedTurns({ db })).map((record) => record.status)).toEqual(['done', 'running']);

    await stopRunningVoiceTurns({ db, before: Date.now() + 1 });

    const statuses = (await savedTurns({ db })).map((record) => record.status);
    expect(statuses).toEqual(['done', 'stopped']);
  });

  it('reads damaged steps and items as none and skips a row with an unknown status', async () => {
    const db = await seedWorkspace();
    await saveVoiceTurn({ db, record: merge });
    await saveVoiceTurn({ db, record: typed });
    await db.execute('UPDATE voice_turns SET steps = ?, items = ? WHERE id = ?', [
      'not json',
      '{}',
      merge.id,
    ]);
    await db.execute('UPDATE voice_turns SET status = ? WHERE id = ?', ['lost', typed.id]);

    const rows = await savedTurns({ db });
    expect(rows.map((record) => record.id)).toEqual([merge.id]);
    expect(rows[0]?.steps).toEqual([]);
    expect(rows[0]?.items).toEqual([]);
  });

  it('drops an item it cannot read and keeps the rest', async () => {
    const db = await seedWorkspace();
    await saveVoiceTurn({ db, record: merge });
    await db.execute('UPDATE voice_turns SET items = ?', [
      JSON.stringify([{ kind: 'unknown' }, { kind: 'end', text: 'Done.' }]),
    ]);

    expect((await savedTurns({ db }))[0]?.items).toEqual([{ kind: 'end', text: 'Done.' }]);
  });

  it('keeps the newest 1000 turns per workspace', async () => {
    const db = await seedWorkspace();
    for (let index = 0; index < 1003; index += 1) {
      await saveVoiceTurn({
        db,
        record: {
          ...merge,
          id: `turn-${String(index).padStart(4, '0')}`,
          createdAt: new Date(Date.UTC(2026, 11, 15, 0, 0, index)).toISOString(),
        },
      });
    }

    const rows = await listVoiceTurns({ db, workspaceId: WORKSPACE });
    expect(rows).toHaveLength(1000);
    expect(rows.at(-1)?.id).toBe('turn-0003');
  });

  it('clears the turns of one workspace and keeps the rest', async () => {
    const db = await seedWorkspace();
    await saveVoiceTurn({ db, record: merge });
    await saveVoiceTurn({ db, record: { ...merge, id: 'turn-old', workspaceId: null } });
    await saveVoiceTurn({ db, record: { ...merge, id: 'turn-live', status: 'running' } });

    await deleteVoiceTurnsOfWorkspace({ db, workspaceId: WORKSPACE });

    const rows = await savedTurns({ db });
    expect(rows.map((record) => record.id).sort()).toEqual(['turn-live', 'turn-old']);
  });
});
