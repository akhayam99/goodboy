// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type MountId,
  type ProjectId,
  type PullRequestState,
  type SessionId,
  type SessionProjectMount,
  type WorktreeStatus,
} from '@goodboy/types';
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
import type { BranchStepComments } from '../../branchStepOf';
import { NO_COMMENT_FACTS } from '../../branchStepOf';
import { BranchNotices } from '../BranchNotices';
import { useBranchControls } from '../../hooks/useBranchControls';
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
    nextStep: null,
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

const NO_COMMENTS: BranchStepComments = {
  facts: NO_COMMENT_FACTS,
  readyThreadIds: [],
  fixableThreadIds: [],
  runSuggestedThreadIds: [],
};

const REPLACED: WorktreeStatus = {
  branch: MOUNT.branch,
  head: 'a1',
  headSubject: null,
  upstream: 'origin/feat/export',
  mainDistance: { kind: 'known', ahead: 4, behind: 0 },
  upstreamDistance: { kind: 'known', ahead: 4, behind: 5 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  inProgress: null,
};

const THEIRS = { sha: 'e4', subject: 'Round the fee once', author: 'omar-t' };

type OriginParams = {
  readonly onlyOnline: ReadonlyArray<typeof THEIRS>;
};

const originHolds = ({ onlyOnline }: OriginParams): void => {
  storySpies.tauriInvoke.mockImplementation(async (command) =>
    command === 'history_origin_ahead'
      ? { remoteSha: 'o1', knownRemoteSha: 'o1', commits: [], onlyOnline, fetchError: null }
      : command === 'db_select'
        ? []
        : null,
  );
};

const primary = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-branch-primary]');

const secondary = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-branch-secondary]');

const press = async ({ button }: { readonly button: HTMLElement | null }): Promise<void> => {
  if (button === null) {
    throw new Error('no button');
  }
  await act(async () => {
    fireEvent.click(button);
  });
};

describe('Push when the copy online has other commits', () => {
  const pushBranch = vi.fn<StoreState['pushBranch']>();
  const bringOriginInAndPush = vi.fn<StoreState['bringOriginInAndPush']>();

  beforeEach(() => {
    pushBranch.mockReset();
    pushBranch.mockResolvedValue({ ok: true });
    bringOriginInAndPush.mockReset();
    bringOriginInAndPush.mockResolvedValue('pushed');
    useAppStore.setState({ pushBranch, bringOriginInAndPush });
  });

  it('is Push after your own squash, with no question, and still pins the copy it read', async () => {
    originHolds({ onlyOnline: [] });
    renderHeader({ comments: NO_COMMENTS, status: REPLACED });
    await waitFor(() => expect(primary()?.textContent).toBe('Push 4 commits'));
    await act(async () => undefined);

    await press({ button: primary() });

    expect(screen.queryByText(/Replace the branch/)).toBeNull();
    expect(pushBranch).toHaveBeenCalledTimes(1);
    expect(pushBranch).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      mode: 'lease',
      guard: { kind: 'confirmed', confirmedOnlyOnline: [], confirmedRemoteSha: 'o1' },
    });
  });

  it('leads with their commit, and a replace asks and names it', async () => {
    originHolds({ onlyOnline: [THEIRS] });
    renderHeader({ comments: NO_COMMENTS, status: REPLACED });
    await waitFor(() => expect(primary()?.textContent).toBe('Add it under yours'));
    expect(secondary()?.textContent).toBe('Replace it');

    await press({ button: secondary() });

    screen.getByText('Replace the branch on origin and drop 1 commit?');
    screen.getByText('Round the fee once');
    expect(pushBranch).not.toHaveBeenCalled();

    await press({ button: primary() });
    expect(bringOriginInAndPush).toHaveBeenCalledWith({ sessionId: SESSION_ID, mountId: MOUNT_ID });
  });

  it('asks when origin could not be checked', async () => {
    storySpies.tauriInvoke.mockImplementation(async (command) => {
      if (command === 'history_origin_ahead') {
        throw new Error('offline');
      }
      return command === 'db_select' ? [] : null;
    });
    renderHeader({ comments: NO_COMMENTS, status: REPLACED });
    await waitFor(() => expect(primary()?.textContent).toBe('Push 4 commits'));

    await press({ button: primary() });

    screen.getByText(/hasn't checked origin yet/);
    expect(pushBranch).not.toHaveBeenCalled();
  });
});
