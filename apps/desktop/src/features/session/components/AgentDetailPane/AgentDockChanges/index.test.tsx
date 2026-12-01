// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../worktree/worktree', async () =>
  (await import('../../../../../store/storyHarness')).worktreeModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  brandId,
  type Agent,
  type MountId,
  type ProjectId,
  type SessionId,
  type SessionProjectMount,
  type WorktreeStatus,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { resetWorktreeStatusCache } from '../../../../../store/runtime/worktreeStatuses/cache';
import { branchPlace } from '../../../../../store/slices/navigation/place';
import { AgentDockChanges } from './index';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const OWN_MOUNT = brandId<MountId>({ value: 'mount-payments-api' });
const OTHER_MOUNT = brandId<MountId>({ value: 'mount-notify-relay' });
const THIRD_MOUNT = brandId<MountId>({ value: 'mount-ledger-core' });
const FOURTH_MOUNT = brandId<MountId>({ value: 'mount-northwind-web' });
const OWN_PATH = '/work/payments-api';
const OTHER_PATH = '/work/notify-relay';
const THIRD_PATH = '/work/ledger-core';
const FOURTH_PATH = '/work/northwind-web';

const mountOf = (mountId: MountId, worktreePath: string, name: string): SessionProjectMount => ({
  mountId,
  sessionId: SESSION,
  projectId: brandId<ProjectId>({ value: `project-${name}` }),
  mountName: name,
  worktreePath,
  lastWorktreePath: null,
  repoRoot: worktreePath,
  branch: `ak/${name}`,
  baseBranch: null,
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
});

const dirty = (changed: number): WorktreeStatus => ({
  branch: null,
  head: null,
  headSubject: null,
  upstreamDistance: { kind: 'unknown', reason: 'no-upstream' },
  mainDistance: { kind: 'known', ahead: 0, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: changed, untracked: 0, unmerged: 0, changed },
  upstream: null,
  inProgress: null,
});

const clean = (): WorktreeStatus => dirty(0);

const ahead = (commits: number): WorktreeStatus => ({
  ...clean(),
  mainDistance: { kind: 'known', ahead: commits, behind: 0 },
});

const conflicted = (): WorktreeStatus => ({
  ...clean(),
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 2, changed: 2 },
});

type Target = {
  readonly worktreePath: string;
};

const navigate = vi.fn();

let useAppStore: StoryStore;
let seedStatus: Awaited<ReturnType<typeof storySpies.worktreeStatus>>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const seedMounts = (list: ReadonlyArray<SessionProjectMount>) =>
  useAppStore.setState({ sessionProjectMounts: { [SESSION]: list } });

const seedStatuses = (byPath: Readonly<Record<string, WorktreeStatus>>) =>
  storySpies.worktreeStatus.mockImplementation(async (target: string | Target) =>
    Object.assign(
      {},
      seedStatus,
      byPath[typeof target === 'string' ? target : target.worktreePath] ?? clean(),
    ),
  );

beforeEach(async () => {
  await resetStoryStore();
  resetWorktreeStatusCache();
  seedMounts([
    mountOf(OTHER_MOUNT, OTHER_PATH, 'notify-relay'),
    mountOf(OWN_MOUNT, OWN_PATH, 'payments-api'),
  ]);
  seedStatus = await storySpies.worktreeStatus(OWN_PATH);
  seedStatuses({ [OTHER_PATH]: dirty(7), [OWN_PATH]: dirty(2) });
  storySpies.worktreeStatus.mockClear();
  navigate.mockClear();
  useAppStore.setState({ navigate });
});

afterEach(() => {
  cleanup();
  resetWorktreeStatusCache();
});

const renderChanges = ({ agent }: { readonly agent: Agent }) =>
  render(<AgentDockChanges sessionId={SESSION} agent={agent} />);

const aLead = (): Agent => anAgent({ sessionId: SESSION, kind: 'auto' });

