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
  title: 'Harborline weekly sync',
  meetingKey: 'harborline-sync',
  phase: 'live',
  elapsedMs: 0,
  runningSince: NOW,
  callEnd,
  pauseCause: null,
  isMicPaused: false,
  micLine: null,
  keepGoingUntil: null,
  note: null,
  canReturn: true,
  line: null,
  pane: null,
});

type Shown = Readonly<{
  view: { kind: string };
  decision: { key: string; canClose: boolean } | null;
}>;

const isShown = (value: unknown): value is Shown =>
  typeof value === 'object' && value !== null && 'view' in value && 'decision' in value;

const shows = (): ReadonlyArray<Shown> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === 'calendar_chip_show')
    .map((call) => call[1])
    .filter(isShown);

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
  it('sends a running transcript with no decision, so Rust keeps the window quiet', async () => {
    mount(liveWith(null));
    await act(async () => undefined);

    expect(shows()).toHaveLength(1);
    expect(shows()[0]?.view.kind).toBe('transcribing');
    expect(shows()[0]?.decision).toBeNull();
  });

  it('sends the offer as a decision the owner can close', async () => {
    useCallChipStore.setState({
      state: { kind: 'offered', call: SYNC, app: 'Chrome', offeredAt: NOW },
    });
    mount(null);
    await act(async () => undefined);

    expect(shows()[0]?.view.kind).toBe('offered');
    expect(shows()[0]?.decision?.canClose).toBe(true);
    expect(shows()[0]?.decision?.key).toContain('offered:Chrome');
  });

  it('sends no decision when an offer the owner closed lapses to the quiet in-call view', async () => {
    useCallChipStore.setState({
      state: { kind: 'offered', call: SYNC, app: 'Chrome', offeredAt: NOW },
    });
    mount(null);
    await act(async () => undefined);
    expect(shows().at(-1)?.decision?.key).toContain('offered:Chrome');

    act(() => {
      useCallChipStore.setState({
        state: { kind: 'in-call', call: SYNC, joinedAt: NOW, isOfferAnswered: true },
      });
    });
    await act(async () => undefined);

    expect(shows().at(-1)?.view.kind).toBe('in-call');
    expect(shows().at(-1)?.decision).toBeNull();
  });

  it('sends no decision for a snoozed call or the held notices after a call', async () => {
    useCallChipStore.setState({
      state: { kind: 'snoozed', call: SYNC, until: NOW + 5 * MINUTE },
    });
    const view = mount(null);
    await act(async () => undefined);
    expect(shows().at(-1)?.view.kind).toBe('snoozed');
    expect(shows().at(-1)?.decision).toBeNull();

    act(() => {
      useCallChipStore.setState({
        state: { kind: 'after', call: SYNC, joinedAt: NOW, held: [] },
      });
    });
    view.rerender({ transcribe: null });
    await act(async () => undefined);
    expect(shows().at(-1)?.decision).toBeNull();
  });

  it('turns a quiet transcript into a decision the second the meeting ended passes', async () => {
    const hintAt = NOW + 2 * MINUTE;
    const callEnd: CallEnd = {
      reason: 'over',
      hintAt,
      warnAt: hintAt + 9 * MINUTE,
      stopAt: hintAt + 10 * MINUTE,
    };
    mount(liveWith(callEnd));
    await act(async () => undefined);
    expect(shows().at(-1)?.decision).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2 * MINUTE + 2_000);
    });

    expect(shows().at(-1)?.decision?.key).toBe(`ended:harborline-sync:${callEnd.stopAt}`);
  });

  it('turns it into the cut decision when the countdown starts, with a key of its own', async () => {
    const hintAt = NOW + MINUTE;
    const callEnd: CallEnd = {
      reason: 'over',
      hintAt,
      warnAt: hintAt + 3 * MINUTE,
      stopAt: hintAt + 4 * MINUTE,
    };
    mount(liveWith(callEnd));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MINUTE + 2_000);
    });
    const asked = shows().at(-1)?.decision?.key;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3 * MINUTE);
    });

    const cut = shows().at(-1)?.decision?.key;
    expect(cut).toBe(`cut:harborline-sync:${hintAt + 4 * MINUTE}`);
    expect(cut).not.toBe(asked);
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
    const hintAt = NOW + MINUTE;
    const callEnd: CallEnd = {
      reason: 'over',
      hintAt,
      warnAt: hintAt + 9 * MINUTE,
      stopAt: hintAt + 10 * MINUTE,
    };
    mount(liveWith(callEnd));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(MINUTE + 2_000);
    });

    expect(shows().at(-1)?.decision?.key).toBe(`ended:harborline-sync:${callEnd.stopAt}`);
    Reflect.deleteProperty(document, 'visibilityState');
  });

  it('hides the window when there is nothing to show', async () => {
    const view = mount(liveWith(null));
    await act(async () => undefined);
    view.rerender({ transcribe: null });
    await act(async () => undefined);

    const hides = storySpies.tauriInvoke.mock.calls.filter(
      (call) => call[0] === 'calendar_chip_hide',
    );
    expect(hides).toHaveLength(1);
  });
});
