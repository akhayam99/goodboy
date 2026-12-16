import type { VoiceHistoryRecord } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { listVoiceHistory, saveVoiceHistory, stopRunningVoiceHistory } from './voice-history';

const merge: VoiceHistoryRecord = {
  id: 'plan-merge',
  said: 'mergia la PR dei webhook e archivia la sessione',
  language: 'it',
  source: 'voice',
  outcome: '2 steps done · Merge cannot be undone',
  status: 'done',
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
  createdAt: '2026-12-15T11:06:00.000Z',
};

const typed: VoiceHistoryRecord = {
  id: 'plan-theme',
  said: 'switch to light theme',
  language: null,
  source: 'typed',
  outcome: 'Theme set to light',
  status: 'done',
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
  createdAt: '2026-12-15T11:12:00.000Z',
};

describe('voice history', () => {
  it('creates the table with the columns of migration 261', async () => {
    const db = await makeMigratedTestDatabase();
    const columns = await db.select<{ name: string }>('PRAGMA table_info(voice_history)');

    expect(columns.map((column) => column.name)).toEqual([
      'id',
      'said',
      'language',
      'source',
      'outcome',
      'status',
      'steps',
      'created_at',
      'updated_at',
    ]);
  });

  it('stores a command with its steps, ids and undo call, newest first', async () => {
    const db = await makeMigratedTestDatabase();
    await saveVoiceHistory({ db, record: merge });
    await saveVoiceHistory({ db, record: typed });

    expect(await listVoiceHistory({ db })).toEqual([typed, merge]);
  });

  it('keeps the outcome words of a step across a restart', async () => {
    const db = await makeMigratedTestDatabase();
    const [first, second] = merge.steps;
    const worded: VoiceHistoryRecord = {
      ...merge,
      steps: [
        { ...first!, keptNoun: 'merge' },
        { ...second!, restoredText: 'Session restored' },
      ],
    };
    await saveVoiceHistory({ db, record: worded });

    expect(await listVoiceHistory({ db })).toEqual([worded]);
  });

  it('updates the outcome and the steps of the same command in place', async () => {
    const db = await makeMigratedTestDatabase();
    await saveVoiceHistory({ db, record: { ...merge, status: 'running', outcome: 'Step 1 of 2' } });
    await saveVoiceHistory({ db, record: { ...merge, status: 'undone', outcome: 'Undone' } });

    const rows = await listVoiceHistory({ db });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.status).toBe('undone');
    expect(rows[0]?.outcome).toBe('Undone');
    expect(rows[0]?.said).toBe(merge.said);
  });

  it('marks a command that was running when the app quit as stopped', async () => {
    const db = await makeMigratedTestDatabase();
    await saveVoiceHistory({ db, record: { ...merge, status: 'running' } });
    await saveVoiceHistory({ db, record: typed });

    await stopRunningVoiceHistory({ db });

    const statuses = (await listVoiceHistory({ db })).map((record) => record.status);
    expect(statuses).toEqual(['done', 'stopped']);
  });

  it('reads damaged steps as none and skips a row with an unknown status', async () => {
    const db = await makeMigratedTestDatabase();
    await saveVoiceHistory({ db, record: merge });
    await saveVoiceHistory({ db, record: typed });
    await db.execute('UPDATE voice_history SET steps = ? WHERE id = ?', ['not json', merge.id]);
    await db.execute('UPDATE voice_history SET status = ? WHERE id = ?', ['lost', typed.id]);

    const rows = await listVoiceHistory({ db });
    expect(rows.map((record) => record.id)).toEqual([merge.id]);
    expect(rows[0]?.steps).toEqual([]);
  });

  it('drops a step whose undo call has a value it cannot replay', async () => {
    const db = await makeMigratedTestDatabase();
    await saveVoiceHistory({ db, record: typed });
    const broken = JSON.stringify([
      { ...typed.steps[0], inverse: { commandId: 'theme.set', args: { theme: [1] } } },
    ]);
    await db.execute('UPDATE voice_history SET steps = ?', [broken]);

    expect((await listVoiceHistory({ db }))[0]?.steps[0]?.inverse).toBeNull();
  });

  it('keeps the newest 200 commands', async () => {
    const db = await makeMigratedTestDatabase();
    for (let index = 0; index < 203; index += 1) {
      const minute = String(index % 60).padStart(2, '0');
      const hour = String(Math.floor(index / 60)).padStart(2, '0');
      await saveVoiceHistory({
        db,
        record: {
          ...typed,
          id: `plan-${index}`,
          createdAt: `2026-12-15T${hour}:${minute}:00.000Z`,
        },
      });
    }

    const rows = await listVoiceHistory({ db });
    expect(rows).toHaveLength(200);
    expect(rows.at(-1)?.id).toBe('plan-3');
  });
});
