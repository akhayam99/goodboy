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
import { getSetting, insertSession, insertWorkspace, setSetting } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type StepId,
  type Workflow,
  type WorkflowId,
} from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import { runRoutesKey } from '../../startRun/runRoutesSetting';
import { StartRun } from './StartRun';

const WORKSPACE = aWorkspace({ name: 'Cascadia' });
const SESSION = aSession({ workspaceId: WORKSPACE.id, goal: 'Refund retries' });
const AGENT = brandId<AgentId>({ value: 'agent-notify-relay' });
const LAYOUT_ID = brandId<WorkflowId>({ value: 'workflow-layout' });
const NOW = brandId<IsoDateTime>({ value: '2026-10-22T09:00:00.000Z' });
const LAYOUT_ASK = 'Fix the layout of the Harborline billing page';
const LAYOUT_ASK_LONGER = `${LAYOUT_ASK} before the Northwind demo`;
const FIX_A_LAYOUT: Workflow = {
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
    {
      id: brandId<StepId>({ value: 'step-center' }),
      workflowId: LAYOUT_ID,
      ordinal: 1,
      name: 'Center',
      promptPrefix: '',
    },
  ],
  isPreset: true,
  origin: 'custom',
  createdAt: NOW,
  updatedAt: NOW,
};

let useAppStore: StoryStore;

type SpawnFn = ReturnType<StoryStore['getState']>['spawnAgent'];

const field = () => screen.getByRole('textbox', { name: 'Start a run' });

const offer = () => screen.queryByRole('group', { name: 'Workflow suggestion' });

const control = () => screen.queryByRole('button', { name: 'Workflow Fix a layout' });

const routeLine = () => document.querySelector('[data-run-route-line]')?.textContent ?? '';

const pause = () => act(() => vi.advanceTimersByTimeAsync(700));

const waitForOffer = () => waitFor(() => expect(offer()).not.toBeNull(), { timeout: 3000 });

const renderField = (): void => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  render(
    <ToastProvider>
      <StartRun workspaceId={WORKSPACE.id} sessionId={SESSION.id} />
    </ToastProvider>,
  );
};

