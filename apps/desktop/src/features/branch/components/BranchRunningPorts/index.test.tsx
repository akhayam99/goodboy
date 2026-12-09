// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { LedgerRow, MonitorSnapshot } from '@goodboy/core/monitoring';
import type {
  MountId,
  Project,
  ProjectId,
  SessionId,
  SessionProjectMount,
  WorkspaceId,
} from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { brandedId } from '../../../history/testing/brandedId';
import { BranchRunningPorts } from './index';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const WORKSPACE_ID = brandedId<WorkspaceId>({ value: 'w-northwind' });
const SESSION_ID = brandedId<SessionId>({ value: 's-northwind' });
const PROJECT_ID = brandedId<ProjectId>({ value: 'payments-api' });
const BRANCH = 'nw/fix-duplicate-credit';
const WORKTREE = '/mock/worktrees/northwind/payments-api';
const SESSION = { id: SESSION_ID, workspaceId: WORKSPACE_ID };

const PROJECT: Project = aProject({
  id: PROJECT_ID,
  workspaceId: WORKSPACE_ID,
  name: 'payments-api',
  rootPath: '/mock/repos/payments-api',
});

const MOUNT: SessionProjectMount = {
  mountId: brandedId<MountId>({ value: 'm-payments' }),
  sessionId: SESSION_ID,
  projectId: PROJECT_ID,
  mountName: 'payments-api',
  worktreePath: WORKTREE,
  lastWorktreePath: WORKTREE,
  repoRoot: '/mock/repos/payments-api',
  branch: BRANCH,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

type SnapshotParams = {
  readonly ports: ReadonlyArray<number>;
};

const snapshotOf = ({ ports }: SnapshotParams): MonitorSnapshot => ({
  listeners: ports.map((port) => ({ port, address: '127.0.0.1', protocol: 'tcp', pid: 4100 })),
  processes: [
    {
      pid: 4100,
      ppid: 1,
      pgid: 4100,
      name: 'node',
      cwd: WORKTREE,
      startedAt: 1,
      cpuPercent: 0,
      rssBytes: 0,
      uid: 501,
      argsMasked: 'node vite',
    },
  ],
  takenAt: 2,
  isPlatformSupported: true,
});

const RUNNING = snapshotOf({ ports: [5173] });
const IDLE: MonitorSnapshot = { ...RUNNING, listeners: [], processes: [] };

const LEDGER: ReadonlyArray<LedgerRow> = [
  {
    spawnId: 'spawn-dev',
    kind: 'terminal',
    pid: 4100,
    pgid: 4100,
    sessionId: SESSION_ID,
    mountPath: null,
    cwd: WORKTREE,
    startedAt: 1,
    branch: BRANCH,
  },
];

type SeedParams = {
  readonly snapshot: MonitorSnapshot;
  readonly ledger: ReadonlyArray<LedgerRow>;
};

let useAppStore: StoryStore;
let outside: string[];

const seed = ({ snapshot, ledger }: SeedParams): void => {
  stubStoryInvoke({
    monitor_snapshot: () => snapshot,
    process_ledger_list: () => ledger,
    monitor_watched_ports: () => [],
    open_url: ({ url }: { readonly url: string }) => {
      outside = [...outside, url];
      return null;
    },
  });
  useAppStore.setState({
    currentWorkspaceId: WORKSPACE_ID,
    projects: [PROJECT],
    sessions: [aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
    sessionProjectMounts: { [SESSION_ID]: [MOUNT] },
    monitorSnapshot: snapshot,
    monitorLedger: ledger,
  });
};

const portChips = (): HTMLElement[] =>
  screen.queryAllByRole('button', { name: /^Open localhost:\d+$/ });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  outside = [];
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('BranchRunningPorts', () => {
  it('is hidden when nothing runs on the branch', async () => {
    seed({ snapshot: IDLE, ledger: [] });
    const { container } = render(<BranchRunningPorts session={SESSION} mount={MOUNT} />);
    await act(async () => undefined);

    expect(container.querySelector('[data-branch-ports]')).toBeNull();
    expect(screen.queryByText(/running/)).toBeNull();
  });

  it('is hidden when a port runs on another branch', async () => {
    seed({ snapshot: RUNNING, ledger: [{ ...LEDGER[0]!, branch: 'nw/ledger-rounding' }] });
    const { container } = render(<BranchRunningPorts session={SESSION} mount={MOUNT} />);
    await act(async () => undefined);

    expect(container.querySelector('[data-branch-ports]')).toBeNull();
  });

  it('does not ask for a snapshot while the Branch page is not on screen', async () => {
    seed({ snapshot: RUNNING, ledger: LEDGER });
    const refreshMonitorSnapshot = vi.fn(async () => undefined);
    const loadWatchedPorts = vi.fn(async () => undefined);
    act(() => useAppStore.setState({ refreshMonitorSnapshot, loadWatchedPorts }));
    render(<BranchRunningPorts session={SESSION} mount={MOUNT} isActive={false} />);
    await act(async () => undefined);

    expect(loadWatchedPorts).not.toHaveBeenCalled();
    expect(refreshMonitorSnapshot).not.toHaveBeenCalled();
  });

  it('shows a status dot and a count with no port chips, and the port list on hover', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Macintosh');
    seed({ snapshot: snapshotOf({ ports: [5173, 4310, 6006] }), ledger: LEDGER });
    const { container } = render(<BranchRunningPorts session={SESSION} mount={MOUNT} />);

    await waitFor(() => screen.getByRole('button', { name: 'Open Monitoring on this branch' }));
    expect(screen.getByRole('button', { name: 'Open Monitoring on this branch' }).textContent).toBe(
      '3 running',
    );
    expect(portChips()).toHaveLength(0);
    expect(screen.queryByTestId('branch-ports-card')).toBeNull();

    const anchor = container.querySelector('[data-branch-ports] > span:nth-child(2)');
    if (anchor === null) {
      throw new Error('missing anchor');
    }
    fireEvent.pointerEnter(anchor);
    await waitFor(() => screen.getByTestId('branch-ports-card'));
    expect(portChips().map((chip) => chip.textContent)).toEqual([':4310', ':5173', ':6006']);

    fireEvent.click(screen.getByRole('button', { name: 'Open localhost:5173' }), {
      metaKey: true,
    });
    await waitFor(() => expect(outside).toEqual(['http://localhost:5173']));
  });

  it('opens Monitoring filtered to the branch from the Ports link', async () => {
    seed({ snapshot: RUNNING, ledger: LEDGER });
    const navigate = vi.fn();
    act(() => useAppStore.setState({ navigate }));
    render(<BranchRunningPorts session={SESSION} mount={MOUNT} />);

    await waitFor(() => screen.getByRole('button', { name: 'Open Monitoring on this branch' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Monitoring on this branch' }));

    expect(outside).toEqual([]);
    expect(navigate).toHaveBeenCalledWith({
      studio: {
        kind: 'monitoring',
        target: { workspaceId: WORKSPACE_ID, projectId: PROJECT_ID, branch: BRANCH },
      },
    });
  });
});
