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
import { getSessionById, updateSessionPermissionMode } from '@goodboy/db';
import { AUTO_SEED_SESSION, seedAutoSession } from '@goodboy/db/test-helpers/auto-seeds';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type StepId,
  type Workflow,
  type WorkflowId,
  type WorkspaceId,
  type ClaudePermissionMode,
} from '@goodboy/types';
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
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { readAutoLevel } from '../../../store/runtime/auto/level/readAutoLevel';
import { readSessionReach } from '../../../store/runtime/auto/level/readSessionReach';
import { writeAutoLevel } from '../../../store/runtime/auto/level/writeAutoLevel';
import type { StartKind } from '../contract/vocabulary';
import { startPortsOf } from './startPorts';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const AGENT = brandId<AgentId>({ value: 'agent-ledger-core' });
const NOW = brandId<IsoDateTime>({ value: '2026-11-30T09:00:00.000Z' });
const LAYOUT_ID = brandId<WorkflowId>({ value: 'workflow-layout' });

const LAYOUT: Workflow = {
  id: LAYOUT_ID,
  workspaceId: WORKSPACE,
  name: 'Fix a layout',
  description: 'Find the broken layout, fix it and check the page again',
  steps: [
    {
      id: brandId<StepId>({ value: 'workflow-layout-find' }),
      workflowId: LAYOUT_ID,
      ordinal: 0,
      name: 'Find',
      role: 'scout',
      promptPrefix: '',
    },
  ],
  isPreset: true,
  origin: 'custom',
  createdAt: NOW,
  updatedAt: NOW,
};

type StoryState = ReturnType<StoryStore['getState']>;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ browser_cover_end: null });
  await openStorySqlite();
  await seedAutoSession({ db: storySqlite() });
  await writeAutoLevel({ db: storySqlite(), target: { workspaceId: WORKSPACE }, level: 4 });
  useAppStore.setState({
    sessions: [aSession({ id: AUTO_SEED_SESSION, workspaceId: WORKSPACE })],
    workspaceOverrides: {},
    settings: {},
    spawnAgent: vi.fn<StoryState['spawnAgent']>(async () => AGENT),
    setSessionPermissionMode: vi.fn<StoryState['setSessionPermissionMode']>(async () => undefined),
  });
});

type LaunchParams = {
  readonly startKind: StartKind;
  readonly mode?: ClaudePermissionMode | null;
};

const launch = ({ startKind, mode = null }: LaunchParams): Promise<void> =>
  startPortsOf({
    resolveTask: async () => {
      throw new Error('No task backs this start');
    },
  }).launch({
    sessionId: AUTO_SEED_SESSION,
    mode,
    startKind,
    preset: startKind === 'leadPlan' ? LAYOUT : null,
    ask: 'Fix the totals table on the ledger-core page',
    limit: null,
    level: 2,
  });

type AccessParams = {
  readonly mode: ClaudePermissionMode;
};

const launchAtSavedLevel = ({ mode }: AccessParams): Promise<void> =>
  startPortsOf({
    resolveTask: async () => {
      throw new Error('No task backs this start');
    },
  }).launch({
    sessionId: AUTO_SEED_SESSION,
    mode,
    startKind: 'lead',
    preset: null,
    ask: 'Fix the totals table on the ledger-core page',
    limit: null,
    level: null,
  });

const sessionLevel = (): Promise<number> =>
  readAutoLevel({ db: storySqlite(), target: { sessionId: AUTO_SEED_SESSION } });

describe('the initiative a phone start hands the Mac', () => {
  it('starts a Lead at the level the phone picked', async () => {
    await launch({ startKind: 'lead' });

    expect(await sessionLevel()).toBe(2);
  });

  it('starts a Lead with a plan at the level the phone picked', async () => {
    await launch({ startKind: 'leadPlan' });

    expect(useAppStore.getState().spawnAgent).toHaveBeenCalledOnce();
    expect(await sessionLevel()).toBe(2);
  });

  it('leaves the level alone for a single agent', async () => {
    await launch({ startKind: 'agentScout' });

    expect(await sessionLevel()).toBe(4);
  });
});

