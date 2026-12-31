// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSetting } from '@goodboy/db';
import { AUTO_SEED_SESSION, seedAutoSession } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type AgentId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { readAutoLevel } from '../../../store/runtime/auto/level/readAutoLevel';
import { autoLevelSetting } from '../../../store/runtime/auto/level/autoLevelSetting';
import { writeAutoLevel } from '../../../store/runtime/auto/level/writeAutoLevel';
import { runRouteOf, type RunRouteFacts } from './runRouteOf';
import { startRoutedRun } from './startRoutedRun';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const AGENT = brandId<AgentId>({ value: 'agent-ledger-core' });
const MISSING = brandId<SessionId>({ value: 'session-notify-relay' });

const FACTS: RunRouteFacts = {
  text: 'Why does the ledger-core importer drop rows?',
  presets: [],
  lastPresetId: null,
  hasTask: false,
  mountCount: 1,
  pullRequest: null,
  fileCount: 0,
};

type StoryState = ReturnType<StoryStore['getState']>;

let useAppStore: StoryStore;

const result = runRouteOf({ facts: FACTS });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ browser_cover_end: null });
  await openStorySqlite();
  await seedAutoSession({ db: storySqlite() });
  useAppStore.setState({
    sessions: [
      aSession({ id: AUTO_SEED_SESSION, workspaceId: WORKSPACE }),
      aSession({ id: MISSING, workspaceId: WORKSPACE }),
    ],
    workspaceOverrides: {},
    settings: {},
  });
});

const mockSpawn = () => {
  const spawnAgent = vi.fn<StoryState['spawnAgent']>(async () => AGENT);
  useAppStore.setState({ spawnAgent });
  return spawnAgent;
};

