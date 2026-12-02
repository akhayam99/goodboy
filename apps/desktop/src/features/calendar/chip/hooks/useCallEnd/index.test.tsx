// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { act, cleanup, renderHook } from '@testing-library/react';
import type { CallPresenceFamily, MeetingRecorderSnapshot } from '@goodboy/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../../../store/storyHarness';
import { useCallChipTranscribeStore } from '../../callChipTranscribeStore';
import type { ChipCall } from '../../callChipTypes';
import { useCallPresenceStore } from '../../callPresenceStore';
import { useCallEnd } from '.';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NOW = new Date(2026, 11, 1, 10, 30).getTime();
const KEY = 'harborline-sync';

const SNAPSHOT: MeetingRecorderSnapshot = {
  state: 'recording',
  revision: 3,
  meetingKey: KEY,
  elapsedMs: 0,
  mic: 'capturing',
  system: 'capturing',
  failure: null,
  notice: null,
  hasHeardCall: true,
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

const LAST_ACTIVE = { current: SNAPSHOT };
const RUST = { current: SNAPSHOT };

const setWindow = (label: string): void => {
  Object.defineProperty(window, '__TAURI_INTERNALS__', {
    configurable: true,
    value: {
      metadata: { currentWindow: { label }, currentWebview: { label, windowLabel: label } },
    },
  });
};

type HookParams = {
  readonly meetingKey: string | null;
  readonly endAt: number | null;
  readonly isAdHoc: boolean;
  readonly segmentCount: number;
  readonly isCounting: boolean;
  readonly snapshot?: MeetingRecorderSnapshot;
};

const START: HookParams = {
  meetingKey: KEY,
  endAt: NOW + 30 * MINUTE,
  isAdHoc: false,
  segmentCount: 3,
  isCounting: true,
};

const mount = (initial: HookParams) =>
  renderHook(
    ({ snapshot = SNAPSHOT, ...params }: HookParams) => {
      RUST.current = snapshot;
      return useCallEnd({
        ...params,
        snapshot,
        title: 'Harborline weekly sync',
        lastActive: LAST_ACTIVE,
      });
    },
    { initialProps: initial },
  );

const stops = (): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === 'meeting_recorder_stop')
    .map((call) => call[1]);

const chipActs = (): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === 'calendar_chip_act')
    .map((call) => call[1]);

const tick = async (ms: number): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

const jump = async (ms: number): Promise<void> => {
  vi.setSystemTime(Date.now() + ms);
  await tick(0);
};

type FeedParams = {
  readonly rerender: (params: HookParams) => void;
  readonly endAt: number;
  readonly withinMs: number;
  readonly everyMs?: number;
  readonly from?: number;
};

const LINE_EVERY_MS = 7_000;

const feedLines = async ({
  rerender,
  endAt,
  withinMs,
  everyMs = LINE_EVERY_MS,
  from = 1,
}: FeedParams): Promise<number> => {
  let count = from;
  const began = Date.now();
  while (stops().length === 0 && Date.now() - began < withinMs) {
    await tick(everyMs);
    count += 1;
    rerender({ ...START, endAt, segmentCount: count });
  }
  return Date.now() - began;
};

const here = (families: ReadonlyArray<CallPresenceFamily>): void => {
  act(() => {
    useCallPresenceStore.setState({
      snapshot: { revision: Date.now(), isWatching: true, families },
    });
  });
};

const pausedBy = (cause: 'me' | 'left', overrides: Partial<MeetingRecorderSnapshot> = {}) => ({
  ...SNAPSHOT,
  state: 'paused' as const,
  revision: 4,
  mic: 'off' as const,
  system: 'off' as const,
  pauseCause: cause,
  leftAt: cause === 'left' ? NOW : null,
  rejoinUntil: cause === 'left' ? NOW + 2 * MINUTE : null,
  leaveEndAt: cause === 'left' ? NOW + 2 * MINUTE : null,
  ...overrides,
});

