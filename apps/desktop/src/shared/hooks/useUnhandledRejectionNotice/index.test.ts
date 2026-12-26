// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { ReportedError } from '../../../store/slices/notifications/reportedError';
import { useUnhandledRejectionNotice } from './index';

let useAppStore: StoryStore;

const rejectionEvent = (reason: unknown): Event =>
  Object.assign(new Event('unhandledrejection'), { reason });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('useUnhandledRejectionNotice', () => {
  it('turns an unhandled rejection into a notification carrying the failure', async () => {
    renderHook(() => useUnhandledRejectionNotice());

    window.dispatchEvent(rejectionEvent(new Error('agent list refused')));

    await waitFor(() => expect(useAppStore.getState().notifications).toHaveLength(1));
    const [row] = useAppStore.getState().notifications;
    expect(row).toMatchObject({
      kind: 'error',
      severity: 'warning',
      title: 'An action failed in the background',
    });
    expect(row?.body).toContain('agent list refused');
  });

  it('does not notify again while the notification itself is failing', async () => {
    const reportError = vi.fn(async () => {
      throw new Error('database is gone');
    });
    useAppStore.setState({ reportError });
    renderHook(() => useUnhandledRejectionNotice());

    window.dispatchEvent(rejectionEvent(new Error('agent list refused')));
    window.dispatchEvent(rejectionEvent(new Error('second refusal')));

    await waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('stays silent for a failure the person was already told about', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    renderHook(() => useUnhandledRejectionNotice());

    window.dispatchEvent(rejectionEvent(new ReportedError('told once')));
    window.dispatchEvent(rejectionEvent(new Error('told never')));

    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('stops listening once the app unmounts', () => {
    const { unmount } = renderHook(() => useUnhandledRejectionNotice());
    unmount();

    window.dispatchEvent(rejectionEvent(new Error('agent list refused')));

    expect(useAppStore.getState().notifications).toEqual([]);
  });
});