describe('AgentDockChanges', () => {
  it('lists the branch an agent works in, with no button beside it', async () => {
    renderChanges({
      agent: anAgent({ sessionId: SESSION, kind: 'implementer', mountId: OWN_MOUNT }),
    });

    await screen.findByRole('button', { name: 'ak/payments-api, 2 files changed' });
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByText(/notify-relay/)).toBeNull();
  });

  it('lists every branch a Lead works on, one row per mount with changes', async () => {
    seedMounts([
      mountOf(OWN_MOUNT, OWN_PATH, 'payments-api'),
      mountOf(OTHER_MOUNT, OTHER_PATH, 'notify-relay'),
      mountOf(THIRD_MOUNT, THIRD_PATH, 'ledger-core'),
    ]);
    seedStatuses({ [OWN_PATH]: ahead(10), [OTHER_PATH]: dirty(7), [THIRD_PATH]: dirty(1) });
    renderChanges({ agent: aLead() });

    await screen.findByRole('button', { name: 'ak/payments-api, 10 commits' });
    screen.getByRole('button', { name: 'ak/notify-relay, 7 files changed' });
    screen.getByRole('button', { name: 'ak/ledger-core, 1 file changed' });
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });

  it('does not list a branch with nothing on it', async () => {
    seedStatuses({ [OWN_PATH]: ahead(3) });
    renderChanges({ agent: aLead() });

    await screen.findByRole('button', { name: 'ak/payments-api, 3 commits' });
    expect(screen.queryByText('ak/notify-relay')).toBeNull();
  });

  it('shows three branches and +1 more, and the rest after pressing it', async () => {
    seedMounts([
      mountOf(OWN_MOUNT, OWN_PATH, 'payments-api'),
      mountOf(OTHER_MOUNT, OTHER_PATH, 'notify-relay'),
      mountOf(THIRD_MOUNT, THIRD_PATH, 'ledger-core'),
      mountOf(FOURTH_MOUNT, FOURTH_PATH, 'northwind-web'),
    ]);
    seedStatuses({
      [OWN_PATH]: dirty(1),
      [OTHER_PATH]: dirty(2),
      [THIRD_PATH]: dirty(3),
      [FOURTH_PATH]: dirty(4),
    });
    renderChanges({ agent: aLead() });

    await screen.findByRole('button', { name: '+1 more' });
    expect(screen.queryByText('ak/northwind-web')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '+1 more' }));
    screen.getByRole('button', { name: 'ak/northwind-web, 4 files changed' });
    expect(screen.queryByRole('button', { name: '+1 more' })).toBeNull();
  });

  it('opens the changes of that branch when its row is pressed', async () => {
    renderChanges({ agent: aLead() });

    fireEvent.click(
      await screen.findByRole('button', { name: 'ak/notify-relay, 7 files changed' }),
    );

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith({
      to: branchPlace({ sessionId: SESSION, mountPath: OTHER_PATH, tab: 'files' }),
    });
  });

  it('marks a branch with conflicts by its row alone, with no button added', async () => {
    seedMounts([
      mountOf(OWN_MOUNT, OWN_PATH, 'payments-api'),
      mountOf(OTHER_MOUNT, OTHER_PATH, 'notify-relay'),
    ]);
    seedStatuses({ [OWN_PATH]: dirty(1), [OTHER_PATH]: conflicted() });
    renderChanges({ agent: aLead() });

    const row = await screen.findByRole('button', { name: 'ak/notify-relay, 2 conflicts' });
    expect(row.hasAttribute('data-has-conflicts')).toBe(true);
    expect(
      screen
        .getByRole('button', { name: 'ak/payments-api, 1 file changed' })
        .hasAttribute('data-has-conflicts'),
    ).toBe(false);
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /resolve/i })).toBeNull();
    expect(document.querySelector('[data-variant="primary"]')).toBeNull();

    fireEvent.click(row);

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith({
      to: branchPlace({ sessionId: SESSION, mountPath: OTHER_PATH, tab: 'files' }),
    });
  });

  it('does not list a mount that is detached or whose worktree is gone', async () => {
    seedMounts([
      mountOf(OWN_MOUNT, OWN_PATH, 'payments-api'),
      { ...mountOf(OTHER_MOUNT, OTHER_PATH, 'notify-relay'), diskState: 'missing' },
      { ...mountOf(THIRD_MOUNT, THIRD_PATH, 'ledger-core'), isAttached: false },
    ]);
    seedStatuses({ [OWN_PATH]: dirty(2), [OTHER_PATH]: dirty(7), [THIRD_PATH]: dirty(1) });
    renderChanges({ agent: aLead() });

    await screen.findByRole('button', { name: 'ak/payments-api, 2 files changed' });
    expect(screen.queryByText('ak/notify-relay')).toBeNull();
    expect(screen.queryByText('ak/ledger-core')).toBeNull();
    expect(storySpies.worktreeStatus).not.toHaveBeenCalledWith(
      expect.objectContaining({ worktreePath: OTHER_PATH }),
    );
    expect(storySpies.worktreeStatus).not.toHaveBeenCalledWith(
      expect.objectContaining({ worktreePath: THIRD_PATH }),
    );
  });

  it('folds back to three rows when the set of branches changes', async () => {
    const four = [
      mountOf(OWN_MOUNT, OWN_PATH, 'payments-api'),
      mountOf(OTHER_MOUNT, OTHER_PATH, 'notify-relay'),
      mountOf(THIRD_MOUNT, THIRD_PATH, 'ledger-core'),
      mountOf(FOURTH_MOUNT, FOURTH_PATH, 'northwind-web'),
    ];
    seedMounts(four);
    seedStatuses({
      [OWN_PATH]: dirty(1),
      [OTHER_PATH]: dirty(2),
      [THIRD_PATH]: dirty(3),
      [FOURTH_PATH]: dirty(4),
    });
    renderChanges({ agent: aLead() });
    fireEvent.click(await screen.findByRole('button', { name: '+1 more' }));
    await screen.findByRole('button', { name: 'ak/northwind-web, 4 files changed' });

    seedStatuses({
      [OWN_PATH]: dirty(1),
      [OTHER_PATH]: dirty(2),
      [THIRD_PATH]: dirty(3),
      [FOURTH_PATH]: dirty(4),
      '/work/fifth': dirty(5),
    });
    act(() =>
      seedMounts([
        ...four,
        mountOf(brandId<MountId>({ value: 'mount-fifth' }), '/work/fifth', 'fifth'),
      ]),
    );

    await screen.findByRole('button', { name: '+2 more' });
    expect(screen.queryByText('ak/northwind-web')).toBeNull();
  });

  it('offers nothing to an agent with no project, never another one first in the list', async () => {
    renderChanges({ agent: anAgent({ sessionId: SESSION, kind: 'implementer' }) });

    await waitFor(() => expect(storySpies.worktreeStatus).not.toHaveBeenCalled());
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('offers nothing to an agent that only reads, even on a dirty project', async () => {
    renderChanges({ agent: anAgent({ sessionId: SESSION, kind: 'planner', mountId: OWN_MOUNT }) });

    await waitFor(() => expect(storySpies.worktreeStatus).not.toHaveBeenCalled());
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('offers nothing when no project has a change to review', async () => {
    seedStatuses({});
    renderChanges({ agent: aLead() });

    await waitFor(() => expect(storySpies.worktreeStatus).toHaveBeenCalled());
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
