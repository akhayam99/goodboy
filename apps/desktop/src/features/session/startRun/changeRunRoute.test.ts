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
import { getSetting } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type RunRoute,
  type StepId,
  type Workflow,
  type WorkflowId,
} from '@goodboy/types';
import { aSession, aWorkspace, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../store/storyHarness';
import { writeRunGuidance } from '../../../store/runtime/runGuidance/writeRunGuidance';
import { act, renderHook } from '@testing-library/react';
import { useRunRouteChange } from '../components/RunRoute/useRunRouteChange';
import { changeRunRoute } from './changeRunRoute';
import { runRoutesKey, writeRunRoute } from './runRoutesSetting';

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const SESSION = aSession({ workspaceId: WORKSPACE.id, goal: 'Billing pages' });
const NOW = brandId<IsoDateTime>({ value: '2026-10-22T09:00:00.000Z' });
const LAYOUT_ID = brandId<WorkflowId>({ value: 'workflow-layout' });
const ROOT = brandId<AgentId>({ value: 'agent-ledger-core' });
const NEW_AGENT = brandId<AgentId>({ value: 'agent-payments-api' });
const ASK = 'Fix the billing table on every page';
const GUIDANCE = 'Only touch the billing pages.';

const LAYOUT: Workflow = {
  id: LAYOUT_ID,
  workspaceId: WORKSPACE.id,
  name: 'Fix a layout',
  description: '',
  steps: [
    {
      id: brandId<StepId>({ value: `${LAYOUT_ID}-find` }),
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

const LEAD_ROUTE: RunRoute = {
  shape: 'lead',
  row: 2,
  presetName: null,
  closeness: null,
  role: null,
  choice: 'One agent',
  why: 'Your ask is one job',
  ask: ASK,
};

const TARGET = { kind: 'lead' as const, sessionId: SESSION.id, agentId: ROOT };

let useAppStore: StoryStore;

type StoryState = ReturnType<StoryStore['getState']>;

type SeedParams = {
  readonly status: 'completed' | 'running';
};

const seedLead = async ({ status }: SeedParams) => {
  useAppStore.setState({
    sessions: [SESSION],
    phaseTemplates: { [WORKSPACE.id]: [LAYOUT] },
    sessionPhaseRuns: {
      [SESSION.id]: [
        anAgent({
          id: ROOT,
          sessionId: SESSION.id,
          name: 'Auto',
          status,
          outputSummary: 'Three pages share the billing table',
        }),
      ],
    },
  });
  await writeRunRoute({
    db: storySqlite(),
    sessionId: SESSION.id,
    agentId: ROOT,
    route: LEAD_ROUTE,
  });
};

const mockSpawn = () => {
  const spawnAgent = vi.fn<StoryState['spawnAgent']>(async () => NEW_AGENT);
  useAppStore.setState({ spawnAgent });
  return spawnAgent;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    workspaceOverrides: {},
  });
});

describe('changeRunRoute', () => {
  it('starts the picked plan with what the agent found and leaves the agent as it was', async () => {
    await seedLead({ status: 'completed' });
    const spawnAgent = mockSpawn();

    const change = await changeRunRoute({
      target: TARGET,
      choice: { shape: 'lead', presetId: LAYOUT_ID, closeness: 'adapt' },
    });

    expect(change).toBe('second-run');
    expect(spawnAgent).toHaveBeenCalledTimes(1);
    expect(spawnAgent.mock.calls[0]?.[1].initialPrompt).toContain(
      'Three pages share the billing table',
    );
    const raw = await getSetting(storySqlite(), runRoutesKey({ sessionId: SESSION.id }));
    expect(JSON.parse(raw ?? '{}')[ROOT]).not.toHaveProperty('changedTo');
  });

  it('changes nothing when the picked kind is the one already running', async () => {
    await seedLead({ status: 'completed' });
    const spawnAgent = mockSpawn();

    const change = await changeRunRoute({
      target: TARGET,
      choice: { shape: 'lead', presetId: null, closeness: 'adapt' },
    });

    expect(change).toBe('unchanged');
    expect(spawnAgent).not.toHaveBeenCalled();
  });

  it('refuses to start another run while the agent is still working', async () => {
    await seedLead({ status: 'running' });
    const spawnAgent = mockSpawn();

    await expect(
      changeRunRoute({
        target: TARGET,
        choice: { shape: 'lead', presetId: LAYOUT_ID, closeness: 'adapt' },
      }),
    ).rejects.toThrow('still going');

    expect(spawnAgent).not.toHaveBeenCalled();
  });

  it('leaves the first run as it was when the new run fails to start', async () => {
    await seedLead({ status: 'completed' });
    const spawnAgent = mockSpawn();
    spawnAgent.mockRejectedValueOnce(new Error('No provider is connected'));

    await expect(
      changeRunRoute({
        target: TARGET,
        choice: { shape: 'lead', presetId: LAYOUT_ID, closeness: 'adapt' },
      }),
    ).rejects.toThrow('No provider is connected');

    const raw = await getSetting(storySqlite(), runRoutesKey({ sessionId: SESSION.id }));
    expect(JSON.parse(raw ?? '{}')[ROOT]).toMatchObject({ shape: 'lead', presetName: null });
  });

  it('hands the guidance of the agent to the run that follows it', async () => {
    await seedLead({ status: 'completed' });
    await storySqlite().execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [WORKSPACE.id, 'Harborline', 'harborline', 1, 1],
    );
    await writeRunGuidance({
      db: storySqlite(),
      workspaceId: WORKSPACE.id,
      agentId: ROOT,
      text: GUIDANCE,
    });
    const spawnAgent = mockSpawn();

    await changeRunRoute({
      target: TARGET,
      choice: { shape: 'lead', presetId: LAYOUT_ID, closeness: 'adapt' },
    });

    expect(spawnAgent.mock.calls[0]?.[1]).toMatchObject({ guidance: GUIDANCE });
  });

  it('reports a failed change and retries it from the report', async () => {
    await seedLead({ status: 'completed' });
    const spawnAgent = mockSpawn();
    spawnAgent.mockRejectedValueOnce(new Error('No provider is connected'));
    const reportError = vi.fn<StoryState['reportError']>(async () => undefined);
    useAppStore.setState({ reportError });
    const { result } = renderHook(() => useRunRouteChange({ target: TARGET }));

    await act(async () => {
      await result.current.choose({
        choice: { shape: 'lead', presetId: LAYOUT_ID, closeness: 'adapt' },
      });
    });

    expect(reportError).toHaveBeenCalledOnce();
    const retry = reportError.mock.calls[0]?.[0].retry;
    expect(retry).toBeDefined();
    await act(async () => {
      await retry?.();
    });
    expect(spawnAgent).toHaveBeenCalledTimes(2);
  });
});
