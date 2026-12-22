import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  insertSession,
  insertSessionMount,
  insertWorkspace,
  upsertMountPullRequestLink,
} from '@goodboy/db';
import { listVoiceTurns } from '@goodboy/db/voice-turns';
import { listVoiceWatches, saveVoiceWatch } from '@goodboy/db/voice-watches';
import {
  brandId,
  type MountId,
  type SessionId,
  type VoiceWatchThen,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, TEST_NOW } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { checkAwayWatches } from './checkAwayWatches';
import { checkVoiceWatches } from './checkVoiceWatches';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const LEFT = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const FRONT = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const REPOSITORY = 'harborline/payments-api';
const HOUR = 60 * 60 * 1000;

let store: StoryStore;
let mergeState = 'OPEN';
let onView = (): void => undefined;

const hostCalls = () =>
  storySpies.tauriInvoke.mock.calls.filter(([command]) => command === 'gh_run');

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  mergeState = 'OPEN';
  onView = () => undefined;
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: LEFT }) });
  await insertWorkspace({
    db,
    workspace: { ...buildStoryWorkspace({ id: FRONT }), slug: 'northwind' },
  });
  const sessionId = brandId<SessionId>({ value: 'session-webhooks' });
  const mountId = brandId<MountId>({ value: 'mount-payments' });
  await insertSession(db, aSession({ id: sessionId, workspaceId: LEFT }));
  await insertSessionMount({
    db,
    mount: {
      id: mountId,
      sessionId,
      projectId: null,
      worktreePath: '/tmp/payments-api',
      lastWorktreePath: null,
      branch: 'hl/retry-webhooks',
      baseBranch: 'main',
      parallelIndex: 0,
      mountName: 'payments-api',
      repoSlug: REPOSITORY,
      isAttached: true,
      diskState: 'present',
      revision: 1,
      createdAt: TEST_NOW,
      updatedAt: TEST_NOW,
    },
  });
  await upsertMountPullRequestLink({
    db,
    sessionId,
    link: {
      id: 'link-318',
      mountId,
      provider: 'github',
      host: 'github.com',
      repoSlug: REPOSITORY,
      prNumber: 318,
      headBranch: 'hl/retry-webhooks',
      baseBranch: 'main',
      url: `https://github.com/${REPOSITORY}/pull/318`,
      state: 'open',
      snapshot: null,
      mergedHeadSha: null,
      mergedAt: null,
      lastObservedAt: TEST_NOW,
      createdAt: TEST_NOW,
      updatedAt: TEST_NOW,
    },
  });
  stubStoryInvoke({
    gh_run: () => {
      onView();
      return {
        stdout: JSON.stringify({
          number: 318,
          title: 'Retry webhooks',
          url: `https://github.com/${REPOSITORY}/pull/318`,
          state: mergeState,
          isDraft: false,
          mergeable: 'MERGEABLE',
          baseRefName: 'main',
          headRefName: 'hl/retry-webhooks',
          reviewDecision: null,
          updatedAt: '2026-12-15T10:00:00.000Z',
          body: '',
          headRefOid: 'sha-1',
          author: null,
          statusCheckRollup: [],
        }),
        stderr: '',
        exitCode: 0,
      };
    },
  });
  store.setState({ sessions: [], currentSessionId: null, currentWorkspaceId: FRONT });
});

type PlantParams = {
  readonly id: string;
  readonly thenStep?: VoiceWatchThen | null;
  readonly hoursLeft?: number;
  readonly workspaceId?: WorkspaceId;
};

