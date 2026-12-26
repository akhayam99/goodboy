// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
const t = vi.hoisted(() => ({
  startBatch: vi.fn<typeof StartBatch>(),
}));

vi.mock('../../../resolve/startBatch', () => ({ startBatch: t.startBatch }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type MountId,
  type ProjectId,
  type PullRequestState,
  type SessionId,
  type SessionProjectMount,
  type WorktreeStatus,
} from '@goodboy/types';
import type { startBatch as StartBatch } from '../../../resolve/startBatch';
import { aProject, aSession } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { MountGithubState } from '../../../../store/types';
import type { SessionDiff } from '../../../diff/hooks/useSessionDiff';
import type { BranchReviewCounts } from '../../branchPrimary';
import { REVIEW_REQUEST_EVENT, isReviewRequest } from '../../../review/reviewRequest';
import { NO_COMMENT_FACTS, type BranchStepComments } from '../../branchStepOf';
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
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: '2026-09-25T00:00:00.000Z',
};

const MOUNT_GITHUB: MountGithubState = {
  mountId: MOUNT_ID,
  projectId: PROJECT_ID,
  revision: 1,
  repository: null,
  host: null,
  branch: MOUNT.branch,
  prs: [PR],
  links: [],
  pr: PR,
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

const NO_REVIEW: BranchReviewCounts = {
  accepted: 0,
  replies: 0,
  failed: 0,
  isPushing: false,
  push: { state: 'idle', count: 0 },
};

type StoreState = ReturnType<StoryStore['getState']>;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  t.startBatch.mockReset();
  t.startBatch.mockResolvedValue({
    batchId: 'batch-1',
    launchId: 'launch-1',
    agentId: brandId<AgentId>({ value: 'agent-fixer' }),
  });
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation(async (command) =>
    command === 'db_select' ? [] : null,
  );
  useAppStore.setState({
    sessions: [aSession({ id: SESSION_ID })],
    projects: [aProject({ id: PROJECT_ID, name: 'payments-api', baseBranch: 'main' })],
    sessionProjectMounts: { [SESSION_ID]: [MOUNT] },
    sessionActiveMount: { [SESSION_ID]: MOUNT_ID },
    sessionActiveProject: { [SESSION_ID]: PROJECT_ID },
    sessionGithub: { [SESSION_ID]: MOUNT_GITHUB },
    mountGithub: { [MOUNT_ID]: MOUNT_GITHUB },
  });
});

afterEach(() => {
  cleanup();
});

const diffOf = ({ status }: Pick<HarnessProps, 'status'>): SessionDiff => ({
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
  status: status ?? null,
  metaError: null,
  refresh: vi.fn(),
  viewed: { stateOf: () => 'none', onToggle: vi.fn() },
  focusPath: null,
  focusThreadId: null,
  clearFocus: vi.fn(),
});

type HarnessProps = {
  readonly comments: BranchStepComments;
  readonly review?: BranchReviewCounts;
  readonly status?: WorktreeStatus | null;
};

const Harness = ({ comments, review = NO_REVIEW, status = null }: HarnessProps) => {
  const controls = useBranchControls({
    sessionId: SESSION_ID,
    worktreePath: MOUNT.worktreePath,
    pr: PR,
    diff: diffOf({ status }),
    review,
    nextStep: 'merge',
    comments,
    mergeLabel: 'Squash and merge',
  });
  return (
    <>
      <BranchHeader
        title={MOUNT.branch}
        controls={controls}
        isPushBusy={false}
        isPrimaryYielding={false}
      />
      <BranchNotices
        sessionId={SESSION_ID}
        controls={controls}
        isStepHidden={false}
        isSetupOfferShown={false}
      />
    </>
  );
};

const renderHeader = ({ comments, review, status }: HarnessProps) =>
  render(
    <ToastProvider>
      <Harness
        comments={comments}
        {...(review === undefined ? {} : { review })}
        {...(status === undefined ? {} : { status })}
      />
    </ToastProvider>,
  );

