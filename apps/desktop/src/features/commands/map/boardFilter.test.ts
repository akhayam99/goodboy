vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { aProject, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const payments = aProject({ workspaceId: HARBORLINE, name: 'payments-api' });
const ledger = aProject({ workspaceId: HARBORLINE, name: 'ledger-core' });
const relay = aProject({ workspaceId: NORTHWIND, name: 'notify-relay' });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: HARBORLINE,
    workspaces: [
      aWorkspace({ id: HARBORLINE, name: 'Harborline' }),
      aWorkspace({ id: NORTHWIND, name: 'Northwind' }),
    ],
    projects: [payments, ledger, relay],
    selectedProjectIds: {},
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

const undoLatest = async (): Promise<boolean> => {
  const entry = voiceTurnListOf({ state: store.getState() })[0];
  return store.getState().undoHistoryEntry({
    entryId: entry?.id ?? '',
    ports: voiceTestKit({ store, extra: commandMap }).ports,
  });
};

describe('board.filter', () => {
  it('filters the named workspace by exactly the named project', async () => {
    const step = await runStep({
      step: { commandId: 'board.filter', args: { project: payments.id, workspace: HARBORLINE } },
    });

    expect(step?.status).toBe('done');
    expect(store.getState().selectedProjectIds[HARBORLINE]).toEqual([payments.id]);
    expect(store.getState().selectedProjectIds[NORTHWIND]).toBeUndefined();
  });

  it('refuses a project of another workspace and keeps the filter', async () => {
    const step = await runStep({
      step: { commandId: 'board.filter', args: { project: relay.id, workspace: HARBORLINE } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe("That project isn't in this workspace.");
    expect(store.getState().selectedProjectIds[HARBORLINE]).toBeUndefined();
  });

  it('keeps the old filter when saving fails and applies it on the retry', async () => {
    store.setState({ selectedProjectIds: { [HARBORLINE]: [ledger.id] } });
    const setSelectedProjectIds = store.getState().setSelectedProjectIds;
    store.setState({
      setSelectedProjectIds: vi.fn(() => {
        throw new Error('storage full');
      }),
    });

    const failed = await runStep({
      step: { commandId: 'board.filter', args: { project: payments.id, workspace: HARBORLINE } },
    });

    expect(failed?.status).toBe('failed');
    expect(store.getState().selectedProjectIds[HARBORLINE]).toEqual([ledger.id]);

    store.setState({ setSelectedProjectIds });
    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(store.getState().selectedProjectIds[HARBORLINE]).toEqual([payments.id]);
  });

  it('undoes back to the filter it replaced', async () => {
    store.setState({ selectedProjectIds: { [HARBORLINE]: [ledger.id] } });

    await runStep({
      step: { commandId: 'board.filter', args: { project: payments.id, workspace: HARBORLINE } },
    });
    const isUndone = await undoLatest();

    expect(isUndone).toBe(true);
    expect(store.getState().selectedProjectIds[HARBORLINE]).toEqual([ledger.id]);
  });

  it('undoes an unfiltered board back to no filter', async () => {
    await runStep({
      step: { commandId: 'board.filter', args: { project: payments.id, workspace: HARBORLINE } },
    });
    const isUndone = await undoLatest();

    expect(isUndone).toBe(true);
    expect(store.getState().selectedProjectIds[HARBORLINE]).toEqual([]);
  });
});

describe('board.clearFilter', () => {
  it('clears the filter of the named workspace only and undoes back to it', async () => {
    store.setState({
      selectedProjectIds: { [HARBORLINE]: [payments.id], [NORTHWIND]: [relay.id] },
    });

    const step = await runStep({
      step: { commandId: 'board.clearFilter', args: { workspace: HARBORLINE } },
    });

    expect(step?.status).toBe('done');
    expect(store.getState().selectedProjectIds[HARBORLINE]).toEqual([]);
    expect(store.getState().selectedProjectIds[NORTHWIND]).toEqual([relay.id]);

    const isUndone = await undoLatest();

    expect(isUndone).toBe(true);
    expect(store.getState().selectedProjectIds[HARBORLINE]).toEqual([payments.id]);
  });

  it('says there is nothing to clear when the board has no filter', async () => {
    const step = await runStep({
      step: { commandId: 'board.clearFilter', args: { workspace: HARBORLINE } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('The board has no filter.');
  });

  it('keeps the filter when saving fails and clears it on the retry', async () => {
    store.setState({ selectedProjectIds: { [HARBORLINE]: [payments.id] } });
    const setSelectedProjectIds = store.getState().setSelectedProjectIds;
    store.setState({
      setSelectedProjectIds: vi.fn(() => {
        throw new Error('storage full');
      }),
    });

    const failed = await runStep({
      step: { commandId: 'board.clearFilter', args: { workspace: HARBORLINE } },
    });

    expect(failed?.status).toBe('failed');
    expect(store.getState().selectedProjectIds[HARBORLINE]).toEqual([payments.id]);

    store.setState({ setSelectedProjectIds });
    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().selectedProjectIds[HARBORLINE]).toEqual([]);
  });
});