const plant = async ({
  id,
  thenStep = null,
  hoursLeft = 1,
  workspaceId = LEFT,
}: PlantParams): Promise<void> => {
  await storySqlite().execute(
    `INSERT INTO voice_turns (id, workspace_id, origin, source, said, languages, place, status, outcome, is_tainted, steps, items, created_at, updated_at)
     VALUES (?, ?, 'user', 'typed', 'earlier', '[]', '{"label":"","refs":[]}', 'done', 'done', 0, '[]', '[]', 1, 1)`,
    [`turn-${id}`, workspaceId],
  );
  await saveVoiceWatch({
    db: storySqlite(),
    record: {
      id,
      turnId: `turn-${id}`,
      workspaceId,
      condition: {
        kind: 'prMerged',
        ref: { kind: 'pullRequest', id: `${REPOSITORY}#318`, label: 'payments-api#318' },
        expectedSha: 'sha-1',
      },
      thenStep,
      state: 'waiting',
      expiresAt: new Date(Date.now() + hoursLeft * HOUR).toISOString(),
      createdAt: new Date(Date.now() - HOUR).toISOString(),
    },
  });
};

const check = async (): Promise<ReadonlyArray<string>> => {
  await store.getState().loadVoiceWatches({ workspaceId: FRONT });
  return checkAwayWatches({ get: store.getState })({ now: Date.now() });
};

const statesOf = async () =>
  (await listVoiceWatches({ db: storySqlite(), workspaceId: LEFT })).map((watch) => watch.state);

const toldIn = async (workspaceId: WorkspaceId) =>
  (await listVoiceTurns({ db: storySqlite(), workspaceId }))
    .filter((turn) => turn.origin === 'watch')
    .map((turn) => [turn.said, turn.status]);

describe('watches of a workspace that is not in front', () => {
  it('reads the pull request on the host and tells it in its own workspace', async () => {
    await plant({ id: 'watch-open' });

    expect(await check()).toEqual([]);
    expect(await statesOf()).toEqual(['waiting']);

    mergeState = 'MERGED';

    expect(await check()).toEqual(['payments-api#318 was merged.']);
    expect(await statesOf()).toEqual(['fired']);
    expect(await toldIn(LEFT)).toEqual([['payments-api#318 was merged.', 'done']]);
    expect(await toldIn(FRONT)).toEqual([]);
    expect(store.getState().voicePlan).toBeNull();
  });

  it('ends an old watch in its own workspace', async () => {
    await plant({ id: 'watch-old', hoursLeft: -1 });

    expect(await check()).toHaveLength(1);
    expect(await statesOf()).toEqual(['expired']);
    expect(hostCalls()).toEqual([]);
  });

  it('says once that a next step waits, and runs nothing outside its workspace', async () => {
    mergeState = 'MERGED';
    await plant({
      id: 'watch-then',
      thenStep: { commandId: 'session.open', args: { session: 'session-webhooks' } },
    });

    const lines = await check();

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('Open its workspace to answer.');
    expect(await check()).toEqual([]);
    expect(await statesOf()).toEqual(['waiting']);
    expect(store.getState().voicePlan).toBeNull();
  });

  it('leaves it to the window that has that workspace open', async () => {
    mergeState = 'MERGED';
    await plant({ id: 'watch-other-window' });
    store.setState({ windowPresence: { main: FRONT, 'win-second': LEFT } });

    expect(await check()).toEqual([]);
    expect(await statesOf()).toEqual(['waiting']);
  });

  it('drops the answer when the workspace came back to the front meanwhile', async () => {
    mergeState = 'MERGED';
    await plant({ id: 'watch-returned' });
    onView = () => store.setState({ currentWorkspaceId: LEFT });

    expect(await check()).toEqual([]);
    expect(await statesOf()).toEqual(['waiting']);
  });

  it('never starts a watch of another workspace as a plan in front', async () => {
    await plant({ id: 'watch-front-check', hoursLeft: -1 });
    await store.getState().loadVoiceWatches({ workspaceId: FRONT });

    const lines = await checkVoiceWatches({ get: store.getState })({
      ports: voiceTestKit({ store }).ports,
      now: Date.now(),
    });

    expect(lines).toEqual([]);
    expect(await statesOf()).toEqual(['waiting']);
  });
});
