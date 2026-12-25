// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStorySpies,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
} from '../../../../../store/storyHarness';
import { useCallChipStore } from '../../callChipStore';
import type { CallEnd } from '../../callEndOf';
import type { TranscribeView } from '../../callChipTranscribeTypes';
import type { ChipCall } from '../../callChipTypes';
import { useCallChipView } from '.';

const MINUTE = 60_000;
const NOW = new Date(2026, 11, 1, 14, 0).getTime();

const SYNC: ChipCall = {
  id: 'harborline-sync',
  title: 'Harborline weekly sync',
  start: NOW - 30 * MINUTE,
  end: NOW + 30 * MINUTE,
  key: { sourceId: null, eventUid: 'harborline-sync', occurrenceDate: 1 },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

const liveWith = (callEnd: CallEnd | null): TranscribeView => ({
  kind: 'transcribing',
  meetingKey: 'harborline-sync',
  phase: 'live',
  elapsedMs: 0,
  runningSince: NOW,
  callEnd,
  pauseCause: null,
  reason: null,
  pane: null,
  noticeText: 'Heads up',
  heardAtMs: 0,
});

type Shown = Readonly<{
  view: { kind: string };
  decision: { key: string; canClose: boolean; isReminder?: boolean } | null;
}>;

const isShown = (value: unknown): value is Shown =>
  typeof value === 'object' && value !== null && 'view' in value && 'decision' in value;

const shows = (): ReadonlyArray<Shown> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === 'calendar_chip_show')
    .map((call) => call[1])
    .filter(isShown);

const hides = (): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === 'calendar_chip_hide');

