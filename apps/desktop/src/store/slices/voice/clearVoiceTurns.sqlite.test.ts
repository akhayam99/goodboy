vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { listVoiceTurns, saveVoiceTurn } from '@goodboy/db/voice-turns';
import { brandId, type VoiceTurnRecord, type WorkspaceId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../storyHarness';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type TurnParams = {
  readonly id: string;
  readonly workspaceId: string | null;
  readonly minute: number;
  readonly status?: VoiceTurnRecord['status'];
};

const turnOf = ({ id, workspaceId, minute, status = 'done' }: TurnParams): VoiceTurnRecord => ({
  id,
  threadId: null,
  workspaceId,
  origin: 'user',
  source: 'typed',
  said: `phrase ${id}`,
  languages: ['en'],
  place: { label: '', refs: [] },
  status,
  outcome: 'Done',
  isTainted: false,
  steps: [],
  items: [],
  createdAt: new Date(Date.UTC(2026, 11, 15, 10, minute)).toISOString(),
});

const seed = async (): Promise<void> => {
  for (const [id, name] of [
    [HARBORLINE, 'Harborline'],
    [NORTHWIND, 'Northwind'],
  ] as const) {
    await storySqlite().execute(
      'INSERT OR IGNORE INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [id, name, name.toLowerCase(), 1, 1],
    );
  }
  for (const record of [
    turnOf({ id: 'h1', workspaceId: HARBORLINE, minute: 1 }),
    turnOf({ id: 'h2', workspaceId: HARBORLINE, minute: 2 }),
    turnOf({ id: 'n1', workspaceId: NORTHWIND, minute: 3 }),
    turnOf({ id: 'old', workspaceId: null, minute: 0 }),
  ]) {
    await saveVoiceTurn({ db: storySqlite(), record });
  }
  await store.getState().loadVoiceTurns({ workspaceId: HARBORLINE });
  await store.getState().loadVoiceTurns({ workspaceId: NORTHWIND });
};

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await seed();
});

const idsInStore = () => voiceTurnListOf({ state: store.getState() }).map((entry) => entry.id);

const idsInDatabase = async () =>
  (
    await Promise.all(
      [HARBORLINE, NORTHWIND, null].map((workspaceId) =>
        listVoiceTurns({ db: storySqlite(), workspaceId }),
      ),
    )
  )
    .flat()
    .map((record) => record.id);

describe('clearing the conversation of one workspace', () => {
  it('deletes the turns of the named workspace and keeps every other turn', async () => {
    const isCleared = await store.getState().clearVoiceTurns({ workspaceId: HARBORLINE });

    expect(isCleared).toBe(true);
    expect(idsInStore().sort()).toEqual(['n1', 'old']);
    expect((await idsInDatabase()).sort()).toEqual(['n1', 'old']);
  });

  it('keeps the old turns and shows the error when the delete fails', async () => {
    injectDbFault({ match: /DELETE FROM voice_turns/ });

    const isCleared = await store.getState().clearVoiceTurns({ workspaceId: HARBORLINE });

    expect(isCleared).toBe(false);
    await vi.waitFor(() =>
      expect(store.getState().notifications.at(-1)?.title).toBe("Couldn't clear the conversation"),
    );
    expect(idsInStore().sort()).toEqual(['h1', 'h2', 'n1', 'old']);
    expect((await idsInDatabase()).sort()).toEqual(['h1', 'h2', 'n1', 'old']);
  });

  it('clears on the second try after a failure', async () => {
    injectDbFault({ match: /DELETE FROM voice_turns/ });
    await store.getState().clearVoiceTurns({ workspaceId: HARBORLINE });

    const isCleared = await store.getState().clearVoiceTurns({ workspaceId: HARBORLINE });

    expect(isCleared).toBe(true);
    expect(idsInStore().sort()).toEqual(['n1', 'old']);
  });
});
