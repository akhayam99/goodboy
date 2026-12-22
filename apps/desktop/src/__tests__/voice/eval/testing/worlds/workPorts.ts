import type { MonitorProcess } from '@goodboy/core/monitoring';
import type { WorldBuilder } from './caseWorld';
import { workCaseWorld } from './workCaseWorld';
import { workMountsOf } from './workMountsOf';

const SEEDED: ReadonlySet<string> = new Set([
  'port.stopAll',
  'port.editDescription',
  'port.goToSession',
  'port.unpin',
]);

type Params = {
  readonly pid: number;
  readonly cwd: string;
};

const processOf = ({ pid, cwd }: Params): MonitorProcess => ({
  pid,
  ppid: 1,
  pgid: pid,
  name: 'node',
  cwd,
  startedAt: pid,
  birthId: `b${pid}`,
  cpuPercent: 1,
  cpuInstantPercent: 1,
  rssBytes: 100,
  uid: 501,
  argsMasked: 'node server.js',
});

export const workPorts: WorldBuilder = ({ fx, commandId }) => {
  if (!SEEDED.has(commandId)) {
    return null;
  }
  const mounts = workMountsOf({ fx });
  const webhooks = mounts[fx.s2.id]?.[0]?.worktreePath ?? '';
  const settlement = mounts[fx.s1.id]?.[0]?.worktreePath ?? '';
  return workCaseWorld({
    state: {
      sessionProjectMounts: mounts,
      monitorPinned: [{ port: 3000, description: '' }],
      monitorSnapshot: {
        listeners: [
          { port: 3000, address: '127.0.0.1', protocol: 'tcp', pid: 71 },
          { port: 5173, address: '127.0.0.1', protocol: 'tcp', pid: 72 },
        ],
        processes: [processOf({ pid: 71, cwd: webhooks }), processOf({ pid: 72, cwd: settlement })],
        takenAt: 1,
        isPlatformSupported: true,
      },
    },
  });
};
