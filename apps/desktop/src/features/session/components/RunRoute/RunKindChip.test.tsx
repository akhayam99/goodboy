// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  type StoryStore,
} from '../../../../store/storyHarness';
import { RunKindChip } from './RunKindChip';
import type { RunKindPhase } from './runKindPhaseOf';
import type { ReportErrorParams } from '../../../../store/slices/notifications/reportError';

const WORKSPACE = aWorkspace({ name: 'Northwind' });
const SESSION = aSession({ workspaceId: WORKSPACE.id, goal: 'Member pages' });
const NOW = brandId<IsoDateTime>({ value: '2026-10-22T09:00:00.000Z' });
const LAYOUT_ID = brandId<WorkflowId>({ value: 'workflow-layout' });
const ROOT = brandId<AgentId>({ value: 'agent-ledger-core' });
const NEW_AGENT = brandId<AgentId>({ value: 'agent-payments-api' });
const LAYOUT: Workflow = {
  id: LAYOUT_ID,
  workspaceId: WORKSPACE.id,
  name: 'Fix a layout',
  description: '',
  steps: [
    {
      id: brandId<StepId>({ value: 'step-find' }),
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
const ROUTE: RunRoute = {
  shape: 'lead',
  row: 2,
  presetName: null,
  closeness: null,
  role: null,
  choice: 'One agent',
  why: 'Your ask is one job',
  ask: 'Center the member pages',
};
const TARGET = { kind: 'lead' as const, sessionId: SESSION.id, agentId: ROOT };
const CHIP = 'Kind: Lead, set at start';

let useAppStore: StoryStore;

type StoryState = ReturnType<StoryStore['getState']>;

type RenderParams = {
  readonly phase: RunKindPhase;
};

const openChip = ({ phase }: RenderParams) => {
  render(
    <RunKindChip
      workspaceId={WORKSPACE.id}
      target={TARGET}
      route={ROUTE}
      changeCount={1}
      phase={phase}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: CHIP }));
  return screen.getByRole('dialog', { name: 'Kind' });
};

const seedWork = () => {
  const spawnAgent = vi.fn<StoryState['spawnAgent']>(async () => NEW_AGENT);
  useAppStore.setState({
    spawnAgent,
    sessionPhaseRuns: {
      [SESSION.id]: [
        anAgent({
          id: ROOT,
          sessionId: SESSION.id,
          name: 'Auto',
          status: 'completed',
          outputSummary: 'Six pages share one wrapper',
        }),
      ],
    },
  });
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
    sessions: [SESSION],
    phaseTemplates: { [WORKSPACE.id]: [LAYOUT] },
  });
});

afterEach(cleanup);

describe('RunKindChip', () => {
  it('names the kind with the start page words and keeps why in its popover', () => {
    const popover = openChip({ phase: 'finished' });

    expect(popover.querySelector('[data-run-kind-why]')?.textContent).toBe(
      'Why: Your ask is one job · 1 change',
    );
    const startAs = within(popover).getByRole('group', { name: 'Start a new run as' });
    expect(
      within(startAs)
        .getAllByRole('button')
        .map((row) => row.textContent),
    ).toEqual(['Lead · plan Fix a layout']);
    expect(within(popover).queryAllByRole('tab')).toHaveLength(0);
    expect(popover.textContent).toContain('Starts a new run with the same goal.');
  });

  it('starts a new run as the picked kind and closes the popover', async () => {
    const spawnAgent = seedWork();
    const popover = openChip({ phase: 'finished' });

    await act(async () => {
      fireEvent.click(within(popover).getByRole('button', { name: 'Lead · plan Fix a layout' }));
    });

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1].initialPrompt).toContain('Six pages share one wrapper');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Kind' })).toBeNull());
  });

  it('logs the reason with a Retry when the new run cannot start', async () => {
    const spawnAgent = seedWork();
    spawnAgent.mockRejectedValueOnce(new Error('No provider is connected'));
    const reportError = vi.fn(async (_params: ReportErrorParams) => undefined);
    useAppStore.setState({ reportError });
    const popover = openChip({ phase: 'ended' });

    await act(async () => {
      fireEvent.click(within(popover).getByRole('button', { name: 'Lead · plan Fix a layout' }));
    });

    await waitFor(() => expect(reportError).toHaveBeenCalledOnce());
    expect(reportError.mock.calls[0]?.[0]).toMatchObject({
      title: "Couldn't change the run",
      error: new Error('No provider is connected'),
    });
    expect(within(popover).queryByRole('alert')).toBeNull();
    const retry = reportError.mock.calls[0]?.[0].retry;
    await act(async () => {
      expect(await retry?.()).toBe(true);
    });
    expect(spawnAgent).toHaveBeenCalledTimes(2);
  });

  it('is read-only while the run is going: what it is and why, no way to start another', () => {
    const popover = openChip({ phase: 'live' });

    expect(popover.querySelector('[data-run-kind-why]')?.textContent).toBe(
      'Why: Your ask is one job · 1 change',
    );
    expect(within(popover).queryByRole('group')).toBeNull();
    expect(within(popover).queryAllByRole('button')).toHaveLength(0);
    expect(popover.textContent).toContain(
      'Fixed while the run is going. Stop it to restart as something else.',
    );
  });

  it('offers Restart as on a stopped run', () => {
    const popover = openChip({ phase: 'ended' });

    within(popover).getByRole('group', { name: 'Restart as' });
  });
});
