import { act, renderHook, waitFor } from '@testing-library/react';
import { listen, type EventCallback } from '@tauri-apps/api/event';
import { brandId, type MeetingId } from '@goodboy/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../../store/storyHarness';
import { useMeetingPageRefresh } from '.';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

const MEETING = brandId<MeetingId>({ value: 'mtg-harborline' });

const handlers = new Map<string, EventCallback<unknown>>();
const unlisten = vi.fn();

const selects = (): number =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === 'db_select').length;

const settle = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
  });
};

beforeEach(() => {
  resetStorySpies();
  handlers.clear();
  unlisten.mockReset();
  Object.defineProperty(window, '__TAURI_INTERNALS__', { configurable: true, value: {} });
  vi.mocked(listen).mockImplementation(async (name, handler) => {
    handlers.set(name, handler);
    return unlisten;
  });
  stubStoryInvoke({ db_select: () => [] });
});

afterEach(() => {
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('useMeetingPageRefresh', () => {
  it('reads the meeting again when the speakers of a call are matched', async () => {
    renderHook(() => useMeetingPageRefresh({ meetingId: MEETING }));
    await waitFor(() => expect(handlers.has('transcribe-speakers')).toBe(true));
    const before = selects();

    handlers.get('transcribe-speakers')?.({
      event: 'transcribe-speakers',
      id: 1,
      payload: { captureId: 'cap-harborline', speakers: 2 },
    });

    await waitFor(() => expect(selects()).toBeGreaterThan(before));
  });

  it('stops listening when the page closes', async () => {
    const { unmount } = renderHook(() => useMeetingPageRefresh({ meetingId: MEETING }));
    await waitFor(() => expect(handlers.has('transcribe-speakers')).toBe(true));
    await settle();

    unmount();

    expect(unlisten).toHaveBeenCalledTimes(1);
  });
});
