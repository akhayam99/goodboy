// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type AgentId, type WorkspaceId } from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { useStartShape } from '.';

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const OTHER = aWorkspace({ name: 'Northwind', slug: 'northwind' });
const GOAL = 'Speed up the ledger-core export';
const AGENT = brandId<AgentId>({ value: 'agent-notify-relay' });

let useAppStore: StoryStore;

type SpawnFn = ReturnType<StoryStore['getState']>['spawnAgent'];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: WORKSPACE });
  await insertWorkspace({ db, workspace: OTHER });
  useAppStore.setState({
    workspaces: [WORKSPACE, OTHER],
    currentWorkspaceId: WORKSPACE.id,
    sessions: [],
    sessionDrafts: {},
    phaseTemplates: {},
  });
  useAppStore.getState().openSessionDraft();
  useAppStore.getState().patchSessionDraft({
    workspaceId: WORKSPACE.id,
    patch: { startShape: 'orchestrated', workflowGoal: GOAL },
  });
});

afterEach(cleanup);

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <ToastProvider>{children}</ToastProvider>
);

const renderShape = () =>
  renderHook(
    ({ workspaceId }: { readonly workspaceId: WorkspaceId }) =>
      useStartShape({
        workspaceId,
        mount: null,
        prepare: () => ({ usd: null, source: null }),
        settleLimit: () => undefined,
        model: { clear: () => undefined, pinFor: () => null },
        level: null,
        toolMode: 'default',
        files: { attachments: [], onRemove: () => undefined },
      }),
    { wrapper, initialProps: { workspaceId: WORKSPACE.id } },
  );

const draftOf = () => useAppStore.getState().sessionDrafts[WORKSPACE.id];

describe('useStartShape', () => {
  it('shows the failure, keeps the input, and clears the error on the retry that succeeds', async () => {
    const spawnAgent = vi
      .fn<SpawnFn>()
      .mockRejectedValueOnce(new Error('payments-api is unreachable'))
      .mockResolvedValue(AGENT);
    useAppStore.setState({ spawnAgent });
    const { result } = renderShape();

    await act(async () => {
      await result.current.start();
    });

    expect(result.current.error).toContain('payments-api is unreachable');
    expect(draftOf()?.workflowGoal).toBe(GOAL);

    await act(async () => {
      await result.current.start();
    });

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledTimes(2));
    expect(result.current.error).toBeNull();
  });

  it('clears the error when the goal is edited', async () => {
    useAppStore.setState({ spawnAgent: vi.fn<SpawnFn>().mockRejectedValue(new Error('boom')) });
    const { result } = renderShape();
    await act(async () => {
      await result.current.start();
    });
    expect(result.current.error).toContain('boom');

    act(() => {
      useAppStore.getState().patchSessionDraft({
        workspaceId: WORKSPACE.id,
        patch: { workflowGoal: `${GOAL} faster` },
      });
    });

    await waitFor(() => expect(result.current.error).toBeNull());
  });

  it('keeps a failed start error in its own workspace and off another start form', async () => {
    useAppStore.setState({
      spawnAgent: vi.fn<SpawnFn>().mockRejectedValue(new Error('ledger-core is unreachable')),
    });
    const { result, rerender } = renderShape();
    await act(async () => {
      await result.current.start();
    });
    expect(result.current.error).toContain('ledger-core is unreachable');

    rerender({ workspaceId: OTHER.id });

    expect(result.current.error).toBeNull();
    expect(useAppStore.getState().sessionDrafts[OTHER.id]?.startError ?? null).toBeNull();

    rerender({ workspaceId: WORKSPACE.id });

    expect(result.current.error).toContain('ledger-core is unreachable');
  });
});