const callAt = (start: number): ChipCall => ({
  id: `call-${start}`,
  title: 'Northwind review',
  start,
  end: start + 30 * MINUTE,
  key: { sourceId: null, eventUid: `call-${start}`, occurrenceDate: start },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
});

const DB_STUBS = {
  db_select: [],
  db_execute: { rowsAffected: 1, lastInsertId: 0 },
};

const MEASURED: CallPresenceFamily = {
  family: 'zoom',
  label: 'Zoom',
  kind: 'app',
  phase: 'present',
  episode: 1,
  startedAtMs: NOW,
  goneAtMs: null,
  isMeasured: true,
  canEndByPresence: true,
  canFollowMute: false,
};

const SLACK: CallPresenceFamily = { ...MEASURED, family: 'slack', label: 'Slack' };

const GONE: CallPresenceFamily = { ...MEASURED, phase: 'gone', goneAtMs: NOW };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  resetStorySpies();
  RUST.current = SNAPSHOT;
  stubStoryInvoke({
    ...DB_STUBS,
    meeting_recorder_state: () => RUST.current,
    meeting_recorder_stop: () => SNAPSHOT,
    calendar_chip_act: () => undefined,
  });
  useCallChipTranscribeStore.setState({ upcoming: [], live: [], note: null });
  useCallPresenceStore.setState({ snapshot: null });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('useCallEnd', () => {
  it('stops ten minutes after the event ends and not before', async () => {
    mount({ ...START, endAt: NOW + 5 * MINUTE });

    await tick(14 * MINUTE + 45_000);
    expect(stops()).toEqual([]);

    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('never stops a transcript started after the event end while lines keep coming', async () => {
    const endAt = NOW - 15 * MINUTE;
    const { result, rerender } = mount({ ...START, endAt });

    expect(result.current?.reason).toBe('no-line');
    await feedLines({ rerender, endAt, withinMs: 3 * HOUR, everyMs: 10 * MINUTE });
    expect(stops()).toEqual([]);
  });

  it('warns after twenty minutes with no line and stops two minutes later', async () => {
    const { result } = mount({ ...START, endAt: NOW + 5 * HOUR });

    expect(result.current).toEqual({
      reason: 'no-line',
      warnAt: NOW + 20 * MINUTE,
      stopAt: NOW + 22 * MINUTE,
    });
    await tick(21 * MINUTE + 45_000);
    expect(stops()).toEqual([]);
    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('keeps a call going while lines land inside the twenty minutes', async () => {
    const endAt = NOW + 5 * HOUR;
    const { rerender } = mount({ ...START, endAt });

    await feedLines({ rerender, endAt, withinMs: 2 * HOUR, everyMs: 10 * MINUTE });
    expect(stops()).toEqual([]);
  });

  it('does not count the minutes a transcript is paused as silence', async () => {
    const endAt = NOW + 5 * HOUR;
    const { rerender } = mount({ ...START, endAt });

    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('me') });
    await tick(3 * HOUR);
    expect(stops()).toEqual([]);
  });

  it('holds the floor while people still talk and ends the call after they stop', async () => {
    const endAt = NOW + 5 * MINUTE;
    const { rerender } = mount({ ...START, endAt, segmentCount: 1 });

    const talked = await feedLines({ rerender, endAt, withinMs: 30 * MINUTE, everyMs: 60_000 });
    expect(talked).toBe(30 * MINUTE);
    expect(stops()).toEqual([]);

    await tick(21 * MINUTE + 45_000);
    expect(stops()).toEqual([]);
    await tick(15_000);
    expect(stops()).toHaveLength(1);
  });

  it('still stops at the floor when the last line was written minutes before it', async () => {
    const endAt = NOW + 5 * MINUTE;
    const { rerender } = mount({ ...START, endAt, segmentCount: 1 });

    await feedLines({ rerender, endAt, withinMs: 8 * MINUTE, everyMs: 60_000 });
    await tick(7 * MINUTE);
    expect(stops()).toHaveLength(1);
  });

  it('does not stop at the floor while a line lands every seven seconds', async () => {
    const endAt = NOW + 5 * MINUTE;
    const { rerender } = mount({ ...START, endAt, segmentCount: 1 });

    const talked = await feedLines({ rerender, endAt, withinMs: 20 * MINUTE });

    expect(talked).toBeGreaterThanOrEqual(20 * MINUTE);
    expect(stops()).toEqual([]);
  });

  it('stops when the next call starts while lines keep coming, not into its transcript', async () => {
    const end = NOW + 5 * MINUTE;
    useCallChipTranscribeStore.setState({ upcoming: [callAt(end)] });
    const { rerender } = mount({ ...START, endAt: end, segmentCount: 1 });

    const stoppedAfter = await feedLines({ rerender, endAt: end, withinMs: 10 * MINUTE });

    expect(stoppedAfter).toBeGreaterThanOrEqual(5 * MINUTE + 30_000);
    expect(stoppedAfter).toBeLessThan(5 * MINUTE + 30_000 + 15_000 + 7_000);
  });

  it('still catches a three hour clock jump while lines keep coming', async () => {
    const endAt = NOW + 5 * MINUTE;
    const { rerender } = mount({ ...START, endAt, segmentCount: 1 });

    await jump(3 * HOUR);
    rerender({ ...START, endAt, segmentCount: 2 });
    await tick(15_000);
    expect(stops()).toEqual([]);

    rerender({ ...START, endAt, segmentCount: 3 });
    await tick(15_000);
    expect(stops()[0]).toEqual({ meetingKey: KEY });
  });

  it('does not stop a call at once when the Mac wakes after hours of sleep', async () => {
    const { result } = mount({ ...START, endAt: NOW + 12 * HOUR });

    await jump(3 * HOUR);
    await tick(15_000);
    expect(stops()).toEqual([]);
    expect(result.current?.warnAt).toBeGreaterThan(Date.now());
  });

  it('leaves a transcript the owner restarted after the floor to Stop', async () => {
    const endAt = NOW + 5 * MINUTE;
    const { rerender } = mount({ ...START, endAt });

    await tick(15 * MINUTE);
    expect(stops()).toHaveLength(1);

    rerender({ ...START, endAt, meetingKey: null });
    await tick(2 * MINUTE);
    rerender({ ...START, endAt });
    await feedLines({ rerender, endAt, withinMs: 60 * MINUTE, everyMs: 5 * MINUTE });

    expect(stops()).toHaveLength(1);
  });

  it('gives a restarted transcript the same event floor when it was started before it', async () => {
    const endAt = NOW + 30 * MINUTE;
    const { rerender } = mount({ ...START, endAt });

    rerender({ ...START, endAt, meetingKey: null });
    await tick(2 * MINUTE);
    rerender({ ...START, endAt });
    await feedLines({ rerender, endAt, withinMs: 30 * MINUTE, everyMs: 5 * MINUTE });
    await tick(7 * MINUTE);
    expect(stops()).toEqual([]);

    await tick(MINUTE);
    expect(stops()[0]).toEqual({ meetingKey: KEY });
  });

  it('ends once after a three hour clock jump, past the floor', async () => {
    const { rerender } = mount({ ...START, endAt: NOW + 5 * MINUTE });

    await jump(3 * HOUR);
    await tick(15_000);
    expect(stops()).toEqual([]);

    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);

    rerender({ ...START, meetingKey: null });
    await tick(5 * MINUTE);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('says the next call started and stops half a minute later', async () => {
    const end = NOW + 5 * MINUTE;
    useCallChipTranscribeStore.setState({ upcoming: [callAt(end)] });
    const { result } = mount({ ...START, endAt: end });

    expect(result.current).toEqual({ reason: 'next-call', warnAt: end, stopAt: end + 30_000 });
    await tick(5 * MINUTE + 15_000);
    expect(stops()).toEqual([]);
    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('gives a call with no event four hours while lines keep coming, then two minutes', async () => {
    const endAt = NOW + 4 * HOUR;
    const { result, rerender } = mount({ ...START, endAt, isAdHoc: true });

    for (let count = 4; count < 20; count += 1) {
      await tick(15 * MINUTE);
      rerender({ ...START, endAt, isAdHoc: true, segmentCount: count });
    }
    expect(stops()).toEqual([]);
    expect(result.current).toEqual({ reason: 'long', warnAt: endAt, stopAt: endAt + 2 * MINUTE });

    await tick(2 * MINUTE);
    expect(stops()).toHaveLength(1);
  });

  it('stops a call with no event when a calendar call starts, even inside its four hours', async () => {
    const next = NOW + 15 * MINUTE;
    useCallChipTranscribeStore.setState({ upcoming: [callAt(next)] });
    const { result } = mount({ ...START, endAt: NOW + 4 * HOUR, isAdHoc: true });

    expect(result.current).toEqual({
      reason: 'next-call',
      warnAt: next,
      stopAt: next + 30_000,
    });
    await tick(15 * MINUTE + 15_000);
    expect(stops()).toEqual([]);
    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('ignores a calendar call that started before the call with no event did', async () => {
    useCallChipTranscribeStore.setState({ upcoming: [callAt(NOW - 10 * MINUTE)] });
    const { result } = mount({ ...START, endAt: NOW + 4 * HOUR, isAdHoc: true });

    expect(result.current?.reason).not.toBe('next-call');
  });

  it('drops an event deadline already passed when the window is reloaded', async () => {
    const endAt = NOW + 5 * MINUTE;
    const first = mount({ ...START, endAt });
    first.unmount();

    await jump(20 * MINUTE);
    const second = mount({ ...START, endAt });

    expect(second.result.current?.reason).toBe('no-line');
    await feedLines({
      rerender: second.rerender,
      endAt,
      withinMs: HOUR,
      everyMs: 10 * MINUTE,
    });
    expect(stops()).toEqual([]);
  });

  it('keeps the same event deadline after the window is reloaded', async () => {
    const first = mount({ ...START, endAt: NOW + 5 * MINUTE });
    const before = first.result.current;
    first.unmount();

    await jump(3 * MINUTE);
    const second = mount({ ...START, endAt: NOW + 5 * MINUTE });

    expect(before).toEqual({
      reason: 'over',
      hintAt: NOW + 5 * MINUTE,
      warnAt: NOW + 14 * MINUTE,
      stopAt: NOW + 15 * MINUTE,
    });
    expect(second.result.current).toEqual(before);
  });

  it('holds a call to the cap only while a family the measured table allows is present', async () => {
    const end = NOW + 5 * MINUTE;
    const { result } = mount({ ...START, endAt: end });
    expect(result.current?.reason).toBe('over');

    act(() => {
      useCallPresenceStore.setState({
        snapshot: { revision: 2, isWatching: true, families: [MEASURED] },
      });
    });
    expect(result.current).toEqual({
      reason: 'no-line',
      warnAt: NOW + 20 * MINUTE,
      stopAt: NOW + 22 * MINUTE,
    });

    act(() => {
      useCallPresenceStore.setState({
        snapshot: {
          revision: 3,
          isWatching: true,
          families: [{ ...MEASURED, canEndByPresence: false }],
        },
      });
    });
    expect(result.current?.reason).toBe('over');
  });

  it('asks again on the next check when a stop fails, and leaves the chip as it was', async () => {
    let isFirst = true;
    stubStoryInvoke({
      ...DB_STUBS,
      meeting_recorder_state: () => RUST.current,
      meeting_recorder_stop: () => {
        if (isFirst) {
          isFirst = false;
          throw new Error('recorder busy');
        }
        return SNAPSHOT;
      },
    });
    mount({ ...START, endAt: NOW + 1 * MINUTE });

    await tick(11 * MINUTE);
    expect(stops()).toHaveLength(1);

    await tick(15_000);
    expect(stops()).toHaveLength(2);
  });

  it('does nothing while no meeting is transcribing', async () => {
    const { result } = mount({ ...START, meetingKey: null });

    expect(result.current).toBeNull();
    await tick(6 * HOUR);
    expect(stops()).toEqual([]);
  });
});

describe('useCallEnd when I leave the call', () => {
  it('asks to pause with the end allowed when a measured app is gone', async () => {
    mount({ ...START, endAt: NOW + 5 * HOUR });
    here([MEASURED]);

    here([GONE]);
    await tick(0);

    expect(chipActs()).toEqual([{ action: { kind: 'left-call', meetingKey: KEY, canEnd: true } }]);
  });

  it('asks to pause without an end for a pause only app', async () => {
    mount({ ...START, endAt: NOW + 5 * HOUR });
    here([{ ...MEASURED, canEndByPresence: false }]);

    here([{ ...GONE, canEndByPresence: false }]);
    await tick(0);

    expect(chipActs()).toEqual([{ action: { kind: 'left-call', meetingKey: KEY, canEnd: false } }]);
  });

  it('does nothing for an app the measured list does not hold', async () => {
    mount({ ...START, endAt: NOW + 5 * HOUR });
    const unmeasured = { ...MEASURED, isMeasured: false, canEndByPresence: false };
    here([unmeasured]);

    here([{ ...unmeasured, phase: 'gone', goneAtMs: NOW }]);
    await tick(0);

    expect(chipActs()).toEqual([]);
    expect(stops()).toEqual([]);
  });

  it('does nothing before any presence is read', async () => {
    mount({ ...START, endAt: NOW + 5 * HOUR });

    await tick(0);

    expect(chipActs()).toEqual([]);
  });

  it('asks once for the same recorder revision, then again after it changes', async () => {
    const { rerender } = mount({ ...START, endAt: NOW + 5 * HOUR });
    here([MEASURED]);
    here([GONE]);
    await tick(0);
    await tick(15_000);
    expect(chipActs()).toHaveLength(1);

    rerender({ ...START, endAt: NOW + 5 * HOUR, snapshot: pausedBy('left') });
    await tick(0);
    expect(chipActs()).toHaveLength(1);
  });

  it('asks again on the next check when the pause failed', async () => {
    let isFirst = true;
    stubStoryInvoke({
      ...DB_STUBS,
      meeting_recorder_stop: () => SNAPSHOT,
      calendar_chip_act: () => {
        if (isFirst) {
          isFirst = false;
          throw new Error('recorder busy');
        }
        return undefined;
      },
    });
    mount({ ...START, endAt: NOW + 5 * HOUR });
    here([MEASURED]);
    here([GONE]);
    await tick(0);
    expect(chipActs()).toHaveLength(1);

    await tick(15_000);
    expect(chipActs()).toHaveLength(2);
  });

  it('does not pause again inside the time kept going, and does after it', async () => {
    const endAt = NOW + 5 * HOUR;
    const kept = { ...SNAPSHOT, revision: 5, keepGoingUntil: NOW + 10 * MINUTE };
    const { rerender } = mount({ ...START, endAt, snapshot: kept });
    here([MEASURED]);
    here([GONE]);
    await tick(9 * MINUTE);
    expect(chipActs()).toEqual([]);

    rerender({ ...START, endAt, snapshot: kept, segmentCount: 9 });
    await tick(MINUTE + 15_000);
    expect(chipActs()).toHaveLength(1);
  });

  it('shifts a coming cut after the time kept going and warns again', async () => {
    const endAt = NOW + 5 * HOUR;
    const kept = { ...SNAPSHOT, revision: 5, keepGoingUntil: NOW + 30 * MINUTE };
    const { result } = mount({ ...START, endAt, snapshot: kept });

    expect(result.current).toEqual({
      reason: 'no-line',
      warnAt: NOW + 30 * MINUTE,
      stopAt: NOW + 32 * MINUTE,
    });
    await tick(31 * MINUTE);
    expect(stops()).toEqual([]);
  });
});

describe('useCallEnd when I come back or do not', () => {
  it('asks to resume when the same app holds the call again', async () => {
    const endAt = NOW + 5 * HOUR;
    const { rerender } = mount({ ...START, endAt });
    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('left') });
    here([GONE]);
    await tick(0);
    expect(chipActs()).toEqual([]);

    here([{ ...MEASURED, episode: 2, startedAtMs: NOW + MINUTE }]);
    await tick(0);

    expect(chipActs()).toEqual([{ action: { kind: 'back-in-call', meetingKey: KEY } }]);
    expect(useCallChipTranscribeStore.getState().note).toEqual({
      kind: 'rejoined',
      until: Date.now() + 20_000,
    });
  });

  it('never resumes a pause of mine when the app comes back', async () => {
    const endAt = NOW + 5 * HOUR;
    const { rerender } = mount({ ...START, endAt });
    here([MEASURED]);
    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('me') });
    here([GONE]);
    here([MEASURED]);
    await tick(0);
    await tick(15_000);

    expect(chipActs()).toEqual([]);
    expect(stops()).toEqual([]);
  });

  it('stops through the Stop path when the two minutes pass', async () => {
    const endAt = NOW + 5 * HOUR;
    const { rerender } = mount({ ...START, endAt });
    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('left') });
    here([GONE]);

    await tick(MINUTE + 45_000);
    expect(stops()).toEqual([]);

    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('shows the two minutes as the earliest end of a call I left', async () => {
    const endAt = NOW + 5 * HOUR;
    const { result, rerender } = mount({ ...START, endAt });
    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('left') });
    here([GONE]);

    expect(result.current).toEqual({
      reason: 'left',
      warnAt: NOW,
      stopAt: NOW + 2 * MINUTE,
    });
  });

  it('keeps the remaining grace when the window is reloaded during the leave', async () => {
    const endAt = NOW + 5 * HOUR;
    const left = pausedBy('left');
    const first = mount({ ...START, endAt, isCounting: false, snapshot: left });
    first.unmount();

    await jump(MINUTE);
    const second = mount({ ...START, endAt, isCounting: false, snapshot: left });
    here([GONE]);

    expect(second.result.current).toEqual({
      reason: 'left',
      warnAt: NOW,
      stopAt: NOW + 2 * MINUTE,
    });
    await tick(30_000);
    expect(stops()).toEqual([]);
    await tick(30_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('never ends a call by presence for a pause only app', async () => {
    const endAt = NOW + 12 * HOUR;
    const only = { ...MEASURED, canEndByPresence: false };
    const { rerender } = mount({ ...START, endAt });
    here([only]);
    rerender({
      ...START,
      endAt,
      isCounting: false,
      snapshot: pausedBy('left', { leaveEndAt: null }),
    });
    here([{ ...only, phase: 'gone', goneAtMs: NOW }]);

    await tick(3 * HOUR);

    expect(stops()).toEqual([]);
  });

  it('ends at once when another measured call app starts after I left', async () => {
    const endAt = NOW + 5 * HOUR;
    const { rerender } = mount({ ...START, endAt });
    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('left') });
    here([GONE]);
    await tick(0);
    expect(stops()).toEqual([]);

    here([GONE, { ...SLACK, startedAtMs: NOW + 20_000 }]);
    await tick(0);

    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('does not end for a call app that was already open before I left', async () => {
    const endAt = NOW + 5 * HOUR;
    const { rerender } = mount({ ...START, endAt });
    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('left') });
    here([GONE, { ...SLACK, startedAtMs: NOW - HOUR }]);
    await tick(0);

    expect(stops()).toEqual([]);
  });
});

describe('useCallEnd after the Mac wakes', () => {
  it('ends once when both reads five seconds apart say the app is gone', async () => {
    const endAt = NOW + 12 * HOUR;
    const { rerender } = mount({ ...START, endAt });
    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('left') });
    here([GONE]);
    await tick(0);

    await jump(3 * HOUR);
    await tick(15_000);
    expect(stops()).toEqual([]);

    await tick(5_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);

    rerender({ ...START, endAt, meetingKey: null });
    await tick(HOUR);
    expect(stops()).toHaveLength(1);
  });

  it('never resumes a transcript left hours ago when the app is back at the wake', async () => {
    const endAt = NOW + 12 * HOUR;
    const { rerender } = mount({ ...START, endAt });
    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('left') });
    here([GONE]);
    await tick(0);

    await jump(3 * HOUR);
    await tick(15_000);
    here([{ ...MEASURED, episode: 2, startedAtMs: NOW + 3 * HOUR }]);
    await tick(5_000);

    expect(chipActs()).toEqual([]);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('gives a recording that wakes with the app gone its own pause and grace, not a stop', async () => {
    const endAt = NOW + 12 * HOUR;
    mount({ ...START, endAt });
    here([MEASURED]);

    vi.setSystemTime(Date.now() + 3 * HOUR);
    here([GONE]);
    await tick(15_000);
    await tick(5_000);

    expect(chipActs()).toEqual([{ action: { kind: 'left-call', meetingKey: KEY, canEnd: true } }]);
    expect(stops()).toEqual([]);
  });

  it('never ends a pause of mine at the wake, with the app gone', async () => {
    const endAt = NOW + 12 * HOUR;
    const { rerender } = mount({ ...START, endAt });
    here([MEASURED]);
    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('me') });
    here([GONE]);
    await tick(0);

    await jump(3 * HOUR);
    await tick(15_000);
    await tick(5_000);

    expect(stops()).toEqual([]);
    expect(chipActs()).toEqual([]);
  });

  it('never ends a pause only app at the wake, with the app gone', async () => {
    const endAt = NOW + 12 * HOUR;
    const only = { ...MEASURED, canEndByPresence: false };
    const { rerender } = mount({ ...START, endAt });
    here([only]);
    rerender({
      ...START,
      endAt,
      isCounting: false,
      snapshot: pausedBy('left', { leaveEndAt: null }),
    });
    here([{ ...only, phase: 'gone', goneAtMs: NOW }]);
    await tick(0);

    await jump(3 * HOUR);
    await tick(15_000);
    await tick(5_000);

    expect(stops()).toEqual([]);
  });

  it('leaves the two reads of a wake to the main window', async () => {
    setWindow('call-chip');
    const endAt = NOW + 12 * HOUR;
    const { rerender } = mount({ ...START, endAt });
    here([MEASURED]);
    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('left') });
    here([GONE]);
    await tick(0);

    await jump(3 * HOUR);
    await tick(15_000);
    await tick(5_000);
    await tick(HOUR);

    expect(stops()).toEqual([]);
    expect(chipActs()).toEqual([]);
  });

  it('does not hold an end for a call with no measured app after a wake', async () => {
    const { rerender } = mount({ ...START, endAt: NOW + 5 * MINUTE });

    await jump(3 * HOUR);
    await tick(15_000);
    rerender({ ...START, endAt: NOW + 5 * MINUTE, segmentCount: 5 });
    await tick(15_000);

    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });
});

