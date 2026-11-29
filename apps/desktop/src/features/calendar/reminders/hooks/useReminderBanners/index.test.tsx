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

const { isMainWindowMock, showBannerMock } = vi.hoisted(() => ({
  isMainWindowMock: vi.fn(() => true),
  showBannerMock: vi.fn(async () => 'shown' as const),
}));

vi.mock('../../../../workspace/window', () => ({ isMainWindow: isMainWindowMock }));
vi.mock('../../showReminderBanner', () => ({ showReminderBanner: showBannerMock }));

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';
import { importStore, resetStoryStore, type StoryStore } from '../../../../../store/storyHarness';
import { useCallQuietStore } from '../../../../notifications/away/callQuietStore';
import { dueCapturesOf } from '../../../../capture/dueCapturesOf';
import { useReminderBanners } from './index';

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });

let useAppStore: StoryStore;

const dueEntry = (): ReminderEntry => ({
  id: brandId<ReminderId>({ value: 'rem-1' }),
  workspaceId: NORTHWIND,
  kind: 'reminder',
  text: 'Send the Northwind notes',
  body: '',
  trigger: 'time',
  dueAt: Date.now() + 1_000,
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil: null,
  doneAt: null,
  createdAt: 1,
});

const waitUntilDue = async (): Promise<void> => {
  await vi.waitFor(() =>
    expect(dueCapturesOf({ entries: [dueEntry()], now: Date.now() + 2_000 })).toHaveLength(1),
  );
};

beforeAll(async () => {
  useAppStore = await importStore();
}, 60_000);

beforeEach(async () => {
  await resetStoryStore();
  isMainWindowMock.mockReturnValue(true);
  showBannerMock.mockClear();
  useCallQuietStore.setState({ quiet: null, held: [] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('reminder banners', () => {
  it('shows one banner in the main window for a reminder that comes due while Goodboy runs', async () => {
    renderHook(() => useReminderBanners({}));
    await act(async () => {
      useAppStore.setState({ captureEntries: [{ ...dueEntry(), dueAt: Date.now() + 1 }] });
    });
    await new Promise((resolve) => setTimeout(resolve, 5));
    await act(async () => {
      useAppStore.setState({ captureEntries: [{ ...dueEntry(), dueAt: Date.now() - 1 }] });
    });

    await vi.waitFor(() => expect(showBannerMock).toHaveBeenCalledTimes(1));
  });

  it('shows none in another window, so two windows give one banner', async () => {
    isMainWindowMock.mockReturnValue(false);
    renderHook(() => useReminderBanners({}));
    await new Promise((resolve) => setTimeout(resolve, 5));
    await act(async () => {
      useAppStore.setState({ captureEntries: [{ ...dueEntry(), dueAt: Date.now() - 1 }] });
    });

    expect(showBannerMock).not.toHaveBeenCalled();
  });

  it('holds the banner while a call runs and shows it when the call ends', async () => {
    useCallQuietStore.setState({ quiet: { eventId: 'call-1', until: Date.now() + 3_600_000 } });
    renderHook(() => useReminderBanners({}));
    await new Promise((resolve) => setTimeout(resolve, 5));
    await act(async () => {
      useAppStore.setState({ captureEntries: [{ ...dueEntry(), dueAt: Date.now() - 1 }] });
    });
    expect(showBannerMock).not.toHaveBeenCalled();

    await act(async () => {
      useCallQuietStore.setState({ quiet: null });
    });

    await vi.waitFor(() => expect(showBannerMock).toHaveBeenCalledTimes(1));
  });

  it('keeps the reminder in Needs you when the system refuses the banner', async () => {
    showBannerMock.mockResolvedValueOnce('denied' as never);
    renderHook(() => useReminderBanners({}));
    await new Promise((resolve) => setTimeout(resolve, 5));
    const entry = { ...dueEntry(), dueAt: Date.now() - 1 };
    await act(async () => {
      useAppStore.setState({ captureEntries: [entry] });
    });

    await vi.waitFor(() => expect(showBannerMock).toHaveBeenCalledTimes(1));
    expect(
      dueCapturesOf({ entries: useAppStore.getState().captureEntries, now: Date.now() }),
    ).toHaveLength(1);
    await waitUntilDue();
  });
});
