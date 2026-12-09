import { describe, expect, it } from 'vitest';
import { cpuNowOf, processLoadOf } from './processLoadOf';
import type { MonitorProcess } from './types';

type PatchParams = {
  readonly patch: Partial<MonitorProcess>;
};

const processOf = ({ patch }: PatchParams): MonitorProcess => ({
  pid: 100,
  ppid: 1,
  pgid: 100,
  name: 'node',
  cwd: '/mock/harborline/payments-api',
  startedAt: 0,
  cpuPercent: 2,
  rssBytes: 100,
  uid: 501,
  argsMasked: 'node server.js',
  ...patch,
});

describe('processLoadOf', () => {
  it('reads the instant cpu and falls back to the lifetime average', () => {
    expect(cpuNowOf({ process: processOf({ patch: { cpuInstantPercent: 40 } }) })).toBe(40);
    expect(cpuNowOf({ process: processOf({ patch: { cpuInstantPercent: 0 } }) })).toBe(0);
    expect(cpuNowOf({ process: processOf({ patch: { cpuInstantPercent: null } }) })).toBe(2);
    expect(cpuNowOf({ process: processOf({ patch: {} }) })).toBe(2);
  });

  it('adds cpu and memory over every process', () => {
    const load = processLoadOf({
      processes: [
        processOf({ patch: { cpuInstantPercent: 10, rssBytes: 1_000 } }),
        processOf({ patch: { pid: 101, rssBytes: 500 } }),
      ],
    });
    expect(load).toEqual({ cpuPercent: 12, memoryBytes: 1_500 });
  });

  it('is zero without processes', () => {
    expect(processLoadOf({ processes: [] })).toEqual({ cpuPercent: 0, memoryBytes: 0 });
  });
});
