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
import { useCallChipRecorderStore } from '../../callChipRecorderStore';
import { useCallChipStore } from '../../callChipStore';
import { useCallChipTranscribeStore } from '../../callChipTranscribeStore';
import type { ChipCall } from '../../callChipTypes';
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
  useCallChipTranscribeStore.setState({ intent: { kind: 'none' }, note: null });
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
        state: { kind: 'offered', call: NEXT_CALL, app: 'Chrome', offeredAt: NOW },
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

describe('the chip while my mic is paused', () => {
  it('says I am not writing the mic and keeps the live phase with no mic lost line', () => {
    feed({ snapshot: { ...LIVE, isMicPaused: true } });

    const { result } = renderHook(() => useChipTranscribe());

    expect(result.current.transcribe).toMatchObject({
      kind: 'transcribing',
      phase: 'live',
      isMicPaused: true,
      micLine: "I'm not writing your mic. I'm still transcribing the call.",
      line: null,
      pane: null,
    });
  });

  it('shows no mic line while my mic is on', () => {
    feed({ snapshot: LIVE });

    const { result } = renderHook(() => useChipTranscribe());

    expect(result.current.transcribe).toMatchObject({ isMicPaused: false, micLine: null });
  });

  it('keeps my pause and says the mic stays off while the transcript is paused', () => {
    feed({ snapshot: { ...LIVE, state: 'paused', pauseCause: 'me', isMicPaused: true } });

    const { result } = renderHook(() => useChipTranscribe());

    expect(result.current.transcribe).toMatchObject({
      phase: 'paused',
      isMicPaused: true,
      micLine: "I'm keeping your mic off. It stays off when I start again.",
    });
  });

  it('keeps the real mic lost line when the mic really goes away', () => {
    feed({
      snapshot: {
        ...LIVE,
        mic: 'unavailable',
        notice: { kind: 'device-lost', message: 'The microphone went away.', pane: null },
      },
    });

    const { result } = renderHook(() => useChipTranscribe());

    expect(result.current.transcribe).toMatchObject({
      phase: 'call-only',
      line: 'The microphone went away.',
    });
  });
});
