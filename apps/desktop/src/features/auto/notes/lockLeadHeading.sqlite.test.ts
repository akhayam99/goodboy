import type { Database } from '@goodboy/db';
import { makeMigratedTestDatabase } from '@goodboy/db/test-helpers';
import { brandId, type SessionId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../test/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../test/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../test/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../test/storyHarness')).dbLibModuleMock(),
);

import { tauriDatabase } from '../../../shared/lib/db';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../test/storyHarness';
import { lockLeadHeading } from './lockLeadHeading';

const SESSION = brandId<SessionId>({ value: 'session-lead' });
const LOCKS = 'lead_locked_headings';

let useAppStore: StoryStore;
let db: Database;

type StoredParams = {
  readonly value: string;
};

const storeLocks = async ({ value }: StoredParams): Promise<void> => {
  await db.execute(
    'INSERT INTO context_slots (session_id, key, value, enabled) VALUES (?, ?, ?, 1)',
    [SESSION, LOCKS, value],
  );
};

const persistedLocks = async (): Promise<string | null> => {
  const rows = await db.select<{ value: string }>(
    'SELECT value FROM context_slots WHERE session_id = ? AND key = ?',
    [SESSION, LOCKS],
  );
  return rows[0]?.value ?? null;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

describe('lockLeadHeading', () => {
  beforeEach(async () => {
    db = await makeMigratedTestDatabase();
    await db.execute(
      `INSERT INTO workspaces (id, name, slug, created_at, updated_at)
       VALUES ('workspace-harborline', 'Harborline', 'harborline', 1, 1)`,
    );
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
       VALUES (?, 'workspace-harborline', 'goal', 'idle', 1, 1)`,
      [SESSION],
    );
    vi.mocked(tauriDatabase.execute).mockImplementation((sql, params) => db.execute(sql, params));
    vi.mocked(tauriDatabase.select).mockImplementation((sql, params) => db.select(sql, params));
    await resetStoryStore();
    useAppStore.setState({ sessionSlots: { [SESSION]: [] } });
  });

  it('stores the heading and keeps the ones already locked', async () => {
    await lockLeadHeading({ sessionId: SESSION, heading: 'Constraints' });
    await lockLeadHeading({ sessionId: SESSION, heading: 'Failed' });

    expect(await persistedLocks()).toBe('Constraints,Failed');
    expect(useAppStore.getState().sessionSlots[SESSION]).toEqual([
      { key: LOCKS, value: 'Constraints,Failed', enabled: true },
    ]);
  });

  it('keeps both locks when two saves start from the same snapshot', async () => {
    await Promise.all([
      lockLeadHeading({ sessionId: SESSION, heading: 'Constraints' }),
      lockLeadHeading({ sessionId: SESSION, heading: 'Failed' }),
    ]);

    expect((await persistedLocks())?.split(',').sort()).toEqual(['Constraints', 'Failed']);
    expect(useAppStore.getState().sessionSlots[SESSION]).toEqual([
      { key: LOCKS, value: 'Constraints,Failed', enabled: true },
    ]);
  });

  it('keeps a lock another window stored', async () => {
    await storeLocks({ value: 'Failed' });

    await lockLeadHeading({ sessionId: SESSION, heading: 'Constraints' });

    expect(await persistedLocks()).toBe('Failed,Constraints');
    expect(useAppStore.getState().sessionSlots[SESSION]).toEqual([
      { key: LOCKS, value: 'Constraints,Failed', enabled: true },
    ]);
  });

  it('writes nothing for a heading that is already locked', async () => {
    await lockLeadHeading({ sessionId: SESSION, heading: 'Constraints' });
    vi.mocked(tauriDatabase.execute).mockClear();

    await lockLeadHeading({ sessionId: SESSION, heading: 'Constraints' });

    expect(tauriDatabase.execute).not.toHaveBeenCalled();
  });

  it('leaves the store alone when the write fails', async () => {
    vi.mocked(tauriDatabase.execute).mockRejectedValueOnce(new Error('disk full'));

    await expect(lockLeadHeading({ sessionId: SESSION, heading: 'Constraints' })).rejects.toThrow(
      'disk full',
    );

    expect(useAppStore.getState().sessionSlots[SESSION]).toEqual([]);
  });
});
