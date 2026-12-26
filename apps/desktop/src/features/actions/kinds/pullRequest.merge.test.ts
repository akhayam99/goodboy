// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type PullRequestState, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { resolveActions } from '../resolveActions';
import type { ActionEnv } from '../types';
import { PULL_REQUEST_KIND } from './pullRequest';
import type { PullRequestFacts } from './pullRequestFacts';

const SESSION = 'session-harborline' as SessionId;
const SHOWN_MOUNT = brandId<MountId>({ value: 'mount-payments-api' });

const PR: PullRequestState = {
  number: 318,
  title: 'Stop retried webhooks posting a second credit',
  url: 'https://github.com/harborline/payments-api/pull/318',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'hl/fix-duplicate-credit',
  isDraft: false,
  reviewDecision: 'approved',
  body: '',
  updatedAt: '2026-09-20T10:00:00Z',
  author: { login: 'nadia-p', avatarUrl: null },
  headSha: '6c20f48a9e1d',
};

const PINNED = { expectedHeadSha: '6c20f48a9e1d' };
const MOUNT_PINNED = { mountId: SHOWN_MOUNT, ...PINNED };

const facts = (overrides: Partial<PullRequestFacts> = {}): PullRequestFacts => ({
  sessionId: SESSION,
  mountId: null,
  isRebaseStopOpen: false,
  unpushed: 0,
  host: 'github',
  pr: PR,
  number: 318,
  phase: 'open',
  checks: 'green',
  failingChecks: [],
  runningChecks: 0,
  failingLogUrl: null,
  review: 'approved',
  changesRequestedBy: [],
  askAgain: [],
  hasConflicts: false,
  openComments: 0,
  isOwn: true,
  writeInFlight: null,
  isScribeWriting: false,
  commentsNeedYou: 0,
  commentsUnresolved: 0,
  isFixRunLive: false,
  mergeMethods: ['squash', 'merge', 'rebase'],
  mergeMethodReasons: {},
  commitCount: 5,
  ...overrides,
});

const ENV: ActionEnv = {
  getState: () => useAppStore.getState(),
  showToast: vi.fn(),
  copyText: async () => undefined,
  origin: 'palette',
  anchorKey: null,
  viewing: null,
};

const mergeOf = (state: PullRequestFacts) =>
  resolveActions({ definitions: PULL_REQUEST_KIND.actions, facts: state }).find(
    (action) => action.id === 'pullRequest.merge',
  );

describe('the merge action', () => {
  it('is named Merge and primary when nothing is outstanding', () => {
    const merge = mergeOf(facts());
    expect(merge?.label).toBe('Merge');
    expect(merge?.shortLabel).toBe('Merge');
    expect(merge?.slot).toBe('primary');
    expect(merge?.blockedReason).toBeNull();
  });

  it('turns secondary and counts the unresolved comments, never disabled', () => {
    const merge = mergeOf(facts({ commentsNeedYou: 3, commentsUnresolved: 4 }));
    expect(merge?.shortLabel).toBe('Merge · 4 unresolved');
    expect(merge?.slot).toBe('secondary');
    expect(merge?.blockedReason).toBeNull();
    expect(merge?.confirm?.confirmLabel).toBe('Merge anyway');
  });

  it('turns secondary while a fix run is live, never disabled', () => {
    const merge = mergeOf(facts({ isFixRunLive: true }));
    expect(merge?.slot).toBe('secondary');
    expect(merge?.blockedReason).toBeNull();
  });

  it('is blocked with the readiness reason while a check fails', () => {
    const merge = mergeOf(facts({ checks: 'failing', failingChecks: ['unit tests'] }));
    expect(merge?.slot).toBe('secondary');
    expect(merge?.shortLabel).toBe('Merge · 1 failing');
    expect(merge?.blockedReason).toBe('Blocked by unit tests.');
  });
});

