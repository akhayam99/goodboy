// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MonitorProcess } from '@goodboy/core/monitoring';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { seedSessionWithMounts } from '../../__tests__/helpers/seedSessionWithMounts';
import { selectOwnedMounts } from '../../store/slices/monitoring/selectOwnedMounts';
import { selectPortRows } from '../../store/slices/monitoring/selectPortRows';
import { monitorBoardOf } from './monitorBoardOf';
import { sessionGroupsOf } from './sessionGroupsOf';
import { sessionMonitorCountOf } from './sessionMonitorCountOf';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

type ProcessParams = {
  readonly pid: number;
  readonly cwd: string;
};

const processOf = ({ pid, cwd }: ProcessParams): MonitorProcess => ({
  pid,
  ppid: 1,
  pgid: pid,
  name: 'node',
  cwd,
  startedAt: 1,
  birthId: `b${pid}`,
  cpuPercent: 1,
  cpuInstantPercent: 1,
  rssBytes: 100,
  uid: 501,
  argsMasked: 'node server.js',
});

type SeedParams = {
  readonly hasPortsHere: boolean;
};

type PaneParams = {
  readonly sessionId: string;
};

const seedMonitoring = ({ hasPortsHere }: SeedParams): string => {
  const sessionId = seedSessionWithMounts({ useAppStore });
  const state = useAppStore.getState();
  const worktree = state.sessionProjectMounts[sessionId]?.[0]?.worktreePath ?? '';
  const here = [
    { port: 4300, address: '127.0.0.1', protocol: 'tcp' as const, pid: 71 },
    { port: 4301, address: '127.0.0.1', protocol: 'tcp' as const, pid: 72 },
  ];
  const elsewhere = [
    { port: 5432, address: '127.0.0.1', protocol: 'tcp' as const, pid: 81 },
    { port: 5433, address: '127.0.0.1', protocol: 'tcp' as const, pid: 82 },
  ];
  useAppStore.setState({
    monitorSnapshot: {
      listeners: [...(hasPortsHere ? here : []), ...elsewhere],
      processes: [
        ...(hasPortsHere
          ? [
              processOf({ pid: 71, cwd: `${worktree}/api` }),
              processOf({ pid: 72, cwd: `${worktree}/web` }),
            ]
          : []),
        processOf({ pid: 81, cwd: '/mock/northwind/elsewhere' }),
        processOf({ pid: 82, cwd: '/mock/northwind/elsewhere' }),
      ],
      takenAt: 1,
      isPlatformSupported: true,
    },
    monitorPinned: [],
    monitorHidden: [],
  });
  return sessionId;
};

const paneItemsOf = ({ sessionId }: PaneParams): number => {
  const state = useAppStore.getState();
  const board = monitorBoardOf({
    rows: selectPortRows(state),
    pinned: state.monitorPinned,
    hidden: state.monitorHidden,
    scanned: state.monitorScanned,
    snapshot: state.monitorSnapshot,
    ledger: state.monitorLedger,
    projects: state.projects,
    mounts: selectOwnedMounts({ state }),
  });
  const grouped = sessionGroupsOf({
    items: board.allItems,
    sessions: state.sessions,
    projects: state.projects,
    diskOf: () => null,
    sort: 'name',
  });
  return grouped.groups
    .filter((group) => group.sessionId === sessionId)
    .reduce((sum, group) => sum + group.items.length, 0);
};

describe('sessionMonitorCountOf', () => {
  it('equals the rows the pane lists under this session', () => {
    const sessionId = seedMonitoring({ hasPortsHere: true });

    const count = sessionMonitorCountOf({ state: useAppStore.getState(), sessionId });

    expect(count).toBe(2);
    expect(count).toBe(paneItemsOf({ sessionId }));
  });

  it('draws no count when ports are open elsewhere and none belongs to this session', () => {
    const sessionId = seedMonitoring({ hasPortsHere: false });

    expect(sessionMonitorCountOf({ state: useAppStore.getState(), sessionId })).toBe(0);
    expect(paneItemsOf({ sessionId })).toBe(0);
  });

  it('draws no count with no session, and none before the first snapshot', () => {
    const sessionId = seedMonitoring({ hasPortsHere: true });

    expect(sessionMonitorCountOf({ state: useAppStore.getState(), sessionId: null })).toBe(0);

    useAppStore.setState({ monitorSnapshot: null });
    expect(sessionMonitorCountOf({ state: useAppStore.getState(), sessionId })).toBe(0);
  });
});
