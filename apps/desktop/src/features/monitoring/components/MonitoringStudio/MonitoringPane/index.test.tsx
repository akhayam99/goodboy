// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { MonitorSnapshot } from '@goodboy/core/monitoring';
import type {
  MountId,
  ProjectId,
  SessionId,
  SessionProjectMount,
  WorkspaceId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { brandedId } from '../../../../history/testing/brandedId';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { ObjectMenuProvider } from '../../../../actions/components/ObjectMenuProvider';
import { MonitoringDrawer } from '../MonitoringDrawer';
import { monitoringSignalOf } from '../../../monitoringSignalOf';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const TAKEN_AT = 1_800_000_000_000;
const WORKSPACE = brandedId<WorkspaceId>({ value: 'w-harborline' });
const PROJECT = brandedId<ProjectId>({ value: 'p-payments-api' });
const SESSION_REFUND = brandedId<SessionId>({ value: 's-refund' });
const SESSION_PAYOUT = brandedId<SessionId>({ value: 's-payout' });
const TREE_REFUND = '/mock/worktrees/harborline/refund';
const TREE_PAYOUT = '/mock/worktrees/harborline/payout';

type MountParams = {
  readonly sessionId: SessionId;
  readonly worktreePath: string;
  readonly branch: string;
};

const mountOf = ({ sessionId, worktreePath, branch }: MountParams): SessionProjectMount => ({
  mountId: brandedId<MountId>({ value: `m-${sessionId}` }),
  sessionId,
  projectId: PROJECT,
  mountName: 'check',
  worktreePath,
  lastWorktreePath: worktreePath,
  repoRoot: '/mock/repo',
  branch,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
});

type ProcessParams = {
  readonly pid: number;
  readonly cwd: string;
  readonly cpuPercent: number;
  readonly memoryMb: number;
};

const processOf = ({ pid, cwd, cpuPercent, memoryMb }: ProcessParams) => ({
  pid,
  ppid: 1,
  pgid: pid,
  name: 'node',
  cwd,
  startedAt: TAKEN_AT - 60_000,
  birthId: `${TAKEN_AT - 60_000}.000100`,
  cpuPercent,
  rssBytes: memoryMb * 1024 * 1024,
  uid: 501,
  argsMasked: `node server-${pid}.js`,
});

const SNAPSHOT: MonitorSnapshot = {
  listeners: [
    { port: 5005, address: '127.0.0.1', protocol: 'tcp', pid: 4100 },
    { port: 5006, address: '127.0.0.1', protocol: 'tcp', pid: 4200 },
    { port: 5007, address: '127.0.0.1', protocol: 'tcp', pid: 4300 },
  ],
  processes: [
    processOf({ pid: 4100, cwd: `${TREE_REFUND}/src`, cpuPercent: 5, memoryMb: 400 }),
    processOf({ pid: 4200, cwd: `${TREE_PAYOUT}/src`, cpuPercent: 40, memoryMb: 100 }),
    processOf({ pid: 4300, cwd: '/mock/elsewhere', cpuPercent: 1, memoryMb: 50 }),
  ],
  takenAt: TAKEN_AT,
  isPlatformSupported: true,
};

beforeEach(async () => {
  await resetStoryStore();
  vi.spyOn(document, 'hasFocus').mockImplementation(() => true);
  useAppStore.setState({
    currentWorkspaceId: WORKSPACE,
    sessions: [
      aSession({ id: SESSION_REFUND, workspaceId: WORKSPACE, goal: 'Fix refund rounding' }),
      aSession({ id: SESSION_PAYOUT, workspaceId: WORKSPACE, goal: 'Add payout export' }),
    ],
    sessionMounts: {},
    sessionProjectMounts: {
      [SESSION_REFUND]: [
        mountOf({
          sessionId: SESSION_REFUND,
          worktreePath: TREE_REFUND,
          branch: 'hl/refund-rounding',
        }),
      ],
      [SESSION_PAYOUT]: [
        mountOf({
          sessionId: SESSION_PAYOUT,
          worktreePath: TREE_PAYOUT,
          branch: 'hl/payout-export',
        }),
      ],
    },
    monitorPinned: [],
  });
  stubStoryInvoke({
    monitor_snapshot: SNAPSHOT,
    process_ledger_list: [],
    monitor_watched_ports: [],
    monitor_disk: [
      { path: TREE_REFUND, bytes: 3 * 1024 * 1024 * 1024, state: 'measured' },
      { path: TREE_PAYOUT, bytes: 1024 * 1024 * 1024, state: 'measured' },
    ],
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const renderPage = () =>
  render(
    <ObjectMenuProvider>
      <MonitoringDrawer onClose={() => undefined} />
    </ObjectMenuProvider>,
  );

const groupTitles = (): ReadonlyArray<string> =>
  screen
    .getAllByRole('region')
    .map((region) => region.getAttribute('aria-label') ?? '')
    .filter((label) => label === 'Fix refund rounding' || label === 'Add payout export');

const ready = async (): Promise<void> => {
  renderPage();
  await waitFor(() => expect(document.querySelector('[data-monitor-row="4100"]')).not.toBeNull(), {
    timeout: 4000,
  });
};

describe('the Monitoring pane groups', () => {
  it('shows one group per session, the busiest first, and the rest outside Goodboy', async () => {
    await ready();

    expect(groupTitles()).toEqual(['Add payout export', 'Fix refund rounding']);
    const outside = screen.getByRole('region', { name: 'Outside Goodboy' });
    expect(within(outside).queryByText(/:5007/)).toBeNull();
    fireEvent.click(within(outside).getByRole('button', { name: 'Expand Outside Goodboy' }));
    within(outside).getByText(/:5007/);
  });

  it('sorts the groups by memory when the Memory cell is chosen', async () => {
    await ready();

    fireEvent.click(screen.getByRole('button', { name: 'Sort by Memory' }));

    expect(groupTitles()).toEqual(['Fix refund rounding', 'Add payout export']);
    expect(
      screen.getByRole('button', { name: 'Sort by Memory' }).getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('sorts the groups by name from the Sort control', async () => {
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Sort by Memory' }));

    fireEvent.click(within(screen.getByRole('tablist', { name: 'Sort' })).getByText('Name'));

    expect(groupTitles()).toEqual(['Add payout export', 'Fix refund rounding']);
  });

  it('collapses a group and keeps it collapsed', async () => {
    await ready();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse Fix refund rounding' }));

    expect(document.querySelector('[data-monitor-row="4100"]')).toBeNull();
    screen.getByRole('button', { name: 'Expand Fix refund rounding' });
  });

  it('adds the disk of each worktree once it is measured', async () => {
    await ready();

    await waitFor(() =>
      within(screen.getByRole('region', { name: 'Fix refund rounding' })).getByText(
        /3\.0 GB on disk/,
      ),
    );
    expect(screen.getByRole('group', { name: 'Worktrees on disk' }).textContent).toContain(
      '4.0 GB',
    );
  });
});

describe('the Monitoring pane cut cells', () => {
  it('gives a cut name its full text in a tooltip and no native title', async () => {
    await ready();
    const name = within(itemRow(4100)).getAllByText('node')[0];
    if (name === undefined) {
      throw new Error('No name cell');
    }

    vi.useFakeTimers();
    fireEvent.mouseEnter(name);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    vi.useRealTimers();

    expect(screen.getByRole('tooltip').textContent).toBe('node 4100');
    expect(itemRow(4100).querySelector('[title]')).toBeNull();
  });
});

describe('the Monitoring pane summary', () => {
  it('adds up CPU, memory and the ports in use from the same rows', async () => {
    await ready();

    expect(screen.getByRole('group', { name: 'Ports in use' }).textContent).toContain('3');
    expect(screen.getByRole('button', { name: 'Sort by CPU' }).textContent).toContain('46.0%');
    expect(screen.getByRole('button', { name: 'Sort by Memory' }).textContent).toContain('550 MB');
  });
});

describe('the Monitoring pane numbers', () => {
  const cardsOf = (): ReadonlyArray<string> => [
    screen.getByRole('group', { name: 'Ports in use' }).textContent ?? '',
    screen.getByRole('button', { name: 'Sort by CPU' }).textContent ?? '',
    screen.getByRole('button', { name: 'Sort by Memory' }).textContent ?? '',
    screen.getByRole('group', { name: 'Worktrees on disk' }).textContent ?? '',
  ];

  it('counts the same ports in the Now chip and in the panel', async () => {
    await ready();

    const chipPorts = monitoringSignalOf({ state: useAppStore.getState() })?.inUse;

    expect(chipPorts).toBe(3);
    expect(screen.getByRole('group', { name: 'Ports in use' }).textContent).toContain(
      String(chipPorts),
    );
  });

  it('says what each card covers', async () => {
    await ready();

    expect(screen.getByRole('group', { name: 'Ports in use' }).textContent).toContain(
      'On this Mac',
    );
    expect(screen.getByRole('button', { name: 'Sort by Memory' }).textContent).toContain(
      'Servers and runs',
    );
  });

  it('leaves the cards unchanged when the search narrows the list', async () => {
    await ready();
    await waitFor(() => expect(cardsOf()[3]).toContain('4.0 GB'));
    const before = cardsOf();

    act(() => {
      useAppStore.getState().setMonitoringQuery({ workspaceId: WORKSPACE, query: '4300' });
    });

    expect(document.querySelector('[data-monitor-row="4100"]')).toBeNull();
    expect(cardsOf()).toEqual(before);
  });

  it('counts the memory of every watched process, outside Goodboy included', async () => {
    await ready();

    expect(screen.getByRole('button', { name: 'Sort by Memory' }).textContent).toContain('550 MB');
  });
});

describe('the Monitoring pane states', () => {
  it('says what the tool needs on a system it cannot read', async () => {
    stubStoryInvoke({
      monitor_snapshot: { ...SNAPSHOT, isPlatformSupported: false },
      process_ledger_list: [],
      monitor_watched_ports: [],
      monitor_disk: [],
    });

    renderPage();

    await screen.findByRole('heading', { name: 'Monitoring needs macOS or Linux.' });
    screen.getByText("Windows isn't supported yet.");
  });

  it('keeps the last list under an error strip with one retry', async () => {
    await ready();

    act(() => useAppStore.setState({ monitorError: 'The read timed out.' }));

    await screen.findByRole('alert');
    screen.getByRole('button', { name: 'Retry' });
    expect(document.querySelector('[data-monitor-row="4100"]')).not.toBeNull();
  });
});

const itemRow = (pid: number): HTMLElement => {
  const row = document.querySelector(`[data-monitor-row="${pid}"]`);
  if (!(row instanceof HTMLElement)) {
    throw new Error(`no row for pid ${pid}`);
  }
  return row;
};

describe('the Monitoring pane stops', () => {
  it('waits on a row Stop, shows the countdown with Cancel, and puts the row back', async () => {
    await ready();

    fireEvent.click(within(itemRow(4100)).getByRole('button', { name: 'Stop node' }));

    within(itemRow(4100)).getByText(/Stopping node in \d+ s/);
    fireEvent.click(within(itemRow(4100)).getByRole('button', { name: 'Cancel' }));

    expect(within(itemRow(4100)).queryByText(/Stopping node in/)).toBeNull();
    within(itemRow(4100)).getByRole('button', { name: 'Stop node' });
  });

  it('stops every process of a group from its menu, each with its own wait', async () => {
    await ready();

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Fix refund rounding' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Stop all 1 process' }));

    within(itemRow(4100)).getByText(/Stopping node in \d+ s/);
    expect(within(itemRow(4200)).queryByText(/Stopping node in/)).toBeNull();
  });

  it('selects rows from the mark and stops the chosen ones together', async () => {
    await ready();

    fireEvent.click(within(itemRow(4100)).getByRole('checkbox', { name: 'Select node' }));
    fireEvent.click(within(itemRow(4200)).getByRole('checkbox', { name: 'Select node' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Stop 2' }));

    within(itemRow(4100)).getByText(/Stopping node in \d+ s/);
    within(itemRow(4200)).getByText(/Stopping node in \d+ s/);
    expect(screen.queryByRole('button', { name: 'Stop 2' })).toBeNull();
  });

  it('clears the selection without stopping anything', async () => {
    await ready();

    fireEvent.click(within(itemRow(4100)).getByRole('checkbox', { name: 'Select node' }));
    fireEvent.click(await screen.findByRole('button', { name: /Clear/ }));

    expect(screen.queryByRole('button', { name: 'Stop 1' })).toBeNull();
    expect(useAppStore.getState().monitorPendingStops).toEqual({});
  });

  it('opens the command line and the force strip when the menu asks the row', async () => {
    await ready();

    act(() => {
      window.dispatchEvent(new CustomEvent('goodboy:port-show-command', { detail: { pid: 4100 } }));
      window.dispatchEvent(new CustomEvent('goodboy:port-force-stop', { detail: { pid: 4200 } }));
    });

    expect(within(itemRow(4100)).getAllByText('node server-4100.js').length).toBeGreaterThan(0);
    within(itemRow(4200)).getByRole('group', { name: 'Force stop node' });
    expect(within(itemRow(4100)).queryByRole('group', { name: 'Force stop node' })).toBeNull();
  });

  it('says what it stopped, in one line under the list', async () => {
    await ready();

    act(() => useAppStore.setState({ monitorLastStop: { name: 'node', at: Date.now() } }));

    expect(await screen.findByText('Stopped node.')).toBeDefined();
  });
});

describe('the Monitoring pane attention line', () => {
  const heat = ({ count }: { readonly count: number }) => ({
    [`4100:${TAKEN_AT - 60_000}.000100`]: count,
  });

  it('says nothing while nothing is wrong', async () => {
    await ready();

    expect(document.querySelector('[data-attention]')).toBeNull();
  });

  it('names the worst process, its branch and how long it ran hot', async () => {
    await ready();

    act(() => useAppStore.setState({ monitorHotStreaks: heat({ count: 40 }) }));

    const line = await waitFor(() => {
      const found = document.querySelector('[data-attention="hot"]');
      if (!(found instanceof HTMLElement)) {
        throw new Error('no attention line');
      }
      return found;
    });
    expect(line.textContent).toContain('node in hl/refund-rounding has used');
    expect(line.textContent).toContain('for 3 minutes');
  });

  it('filters the list to that process on Show', async () => {
    await ready();
    act(() => useAppStore.setState({ monitorHotStreaks: heat({ count: 40 }) }));

    fireEvent.click(await screen.findByRole('button', { name: 'Show' }));

    expect(useAppStore.getState().monitoringViews[WORKSPACE]?.query).toBe('node');
  });

  it('starts the stop with its wait on Stop it', async () => {
    await ready();
    act(() => useAppStore.setState({ monitorHotStreaks: heat({ count: 40 }) }));

    fireEvent.click(await screen.findByRole('button', { name: 'Stop it' }));

    within(itemRow(4100)).getByText(/Stopping node in \d+ s/);
  });
});
