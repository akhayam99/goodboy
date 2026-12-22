// @vitest-environment happy-dom

const h = vi.hoisted(() => ({
  run: vi.fn<() => Promise<void>>(),
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../useNextStepOutcomes', () => ({
  recordNextStepOutcome: vi.fn(async () => null),
  revertNextStepOutcome: vi.fn(async () => undefined),
}));
vi.mock('../useSuggestionActions', () => ({
  useSuggestionActions: () => () => ({
    primary: {
      label: 'Rebase',
      isDisabled: false,
      failureTitle: "Couldn't rebase the branch",
      run: h.run,
    },
    onDismiss: null,
  }),
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import { aSession, nextProjectId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { mountRunKeyOf } from '../../actions/mountRunKeyOf';
import type { SessionSuggestion } from '../types';
import { useSuggestionRunner } from '.';

const SESSION_ID = brandId<SessionId>({ value: 'session-ledger-core' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-payments-api' });
const MOUNT_KEY = mountRunKeyOf({ sessionId: SESSION_ID, mountId: MOUNT_ID });

type UndoableCall = Parameters<ReturnType<StoryStore['getState']>['undoable']>[0];

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  h.run.mockReset();
});

afterEach(cleanup);

const rebaseSuggestion: SessionSuggestion = {
  id: 'rebase-1',
  kind: 'rebase-project',
  priority: 1,
  title: 'Rebase payments-api',
  sessionId: SESSION_ID,
  band: 1,
  fingerprint: 'rebase-1',
  targetKey: null,
  payload: {
    targets: [
      {
        id: 'target-1',
        mountId: MOUNT_ID,
        projectId: nextProjectId(),
        projectName: 'payments-api',
        branch: 'feat/export',
        worktreePath: '/w/payments',
        baseBranch: 'main',
        behind: 2,
        dirtyCount: 0,
      },
    ],
  },
};

const runnerOf = () =>
  renderHook(() =>
    useSuggestionRunner({ session: aSession({ id: SESSION_ID }), onSelectQuestions: vi.fn() }),
  ).result;

describe('useSuggestionRunner mount claim', () => {
  it('holds the mount action key while a rebase from Next runs, and frees it at the end', async () => {
    let finish: () => void = () => undefined;
    h.run.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const runner = runnerOf();
    const primary = runner.current.trackedActions({ suggestion: rebaseSuggestion }).primary;

    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = primary?.run() ?? Promise.resolve();
    });
    await vi.waitFor(() => expect(store.getState().actionRuns[MOUNT_KEY]?.phase).toBe('pending'));
    const pushStatus = await store.getState().runAction({
      key: MOUNT_KEY,
      sessionId: SESSION_ID,
      actionId: 'diff.push',
      choice: null,
      word: 'Pushing',
      task: async () => null,
    });

    expect(pushStatus).toBe('busy');

    finish();
    await act(async () => {
      await pending;
    });

    expect(store.getState().actionRuns[MOUNT_KEY]?.phase).not.toBe('pending');
  });

  it('refuses a rebase from Next while a push holds the mount, with the shared sentence', async () => {
    let finishPush: () => void = () => undefined;
    const push = store.getState().runAction({
      key: MOUNT_KEY,
      sessionId: SESSION_ID,
      actionId: 'diff.push',
      choice: null,
      word: 'Pushing',
      task: () =>
        new Promise<null>((resolve) => {
          finishPush = () => resolve(null);
        }),
    });
    const reportError = vi.fn(async (_params: unknown) => undefined);
    store.setState({ reportError });
    const runner = runnerOf();
    const primary = runner.current.trackedActions({ suggestion: rebaseSuggestion }).primary;

    await act(async () => {
      await primary?.run();
    });

    expect(h.run).not.toHaveBeenCalled();
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ error: new Error('Another action is running here.') }),
    );
    finishPush();
    await push;
  });

  it('puts a suggestion back when Not now is undone', async () => {
    const undoable = vi.fn<(params: UndoableCall) => string>(() => 'undo-1');
    store.setState({ undoable });
    const runner = runnerOf();

    act(() => {
      runner.current.onNotNow({ suggestion: rebaseSuggestion });
    });
    expect(runner.current.notNowIds.has('rebase-1')).toBe(true);

    const call = undoable.mock.calls[0]?.[0];
    await act(async () => {
      await call?.undo();
    });

    expect(runner.current.notNowIds.has('rebase-1')).toBe(false);
  });
});
