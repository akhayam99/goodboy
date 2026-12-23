// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { act, cleanup, renderHook } from '@testing-library/react';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, stubStoryInvoke } from '../../../../../store/storyHarness';
import { callNoticeOf } from '../../../../meetings/copy/callNoticeOf';
import { useCallChipRecorderStore } from '../../callChipRecorderStore';
import { useCallChipStore } from '../../callChipStore';
import { useCallChipTranscribeStore } from '../../callChipTranscribeStore';
import type { ChipCall } from '../../callChipTypes';
import { useCallOfferStore } from '../../callOfferStore';
import { useChipTranscribe } from '.';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NOW = new Date(2026, 11, 1, 10, 30).getTime();
const KEY = 'harborline-sync';

const IDLE: MeetingRecorderSnapshot = {
  state: 'idle',
  revision: 1,
  meetingKey: null,
  elapsedMs: 0,
  mic: 'off',
  system: 'off',
  failure: null,
  notice: null,
  hasHeardCall: false,
  engine: 'ready',
  segmentCount: 0,
  isCaptureAvailable: true,
  isMicPaused: false,
  pauseCause: null,
  leaveEndAt: null,
  leftAt: null,
  rejoinUntil: null,
  keepGoingUntil: null,
};

const PAUSED_ONLY_APP: MeetingRecorderSnapshot = {
  ...IDLE,
  state: 'paused',
  revision: 5,
  meetingKey: KEY,
  elapsedMs: 20 * MINUTE,
  hasHeardCall: true,
  segmentCount: 6,
  pauseCause: 'left',
  leftAt: NOW - 3 * HOUR - MINUTE,
  rejoinUntil: NOW - MINUTE,
};

const NEXT_CALL: ChipCall = {
  id: 'northwind-standup',
  title: 'Northwind standup',
  start: NOW - 2 * MINUTE,
  end: NOW + 28 * MINUTE,
  key: { sourceId: null, eventUid: 'northwind-standup', occurrenceDate: 1 },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

const setWindow = (label: string): void => {
  Object.defineProperty(window, '__TAURI_INTERNALS__', {
    configurable: true,
    value: {
      metadata: { currentWindow: { label }, currentWebview: { label, windowLabel: label } },
    },
  });
};

const feed = ({ snapshot }: { readonly snapshot: MeetingRecorderSnapshot }): void => {
  act(() => {
    useCallChipRecorderStore.setState({
      snapshot,
      receivedAt: NOW,
      model: {
        revision: 1,
        state: 'ready',
        model: 'small',
        sizeBytes: 1,
        doneBytes: 1,
        failure: null,
        message: null,
      },
    });
  });
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  resetStorySpies();
  stubStoryInvoke({
    db_select: () => [],
    db_execute: () => ({ rowsAffected: 0, lastInsertId: 0 }),
  });
  setWindow('main');
  useCallChipStore.setState({ state: { kind: 'hidden' } });
  useCallChipTranscribeStore.setState({ intent: { kind: 'none' }, pendingStart: null });
  useCallOfferStore.setState({ handled: [], answered: [], active: null, silencedUntil: 0 });
  useCallChipRecorderStore.setState({ heard: null });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('the transcribe offer after a lapsed pause', () => {
  it('offers the next call when a pause only app left the recorder paused past its bound', () => {
    feed({ snapshot: PAUSED_ONLY_APP });
    act(() => {
      useCallChipStore.setState({
        state: {
          kind: 'offered',
          call: NEXT_CALL,
          app: 'Chrome',
          offeredAt: NOW,
          isJoined: false,
          reminder: null,
        },
      });
    });

    const { result } = renderHook(() => useChipTranscribe());

    expect(result.current.canTranscribe).toBe(true);
    expect(result.current.transcribe).toBeNull();
  });

  it('keeps the paused chip and offers nothing while the rejoin bound is ahead', () => {
    feed({ snapshot: { ...PAUSED_ONLY_APP, rejoinUntil: NOW + MINUTE } });

    const { result } = renderHook(() => useChipTranscribe());

    expect(result.current.canTranscribe).toBe(false);
    expect(result.current.transcribe?.kind).toBe('transcribing');
  });

  it('keeps the paused chip of a lapsed pause while no other call is offered', () => {
    feed({ snapshot: PAUSED_ONLY_APP });

    const { result } = renderHook(() => useChipTranscribe());

    expect(result.current.transcribe?.kind).toBe('transcribing');
  });

  it('never offers over a pause of mine or a live recording', () => {
    feed({ snapshot: { ...PAUSED_ONLY_APP, pauseCause: 'me', leftAt: null, rejoinUntil: null } });
    const paused = renderHook(() => useChipTranscribe());
    expect(paused.result.current.canTranscribe).toBe(false);

    feed({
      snapshot: {
        ...PAUSED_ONLY_APP,
        state: 'recording',
        mic: 'capturing',
        system: 'capturing',
        pauseCause: null,
        leftAt: null,
        rejoinUntil: null,
      },
    });
    const live = renderHook(() => useChipTranscribe());
    expect(live.result.current.canTranscribe).toBe(false);
  });
});

const LIVE: MeetingRecorderSnapshot = {
  ...IDLE,
  state: 'recording',
  revision: 8,
  meetingKey: KEY,
  elapsedMs: 5 * MINUTE,
  mic: 'capturing',
  system: 'capturing',
  hasHeardCall: true,
};

describe('the chip while my mic is paused from the meeting page', () => {
  it('stays the running pill, since the mic pause lives on the meeting page', () => {
    feed({ snapshot: { ...LIVE, isMicPaused: true } });

    const { result } = renderHook(() => useChipTranscribe());

    expect(result.current.transcribe).toMatchObject({
      kind: 'transcribing',
      phase: 'live',
      pane: null,
    });
  });

  it('says the mic is not heard when the mic really goes away', () => {
    feed({
      snapshot: {
        ...LIVE,
        mic: 'unavailable',
        notice: { kind: 'device-lost', message: 'The microphone went away.', pane: null },
      },
    });

    const { result } = renderHook(() => useChipTranscribe());

    expect(result.current.transcribe).toMatchObject({ phase: 'call-only' });
  });
});

describe('the message and the saved card', () => {
  it('names the provider the report goes to in the message', () => {
    feed({ snapshot: { ...LIVE, state: 'consenting' } });

    const { result } = renderHook(() => useChipTranscribe());

    expect(result.current.transcribe).toEqual({
      kind: 'notice',
      meetingKey: KEY,
      noticeText: callNoticeOf({ providerLabel: 'Claude' }),
    });
  });

  it('takes the saved card away by itself after eight seconds', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(NOW);
    feed({ snapshot: IDLE });
    act(() => {
      useCallChipTranscribeStore.setState({
        intent: {
          kind: 'saved',
          meetingKey: KEY,
          title: 'Harborline sync',
          minutes: 42,
          savedAt: NOW,
        },
      });
    });
    const { result } = renderHook(() => useChipTranscribe());
    expect(result.current.transcribe?.kind).toBe('saved');

    act(() => {
      vi.advanceTimersByTime(7_900);
    });
    expect(result.current.transcribe?.kind).toBe('saved');
    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(result.current.transcribe).toBeNull();
  });

  it('leaves a newer card alone when the timer of an older saved card fires', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(NOW);
    feed({ snapshot: IDLE });
    act(() => {
      useCallChipTranscribeStore.setState({
        intent: {
          kind: 'saved',
          meetingKey: KEY,
          title: 'Harborline sync',
          minutes: 42,
          savedAt: NOW,
        },
      });
    });
    const { result } = renderHook(() => useChipTranscribe());

    act(() => {
      vi.advanceTimersByTime(4_000);
      useCallChipTranscribeStore.setState({
        intent: {
          kind: 'fault',
          title: "Couldn't do that",
          reason: 'ledger-core is locked',
          retry: null,
          call: null,
        },
      });
    });
    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(result.current.transcribe?.kind).toBe('fault');
  });
});

