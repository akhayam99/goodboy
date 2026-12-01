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

type HookParams = {
  readonly meetingKey: string | null;
  readonly endAt: number | null;
  readonly segmentCount: number;
  readonly isCounting: boolean;
};

const START: HookParams = {
  meetingKey: KEY,
  endAt: NOW + 30 * MINUTE,
  segmentCount: 3,
  isCounting: true,
};

const mount = (initial: HookParams) =>
  renderHook(
    (params: HookParams) =>
      useCallEnd({
        ...params,
        title: 'Harborline weekly sync',
        lastActive: { current: SNAPSHOT },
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
  useCallChipTranscribeStore.setState({ upcoming: [], live: [], adhocMeetingKeys: [] });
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

  it('does not stop for the event end a transcript was started after, only for silence', async () => {
    const { result } = mount({ ...START, endAt: NOW - 15 * MINUTE });

    expect(result.current?.reason).toBe('no-line');
    await tick(19 * MINUTE);
    expect(stops()).toEqual([]);
  });

  it('stops a call that wrote no line for twenty minutes, after two minutes of warning', async () => {
    const { result } = mount({ ...START, endAt: NOW + 5 * HOUR });

    expect(result.current).toEqual({
      reason: 'no-line',
      warnAt: NOW + 20 * MINUTE,
      stopAt: NOW + 22 * MINUTE,
    });
    await tick(22 * MINUTE - 15_000);
    expect(stops()).toEqual([]);

    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('moves the end out each time a line is written', async () => {
    const { result, rerender } = mount({ ...START, endAt: NOW + 5 * HOUR });

    await tick(19 * MINUTE);
    rerender({ ...START, endAt: NOW + 5 * HOUR, segmentCount: 4 });
    expect(result.current?.stopAt).toBe(NOW + 19 * MINUTE + 22 * MINUTE);

    await tick(22 * MINUTE - 15_000);
    expect(stops()).toEqual([]);
    await tick(15_000);
    expect(stops()).toEqual([{ meetingKey: KEY }]);
  });

  it('does not count a pause as silence, and counts twenty minutes again after Resume', async () => {
    const { result, rerender } = mount({ ...START, endAt: NOW + 5 * HOUR, isCounting: false });

    expect(result.current?.reason).toBe('over');
    await tick(2 * HOUR);
    expect(stops()).toEqual([]);

    rerender({ ...START, endAt: NOW + 5 * HOUR, isCounting: true });
    expect(result.current?.warnAt).toBe(Date.now() + 20 * MINUTE);
    await tick(21 * MINUTE);
    expect(stops()).toEqual([]);
  });

  it('does not stop a call at once when the Mac wakes after hours of sleep', async () => {
    const { result } = mount({ ...START, endAt: NOW + 12 * HOUR });

    await jump(3 * HOUR);
    await tick(15_000);
    expect(stops()).toEqual([]);
    expect(result.current?.reason).toBe('no-line');
    expect(result.current?.warnAt).toBeGreaterThan(Date.now());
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
    useCallChipTranscribeStore.setState({ adhocMeetingKeys: [KEY] });
    const endAt = NOW + 4 * HOUR;
    const { result, rerender } = mount({ ...START, endAt });

    for (let count = 4; count < 20; count += 1) {
      await tick(15 * MINUTE);
      rerender({ ...START, endAt, segmentCount: count });
    }
    expect(stops()).toEqual([]);
    expect(result.current).toEqual({ reason: 'long', warnAt: endAt, stopAt: endAt + 2 * MINUTE });

    await tick(2 * MINUTE);
    expect(stops()).toHaveLength(1);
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