const storedRoute = async (): Promise<unknown> => {
  const raw = await getSetting(storySqlite(), runRoutesKey({ sessionId: SESSION.id }));
  return JSON.parse(raw ?? '{}')[AGENT];
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: WORKSPACE });
  await insertSession(db, SESSION);
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    sessions: [SESSION],
    workspaceOverrides: {},
    phaseTemplates: { [WORKSPACE.id]: [FIX_A_LAYOUT] },
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('StartRun workflow suggestion', () => {
  it('offers the workflow under the goal after a pause, with its step count, and picks nothing', async () => {
    const spawnAgent = vi.fn<SpawnFn>(async () => AGENT);
    useAppStore.setState({ spawnAgent });
    renderField();

    fireEvent.change(field(), { target: { value: LAYOUT_ASK } });

    expect(offer()).toBeNull();
    await waitForOffer();
    within(screen.getByRole('group', { name: 'Workflow suggestion' })).getByText(
      /fits this goal · 2 steps/,
    );
    expect(control()).toBeNull();
    expect(routeLine()).not.toContain('Fix a layout');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1].initialPrompt).toBe(LAYOUT_ASK);
    expect(await storedRoute()).toMatchObject({ shape: 'lead', presetName: null });
  });

  it('takes the workflow on Tab, keeps its steps as written, and gives the Lead it starts that workflow', async () => {
    const spawnAgent = vi.fn<SpawnFn>(async () => AGENT);
    useAppStore.setState({ spawnAgent });
    renderField();
    fireEvent.change(field(), { target: { value: LAYOUT_ASK } });
    await waitForOffer();

    const isNotPrevented = fireEvent.keyDown(field(), { key: 'Tab' });

    expect(isNotPrevented).toBe(false);
    expect(offer()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Workflow Fix a layout' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Workflow' }));
    dialog.getByRole('list', { name: 'Workflow steps' });
    expect(dialog.getByRole('checkbox', { name: 'Keep its steps as written' })).toHaveProperty(
      'checked',
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(spawnAgent.mock.calls[0]?.[1].initialPrompt).toBe(LAYOUT_ASK);
    expect(await storedRoute()).toMatchObject({
      row: 1,
      closeness: 'follow',
      presetName: 'Fix a layout',
    });
  });

  it('takes the workflow from the Use it button', async () => {
    renderField();
    fireEvent.change(field(), { target: { value: LAYOUT_ASK } });
    await waitForOffer();

    fireEvent.click(
      within(screen.getByRole('group', { name: 'Workflow suggestion' })).getByRole('button', {
        name: /^Use it/,
      }),
    );

    expect(offer()).toBeNull();
    expect(control()).not.toBeNull();
  });

  it('hides the suggestion on Escape for this goal and offers it again for a new goal', async () => {
    renderField();
    fireEvent.change(field(), { target: { value: LAYOUT_ASK } });
    await waitForOffer();

    fireEvent.keyDown(field(), { key: 'Escape' });

    expect(offer()).toBeNull();
    await pause();
    expect(offer()).toBeNull();
    expect(control()).toBeNull();
    fireEvent.change(field(), { target: { value: '' } });
    fireEvent.change(field(), { target: { value: LAYOUT_ASK } });
    await waitForOffer();
  });

  it('hides the suggestion from its close button', async () => {
    renderField();
    fireEvent.change(field(), { target: { value: LAYOUT_ASK } });
    await waitForOffer();

    fireEvent.click(
      within(screen.getByRole('group', { name: 'Workflow suggestion' })).getByRole('button', {
        name: 'Hide the suggestion',
      }),
    );

    expect(offer()).toBeNull();
    await pause();
    expect(offer()).toBeNull();
  });

  it('drops a suggestion computed for older text, and offers again only after the pause', async () => {
    renderField();
    fireEvent.change(field(), { target: { value: LAYOUT_ASK } });
    await waitForOffer();

    fireEvent.change(field(), { target: { value: LAYOUT_ASK_LONGER } });
    expect(offer()).toBeNull();
    await waitForOffer();

    fireEvent.change(field(), { target: { value: 'Which notify-relay handler fires twice?' } });
    expect(offer()).toBeNull();
    await pause();
    expect(offer()).toBeNull();
  });

  it('does not take the workflow on Tab while no suggestion is shown', () => {
    renderField();
    fireEvent.change(field(), { target: { value: LAYOUT_ASK } });

    const isNotPrevented = fireEvent.keyDown(field(), { key: 'Tab' });

    expect(isNotPrevented).toBe(true);
    expect(control()).toBeNull();
  });

  it('removes a taken workflow from its control and does not offer it again for this goal', async () => {
    const spawnAgent = vi.fn<SpawnFn>(async () => AGENT);
    useAppStore.setState({ spawnAgent });
    renderField();
    fireEvent.change(field(), { target: { value: LAYOUT_ASK } });
    await waitForOffer();
    fireEvent.keyDown(field(), { key: 'Tab' });

    fireEvent.click(screen.getByRole('button', { name: 'Workflow Fix a layout' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove the workflow' }));

    expect(control()).toBeNull();
    await pause();
    expect(offer()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(await storedRoute()).toMatchObject({ shape: 'lead', presetName: null });
  });

  it('adapts the steps once Keep its steps as written is unchecked', async () => {
    const spawnAgent = vi.fn<SpawnFn>(async () => AGENT);
    useAppStore.setState({ spawnAgent });
    renderField();
    fireEvent.change(field(), { target: { value: LAYOUT_ASK } });
    await waitForOffer();
    fireEvent.keyDown(field(), { key: 'Tab' });

    fireEvent.click(screen.getByRole('button', { name: 'Workflow Fix a layout' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Keep its steps as written' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(1));
    expect(await storedRoute()).toMatchObject({ closeness: 'adapt', presetName: 'Fix a layout' });
  });

  it('still suggests the workflow when an older build saved a lead or plan default', async () => {
    await setSetting(storySqlite(), `runs.defaultShape.${WORKSPACE.id}`, 'lead');
    await setSetting(storySqlite(), `runs.defaultShape.session.${SESSION.id}`, 'plan');
    renderField();

    fireEvent.change(field(), { target: { value: LAYOUT_ASK } });

    await waitForOffer();
  });

  it('suggests nothing for an ask that fits no workflow', async () => {
    renderField();

    fireEvent.change(field(), { target: { value: 'Which notify-relay handler fires twice?' } });

    expect(routeLine()).toContain('A question or a check');
    await pause();
    expect(offer()).toBeNull();
  });
});
