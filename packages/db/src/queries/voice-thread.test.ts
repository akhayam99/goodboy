import type { VoiceThreadRecord } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { listVoiceThreads, saveVoiceThread } from './voice-thread';

const thread: VoiceThreadRecord = {
  id: 'thread-appointments',
  workspaceId: 'ws-northwind',
  startedAt: '2026-12-16T09:00:00.000Z',
  lastAt: '2026-12-16T09:04:00.000Z',
  summary: 'Talked about the new appointments card on ledger-core.',
  focus: [
    { kind: 'pullRequest', id: 'ledger-core#412', label: 'PR #412' },
    { kind: 'session', id: 'session-appointments', label: 'New appointments card' },
  ],
  turns: [
    {
      id: 'plan-1',
      said: 'apri la card nuova degli appuntamenti',
      headline: 'Open session New appointments card',
      outcome: 'Done',
      at: '2026-12-16T09:04:00.000Z',
      tools: ['session.open'],
      rows: [
        { kind: 'session', id: 'session-ledger', label: 'Ledger export' },
        { kind: 'session', id: 'session-notify', label: 'Notify relay' },
      ],
    },
  ],
};

type SeedParams = {
  readonly db: Database;
  readonly id: string;
};

const seedWorkspace = async ({ db, id }: SeedParams): Promise<void> => {
  await db.execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
    [id, id, id],
  );
};

type RacingParams = {
  readonly db: Database;
  readonly before: () => Promise<unknown>;
  readonly times?: number;
};

const racingDatabase = ({ db, before, times = 1 }: RacingParams): Database => {
  let left = times;
  return {
    exec: (sql) => db.exec(sql),
    select: (sql, params) => db.select(sql, params),
    transaction: (params) => db.transaction(params),
    execute: async (sql, params) => {
      if (left > 0 && /^\s*(?:UPDATE|INSERT INTO) voice_threads/.test(sql)) {
        left -= 1;
        await before();
      }
      return db.execute(sql, params);
    },
  };
};

type TurnParams = {
  readonly id: string;
};

const turnOf = ({ id }: TurnParams): VoiceThreadRecord['turns'][number] => ({
  id,
  said: `said ${id}`,
  headline: 'Done',
  outcome: 'Done',
  at: '2026-12-16T09:05:00.000Z',
});

type AppendParams = {
  readonly db: Database;
  readonly id: string;
};

const appendTurn = ({ db, id }: AppendParams): Promise<VoiceThreadRecord | null> =>
  saveVoiceThread({
    db,
    id: thread.id,
    change: ({ stored }) =>
      stored === null ? null : { ...stored, turns: [...stored.turns, turnOf({ id })] },
  });

describe('a thread two windows write', () => {
  it('reads the row again and applies its change when another write came first', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    await saveVoiceThread({ db, id: thread.id, change: () => thread });
    const racing = racingDatabase({ db, before: () => appendTurn({ db, id: 'other-window' }) });

    const saved = await appendTurn({ db: racing, id: 'this-window' });

    const [row] = await listVoiceThreads({ db, workspaceId: 'ws-northwind' });
    expect(row?.turns.map((turn) => turn.id)).toEqual(['plan-1', 'other-window', 'this-window']);
    expect(saved).toEqual(row);
  });

  it('keeps the row another window made first under the same id', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    const racing = racingDatabase({
      db,
      before: () => saveVoiceThread({ db, id: thread.id, change: () => thread }),
    });

    await saveVoiceThread({
      db: racing,
      id: thread.id,
      change: ({ stored }) => ({
        ...(stored ?? { ...thread, turns: [] }),
        summary: 'Second writer.',
      }),
    });

    const [row] = await listVoiceThreads({ db, workspaceId: 'ws-northwind' });
    expect(row?.turns).toEqual(thread.turns);
    expect(row?.summary).toBe('Second writer.');
  });

  it('writes nothing when the change has nothing to write', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });

    expect(await saveVoiceThread({ db, id: thread.id, change: () => null })).toBeNull();
    expect(await listVoiceThreads({ db, workspaceId: 'ws-northwind' })).toEqual([]);
  });

  it('gives up with an error after a few tries, and leaves the other write in place', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    await saveVoiceThread({ db, id: thread.id, change: () => thread });
    let count = 0;
    const racing = racingDatabase({
      db,
      times: 99,
      before: () => {
        count += 1;
        return appendTurn({ db, id: `other-${count}` });
      },
    });

    await expect(appendTurn({ db: racing, id: 'this-window' })).rejects.toThrow(
      'The conversation changed in another window',
    );

    const [row] = await listVoiceThreads({ db, workspaceId: 'ws-northwind' });
    expect(row?.turns.map((turn) => turn.id)).not.toContain('this-window');
    expect(count).toBe(4);
  });
});

describe('voice threads', () => {
  it('stores a thread with its summary, focus and turns', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    await saveVoiceThread({ db, id: thread.id, change: () => thread });

    expect(await listVoiceThreads({ db, workspaceId: 'ws-northwind' })).toEqual([thread]);
  });

  it('updates the same thread in place and lists the newest first', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    await saveVoiceThread({ db, id: thread.id, change: () => thread });
    const next = { ...thread, id: 'thread-next', lastAt: '2026-12-16T10:00:00.000Z', turns: [] };
    await saveVoiceThread({ db, id: next.id, change: () => next });
    await saveVoiceThread({
      db,
      id: thread.id,
      change: ({ stored }) => (stored === null ? null : { ...stored, summary: 'Folded.' }),
    });

    const rows = await listVoiceThreads({ db, workspaceId: 'ws-northwind' });
    expect(rows.map((row) => row.id)).toEqual(['thread-next', 'thread-appointments']);
    expect(rows[1]?.summary).toBe('Folded.');
  });

  it('keeps the threads of one workspace apart from another', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    await seedWorkspace({ db, id: 'ws-cascadia' });
    await saveVoiceThread({ db, id: thread.id, change: () => thread });

    expect(await listVoiceThreads({ db, workspaceId: 'ws-cascadia' })).toEqual([]);
  });

  it('drops the threads of a deleted workspace', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    await saveVoiceThread({ db, id: thread.id, change: () => thread });
    await db.execute('DELETE FROM workspaces WHERE id = ?', ['ws-northwind']);

    expect(await listVoiceThreads({ db, workspaceId: 'ws-northwind' })).toEqual([]);
  });

  it('reads a damaged focus or turn list as empty', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    await saveVoiceThread({ db, id: thread.id, change: () => thread });
    await db.execute("UPDATE voice_threads SET focus = 'not json', turns = '[{\"id\":1}]'");

    const [row] = await listVoiceThreads({ db, workspaceId: 'ws-northwind' });
    expect(row?.focus).toEqual([]);
    expect(row?.turns).toEqual([]);
  });
});