describe('Retry on a start that failed', () => {
  it('stays while the call is on and goes when the call is over', () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    feed({ snapshot: IDLE });
    act(() => {
      useCallChipTranscribeStore.setState({
        intent: {
          kind: 'fault',
          title: "Couldn't start transcribing",
          reason: 'capture unavailable',
          retry: 'transcribe',
          call: NEXT_CALL,
        },
      });
    });
    const { result } = renderHook(() => useChipTranscribe());

    expect(result.current.transcribe).toMatchObject({ kind: 'fault', retry: 'transcribe' });

    act(() => {
      vi.advanceTimersByTime(28 * MINUTE + 1_000);
    });

    expect(result.current.transcribe).toMatchObject({ kind: 'fault', retry: null });
  });
});

describe('the minute of the message', () => {
  it('hands the chip the moment the call was heard, for the meeting that is recorded', () => {
    feed({ snapshot: LIVE });
    act(() => {
      useCallChipRecorderStore.setState({ heard: { meetingKey: KEY, elapsedMs: 4 * MINUTE } });
    });

    const { result } = renderHook(() => useChipTranscribe());
    expect(result.current.transcribe).toMatchObject({ heardAtMs: 4 * MINUTE });

    act(() => {
      useCallChipRecorderStore.setState({ heard: { meetingKey: 'acme-review', elapsedMs: 9 } });
    });
    expect(result.current.transcribe).toMatchObject({ heardAtMs: 0 });
  });
});

describe('a start asked from the chip', () => {
  it('keeps the offer through the first message and hides it once the recorder runs', () => {
    act(() => {
      useCallChipStore.setState({
        state: {
          kind: 'offered',
          call: NEXT_CALL,
          app: 'Chrome',
          offeredAt: NOW,
          isJoined: false,
          reminder: null,
        },
      });
      useCallChipTranscribeStore.setState({ pendingStart: { meetingKey: KEY, call: NEXT_CALL } });
    });
    feed({ snapshot: { ...IDLE, state: 'consenting', meetingKey: KEY } });
    renderHook(() => useChipTranscribe());

    expect(useCallChipStore.getState().state.kind).toBe('offered');
    expect(useCallOfferStore.getState().answered).toEqual([]);

    feed({ snapshot: { ...IDLE, state: 'recording', meetingKey: KEY, revision: 3 } });

    expect(useCallChipStore.getState().state).toEqual({ kind: 'hidden' });
    expect(useCallOfferStore.getState().answered).toEqual([NEXT_CALL.id]);
    expect(useCallChipTranscribeStore.getState().pendingStart).toBeNull();
  });
});
