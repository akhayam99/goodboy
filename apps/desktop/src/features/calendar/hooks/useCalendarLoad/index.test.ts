import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  importStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { dayStartOf } from '../../dayStartOf';

const NOW = new Date(2026, 11, 2, 10, 0).getTime();
const DAY_MS = 24 * 60 * 60_000;

let useAppStore: StoryStore;
let useCalendarLoad: typeof import('.').useCalendarLoad;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ useCalendarLoad } = await import('.'));
}, STORE_IMPORT_TIMEOUT_MS);

describe('useCalendarLoad', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps the widest range when the grid narrows and loads tomorrow in one column', async () => {
    const loadCalendarEvents = vi.fn().mockResolvedValue(undefined);
    useAppStore.setState({
      loadCalendarSources: vi.fn().mockResolvedValue(undefined),
      loadCalendarEvents,
    });
    const { rerender } = renderHook(
      ({ days }: { days: number }) => useCalendarLoad({ now: NOW, shown: NOW, days }),
      { initialProps: { days: 1 } },
    );
    await waitFor(() => expect(loadCalendarEvents).toHaveBeenCalled());
    const from = dayStartOf({ at: NOW });
    const ranges = (): Array<number> =>
      loadCalendarEvents.mock.calls.map((call) => call[0].range.to - from);
    expect(ranges().at(-1)).toBe(2 * DAY_MS);

    rerender({ days: 5 });
    await waitFor(() => expect(ranges().at(-1)).toBe(5 * DAY_MS));
    rerender({ days: 3 });
    expect(ranges().at(-1)).toBe(5 * DAY_MS);
  });
});
