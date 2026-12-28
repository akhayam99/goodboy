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
import { act, renderHook } from '@testing-library/react';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useMailSync } from './index';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('reading outside the mail page', () => {
  it('never may open Mail, at start or on a change of workspace', () => {
    const loadMail = vi.fn(async () => undefined);
    useAppStore.setState({ loadMail });
    const first = nextWorkspaceId();
    const second = nextWorkspaceId();
    const view = renderHook(({ workspaceId }) => useMailSync({ workspaceId, shownKey: '' }), {
      initialProps: { workspaceId: first },
    });
    view.rerender({ workspaceId: second });
    view.unmount();

    expect(loadMail.mock.calls).toEqual([
      [{ workspaceId: first, canOpenMail: false }],
      [{ workspaceId: second, canOpenMail: false }],
    ]);
  });
});

describe('leaving the workspace', () => {
  it('stops the rounds of the workspace that was left', () => {
    const loadMail = vi.fn(async () => undefined);
    const leaveMail = vi.fn();
    useAppStore.setState({ loadMail, leaveMail });
    const workspaceId = nextWorkspaceId();
    const view = renderHook(() => useMailSync({ workspaceId, shownKey: '' }));
    expect(leaveMail).not.toHaveBeenCalled();

    view.unmount();

    expect(leaveMail.mock.calls).toEqual([[{ workspaceId }]]);
  });
});

describe('waiting for Mail', () => {
  it('reads again after the rest Mail needs, and not once the workspace is left', () => {
    const loadMail = vi.fn(async () => undefined);
    useAppStore.setState({ loadMail });
    const workspaceId = nextWorkspaceId();
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    const rest = ({ readAt }: { readonly readAt: number }) =>
      act(() =>
        useAppStore.setState({
          mailInboxes: {
            [workspaceId]: {
              list: {
                items: [],
                failedAccounts: [],
                sentMissing: [],
                isCut: false,
                isPartial: true,
                missed: 0,
                isWaking: false,
                isBusy: true,
                waitMs: 60_000,
              },
              readAt,
              error: null,
              isStopped: false,
            },
          },
        }),
      );
    const view = renderHook(() => useMailSync({ workspaceId, shownKey: '' }));
    loadMail.mockClear();

    rest({ readAt: 1 });
    vi.advanceTimersByTime(59_000);
    expect(loadMail).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1_000);
    expect(loadMail.mock.calls).toEqual([[{ workspaceId, canOpenMail: false }]]);

    rest({ readAt: 2 });
    view.unmount();
    vi.advanceTimersByTime(60_000);
    expect(loadMail).toHaveBeenCalledTimes(1);
  });
});

describe('reading on focus', () => {
  it('reads at most every 30 seconds', () => {
    const loadMail = vi.fn(async () => undefined);
    useAppStore.setState({ loadMail });
    const workspaceId = nextWorkspaceId();
    renderHook(() => useMailSync({ workspaceId, shownKey: '' }));
    loadMail.mockClear();
    const focus = () => window.dispatchEvent(new Event('focus'));

    focus();
    focus();
    vi.advanceTimersByTime(29_000);
    focus();
    expect(loadMail).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(2_000);
    focus();
    expect(loadMail).toHaveBeenCalledTimes(2);
  });
});