const mount = (transcribe: TranscribeView | null) =>
  renderHook(
    (props: { readonly transcribe: TranscribeView | null }) =>
      useCallChipView({
        onShowFailed: () => undefined,
        transcribe: props.transcribe,
        canTranscribe: false,
      }),
    { initialProps: { transcribe } },
  );

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({
    toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'],
  });
  vi.setSystemTime(NOW);
  resetStorySpies();
  await resetStoryStore();
  stubStoryInvoke({ calendar_chip_show: null, calendar_chip_hide: null });
  useCallChipStore.setState({ state: { kind: 'hidden' } });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the call chip view sync', () => {
  it('sends a running transcript as a pill with no decision, so a hidden pill stays hidden', async () => {
    mount(liveWith(null));
    await act(async () => undefined);

    expect(shows()).toHaveLength(1);
    expect(shows()[0]?.view.kind).toBe('pill');
    expect(shows()[0]?.decision).toBeNull();
  });

  it('sends the offer as a card the owner can close', async () => {
    useCallChipStore.setState({
      state: {
        kind: 'offered',
        call: SYNC,
        app: 'Chrome',
        offeredAt: NOW,
        isJoined: false,
        reminder: null,
      },
    });
    mount(null);
    await act(async () => undefined);

    expect(shows()[0]?.view.kind).toBe('card');
    expect(shows()[0]?.decision?.canClose).toBe(true);
    expect(shows()[0]?.decision?.key).toContain('offered:Harborline weekly sync');
  });

  it('hides the window once an offer is answered and nothing runs', async () => {
    useCallChipStore.setState({
      state: {
        kind: 'offered',
        call: SYNC,
        app: 'Chrome',
        offeredAt: NOW,
        isJoined: false,
        reminder: null,
      },
    });
    mount(null);
    await act(async () => undefined);

    act(() => {
      useCallChipStore.setState({ state: { kind: 'hidden' } });
    });
    await act(async () => undefined);

    expect(hides()).toHaveLength(1);
  });

  it('turns the pill into the ending card when the countdown starts, as a decision that stays', async () => {
    const warnAt = NOW + 2 * MINUTE;
    const callEnd: CallEnd = { reason: 'over', warnAt, stopAt: warnAt + MINUTE };
    mount(liveWith(callEnd));
    await act(async () => undefined);
    expect(shows().at(-1)?.view.kind).toBe('pill');
    expect(shows().at(-1)?.decision).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2 * MINUTE + 2_000);
    });

    expect(shows().at(-1)?.view.kind).toBe('card');
    expect(shows().at(-1)?.decision).toEqual({
      key: `cut:harborline-sync:${callEnd.stopAt}`,
      canClose: false,
    });
  });

  it('shows a reminder over a running pill and gives the pill back when it leaves', async () => {
    mount(liveWith(null));
    await act(async () => undefined);

    act(() => {
      useCallChipStore.setState({ state: { kind: 'soon', call: SYNC } });
    });
    await act(async () => undefined);
    expect(shows().at(-1)?.view.kind).toBe('card');
    expect(shows().at(-1)?.decision?.isReminder).toBe(true);

    act(() => {
      useCallChipStore.setState({ state: { kind: 'hidden' } });
    });
    await act(async () => undefined);
    expect(shows().at(-1)?.view.kind).toBe('pill');
  });

  it('does not send the same view again every second while nothing changed', async () => {
    mount(liveWith(null));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });

    expect(shows()).toHaveLength(1);
  });

  it('keeps ticking while the window is hidden, since the chip may be the only indicator', async () => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    const warnAt = NOW + MINUTE;
    const callEnd: CallEnd = { reason: 'over', warnAt, stopAt: warnAt + MINUTE };
    mount(liveWith(callEnd));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(MINUTE + 2_000);
    });

    expect(shows().at(-1)?.decision?.key).toBe(`cut:harborline-sync:${callEnd.stopAt}`);
    Reflect.deleteProperty(document, 'visibilityState');
  });

  it('drops the late failure of an old send, so it never undoes the newer card', async () => {
    const failed = vi.fn();
    let rejectFirst: (error: Error) => void = () => undefined;
    let sends = 0;
    stubStoryInvoke({
      calendar_chip_hide: null,
      calendar_chip_show: () => {
        sends += 1;
        if (sends > 1) {
          return null;
        }
        return new Promise((_resolve, reject) => {
          rejectFirst = reject;
        });
      },
    });
    useCallChipStore.setState({ state: { kind: 'soon', call: SYNC } });
    renderHook(() =>
      useCallChipView({ onShowFailed: failed, transcribe: null, canTranscribe: false }),
    );
    await act(async () => undefined);
    act(() => {
      useCallChipStore.setState({ state: { kind: 'countdown', call: SYNC } });
    });
    await act(async () => undefined);

    await act(async () => {
      rejectFirst(new Error('northwind window is gone'));
    });

    expect(failed).not.toHaveBeenCalled();
  });

  it('hands the call to the toast when the newest send fails', async () => {
    const failed = vi.fn();
    stubStoryInvoke({
      calendar_chip_hide: null,
      calendar_chip_show: () => {
        throw new Error('northwind window is gone');
      },
    });
    useCallChipStore.setState({ state: { kind: 'soon', call: SYNC } });
    renderHook(() =>
      useCallChipView({ onShowFailed: failed, transcribe: null, canTranscribe: false }),
    );
    await act(async () => undefined);

    expect(failed).toHaveBeenCalledWith(expect.objectContaining({ call: SYNC }));
  });

  it('hides the window when there is nothing to show', async () => {
    const view = mount(liveWith(null));
    await act(async () => undefined);
    view.rerender({ transcribe: null });
    await act(async () => undefined);

    expect(hides()).toHaveLength(1);
  });

  it('hides a chip whose show lands after the call is gone', async () => {
    let land: () => void = () => undefined;
    stubStoryInvoke({
      calendar_chip_show: () =>
        new Promise<null>((resolve) => {
          land = () => resolve(null);
        }),
      calendar_chip_hide: null,
    });
    const view = mount(liveWith(null));
    await act(async () => undefined);
    expect(shows()).toHaveLength(1);

    view.rerender({ transcribe: null });
    await act(async () => undefined);
    expect(hides()).toHaveLength(0);

    await act(async () => land());

    expect(hides()).toHaveLength(1);
  });
});