describe('the merge confirm choice', () => {
  const choiceOf = (state: PullRequestFacts) => mergeOf(state)?.confirm?.choice;

  it('lists the three methods with their effect sentences', () => {
    const choice = choiceOf(facts());
    expect(choice?.options.map((option) => [option.id, option.label, option.detail])).toEqual([
      ['squash', 'Squash and merge', '5 commits become one commit on main'],
      ['merge', 'Merge with a merge commit', '5 commits stay, and one more joins'],
      ['rebase', 'Rebase and merge', '5 commits go on top of main'],
    ]);
    expect(choice?.options.every((option) => option.disabledReason === null)).toBe(true);
  });

  it('defaults to squash when the repository allows it', () => {
    expect(choiceOf(facts())?.defaultId).toBe('squash');
  });

  it('disables a method the repository forbids and names the reason', () => {
    const choice = choiceOf(
      facts({
        mergeMethods: ['squash', 'rebase'],
        mergeMethodReasons: { merge: 'Turned off in payments-api' },
      }),
    );
    expect(choice?.options.map((option) => [option.id, option.disabledReason])).toEqual([
      ['squash', null],
      ['merge', 'Turned off in payments-api'],
      ['rebase', null],
    ]);
  });

  it('defaults to the first allowed method when squash is forbidden', () => {
    const choice = choiceOf(
      facts({
        mergeMethods: ['merge'],
        mergeMethodReasons: { squash: 'Set by the project', rebase: 'Set by the project' },
      }),
    );
    expect(choice?.defaultId).toBe('merge');
  });

  const loadPullRequestView = vi.fn(async () => undefined);

  const runMerge = async (
    choice: string | null,
    state: PullRequestFacts = facts({ mountId: SHOWN_MOUNT }),
  ) => {
    const mergePr = vi.fn(async () => undefined);
    useAppStore.setState({
      mergePr,
      loadPullRequestView,
      refreshSessionPr: vi.fn(async () => undefined),
      refreshSessionPrDetail: vi.fn(async () => undefined),
    });
    const merge = PULL_REQUEST_KIND.actions.find((action) => action.id === 'pullRequest.merge');
    await merge?.run({ facts: state, env: ENV, choice });
    return mergePr;
  };

  it('sends the chosen method to the merge', async () => {
    expect(await runMerge('rebase')).toHaveBeenCalledWith(SESSION, 318, 'rebase', MOUNT_PINNED);
    expect(await runMerge('merge')).toHaveBeenCalledWith(SESSION, 318, 'merge', MOUNT_PINNED);
  });

  it('falls back to the default method when nothing was chosen', async () => {
    expect(await runMerge(null)).toHaveBeenCalledWith(SESSION, 318, 'squash', MOUNT_PINNED);
    expect(await runMerge('fast-forward')).toHaveBeenCalledWith(
      SESSION,
      318,
      'squash',
      MOUNT_PINNED,
    );
  });

  it('pins the merge to the head the confirm dialog showed', async () => {
    const mergePr = await runMerge(
      'squash',
      facts({ mountId: SHOWN_MOUNT, pr: { ...PR, headSha: '9f3e2d1c0b8a' } }),
    );
    expect(mergePr).toHaveBeenCalledWith(SESSION, 318, 'squash', {
      mountId: SHOWN_MOUNT,
      expectedHeadSha: '9f3e2d1c0b8a',
    });
  });

  it('merges without a pin when the host sent no head', async () => {
    const { headSha: _omitted, ...withoutHead } = PR;
    const mergePr = await runMerge('squash', facts({ mountId: SHOWN_MOUNT, pr: withoutHead }));
    expect(mergePr).toHaveBeenCalledWith(SESSION, 318, 'squash', {
      mountId: SHOWN_MOUNT,
      expectedHeadSha: null,
    });
  });

  it('names no mount when the facts carry none', async () => {
    expect(await runMerge('squash', facts())).toHaveBeenCalledWith(SESSION, 318, 'squash', PINNED);
  });

  it('reads the activity again once the merge is done', async () => {
    loadPullRequestView.mockClear();
    await runMerge('squash');
    expect(loadPullRequestView).toHaveBeenCalledWith({
      sessionId: SESSION,
      mountId: SHOWN_MOUNT,
      force: true,
    });
  });

  it('toasts the merge from the palette, where no line shows the outcome', async () => {
    vi.mocked(ENV.showToast).mockClear();
    await runMerge('squash');
    expect(ENV.showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Merged #318 into main' }),
    );
  });

  it('leaves the outcome to the line under the button: no toast, failure logged quietly', async () => {
    const showToast = vi.fn();
    const hasRunSurface = () => true;
    const mergePr = vi.fn(async () => undefined);
    useAppStore.setState({
      mergePr,
      loadPullRequestView,
      refreshSessionPr: vi.fn(async () => undefined),
      refreshSessionPrDetail: vi.fn(async () => undefined),
    });
    const merge = PULL_REQUEST_KIND.actions.find((action) => action.id === 'pullRequest.merge');
    await merge?.run({
      facts: facts({ mountId: SHOWN_MOUNT }),
      env: { ...ENV, origin: 'button', showToast, isOutcomeShown: true, hasRunSurface },
      choice: 'squash',
    });

    expect(showToast).not.toHaveBeenCalled();
    expect(mergePr).toHaveBeenCalledWith(SESSION, 318, 'squash', {
      ...MOUNT_PINNED,
      hasFailureSurface: hasRunSurface,
    });
  });
});
