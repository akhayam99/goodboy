// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { listen, type EventCallback } from '@tauri-apps/api/event';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { CallPresenceFamily, CallPresenceSnapshot } from '@goodboy/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../../../store/storyHarness';
import { applyChipInput } from '../../applyChipInput';
import { useCallChipStore } from '../../callChipStore';
import { useCallChipTranscribeStore } from '../../callChipTranscribeStore';
import type { ChipCall } from '../../callChipTypes';
import { useCallOfferStore } from '../../callOfferStore';
import { useCallPresenceStore } from '../../callPresenceStore';
import { useCallPresence } from '../useCallPresence';
import { useCallOffer } from '.';

const MINUTE = 60_000;
const STARTED = Date.now() - 5 * MINUTE;

const familyOf = (overrides: Partial<CallPresenceFamily>): CallPresenceFamily => ({
  family: 'slack',
  label: 'Slack',
  kind: 'app',
  phase: 'present',
  episode: 1,
  startedAtMs: STARTED,
  goneAtMs: null,
  isMeasured: false,
  canEndByPresence: false,
  canFollowMute: false,
  ...overrides,
});

const snapshotOf = (
  revision: number,
  families: ReadonlyArray<CallPresenceFamily>,
): CallPresenceSnapshot => ({ revision, isWatching: true, families });

const IDLE: CallPresenceSnapshot = { revision: 1, isWatching: true, families: [] };

type HookParams = {
  readonly isOn: boolean;
  readonly canOffer: boolean;
};

const handlers: EventCallback<unknown>[] = [];
const unlisten = vi.fn();

const callsTo = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).map((call) => call[1]);

const emit = async (snapshot: CallPresenceSnapshot): Promise<void> => {
  await act(async () => {
    for (const handler of handlers) {
      handler({ event: 'call-presence', id: 1, payload: snapshot });
    }
  });
};

const mount = (initial: HookParams) =>
  renderHook(
    (params: HookParams) => {
      useCallPresence({ isOn: params.isOn });
      useCallOffer({ canOffer: params.canOffer });
    },
    { initialProps: initial },
  );

const setWindow = (label: string): void => {
  Object.defineProperty(window, '__TAURI_INTERNALS__', {
    configurable: true,
    value: {
      metadata: { currentWindow: { label }, currentWebview: { label, windowLabel: label } },
    },
  });
};