describe('the access a phone start hands the Mac', () => {
  it('holds the session on Read only', async () => {
    await launch({ startKind: 'lead', mode: 'plan' });

    expect(useAppStore.getState().setSessionPermissionMode).toHaveBeenCalledWith(
      AUTO_SEED_SESSION,
      'plan',
    );
  });

  it('keeps the initiative the phone picked, so it counts once Read only is lifted', async () => {
    const db = storySqlite();
    useAppStore.setState({
      setSessionPermissionMode: vi.fn<StoryState['setSessionPermissionMode']>(
        async (sessionId, permissionMode) => {
          await updateSessionPermissionMode(db, sessionId, permissionMode, NOW);
        },
      ),
    });
    await writeAutoLevel({ db, target: { sessionId: AUTO_SEED_SESSION }, level: 5 });

    await launchAtSavedLevel({ mode: 'plan' });

    expect(await sessionLevel()).toBe(5);
    expect(await readSessionReach({ db, sessionId: AUTO_SEED_SESSION })).toEqual({
      level: 1,
      mode: 'plan',
    });
  });

  it('lowers the initiative so a run on Edits allowed never gets full access', async () => {
    await writeAutoLevel({
      db: storySqlite(),
      target: { sessionId: AUTO_SEED_SESSION },
      level: 5,
    });

    await launchAtSavedLevel({ mode: 'acceptEdits' });

    expect(await sessionLevel()).toBe(2);
  });

  it('never loosens the mode the session already holds', async () => {
    useAppStore.setState({
      sessions: [
        aSession({ id: AUTO_SEED_SESSION, workspaceId: WORKSPACE, permissionMode: 'plan' }),
      ],
    });

    await launch({ startKind: 'lead', mode: 'acceptEdits' });

    expect(useAppStore.getState().setSessionPermissionMode).not.toHaveBeenCalled();
  });
});

describe('a start said yes to after the screen moved to another workspace', () => {
  const ELSEWHERE = brandId<WorkspaceId>({ value: 'workspace-cascadia' });

  const ports = () =>
    startPortsOf({
      resolveTask: async () => {
        throw new Error('No task backs this start');
      },
    });

  it('loads the session it was told to start and starts the Lead in it', async () => {
    const loadedAtSpawn: Array<WorkspaceId | undefined> = [];
    useAppStore.setState({
      currentWorkspaceId: ELSEWHERE,
      spawnAgent: vi.fn<StoryState['spawnAgent']>(async (sessionId) => {
        loadedAtSpawn.push(sessionById(useAppStore.getState().sessions, sessionId)?.workspaceId);
        return AGENT;
      }),
    });
    const { session } = await useAppStore.getState().createSession({
      workspaceId: WORKSPACE,
      goal: 'Fix the totals table on the ledger-core page',
    });

    expect(sessionById(useAppStore.getState().sessions, session.id)).toBeUndefined();

    await ports().launch({
      sessionId: session.id,
      mode: null,
      startKind: 'lead',
      preset: null,
      ask: 'Fix the totals table on the ledger-core page',
      limit: null,
      level: null,
    });

    expect(loadedAtSpawn).toEqual([WORKSPACE]);
    expect(useAppStore.getState().spawnAgent).toHaveBeenCalledWith(
      session.id,
      expect.objectContaining({ initialPrompt: 'Fix the totals table on the ledger-core page' }),
    );
  });

  it('throws away a session of the other workspace when the start fails', async () => {
    useAppStore.setState({
      currentWorkspaceId: ELSEWHERE,
      spawnAgent: vi.fn<StoryState['spawnAgent']>(async () => {
        throw new Error('no route');
      }),
    });
    const { session } = await useAppStore.getState().createSession({
      workspaceId: WORKSPACE,
      goal: 'Fix the totals table on the ledger-core page',
    });
    const start = ports();

    await expect(
      start.launch({
        sessionId: session.id,
        mode: null,
        startKind: 'lead',
        preset: null,
        ask: 'Fix the totals table on the ledger-core page',
        limit: null,
        level: null,
      }),
    ).rejects.toThrow('no route');
    await start.discard({ sessionId: session.id });

    expect(await getSessionById(storySqlite(), session.id)).toBeNull();
    expect(sessionById(useAppStore.getState().sessions, session.id)).toBeUndefined();
    expect(useAppStore.getState().sessionProjectMounts[session.id]).toBeUndefined();
  });
});
