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
import { AUTO_SEED_SESSION, seedAutoSession } from '@goodboy/db/test-helpers/auto-seeds';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type StepId,
  type Workflow,
  type WorkflowId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../store/storyHarness';
import { readAutoLevel } from '../../../store/runtime/auto/level/readAutoLevel';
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
};

const launch = ({ startKind }: LaunchParams): Promise<void> =>
  startPortsOf({
    resolveTask: async () => {
      throw new Error('No task backs this start');
    },
  }).launch({
    sessionId: AUTO_SEED_SESSION,
    mode: 'default',
    startKind,
    preset: startKind === 'leadPlan' ? LAYOUT : null,
    ask: 'Fix the totals table on the ledger-core page',
    limit: null,
    level: 2,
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
