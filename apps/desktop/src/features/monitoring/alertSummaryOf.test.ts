import { describe, expect, it } from 'vitest';
import { alertSummaryOf } from './alertSummaryOf';
import { alertTextOf } from './alertTextOf';
import type { MonitoringAlert } from './monitoringAlertsOf';

const GB = 1024 * 1024 * 1024;

const hot = ({ pid }: { readonly pid: number }): MonitoringAlert => ({
  kind: 'hot',
  key: `hot:${pid}`,
  pid,
  name: 'web dev server',
  cpuPercent: 92.4,
  minutes: 3,
});

describe('alertSummaryOf', () => {
  it('says nothing without an alert', () => {
    expect(alertSummaryOf({ alerts: [] })).toBeNull();
  });

  it('counts the processes running hot in one line', () => {
    expect(alertSummaryOf({ alerts: [hot({ pid: 1 })] })).toBe('1 process is running hot');
    expect(alertSummaryOf({ alerts: [hot({ pid: 1 }), hot({ pid: 2 })] })).toBe(
      '2 processes are running hot',
    );
  });

  it('names the worst kind first and counts only that kind', () => {
    const alerts: ReadonlyArray<MonitoringAlert> = [
      hot({ pid: 1 }),
      { kind: 'memory', key: 'memory:2', pid: 2, name: 'indexer', bytes: 3 * GB },
      { kind: 'pin-down', key: 'pin-down:3000', port: 3000 },
    ];

    expect(alertSummaryOf({ alerts })).toBe('1 process is running hot');
    expect(alertSummaryOf({ alerts: alerts.slice(1) })).toBe('1 process uses over 2 GB');
    expect(alertSummaryOf({ alerts: alerts.slice(2) })).toBe('Pinned port :3000 is down');
  });

  it('says a port is shared with another worktree', () => {
    expect(
      alertSummaryOf({
        alerts: [{ kind: 'conflict', key: 'conflict:5432', port: 5432, others: 1 }],
      }),
    ).toBe('Port :5432 is in use in another worktree');
  });
});

describe('alertTextOf', () => {
  it('says how long a process used how much of a core, and where', () => {
    expect(alertTextOf({ alert: hot({ pid: 1 }), where: 'hl/refund-rounding' })).toBe(
      'web dev server in hl/refund-rounding has used 92% of a core for 3 minutes',
    );
  });

  it('leaves the place out when the process is outside every session', () => {
    expect(alertTextOf({ alert: hot({ pid: 1 }), where: null })).toBe(
      'web dev server has used 92% of a core for 3 minutes',
    );
  });

  it('says a port is also in use in other worktrees', () => {
    expect(
      alertTextOf({
        alert: { kind: 'conflict', key: 'conflict:5432', port: 5432, others: 2 },
        where: null,
      }),
    ).toBe('Port :5432 is also in use in 2 other worktrees');
  });
});