const UNPUSHED: WorktreeStatus = {
  branch: MOUNT.branch,
  head: null,
  headSubject: null,
  upstream: 'origin/feat/export',
  mainDistance: { kind: 'known', ahead: 2, behind: 0 },
  upstreamDistance: { kind: 'known', ahead: 2, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  inProgress: null,
};

const primaries = (): ReadonlyArray<Element> => [
  ...document.querySelectorAll('[data-branch-primary]'),
];

describe('the branch menu keeps the push the header does not show', () => {
  const ONE_FIXABLE: BranchStepComments = {
    facts: { ...NO_COMMENT_FACTS, fixable: 1 },
    readyThreadIds: [],
    fixableThreadIds: ['thread-ledger'],
    runSuggestedThreadIds: [],
  };

  const menuLabels = (): ReadonlyArray<string> => {
    fireEvent.click(screen.getByRole('button', { name: 'Branch actions' }));
    return screen.getAllByRole('menuitem').map((item) => item.textContent ?? '');
  };

  it('lists Push while Fix 1 comment leads on an own pull request', () => {
    renderHeader({ comments: ONE_FIXABLE, status: UNPUSHED });

    expect(primaries().map((button) => button.textContent)).toEqual(['Fix 1 comment']);
    expect(menuLabels().some((label) => label.startsWith('Push 2 commits'))).toBe(true);
  });

  it('never repeats the push in the menu while the header leads with it', () => {
    renderHeader({
      comments: { ...ONE_FIXABLE, facts: NO_COMMENT_FACTS, fixableThreadIds: [] },
      status: UNPUSHED,
    });

    expect(primaries().map((button) => button.textContent)).toEqual(['Push 2 commits']);
    expect(menuLabels().some((label) => label.startsWith('Push'))).toBe(false);
  });

  it('never repeats the push in the menu while the review push leads', () => {
    renderHeader({
      comments: { ...ONE_FIXABLE, facts: NO_COMMENT_FACTS, fixableThreadIds: [] },
      review: { ...NO_REVIEW, accepted: 1, push: { state: 'idle', count: 2 } },
      status: UNPUSHED,
    });

    expect(primaries().map((button) => button.textContent)).toEqual(['Push 2 commits']);
    expect(menuLabels().some((label) => label.startsWith('Push'))).toBe(false);
  });

  it('sends the menu push through the review push while an accepted fix waits', () => {
    const requests: Array<string> = [];
    const listener = (event: Event): void => {
      if (isReviewRequest(event)) {
        requests.push(event.detail.request.kind);
        event.preventDefault();
      }
    };
    window.addEventListener(REVIEW_REQUEST_EVENT, listener);
    renderHeader({
      review: { ...NO_REVIEW, accepted: 1, push: { state: 'idle', count: 2 } },
      comments: {
        facts: { ...NO_COMMENT_FACTS, questionThreadId: 'thread-ledger', fixable: 2 },
        readyThreadIds: [],
        fixableThreadIds: [],
        runSuggestedThreadIds: [],
      },
      status: UNPUSHED,
    });

    expect(primaries().map((button) => button.textContent)).toEqual(['Answer the question']);
    fireEvent.click(screen.getByRole('button', { name: 'Branch actions' }));
    fireEvent.click(
      screen.getAllByRole('menuitem').find((item) => (item.textContent ?? '').startsWith('Push')) ??
        document.body,
    );
    window.removeEventListener(REVIEW_REQUEST_EVENT, listener);

    expect(requests).toEqual(['push']);
    const pushCommands = storySpies.tauriInvoke.mock.calls.filter(([command]) =>
      String(command).includes('push'),
    );
    expect(pushCommands).toEqual([]);
  });

  it('holds the seven fixed rows, that push and the way to choose comments', () => {
    renderHeader({ comments: ONE_FIXABLE, status: UNPUSHED });

    const labels = menuLabels();
    expect(labels).toHaveLength(9);
    expect(labels[0]).toBe('Choose the comments to fix…');
  });
});

describe('the branch header comment steps do the work on any tab', () => {
  it('starts one agent at Fix N comments, with no drawer and no other tab', async () => {
    const navigate = vi.fn<StoreState['navigate']>();
    const reportError = vi.fn<StoreState['reportError']>();
    useAppStore.setState({ navigate, reportError });
    const fixableThreadIds = ['thread-a', 'thread-b', 'thread-c', 'thread-d'];
    renderHeader({
      comments: {
        facts: { ...NO_COMMENT_FACTS, fixable: 4 },
        readyThreadIds: [],
        fixableThreadIds,
        runSuggestedThreadIds: [],
      },
    });

    expect(primaries()).toHaveLength(1);
    const button = screen.getByRole('button', { name: 'Fix 4 comments' });
    fireEvent.click(button);
    fireEvent.click(button);

    await waitFor(() => expect(t.startBatch).toHaveBeenCalledTimes(1));
    expect(t.startBatch.mock.calls[0]?.[0]).toMatchObject({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      threadIds: fixableThreadIds,
      launchChoice: { mode: 'apply' },
    });
    expect(useAppStore.getState().drawer).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('says why the fix did not start, and can be pressed again', async () => {
    t.startBatch.mockRejectedValueOnce(new Error('No provider is connected'));
    renderHeader({
      comments: {
        facts: { ...NO_COMMENT_FACTS, fixable: 1 },
        readyThreadIds: [],
        fixableThreadIds: ['thread-a'],
        runSuggestedThreadIds: [],
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Fix 1 comment' }));

    expect((await screen.findByRole('alert')).textContent).toContain('No provider is connected');
    fireEvent.click(screen.getByRole('button', { name: 'Fix 1 comment' }));
    await waitFor(() => expect(t.startBatch).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('opens the choice of comments from the menu and starts nothing', () => {
    renderHeader({
      comments: {
        facts: { ...NO_COMMENT_FACTS, fixable: 2 },
        readyThreadIds: [],
        fixableThreadIds: ['thread-a', 'thread-b'],
        runSuggestedThreadIds: [],
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Branch actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Choose the comments to fix…' }));

    const drawer = useAppStore.getState().drawer;
    expect(drawer?.kind === 'fix-comments' ? drawer.payload.threadIds : null).toEqual([
      'thread-a',
      'thread-b',
    ]);
    expect(t.startBatch).not.toHaveBeenCalled();
  });

  it('opens the comment a fix asks about at Answer, ahead of the push', () => {
    const navigate = vi.fn<StoreState['navigate']>();
    useAppStore.setState({ navigate });
    renderHeader({
      review: { ...NO_REVIEW, accepted: 1, push: { state: 'idle', count: 3 } },
      comments: {
        facts: { ...NO_COMMENT_FACTS, questionThreadId: 'thread-ledger', fixable: 2 },
        readyThreadIds: [],
        fixableThreadIds: [],
        runSuggestedThreadIds: [],
      },
    });

    expect(primaries()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Answer the question' }));

    expect(navigate).toHaveBeenCalledWith(
      expect.objectContaining({
        to: expect.objectContaining({
          view: expect.objectContaining({
            target: expect.objectContaining({ mountPath: MOUNT.worktreePath }),
          }),
        }),
        drawer: {
          kind: 'conversation',
          sessionId: SESSION_ID,
          payload: { threadId: 'thread-ledger' },
        },
      }),
    );
  });

  it('applies the waiting fixes at Apply N fixes and ignores a second press while it runs', async () => {
    let release: () => void = () => undefined;
    const acceptReviewComments = vi.fn<StoreState['acceptReviewComments']>(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ acceptedCount: 2, failures: [] });
        }),
    );
    const clearReviewSelection = vi.fn<StoreState['clearReviewSelection']>();
    useAppStore.setState({ acceptReviewComments, clearReviewSelection });
    renderHeader({
      comments: {
        facts: { ...NO_COMMENT_FACTS, waitingFixes: 2, fixable: 1 },
        readyThreadIds: ['thread-ledger', 'thread-notify'],
        fixableThreadIds: [],
        runSuggestedThreadIds: [],
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Apply 2 fixes' }));
    fireEvent.click(primaries()[0] ?? document.body);

    expect(acceptReviewComments).toHaveBeenCalledTimes(1);
    expect(acceptReviewComments).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      threadIds: ['thread-ledger', 'thread-notify'],
    });
    expect(clearReviewSelection).not.toHaveBeenCalled();
    await act(async () => release());
    expect(clearReviewSelection).toHaveBeenCalledWith({ sessionId: SESSION_ID });
  });

  it('names the failure of Apply and keeps the step to press again', async () => {
    const acceptReviewComments = vi.fn<StoreState['acceptReviewComments']>(async () => ({
      acceptedCount: 0,
      failures: [{ threadId: 'thread-ledger', message: 'GitHub said no' }],
    }));
    const reportError = vi.fn<StoreState['reportError']>(async () => undefined);
    useAppStore.setState({ acceptReviewComments, reportError });
    renderHeader({
      comments: {
        facts: { ...NO_COMMENT_FACTS, waitingFixes: 1 },
        readyThreadIds: ['thread-ledger'],
        fixableThreadIds: [],
        runSuggestedThreadIds: [],
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Apply fix' }));

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't accept every comment", sessionId: SESSION_ID }),
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Apply fix' }).hasAttribute('disabled')).toBe(
        false,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Apply fix' }));
    await waitFor(() => expect(acceptReviewComments).toHaveBeenCalledTimes(2));
  });

  it('draws no fill while a fix run works on the comments', () => {
    renderHeader({
      comments: {
        facts: { ...NO_COMMENT_FACTS, fixable: 3, isFixRunLive: true },
        readyThreadIds: [],
        fixableThreadIds: [],
        runSuggestedThreadIds: [],
      },
    });

    expect(primaries()).toHaveLength(0);
    expect(document.querySelectorAll('[data-branch-secondary]')).toHaveLength(0);
    expect(document.querySelectorAll('button[data-variant="primary"]')).toHaveLength(0);
  });
});

describe('the branch header counts a comment that suggests a run apart from Fix N', () => {
  const secondaries = (): ReadonlyArray<string | null> =>
    [...document.querySelectorAll('[data-branch-secondary]')].map((node) => node.textContent);

  it('fixes only the small comments and offers Start a run beside them', async () => {
    const navigate = vi.fn<StoreState['navigate']>();
    useAppStore.setState({ navigate });
    renderHeader({
      comments: {
        facts: { ...NO_COMMENT_FACTS, fixable: 2, runSuggested: 1 },
        readyThreadIds: [],
        fixableThreadIds: ['thread-typo', 'thread-import'],
        runSuggestedThreadIds: ['thread-layout'],
      },
    });

    expect(primaries().map((button) => button.textContent)).toEqual(['Fix 2 comments']);
    expect(secondaries()).toEqual(['Start a run']);

    fireEvent.click(screen.getByRole('button', { name: 'Fix 2 comments' }));
    await waitFor(() =>
      expect(t.startBatch.mock.calls[0]?.[0].threadIds).toEqual(['thread-typo', 'thread-import']),
    );
  });

  it('opens the first broad comment with its start form at Start a run', () => {
    const navigate = vi.fn<StoreState['navigate']>();
    useAppStore.setState({ navigate });
    renderHeader({
      comments: {
        facts: { ...NO_COMMENT_FACTS, runSuggested: 2 },
        readyThreadIds: [],
        fixableThreadIds: [],
        runSuggestedThreadIds: ['thread-layout', 'thread-filters'],
      },
    });

    expect(primaries().map((button) => button.textContent)).toEqual(['Start a run']);
    fireEvent.click(screen.getByRole('button', { name: 'Start a run' }));

    expect(navigate).toHaveBeenCalledWith(
      expect.objectContaining({
        drawer: {
          kind: 'conversation',
          sessionId: SESSION_ID,
          payload: { threadId: 'thread-layout' },
        },
      }),
    );
    expect(useAppStore.getState().commentRunStarts[SESSION_ID]?.openThreadId).toBe('thread-layout');
  });
});
