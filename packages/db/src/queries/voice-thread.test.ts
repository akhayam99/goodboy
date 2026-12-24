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

describe('voice threads', () => {
  it('stores a thread with its summary, focus and turns', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    await saveVoiceThread({ db, record: thread });

    expect(await listVoiceThreads({ db, workspaceId: 'ws-northwind' })).toEqual([thread]);
  });

  it('updates the same thread in place and lists the newest first', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    await saveVoiceThread({ db, record: thread });
    const next = { ...thread, id: 'thread-next', lastAt: '2026-12-16T10:00:00.000Z', turns: [] };
    await saveVoiceThread({ db, record: next });
    await saveVoiceThread({ db, record: { ...thread, summary: 'Folded.' } });

    const rows = await listVoiceThreads({ db, workspaceId: 'ws-northwind' });
    expect(rows.map((row) => row.id)).toEqual(['thread-next', 'thread-appointments']);
    expect(rows[1]?.summary).toBe('Folded.');
  });

  it('keeps the threads of one workspace apart from another', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    await seedWorkspace({ db, id: 'ws-cascadia' });
    await saveVoiceThread({ db, record: thread });

    expect(await listVoiceThreads({ db, workspaceId: 'ws-cascadia' })).toEqual([]);
  });

  it('drops the threads of a deleted workspace', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    await saveVoiceThread({ db, record: thread });
    await db.execute('DELETE FROM workspaces WHERE id = ?', ['ws-northwind']);

    expect(await listVoiceThreads({ db, workspaceId: 'ws-northwind' })).toEqual([]);
  });

  it('reads a damaged focus or turn list as empty', async () => {
    const db = await makeMigratedTestDatabase();
    await seedWorkspace({ db, id: 'ws-northwind' });
    await saveVoiceThread({ db, record: thread });
    await db.execute("UPDATE voice_threads SET focus = 'not json', turns = '[{\"id\":1}]'");

    const [row] = await listVoiceThreads({ db, workspaceId: 'ws-northwind' });
    expect(row?.focus).toEqual([]);
    expect(row?.turns).toEqual([]);
  });
});