beforeEach(() => {
  resetStorySpies();
  handlers.length = 0;
  unlisten.mockReset();
  vi.mocked(listen).mockClear();
  vi.mocked(listen).mockImplementation(async (_name, handler) => {
    handlers.push(handler);
    return unlisten;
  });
  stubStoryInvoke({ call_presence_watch: () => IDLE });
  setWindow('main');
  useCallChipStore.setState({ state: { kind: 'hidden' } });
  useCallOfferStore.setState({ handled: [], active: null, silencedUntil: 0 });
  useCallPresenceStore.setState({ snapshot: null });
  useCallChipTranscribeStore.setState({ live: [], upcoming: [] });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('the call presence watch', () => {
  it('watches while the chip is on and transcription is offered, and stops the moment it is not', async () => {
    const view = mount({ isOn: false, canOffer: true });
    await act(async () => undefined);
    expect(callsTo('call_presence_watch')).toEqual([]);
    expect(listen).not.toHaveBeenCalled();

    view.rerender({ isOn: true, canOffer: true });
    await act(async () => undefined);
    expect(callsTo('call_presence_watch')).toEqual([{ isWatching: true }]);
    expect(useCallPresenceStore.getState().snapshot).toEqual(IDLE);

    view.rerender({ isOn: false, canOffer: true });
    await act(async () => undefined);
    expect(callsTo('call_presence_watch')).toEqual([{ isWatching: true }, { isWatching: false }]);
    expect(useCallPresenceStore.getState().snapshot).toBeNull();
    expect(unlisten).toHaveBeenCalledTimes(1);
  });

  it('never watches from a window that is not the main window', async () => {
    setWindow('call-chip');

    mount({ isOn: true, canOffer: true });
    await act(async () => undefined);

    expect(callsTo('call_presence_watch')).toEqual([]);
    expect(listen).not.toHaveBeenCalled();
  });

  it('keeps the highest revision when an older event arrives late', async () => {
    mount({ isOn: true, canOffer: true });
    await act(async () => undefined);

    await emit(snapshotOf(5, []));
    await emit(snapshotOf(4, [familyOf({})]));

    expect(useCallPresenceStore.getState().snapshot?.revision).toBe(5);
    expect(useCallPresenceStore.getState().snapshot?.families).toEqual([]);
    expect(useCallChipStore.getState().state.kind).toBe('hidden');
  });

  it('drops a watch answer older than an event that already came', async () => {
    let answer: (snapshot: CallPresenceSnapshot) => void = () => undefined;
    stubStoryInvoke({
      call_presence_watch: () =>
        new Promise<CallPresenceSnapshot>((resolve) => {
          answer = resolve;
        }),
    });
    mount({ isOn: true, canOffer: true });
    await act(async () => undefined);

    await emit(snapshotOf(7, []));
    await act(async () => answer(snapshotOf(2, [familyOf({})])));

    expect(useCallPresenceStore.getState().snapshot?.revision).toBe(7);
  });

  it('drops an event that arrives after the switch went off', async () => {
    const view = mount({ isOn: true, canOffer: true });
    await act(async () => undefined);
    view.rerender({ isOn: false, canOffer: true });
    await act(async () => undefined);

    await emit(snapshotOf(9, [familyOf({})]));

    expect(useCallPresenceStore.getState().snapshot).toBeNull();
    expect(useCallChipStore.getState().state.kind).toBe('hidden');
  });

  it('tells the owner once and offers nothing when the watch cannot start', async () => {
    stubStoryInvoke({
      call_presence_watch: () => {
        throw new Error('no audio list');
      },
      db_execute: () => ({ rowsAffected: 1, lastInsertId: 0 }),
      db_select: () => [],
    });

    mount({ isOn: true, canOffer: true });
    await act(async () => undefined);

    expect(useCallPresenceStore.getState().snapshot).toBeNull();
    expect(useCallChipStore.getState().state.kind).toBe('hidden');
    const written = callsTo('db_execute').map((call) => JSON.stringify(call));
    expect(written.filter((sql) => sql.includes("Couldn't listen for calls"))).toHaveLength(1);
  });
});

describe('the call offer', () => {
  it('offers a heard call once, in the chip, with no capture and no meeting', async () => {
    mount({ isOn: true, canOffer: true });
    await act(async () => undefined);

    await emit(snapshotOf(2, [familyOf({})]));
    await emit(snapshotOf(3, [familyOf({})]));

    const chip = useCallChipStore.getState().state;
    expect(chip.kind).toBe('offered');
    expect(chip.kind === 'offered' && chip.app).toBe('Slack');
    expect(chip.kind === 'offered' && chip.call.link).toBeNull();
    expect(useCallOfferStore.getState().handled).toHaveLength(1);
    expect(callsTo('meeting_recorder_start')).toEqual([]);
  });

  it('offers nothing while a recording or a download blocks the start', async () => {
    mount({ isOn: true, canOffer: false });
    await act(async () => undefined);

    await emit(snapshotOf(2, [familyOf({})]));

    expect(useCallChipStore.getState().state.kind).toBe('hidden');
    expect(useCallOfferStore.getState().handled).toEqual([]);
  });

  it('names the offer after the live event with a call link', async () => {
    const sync: ChipCall = {
      id: 'harborline-sync',
      title: 'Harborline weekly sync',
      start: Date.now() - 4 * MINUTE,
      end: Date.now() + 26 * MINUTE,
      key: { sourceId: null, eventUid: 'harborline-sync', occurrenceDate: 1 },
      link: 'https://meet.google.com/abc-defg-hij',
      isLinkTrusted: true,
      people: [],
    };
    useCallChipTranscribeStore.setState({ live: [sync] });
    mount({ isOn: true, canOffer: true });
    await act(async () => undefined);

    await emit(snapshotOf(2, [familyOf({ family: 'chrome', label: 'Chrome', kind: 'browser' })]));

    const chip = useCallChipStore.getState().state;
    expect(chip.kind === 'offered' && chip.call.id).toBe('harborline-sync');
  });

  it('closes the offer when the call is gone and never offers the same episode again', async () => {
    mount({ isOn: true, canOffer: true });
    await act(async () => undefined);
    await emit(snapshotOf(2, [familyOf({})]));
    expect(useCallChipStore.getState().state.kind).toBe('offered');

    await emit(snapshotOf(3, [familyOf({ phase: 'gone', goneAtMs: Date.now() })]));
    expect(useCallChipStore.getState().state.kind).toBe('hidden');
    expect(useCallOfferStore.getState().active).toBeNull();

    await emit(snapshotOf(4, [familyOf({})]));
    expect(useCallChipStore.getState().state.kind).toBe('hidden');

    await emit(snapshotOf(5, [familyOf({ episode: 2, startedAtMs: Date.now() })]));
    expect(useCallChipStore.getState().state.kind).toBe('offered');
  });

  it('closes the offer when the owner turns the call chip off', async () => {
    const view = mount({ isOn: true, canOffer: true });
    await act(async () => undefined);
    await emit(snapshotOf(2, [familyOf({})]));

    view.rerender({ isOn: false, canOffer: true });
    await act(async () => undefined);

    expect(useCallChipStore.getState().state.kind).toBe('hidden');
  });

  it('silences browser offers for thirty minutes after Not now on a false browser offer', async () => {
    mount({ isOn: true, canOffer: true });
    await act(async () => undefined);
    const chrome = familyOf({ family: 'chrome', label: 'Chrome', kind: 'browser' });
    await emit(snapshotOf(2, [chrome]));

    act(() => applyChipInput({ input: { kind: 'not-now' }, now: Date.now() }));

    expect(useCallChipStore.getState().state.kind).toBe('in-call');
    const { silencedUntil } = useCallOfferStore.getState();
    expect(silencedUntil - Date.now()).toBeGreaterThan(29 * MINUTE);
    expect(silencedUntil - Date.now()).toBeLessThanOrEqual(30 * MINUTE);

    act(() => applyChipInput({ input: { kind: 'hide' }, now: Date.now() }));
    const edge = { ...chrome, family: 'edge', label: 'Edge' };
    await emit(snapshotOf(3, [chrome, edge]));
    expect(useCallChipStore.getState().state.kind).toBe('hidden');
    expect(useCallOfferStore.getState().handled).toHaveLength(1);

    await emit(snapshotOf(4, [chrome, edge, familyOf({ family: 'zoom', label: 'Zoom' })]));
    const chip = useCallChipStore.getState().state;
    expect(chip.kind === 'offered' && chip.app).toBe('Zoom');
  });

  it('does not silence an app after Not now', async () => {
    mount({ isOn: true, canOffer: true });
    await act(async () => undefined);
    await emit(snapshotOf(2, [familyOf({})]));

    act(() => applyChipInput({ input: { kind: 'not-now' }, now: Date.now() }));

    expect(useCallOfferStore.getState().silencedUntil).toBe(0);
  });
});
