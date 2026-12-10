import { describe, expect, it } from 'vitest';
import type { MonitorProcess } from '@goodboy/core/monitoring';
import { EMPTY_MONITOR_HISTORY, HISTORY_SIZE, pushHistory } from './historyRing';
import { hotStreaksOf } from './hotStreaks';
import { monitorTrendOf } from './monitorTrendOf';
import { withPendingStop, withoutPendingStop } from './pendingStops';

type ProcessParams = {
  readonly pid: number;
  readonly instant?: number | null;
  readonly memoryBytes?: number;
};

const processOf = ({ pid, instant, memoryBytes = 100 }: ProcessParams): MonitorProcess => ({
  pid,
  ppid: 1,
  pgid: pid,
  name: 'node',
  cwd: null,
  startedAt: 0,
  birthId: 'b',
  cpuPercent: 1,
  ...(instant !== undefined && { cpuInstantPercent: instant }),
  rssBytes: memoryBytes,
  uid: 501,
  argsMasked: 'node',
});

describe('the history ring', () => {
  it('keeps the last 60 readings, oldest out first', () => {
    let history = EMPTY_MONITOR_HISTORY;
    for (let index = 1; index <= HISTORY_SIZE + 5; index += 1) {
      history = pushHistory({ history, load: { cpuPercent: index, memoryBytes: index * 10 } });
    }
    expect(history.cpu).toHaveLength(HISTORY_SIZE);
    expect(history.cpu[0]).toBe(6);
    expect(history.cpu.at(-1)).toBe(HISTORY_SIZE + 5);
    expect(history.memory.at(-1)).toBe((HISTORY_SIZE + 5) * 10);
  });
});

describe('the hot streaks', () => {
  it('counts consecutive hot readings and resets on a cool one', () => {
    const hot = [processOf({ pid: 7, instant: 90 })];
    const once = hotStreaksOf({ previous: {}, processes: hot });
    const twice = hotStreaksOf({ previous: once, processes: hot });
    expect(twice).toEqual({ '7:b': 2 });
    const cooled = hotStreaksOf({
      previous: twice,
      processes: [processOf({ pid: 7, instant: 10 })],
    });
    expect(cooled).toEqual({});
  });

  it('keeps a streak across a reading with no instant value and forgets gone processes', () => {
    const kept = hotStreaksOf({
      previous: { '7:b': 4, '8:b': 9 },
      processes: [processOf({ pid: 7, instant: null })],
    });
    expect(kept).toEqual({ '7:b': 4 });
  });

  it('feeds the trend the history and the streaks together', () => {
    const trend = monitorTrendOf({
      state: { monitorHistory: EMPTY_MONITOR_HISTORY, monitorHotStreaks: {} },
      processes: [processOf({ pid: 7, instant: 85, memoryBytes: 2_000 })],
    });
    expect(trend.monitorHistory.cpu).toEqual([85]);
    expect(trend.monitorHistory.memory).toEqual([2_000]);
    expect(trend.monitorHotStreaks).toEqual({ '7:b': 1 });
  });
});

describe('the pending stops', () => {
  it('adds one stop for a pid and removes only that pid', () => {
    const stop = {
      pid: 7,
      birthId: null,
      spawnId: null,
      name: 'web dev server',
      startedAt: 1,
      endsAt: 6,
    };
    const added = withPendingStop({ stop })({ monitorPendingStops: {} });
    expect(added.monitorPendingStops[7]).toEqual(stop);
    const other = { ...stop, pid: 8 };
    const both = withPendingStop({ stop: other })(added);
    const removed = withoutPendingStop({ pid: 7 })(both);
    expect(Object.keys(removed.monitorPendingStops)).toEqual(['8']);
  });
});
