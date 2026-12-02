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
};

const LAST_ACTIVE = { current: SNAPSHOT };

type HookParams = {
  readonly meetingKey: string | null;
  readonly endAt: number | null;
  readonly isAdHoc: boolean;
  readonly segmentCount: number;
  readonly isCounting: boolean;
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
    (params: HookParams) =>
      useCallEnd({
        ...params,
        title: 'Harborline weekly sync',
        lastActive: LAST_ACTIVE,
      }),
    { initialProps: initial },
  );

const stops = (): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === 'meeting_recorder_stop')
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
};

const LINE_EVERY_MS = 7_000;

const feedLines = async ({ rerender, endAt, withinMs }: FeedParams): Promise<number> => {
  let count = 1;
  const began = Date.now();
  while (stops().length === 0 && Date.now() - began < withinMs) {
    await tick(LINE_EVERY_MS);
    count += 1;
    rerender({ ...START, endAt, segmentCount: count });
  }
  return Date.now() - began;
};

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

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  resetStorySpies();
  stubStoryInvoke({ ...DB_STUBS, meeting_recorder_stop: () => SNAPSHOT });
  useCallChipTranscribeStore.setState({ upcoming: [], live: [] });
  useCallPresenceStore.setState({ snapshot: null });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useCallEnd', () => {
  it('stops ten minutes after the event ends and not before', async () => {
    mount({ ...START, endAt: NOW + 5 * MINUTE });

    await tick(14 * MINUTE + 45_000);
    expect(stops()).toEqual([]);

    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('never stops a transcript started after the event end, however quiet it is', async () => {
    const { result } = mount({ ...START, endAt: NOW - 15 * MINUTE });

    expect(result.current).toBeNull();
    await tick(3 * HOUR);
    expect(stops()).toEqual([]);
  });

  it('does not stop a quiet call for silence while the no line end is off', async () => {
    const { result } = mount({ ...START, endAt: NOW + 5 * HOUR });

    expect(result.current?.reason).toBe('over');
    await tick(2 * HOUR);
    expect(stops()).toEqual([]);
  });

  it('stops at the first check after the floor while a line lands every seven seconds', async () => {
    const endAt = NOW + 5 * MINUTE;
    const { rerender } = mount({ ...START, endAt, segmentCount: 1 });

    const stoppedAfter = await feedLines({ rerender, endAt, withinMs: 20 * MINUTE });

    expect(stoppedAfter).toBeGreaterThanOrEqual(15 * MINUTE);
    expect(stoppedAfter).toBeLessThan(15 * MINUTE + 15_000 + 7_000);
    expect(stops()[0]).toEqual({ meetingKey: KEY });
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
    const before = result.current;

    await jump(3 * HOUR);
    await tick(15_000);
    expect(stops()).toEqual([]);
    expect(result.current).toEqual(before);
  });

  it('leaves a transcript the owner restarted after the floor to Stop', async () => {
    const endAt = NOW + 5 * MINUTE;
    const { rerender } = mount({ ...START, endAt });

    await tick(15 * MINUTE);
    expect(stops()).toHaveLength(1);

    rerender({ ...START, endAt, meetingKey: null });
    await tick(2 * MINUTE);
    rerender({ ...START, endAt });
    await tick(60 * MINUTE);

    expect(stops()).toHaveLength(1);
  });

  it('gives a restarted transcript the same event floor when it was started before it', async () => {
    const endAt = NOW + 30 * MINUTE;
    const { rerender } = mount({ ...START, endAt });

    rerender({ ...START, endAt, meetingKey: null });
    await tick(2 * MINUTE);
    rerender({ ...START, endAt });
    await tick(37 * MINUTE);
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
    const next = NOW + 25 * MINUTE;
    useCallChipTranscribeStore.setState({ upcoming: [callAt(next)] });
    const { result } = mount({ ...START, endAt: NOW + 4 * HOUR, isAdHoc: true });

    expect(result.current).toEqual({
      reason: 'next-call',
      warnAt: next,
      stopAt: next + 30_000,
    });
    await tick(25 * MINUTE + 15_000);
    expect(stops()).toEqual([]);
    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('ignores a calendar call that started before the call with no event did', async () => {
    useCallChipTranscribeStore.setState({ upcoming: [callAt(NOW - 10 * MINUTE)] });
    const { result } = mount({ ...START, endAt: NOW + 4 * HOUR, isAdHoc: true });

    expect(result.current?.reason).toBe('long');
  });

  it('drops an event deadline already passed when the window is reloaded', async () => {
    const endAt = NOW + 5 * MINUTE;
    const first = mount({ ...START, endAt });
    first.unmount();

    await jump(20 * MINUTE);
    const second = mount({ ...START, endAt });

    expect(second.result.current).toBeNull();
    await tick(HOUR);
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
      reason: 'long',
      warnAt: end + 60 * MINUTE,
      stopAt: end + 62 * MINUTE,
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
