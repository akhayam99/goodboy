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

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { brandId, type CalendarSource, type CalendarSourceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { mailMessageOf } from '../../view/testing/mailMessageOf';
import { useMailFreeTime } from './index';

const DAY_MS = 86_400_000;
const SOURCE: CalendarSource = {
  id: brandId<CalendarSourceId>({ value: 'team' }),
  kind: 'ics',
  label: 'Team',
  host: null,
  createdAt: 1,
};

let useAppStore: StoryStore;
const ranges: Array<{ readonly from: number; readonly to: number }> = [];

const message = {
  ...mailMessageOf({ subject: 'A call', text: 'Can we talk tomorrow at 15:00?' }),
  at: Date.now(),
};

const listWith = (failedSources: ReadonlyArray<unknown>) =>
  stubStoryInvoke({
    calendar_list_events: (range: { readonly from: number; readonly to: number }) => {
      ranges.push(range);
      return { items: [], failedSources };
    },
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  ranges.length = 0;
  listWith([]);
});

describe('the free time a mail asks about', () => {
  it('reads the day the mail names, not today', async () => {
    useAppStore.setState({ calendarSources: [SOURCE] });

    const { result } = renderHook(() => useMailFreeTime({ message, isAsked: true }));

    await waitFor(() => expect(result.current).toContain('free'));
    const asked = new Date(message.at + DAY_MS);
    expect(new Date(ranges[0]?.from ?? 0).getDate()).toBe(asked.getDate());
  });

  it('says nothing when a calendar could not be read', async () => {
    useAppStore.setState({ calendarSources: [SOURCE] });
    listWith([{ sourceId: 'team', message: 'No access' }]);

    const { result } = renderHook(() => useMailFreeTime({ message, isAsked: true }));

    await waitFor(() => expect(ranges).toHaveLength(1));
    await act(async () => undefined);
    expect(result.current).toBeNull();
  });

  it('says nothing without a calendar', async () => {
    const { result } = renderHook(() => useMailFreeTime({ message, isAsked: true }));

    await act(async () => undefined);
    expect(result.current).toBeNull();
    expect(ranges).toEqual([]);
  });
});