describe('startRoutedRun stores the Auto level', () => {
  it('writes the picked level for the session before the lead starts', async () => {
    const spawnAgent = mockSpawn();
    spawnAgent.mockImplementationOnce(async () => {
      expect(
        await readAutoLevel({ db: storySqlite(), target: { sessionId: AUTO_SEED_SESSION } }),
      ).toBe(1);
      return AGENT;
    });

    await startRoutedRun({ sessionId: AUTO_SEED_SESSION, result, level: 1 });

    expect(spawnAgent).toHaveBeenCalledTimes(1);
    expect(
      await readAutoLevel({ db: storySqlite(), target: { sessionId: AUTO_SEED_SESSION } }),
    ).toBe(1);
  });

  it('writes nothing when no level was picked, so the workspace default applies', async () => {
    mockSpawn();
    await writeAutoLevel({ db: storySqlite(), target: { workspaceId: WORKSPACE }, level: 4 });

    await startRoutedRun({ sessionId: AUTO_SEED_SESSION, result });

    expect(
      await readAutoLevel({ db: storySqlite(), target: { sessionId: AUTO_SEED_SESSION } }),
    ).toBe(4);
  });

  it('does not start the lead and keeps the old level when the write fails', async () => {
    const spawnAgent = mockSpawn();
    await writeAutoLevel({ db: storySqlite(), target: { workspaceId: WORKSPACE }, level: 4 });

    await expect(startRoutedRun({ sessionId: MISSING, result, level: 1 })).rejects.toThrow(
      'The session no longer exists.',
    );

    expect(spawnAgent).not.toHaveBeenCalled();
    expect(
      await readAutoLevel({ db: storySqlite(), target: { sessionId: AUTO_SEED_SESSION } }),
    ).toBe(4);
  });

  it('ignores a plan default an older build saved and keeps the level as it was', async () => {
    mockSpawn();
    await writeAutoLevel({ db: storySqlite(), target: { workspaceId: WORKSPACE }, level: 4 });
    await setSetting(storySqlite(), `runs.defaultShape.${WORKSPACE}`, 'plan');
    await setSetting(storySqlite(), `runs.defaultShape.session.${AUTO_SEED_SESSION}`, 'plan');

    await startRoutedRun({ sessionId: AUTO_SEED_SESSION, result });

    expect(
      await readAutoLevel({ db: storySqlite(), target: { sessionId: AUTO_SEED_SESSION } }),
    ).toBe(4);
  });

  it('starts a Lead in the named session with the picked level and limit', async () => {
    const spawnAgent = mockSpawn();

    await startRoutedRun({
      sessionId: AUTO_SEED_SESSION,
      result,
      level: 1,
      limit: { usd: 12, source: 'run' },
    });

    expect(spawnAgent).toHaveBeenCalledWith(
      AUTO_SEED_SESSION,
      expect.objectContaining({ kindOverride: 'auto', limitUsd: 12 }),
    );
    expect(
      await readAutoLevel({ db: storySqlite(), target: { sessionId: AUTO_SEED_SESSION } }),
    ).toBe(1);
  });

  it('keeps the level the session had when the lead fails to start', async () => {
    const spawnAgent = mockSpawn();
    spawnAgent.mockRejectedValueOnce(new Error('The provider is not signed in.'));
    await writeAutoLevel({
      db: storySqlite(),
      target: { sessionId: AUTO_SEED_SESSION },
      level: 2,
    });

    await expect(
      startRoutedRun({ sessionId: AUTO_SEED_SESSION, result, level: 5 }),
    ).rejects.toThrow('The provider is not signed in.');

    expect(
      await readAutoLevel({ db: storySqlite(), target: { sessionId: AUTO_SEED_SESSION } }),
    ).toBe(2);
  });

  it('shows the start error and logs the restore failure when the level cannot be put back', async () => {
    const spawnAgent = mockSpawn();
    spawnAgent.mockRejectedValueOnce(new Error('The provider is not signed in.'));
    await writeAutoLevel({
      db: storySqlite(),
      target: { sessionId: AUTO_SEED_SESSION },
      level: 2,
    });
    const changeAutoLevel = useAppStore.getState().changeAutoLevel;
    const failingChange = vi
      .fn<StoryState['changeAutoLevel']>()
      .mockImplementationOnce(changeAutoLevel)
      .mockRejectedValueOnce(new Error('database is locked'));
    useAppStore.setState({ changeAutoLevel: failingChange });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(
      startRoutedRun({ sessionId: AUTO_SEED_SESSION, result, level: 5 }),
    ).rejects.toThrow('The provider is not signed in.');

    expect(failingChange).toHaveBeenCalledTimes(2);
    expect(logged).toHaveBeenCalledWith(
      expect.stringContaining('restore the Auto level'),
      expect.objectContaining({ message: 'database is locked' }),
    );
    logged.mockRestore();
  });

  it('gives a session with no level of its own back to the workspace when the lead fails to start', async () => {
    const spawnAgent = mockSpawn();
    spawnAgent.mockRejectedValueOnce(new Error('The provider is not signed in.'));
    await writeAutoLevel({ db: storySqlite(), target: { workspaceId: WORKSPACE }, level: 4 });

    await expect(
      startRoutedRun({ sessionId: AUTO_SEED_SESSION, result, level: 1 }),
    ).rejects.toThrow('The provider is not signed in.');

    const { value } = await autoLevelSetting({
      db: storySqlite(),
      target: { sessionId: AUTO_SEED_SESSION },
    });
    expect(value.sessions[AUTO_SEED_SESSION]).toBeUndefined();
    expect(
      await readAutoLevel({ db: storySqlite(), target: { sessionId: AUTO_SEED_SESSION } }),
    ).toBe(4);
    await writeAutoLevel({ db: storySqlite(), target: { workspaceId: WORKSPACE }, level: 2 });
    expect(
      await readAutoLevel({ db: storySqlite(), target: { sessionId: AUTO_SEED_SESSION } }),
    ).toBe(2);
  });
});
