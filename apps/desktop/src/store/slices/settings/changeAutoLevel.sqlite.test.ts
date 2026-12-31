// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AutoLevel } from '@goodboy/core/auto';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { AUTO_SEED_SESSION, seedAutoSession } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { readAutoLevel } from '../../runtime/auto/level/readAutoLevel';
import { writeAutoLevel } from '../../runtime/auto/level/writeAutoLevel';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION = { sessionId: AUTO_SEED_SESSION };
const NEWER_LANDS_FIRST_MS = 40;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await seedAutoSession({ db: storySqlite() });
  await writeAutoLevel({ db: storySqlite(), target: SESSION, level: 3 });
  stubStoryInvoke({ browser_cover_end: null });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type HoldParams = {
  readonly level: AutoLevel;
  readonly until: AutoLevel;
};

type EntryParams = {
  readonly level: AutoLevel;
};

const sessionEntryOf = ({ level }: EntryParams): string => `"${AUTO_SEED_SESSION}":${level}`;

const holdWriteOf = ({ level, until }: HoldParams) => {
  const db = storySqlite();
  const real = db.execute.bind(db);
  let isHeld = false;
  let release: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    release = resolve;
  });
  vi.spyOn(db, 'execute').mockImplementation(async (sql, args) => {
    const isUpdate = sql.startsWith('UPDATE workspace_values');
    const written = String(args?.[0] ?? '');
    if (isUpdate && !isHeld && written.includes(sessionEntryOf({ level }))) {
      isHeld = true;
      await Promise.race([
        opened,
        new Promise<void>((resolve) => setTimeout(resolve, NEWER_LANDS_FIRST_MS)),
      ]);
    }
    const result = await real(sql, args);
    if (isUpdate && written.includes(sessionEntryOf({ level: until }))) {
      release();
    }
    return result;
  });
};

const coverEnds = () =>
  storySpies.tauriInvoke.mock.calls
    .filter(([name]) => name === 'browser_cover_end')
    .map(([, args]) => args);

describe('changeAutoLevel', () => {
  it('ends the wide yes before the write and once more after it, for a start in between', async () => {
    const { changeAutoLevel } = useAppStore.getState();
    const target = { workspaceId: WORKSPACE, sessionId: AUTO_SEED_SESSION };

    await changeAutoLevel({ ...target, level: 5 });
    expect(coverEnds()).toEqual([]);
    await changeAutoLevel({ ...target, level: 4 });
    const ended = { args: { sessionIds: [AUTO_SEED_SESSION] } };
    expect(coverEnds()).toEqual([ended, ended]);
  });

  it('ends it for the sessions that follow the workspace, read or not, not for one with its own level', async () => {
    const follows = buildStorySession({ id: nextSessionId(), workspaceId: WORKSPACE });
    const own = buildStorySession({ id: AUTO_SEED_SESSION, workspaceId: WORKSPACE });
    const elsewhere = buildStoryWorkspace({ id: nextWorkspaceId(), slug: 'northwind' });
    const other = buildStorySession({ id: nextSessionId(), workspaceId: elsewhere.id });
    await insertWorkspace({ db: storySqlite(), workspace: elsewhere });
    await insertSession(storySqlite(), follows);
    await insertSession(storySqlite(), other);
    useAppStore.setState({ sessions: [own] });

    await useAppStore
      .getState()
      .changeAutoLevel({ workspaceId: WORKSPACE, sessionId: null, level: 3 });

    const ended = { args: { sessionIds: [follows.id] } };
    expect(coverEnds()).toEqual([ended, ended]);
  });

  it('keeps the level when the wide yes could not be ended', async () => {
    stubStoryInvoke({
      browser_cover_end: () => {
        throw { kind: 'failed', message: 'closed' };
      },
    });
    const lowered = useAppStore
      .getState()
      .changeAutoLevel({ workspaceId: WORKSPACE, sessionId: AUTO_SEED_SESSION, level: 1 });

    await expect(lowered).rejects.toBeDefined();
    expect(await readAutoLevel({ db: storySqlite(), target: SESSION })).toBe(3);
  });

  it('keeps the last pick when an older pick would land after a newer one', async () => {
    holdWriteOf({ level: 1, until: 4 });
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const { changeAutoLevel } = useAppStore.getState();

    const picks = Promise.all([
      changeAutoLevel({ workspaceId: WORKSPACE, sessionId: AUTO_SEED_SESSION, level: 1 }),
      changeAutoLevel({ workspaceId: WORKSPACE, sessionId: AUTO_SEED_SESSION, level: 4 }),
    ]);
    for (let tick = 0; tick <= NEWER_LANDS_FIRST_MS; tick += 1) {
      await vi.advanceTimersByTimeAsync(1);
    }
    await picks;

    expect(await readAutoLevel({ db: storySqlite(), target: SESSION })).toBe(4);
    const held = useAppStore.getState().workspaceValues[WORKSPACE]?.['auto.level'] ?? '';
    expect(JSON.parse(held).sessions[AUTO_SEED_SESSION]).toBe(4);
  });

  it('lets a pick after a failed one write and report only its own failure', async () => {
    const db = storySqlite();
    vi.spyOn(db, 'execute').mockRejectedValueOnce(new Error('disk unavailable'));
    const { changeAutoLevel } = useAppStore.getState();

    const failed = changeAutoLevel({
      workspaceId: WORKSPACE,
      sessionId: AUTO_SEED_SESSION,
      level: 1,
    });
    const next = changeAutoLevel({
      workspaceId: WORKSPACE,
      sessionId: AUTO_SEED_SESSION,
      level: 4,
    });

    await expect(failed).rejects.toThrow('disk unavailable');
    await next;
    expect(await readAutoLevel({ db, target: SESSION })).toBe(4);
  });
});
