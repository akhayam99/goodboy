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
  showBannerMock: vi.fn(async (): Promise<'shown' | 'denied'> => 'shown'),
}));

vi.mock('../../../../workspace/window', () => ({ isMainWindow: isMainWindowMock }));
vi.mock('../../showReminderBanner', () => ({ showReminderBanner: showBannerMock }));

import { act, cleanup, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';
import { importStore, resetStoryStore, type StoryStore } from '../../../../../store/storyHarness';
import { useCallQuietStore } from '../../../../notifications/away/callQuietStore';
import { dueCapturesOf } from '../../../../capture/dueCapturesOf';
import { useReminderBanners } from './index';

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const T0 = new Date(2026, 11, 2, 11, 20).getTime();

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
  repeatRule: null,
  createdAt: 1,
});

beforeAll(async () => {
  useAppStore = await importStore();
}, 60_000);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T0);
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
    vi.setSystemTime(T0 + 1_000);
    await act(async () => {
      useAppStore.setState({ captureEntries: [{ ...dueEntry(), dueAt: Date.now() - 1 }] });
    });

    await vi.waitFor(() => expect(showBannerMock).toHaveBeenCalledTimes(1));
  });

  it('shows none in another window, so two windows give one banner', async () => {
    isMainWindowMock.mockReturnValue(false);
    renderHook(() => useReminderBanners({}));
    vi.setSystemTime(T0 + 1_000);
    await act(async () => {
      useAppStore.setState({ captureEntries: [{ ...dueEntry(), dueAt: Date.now() - 1 }] });
    });

    expect(showBannerMock).not.toHaveBeenCalled();
  });

  it('holds the banner while a call runs and shows it when the call ends', async () => {
    useCallQuietStore.setState({ quiet: { eventId: 'call-1', until: Date.now() + 3_600_000 } });
    renderHook(() => useReminderBanners({}));
    vi.setSystemTime(T0 + 1_000);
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
    showBannerMock.mockResolvedValueOnce('denied');
    renderHook(() => useReminderBanners({}));
    vi.setSystemTime(T0 + 1_000);
    const entry = { ...dueEntry(), dueAt: Date.now() - 1 };
    await act(async () => {
      useAppStore.setState({ captureEntries: [entry] });
    });

    await vi.waitFor(() => expect(showBannerMock).toHaveBeenCalledTimes(1));
    expect(
      dueCapturesOf({ entries: useAppStore.getState().captureEntries, now: Date.now() }),
    ).toHaveLength(1);
  });

  describe('as a toast in the main window', () => {
    const wrapper = ({ children }: { readonly children: ReactNode }) => (
      <ToastProvider>{children}</ToastProvider>
    );

    const dueAndShown = async () => {
      vi.spyOn(document, 'hasFocus').mockReturnValue(true);
      renderHook(() => useReminderBanners({}), { wrapper });
      vi.setSystemTime(T0 + 1_000);
      const entry = { ...dueEntry(), dueAt: Date.now() - 1 };
      await act(async () => {
        useAppStore.setState({ captureEntries: [entry] });
      });
      await vi.waitFor(() => expect(screen.queryByText('Send the Northwind notes')).not.toBeNull());
      return entry;
    };

    it.each([
      ['done', (entry: ReminderEntry): Array<ReminderEntry> => [{ ...entry, doneAt: Date.now() }]],
      ['deleted', (): Array<ReminderEntry> => []],
      [
        'moved',
        (entry: ReminderEntry): Array<ReminderEntry> => [
          { ...entry, dueAt: Date.now() + 3_600_000 },
        ],
      ],
      [
        'snoozed',
        (entry: ReminderEntry): Array<ReminderEntry> => [
          { ...entry, snoozedUntil: Date.now() + 300_000 },
        ],
      ],
    ])('takes the toast away when the reminder is %s elsewhere', async (_name, change) => {
      const entry = await dueAndShown();

      await act(async () => {
        useAppStore.setState({ captureEntries: change(entry) });
      });

      await vi.waitFor(() => expect(screen.queryByText('Send the Northwind notes')).toBeNull());
    });
  });
});
