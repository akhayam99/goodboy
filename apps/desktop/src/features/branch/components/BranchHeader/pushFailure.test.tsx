// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

vi.mock('../../../history/useRebasePrediction', () => ({
  useRebasePrediction: () => null,
}));

vi.mock('../../../worktree/useMountRemoteHostKind', () => ({
  useMountRemoteHostKind: () => 'github',
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId } from '@goodboy/types';
import type {
  MountId,
  ProjectId,
  PullRequestState,
  SessionId,
  AgentId,
  SessionProjectMount,
  WorktreeStatus,
} from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import type { MountGithubState } from '../../../../store/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import type { SessionDiff } from '../../../diff/hooks/useSessionDiff';
import type { BranchNextStep, BranchReviewCounts } from '../../branchPrimary';
import { useBranchControls } from '../../hooks/useBranchControls';
import { BranchNotices } from '../BranchNotices';
import { BranchHeader } from './index';

const SESSION_ID = brandId<SessionId>({ value: 'session-ledger-export' });
const PROJECT_ID = brandId<ProjectId>({ value: 'project-payments-api' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-payments-api' });

const MOUNT: SessionProjectMount = {
  mountId: MOUNT_ID,
  sessionId: SESSION_ID,
  projectId: PROJECT_ID,
  mountName: 'payments-api',
  worktreePath: '/w/payments-api',
  lastWorktreePath: null,
  repoRoot: '/repo/payments-api',
  branch: 'feat/export',
  baseBranch: null,
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

const PR: PullRequestState = {
  number: 318,
  title: 'Ledger export',
  url: 'https://github.com/harborline/payments-api/pull/318',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'feat/export',
  isDraft: true,
  reviewDecision: null,
  body: '',
  updatedAt: '2026-09-25T00:00:00.000Z',
};

type StoreState = ReturnType<StoryStore['getState']>;

let useAppStore: StoryStore;
let status: WorktreeStatus | null = null;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const statusOf = ({
  upstream = 'origin/feat/export',
  ahead = 3,
  behind = 0,
  changed = 0,
  inProgress = null,
}: {
  readonly upstream?: string | null;
  readonly ahead?: number;
  readonly behind?: number;
  readonly changed?: number;
  readonly inProgress?: WorktreeStatus['inProgress'];
}): WorktreeStatus => ({
  branch: MOUNT.branch,
  head: null,
  headSubject: null,
  upstream,
  mainDistance: { kind: 'known', ahead, behind },
  upstreamDistance:
    upstream === null
      ? { kind: 'unknown', reason: 'no-upstream' }
      : { kind: 'known', ahead: 0, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: changed, untracked: 0, unmerged: 0, changed },
  inProgress,
});

const MOUNT_GITHUB: MountGithubState = {
  mountId: MOUNT_ID,
  projectId: PROJECT_ID,
  revision: 1,
  repository: null,
  host: null,
  branch: MOUNT.branch,
  prs: [],
  links: [],
  pr: { ...PR, isDraft: false },
  linkedIssues: [],
  fetchedAt: null,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
};

beforeEach(async () => {
  await resetStoryStore();
  status = null;
  stubStoryInvoke({ db_select: [], db_execute: { rowsAffected: 0 } });
  useAppStore.setState({
    sessions: [aSession({ id: SESSION_ID })],
    projects: [aProject({ id: PROJECT_ID, name: 'payments-api', baseBranch: 'main' })],
    sessionProjectMounts: { [SESSION_ID]: [MOUNT] },
    sessionActiveMount: { [SESSION_ID]: MOUNT_ID },
    sessionActiveProject: { [SESSION_ID]: PROJECT_ID },
    rebaseBranch: vi.fn<StoreState['rebaseBranch']>(async () => 'rebased'),
    openMountRequest: vi.fn<StoreState['openMountRequest']>(async () => ({
      kind: 'opened',
    })),
  });
});

afterEach(cleanup);

const IDLE_PUSH: BranchReviewCounts['push'] = { state: 'idle', count: 0 };

const NO_REVIEW: BranchReviewCounts = {
  accepted: 0,
  replies: 0,
  failed: 0,
  isPushing: false,
  push: IDLE_PUSH,
};

type HarnessProps = {
  readonly pr: PullRequestState | null;
  readonly review: BranchReviewCounts;
  readonly isPrimaryYielding?: boolean;
  readonly isStepHidden?: boolean;
  readonly nextStep?: BranchNextStep;
  readonly hasOpenRebaseStop?: boolean;
};

const diffOf = (): SessionDiff => ({
  files: [],
  patch: '',
  loading: false,
  isRefreshing: false,
  bodies: null,
  error: null,
  patchError: null,
  view: { kind: 'branch' },
  setView: vi.fn(),
  alternate: null,
  commits: [],
  status,
  metaError: null,
  refresh: vi.fn(),
  viewed: { stateOf: () => 'none', onToggle: vi.fn() },
  focusPath: null,
  focusThreadId: null,
  clearFocus: vi.fn(),
});

const Harness = ({
  pr,
  review,
  isPrimaryYielding = false,
  isStepHidden = false,
  nextStep = null,
  hasOpenRebaseStop = false,
}: HarnessProps) => {
  const controls = useBranchControls({
    sessionId: SESSION_ID,
    worktreePath: MOUNT.worktreePath,
    pr,
    diff: diffOf(),
    review,
    nextStep,
    hasOpenRebaseStop,
    mergeLabel: 'Squash and merge',
  });
  return (
    <>
      <BranchHeader
        title="feat/export"
        controls={controls}
        isPushBusy={false}
        isPrimaryYielding={isPrimaryYielding}
        isStepHidden={isStepHidden}
      />
      <BranchNotices
        sessionId={SESSION_ID}
        controls={controls}
        isStepHidden={isStepHidden ?? false}
        isSetupOfferShown
      />
    </>
  );
};

const renderHeader = ({
  pr = null,
  review = NO_REVIEW,
  isPrimaryYielding,
  isStepHidden,
  nextStep,
  hasOpenRebaseStop,
}: Partial<HarnessProps> = {}) =>
  render(
    <ToastProvider>
      <Harness
        pr={pr}
        review={review}
        isPrimaryYielding={isPrimaryYielding}
        isStepHidden={isStepHidden}
        nextStep={nextStep}
        hasOpenRebaseStop={hasOpenRebaseStop}
      />
    </ToastProvider>,
  );

const withRequest = (pr: PullRequestState): void => {
  useAppStore.setState({
    sessionGithub: { [SESSION_ID]: { ...MOUNT_GITHUB, pr } },
    mountGithub: { [MOUNT_ID]: { ...MOUNT_GITHUB, pr } },
  });
};

describe('BranchHeader push failure', () => {
  const open: PullRequestState = { ...PR, isDraft: false };
  type UpstreamAtParams = {
    readonly ahead: number;
    readonly behind: number;
  };
  const upstreamAt = ({ ahead, behind }: UpstreamAtParams) => ({
    ...statusOf({}),
    upstreamDistance: { kind: 'known' as const, ahead, behind },
  });

  type FailPushWithParams = {
    readonly error: string;
    readonly reason?: 'moved' | 'failed';
  };

  const failPushWith = ({ error, reason = 'failed' }: FailPushWithParams) => {
    const fixBranchPushWithAgent = vi.fn<StoreState['fixBranchPushWithAgent']>(async () => {});
    const prefillBranchPushTerminal = vi.fn<StoreState['prefillBranchPushTerminal']>(
      async () => {},
    );
    useAppStore.setState({
      pushBranch: vi.fn<StoreState['pushBranch']>(async () => ({
        ok: false,
        error,
        reason,
      })),
      fixBranchPushWithAgent,
      prefillBranchPushTerminal,
    });
    return { fixBranchPushWithAgent, prefillBranchPushTerminal };
  };

  it('names the right that GitHub misses, and never pushes by itself', async () => {
    withRequest(open);
    status = upstreamAt({ ahead: 2, behind: 0 });
    failPushWith({
      error:
        '! [remote rejected] feat/export (refusing to allow an OAuth App to create or update workflow `.github/workflows/ci.yml` without `workflow` scope)',
    });
    renderHeader({ pr: open });
    fireEvent.click(screen.getByRole('button', { name: /^Push/ }));

    await screen.findByText('GitHub asks for one more right: workflow');
    screen.getByText('It changes a workflow file, so nothing was pushed.');
    expect(screen.queryByRole('button', { name: 'Fix with an agent' })).toBeNull();
    screen.getByRole('button', { name: 'Retry' });
    const { pushBranch } = useAppStore.getState();
    stubStoryInvoke({ gh_status: { available: false }, gh_install_way: 'homebrew' });
    fireEvent.click(screen.getByRole('button', { name: 'Add this right' }));
    await screen.findByRole('region', { name: 'Connect GitHub' });
    expect(pushBranch).toHaveBeenCalledOnce();
  });

  it('offers Fix with an agent and Open in Terminal beside Retry when a plain push fails', async () => {
    withRequest(open);
    status = upstreamAt({ ahead: 2, behind: 0 });
    const { fixBranchPushWithAgent, prefillBranchPushTerminal } = failPushWith({
      error: 'pre-push hook declined',
    });
    renderHeader({ pr: open });

    fireEvent.click(screen.getByRole('button', { name: 'Push 2 commits' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('pre-push hook declined');

    fireEvent.click(within(alert).getByRole('button', { name: 'Fix with an agent' }));
    await waitFor(() => expect(fixBranchPushWithAgent).toHaveBeenCalledTimes(1));
    expect(fixBranchPushWithAgent).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      isForce: false,
      confirmedOnlyOnline: null,
      confirmedRemoteSha: null,
      isOriginMoved: false,
      message: 'pre-push hook declined',
      hint: '',
      onAccepted: expect.any(Function),
    });

    fireEvent.click(within(alert).getByRole('button', { name: 'Open in Terminal' }));
    await waitFor(() =>
      expect(prefillBranchPushTerminal).toHaveBeenCalledWith(
        expect.objectContaining({ sessionId: SESSION_ID, mountId: MOUNT_ID, isForce: false }),
      ),
    );
    within(alert).getByRole('button', { name: 'Retry' });
  });

  it('sends the hint typed under a failed push to the agent', async () => {
    withRequest(open);
    status = upstreamAt({ ahead: 2, behind: 0 });
    const { fixBranchPushWithAgent } = failPushWith({ error: 'pre-push hook declined' });
    renderHeader({ pr: open });

    fireEvent.click(screen.getByRole('button', { name: 'Push 2 commits' }));
    const alert = await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Add a hint' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Hint for the Implementer' }), {
      target: { value: 'Keep the pre-push hook as it is.' },
    });
    fireEvent.click(within(alert).getByRole('button', { name: 'Fix with an agent' }));

    await waitFor(() =>
      expect(fixBranchPushWithAgent).toHaveBeenCalledWith(
        expect.objectContaining({ hint: 'Keep the pre-push hook as it is.' }),
      ),
    );
  });

  it('offers the same two actions on a failed force push and keeps the force lease', async () => {
    withRequest(open);
    status = upstreamAt({ ahead: 2, behind: 1 });
    const { fixBranchPushWithAgent, prefillBranchPushTerminal } = failPushWith({
      error: 'stale info',
    });
    renderHeader({ pr: open });

    fireEvent.click(screen.getByRole('button', { name: 'Branch actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Force push 3 commits/ }));
    fireEvent.click(await screen.findByRole('button', { name: /^Force push$/ }));
    const alert = await screen.findByRole('alert');

    fireEvent.click(within(alert).getByRole('button', { name: 'Fix with an agent' }));
    await waitFor(() =>
      expect(fixBranchPushWithAgent).toHaveBeenCalledWith(
        expect.objectContaining({ isForce: true, message: 'stale info' }),
      ),
    );
    fireEvent.click(within(alert).getByRole('button', { name: 'Open in Terminal' }));
    await waitFor(() =>
      expect(prefillBranchPushTerminal).toHaveBeenCalledWith(
        expect.objectContaining({ isForce: true }),
      ),
    );
  });

  it('leads with Check again and drops Retry when origin moved between the confirm and the push', async () => {
    withRequest(open);
    status = upstreamAt({ ahead: 2, behind: 1 });
    const { fixBranchPushWithAgent, prefillBranchPushTerminal } = failPushWith({
      error: 'Origin changed. Check again before force pushing.',
      reason: 'moved',
    });
    renderHeader({ pr: open });

    fireEvent.click(screen.getByRole('button', { name: 'Branch actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Force push 3 commits/ }));
    fireEvent.click(await screen.findByRole('button', { name: /^Force push$/ }));
    const alert = await screen.findByRole('alert');

    within(alert).getByRole('button', { name: 'Check again' });
    expect(within(alert).queryByRole('button', { name: 'Retry' })).toBeNull();
    fireEvent.click(within(alert).getByRole('button', { name: 'Fix with an agent' }));
    await waitFor(() =>
      expect(fixBranchPushWithAgent).toHaveBeenCalledWith(
        expect.objectContaining({ isOriginMoved: true }),
      ),
    );
    fireEvent.click(within(alert).getByRole('button', { name: 'Open in Terminal' }));
    await waitFor(() =>
      expect(prefillBranchPushTerminal).toHaveBeenCalledWith(
        expect.objectContaining({ isOriginMoved: true }),
      ),
    );
  });

  it('drops the failure and its recovery buttons once the agent fix pushed', async () => {
    withRequest(open);
    status = upstreamAt({ ahead: 2, behind: 0 });
    failPushWith({ error: 'pre-push hook declined' });
    renderHeader({ pr: open });

    fireEvent.click(screen.getByRole('button', { name: 'Push 2 commits' }));
    await screen.findByRole('alert');

    act(() => {
      useAppStore.setState({
        pushFixOutcomes: {
          [MOUNT_ID]: {
            agentId: brandId<AgentId>({ value: 'agent-push-fixer' }),
            sessionId: SESSION_ID,
            mountId: MOUNT_ID,
            kind: 'pushed',
            reason: null,
            settledAt: 1,
            isClaimed: false,
            followUp: null,
          },
        },
      });
    });

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(screen.queryByRole('button', { name: 'Open in Terminal' })).toBeNull();
  });
});

describe('BranchHeader push fix status', () => {
  const open: PullRequestState = { ...PR, isDraft: false };
  const AGENT = brandId<AgentId>({ value: 'agent-header-fixer' });

  it('shows the running fix agent of this branch with no failure on screen, as after leaving and coming back', () => {
    withRequest(open);
    useAppStore.setState({
      sessionPhaseRuns: {
        [SESSION_ID]: [
          {
            id: AGENT,
            sessionId: SESSION_ID,
            ordinal: 3,
            name: 'Fix the push',
            status: 'running',
            mountId: MOUNT_ID,
          },
        ],
      },
    });

    const first = renderHeader({ pr: open });
    screen.getByText('Fixing');
    first.unmount();
    renderHeader({ pr: open });

    screen.getByText('Fixing');
    screen.getByRole('button', { name: 'Open transcript' });
  });

  it('shows why the fix did not land, and lets the line be dismissed', () => {
    withRequest(open);
    useAppStore.setState({
      pushFixOutcomes: {
        [MOUNT_ID]: {
          agentId: AGENT,
          sessionId: SESSION_ID,
          mountId: MOUNT_ID,
          kind: 'push_failed',
          reason: 'pre-push: yarn knip --cache failed',
          settledAt: 1,
          isClaimed: true,
          followUp: null,
        },
      },
    });
    renderHeader({ pr: open });

    within(screen.getByRole('alert')).getByText(
      "The fix couldn't be pushed: pre-push: yarn knip --cache failed.",
    );
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(useAppStore.getState().pushFixOutcomes[MOUNT_ID]).toBeUndefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