describe('useCallEnd when the presence watcher or the rejoin bound say otherwise', () => {
  it('does not read the watcher going off as leaving the call', async () => {
    mount({ ...START, endAt: NOW + 5 * HOUR });
    here([MEASURED]);

    act(() => {
      useCallPresenceStore.setState({ snapshot: null });
    });
    await tick(0);
    await tick(10 * MINUTE);

    expect(chipActs()).toEqual([]);
    expect(stops()).toEqual([]);
  });

  it('does not read a snapshot that says it stopped watching as leaving the call', async () => {
    mount({ ...START, endAt: NOW + 5 * HOUR });
    here([MEASURED]);

    act(() => {
      useCallPresenceStore.setState({ snapshot: { revision: 9, isWatching: false, families: [] } });
    });
    await tick(10 * MINUTE);

    expect(chipActs()).toEqual([]);
  });

  it('still pauses when the watcher is on again and the app is gone', async () => {
    mount({ ...START, endAt: NOW + 5 * HOUR });
    here([MEASURED]);
    act(() => {
      useCallPresenceStore.setState({ snapshot: null });
    });
    await tick(0);

    here([GONE]);
    await tick(0);

    expect(chipActs()).toEqual([{ action: { kind: 'left-call', meetingKey: KEY, canEnd: true } }]);
  });

  it('never resumes a pause only transcript when a call of that app starts hours later', async () => {
    const endAt = NOW + 12 * HOUR;
    const only = { ...MEASURED, canEndByPresence: false };
    const { rerender } = mount({ ...START, endAt });
    rerender({
      ...START,
      endAt,
      isCounting: false,
      snapshot: pausedBy('left', { leaveEndAt: null }),
    });
    here([{ ...only, phase: 'gone', goneAtMs: NOW }]);
    await tick(3 * HOUR);

    here([{ ...only, episode: 2, startedAtMs: Date.now() }]);
    await tick(0);
    await tick(HOUR);

    expect(chipActs()).toEqual([]);
    expect(stops()).toEqual([]);
    expect(useCallChipTranscribeStore.getState().note).toBeNull();
  });

  it('resumes a pause only transcript when the app is back inside the two minutes', async () => {
    const endAt = NOW + 12 * HOUR;
    const only = { ...MEASURED, canEndByPresence: false };
    const { rerender } = mount({ ...START, endAt });
    rerender({
      ...START,
      endAt,
      isCounting: false,
      snapshot: pausedBy('left', { leaveEndAt: null }),
    });
    here([{ ...only, phase: 'gone', goneAtMs: NOW }]);
    await tick(MINUTE);

    here([{ ...only, episode: 2, startedAtMs: Date.now() }]);
    await tick(0);

    expect(chipActs()).toEqual([{ action: { kind: 'back-in-call', meetingKey: KEY } }]);
  });

  it('does not end for an app already open when the own family was forgotten', async () => {
    const endAt = NOW + 12 * HOUR;
    const { rerender } = mount({ ...START, endAt });
    here([MEASURED]);
    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('left') });
    here([{ ...SLACK, startedAtMs: NOW - HOUR }]);
    await tick(0);

    expect(stops()).toEqual([]);
  });

  it('drops a stop when Keep going reached Rust before the webview heard of it', async () => {
    const endAt = NOW + 5 * MINUTE;
    mount({ ...START, endAt });
    RUST.current = { ...SNAPSHOT, revision: 9, keepGoingUntil: NOW + 3 * HOUR };

    await tick(16 * MINUTE);
    expect(stops()).toEqual([]);

    RUST.current = SNAPSHOT;
    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('drops a stop when a line reached Rust while the recorder was read, and moves the cut', async () => {
    const heard = { ...SNAPSHOT, segmentCount: 3 };
    const { result } = mount({ ...START, endAt: NOW + 5 * HOUR, snapshot: heard });
    await tick(21 * MINUTE + 45_000);
    RUST.current = { ...heard, revision: 9, segmentCount: 4 };

    await tick(15_000);
    const readAt = Date.now();
    expect(stops()).toEqual([]);
    expect(result.current).toEqual({
      reason: 'no-line',
      warnAt: readAt + 20 * MINUTE,
      stopAt: readAt + 22 * MINUTE,
    });

    await tick(21 * MINUTE + 45_000);
    expect(stops()).toEqual([]);
    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('drops the end of a leave when the transcript was already resumed in Rust', async () => {
    const endAt = NOW + 5 * HOUR;
    const { rerender } = mount({ ...START, endAt });
    rerender({ ...START, endAt, isCounting: false, snapshot: pausedBy('left') });
    here([GONE]);
    RUST.current = { ...SNAPSHOT, revision: 9 };

    await tick(5 * MINUTE);

    expect(stops()).toEqual([]);
  });

  it('asks again on the next check when the recorder cannot be read', async () => {
    let isFirst = true;
    stubStoryInvoke({
      ...DB_STUBS,
      meeting_recorder_state: () => {
        if (isFirst) {
          isFirst = false;
          throw new Error('recorder busy');
        }
        return RUST.current;
      },
      meeting_recorder_stop: () => SNAPSHOT,
    });
    mount({ ...START, endAt: NOW + 1 * MINUTE });

    await tick(11 * MINUTE);
    expect(stops()).toEqual([]);

    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });
});
