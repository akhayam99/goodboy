// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { AgentId, IsoDateTime, ProviderRunId } from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useRestartWhenIdle } from './index';

const workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const session = aSession({ workspaceId: workspace.id, goal: 'Retry failed webhook deliveries' });

const AGENT_ID: AgentId = JSON.parse(JSON.stringify('agent-1'));
const RUN_ID: ProviderRunId = JSON.parse(JSON.stringify('run-1'));
const STARTED_AT: IsoDateTime = JSON.parse(JSON.stringify('2026-10-06T10:00:00.000Z'));

let useAppStore: StoryStore;
const applyUpdate = vi.fn(async () => undefined);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  applyUpdate.mockClear();
  useAppStore.setState({
    workspaces: [workspace],
    sessions: [session],
    applyUpdate,
    updateQueuedUntilIdle: false,
  });
});

afterEach(cleanup);

const runOneAgent = (): void => {
  useAppStore.setState({
    agentTurnState: { [AGENT_ID]: { kind: 'running', runId: RUN_ID, startedAt: STARTED_AT } },
  });
};

describe('useRestartWhenIdle', () => {
  it('does nothing when no update is queued, even with no agent running', () => {
    renderHook(() => useRestartWhenIdle());

    expect(applyUpdate).not.toHaveBeenCalled();
  });

  it('keeps the update queued while an agent is still running', () => {
    useAppStore.setState({ updateQueuedUntilIdle: true });
    runOneAgent();

    renderHook(() => useRestartWhenIdle());

    expect(applyUpdate).not.toHaveBeenCalled();
    expect(useAppStore.getState().updateQueuedUntilIdle).toBe(true);
  });

  it('applies the update and clears the queue when nothing is running', () => {
    useAppStore.setState({ updateQueuedUntilIdle: true });

    renderHook(() => useRestartWhenIdle());

    expect(applyUpdate).toHaveBeenCalledOnce();
    expect(useAppStore.getState().updateQueuedUntilIdle).toBe(false);
  });

  it('applies the update once the last running agent finishes', () => {
    useAppStore.setState({ updateQueuedUntilIdle: true });
    runOneAgent();
    renderHook(() => useRestartWhenIdle());
    expect(applyUpdate).not.toHaveBeenCalled();

    act(() => {
      useAppStore.setState({ agentTurnState: {} });
    });

    expect(applyUpdate).toHaveBeenCalledOnce();
    expect(useAppStore.getState().updateQueuedUntilIdle).toBe(false);
  });
});
