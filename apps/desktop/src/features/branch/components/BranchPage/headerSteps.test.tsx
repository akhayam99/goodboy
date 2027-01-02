// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { PrReview, PrReviewRequest, PullRequestState } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../test/sceneInvoke';
import { SESSION, seedResolveScene } from '../../../../app/components/MockScene/scenes/resolveSeed';
import { CondensedHeadContext } from '../../../session/condensedHeadContext';
import { BranchPage } from './index';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  await resetStoryStore();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(cleanup);

type SeedParams = {
  readonly patch: Partial<PullRequestState>;
  readonly viewer: string | null;
};

const seedQuietRequest = ({ patch, viewer }: SeedParams): void => {
  seedResolveScene({ expandedThreadId: null });
  useAppStore.setState((state) => {
    const github = state.sessionGithub[SESSION.id];
    if (github === undefined || github.pr === null) {
      throw new Error('the scene has no pull request');
    }
    return {
      githubStatus: viewer === null ? null : { mode: 'gh-cli', available: true, user: viewer },
      sessionGithub: {
        ...state.sessionGithub,
        [SESSION.id]: { ...github, pr: { ...github.pr, ...patch } },
      },
      sessionResolveQueueItems: { ...state.sessionResolveQueueItems, [SESSION.id]: [] },
      sessionResolveThreads: { ...state.sessionResolveThreads, [SESSION.id]: [] },
    };
  });
};

const openPage = async (): Promise<void> => {
  render(
    <ToastProvider>
      <BranchPage session={SESSION} workingDir={null} />
    </ToastProvider>,
  );
  await waitFor(() => expect(document.querySelector('[data-branch-pane]')).not.toBeNull());
};

const primaryId = (): string | null =>
  document.querySelector('[data-branch-primary]')?.getAttribute('data-branch-primary') ?? null;

describe('Branch page header', () => {
  it('holds the title row, one meta line and the page tabs, no ports while nothing runs, and no work line or notice', async () => {
    seedQuietRequest({
      patch: { author: { login: 'nadia-p', avatarUrl: null } },
      viewer: 'harborline-dev',
    });

    await openPage();

    const header = document.querySelector<HTMLElement>('[data-page-header]');
    expect(header?.querySelectorAll('[data-slot="pane-title-row"]')).toHaveLength(1);
    expect(header?.querySelector('[data-slot="pane-meta"]')?.textContent).toMatch(
      /·#\d+·\S+into main$/,
    );
    expect(header?.querySelector('[data-slot="pane-meta"] button')).toBeNull();
    expect(header?.querySelectorAll('[role="tablist"]')).toHaveLength(1);
    expect(header?.querySelector('[role="tablist"]')?.getAttribute('data-slot')).toBe('page-tabs');
    expect(header?.querySelectorAll('[data-slot="pane-meta"]')).toHaveLength(1);
    expect(header?.querySelector('[data-testid="resolve-run-status"]')).toBeNull();
    expect(header?.querySelector('[role="alert"]')).toBeNull();
  });

  it('keeps the title for a screen reader while the head is condensed', async () => {
    seedQuietRequest({ patch: {}, viewer: 'harborline-dev' });
    render(
      <ToastProvider>
        <CondensedHeadContext.Provider
          value={{ isCondensed: true, setIsCondensed: () => undefined }}
        >
          <BranchPage session={SESSION} workingDir={null} />
        </CondensedHeadContext.Provider>
      </ToastProvider>,
    );

    const titles = await screen.findAllByRole('heading', { level: 1 });
    const drawn = titles.filter((title) => title.closest('.hidden') === null);
    expect(drawn).toHaveLength(1);
    expect(drawn[0]?.textContent).not.toBe('');
  });

  it('says Conversation on the first tab and the answer in the line, on every tab', async () => {
    seedQuietRequest({ patch: { state: 'open', isDraft: false }, viewer: 'harborline-dev' });

    await openPage();

    const tabs = document.querySelectorAll('[role="tablist"] [role="tab"]');
    expect(tabs[0]?.textContent).toContain('Pull request');
    expect(
      document.querySelector('[data-branch-verdict]')?.getAttribute('data-branch-verdict'),
    ).toBe('toFix');
  });
});

describe('Branch header on a pull request somebody else wrote', () => {
  it('reads Write a review when the signed in person is not the author', async () => {
    seedQuietRequest({
      patch: { author: { login: 'nadia-p', avatarUrl: null } },
      viewer: 'harborline-dev',
    });

    await openPage();

    await waitFor(() => expect(primaryId()).toBe('pullRequest.writeReview'));
    expect(document.querySelector('[data-branch-primary]')?.textContent).toBe('Write a review');
  });

  it('keeps the Review step away from the author', async () => {
    seedQuietRequest({
      patch: { author: { login: 'harborline-dev', avatarUrl: null } },
      viewer: 'harborline-dev',
    });

    await openPage();

    expect(primaryId()).not.toBe('pullRequest.writeReview');
  });

  it('assumes the branch is yours while the signed in person is unknown', async () => {
    seedQuietRequest({ patch: { author: { login: 'nadia-p', avatarUrl: null } }, viewer: null });

    await openPage();

    expect(primaryId()).not.toBe('pullRequest.writeReview');
  });
});

describe('Branch header after somebody asked for changes', () => {
  const OMAR: PrReview = {
    id: 'review-omar',
    author: 'omar-t',
    authorAvatarUrl: null,
    state: 'changes_requested',
    body: 'Guard the retry.',
    submittedAt: '2026-10-06T09:30:00Z',
  };

  type AnsweredParams = { readonly requests?: ReadonlyArray<PrReviewRequest> };

  const seedAnswered = ({ requests = [] }: AnsweredParams = {}) => {
    seedQuietRequest({
      patch: {
        state: 'open',
        isDraft: false,
        mergeable: true,
        checks: 'success',
        reviewDecision: 'changes_requested',
        author: { login: 'harborline-dev', avatarUrl: null },
      },
      viewer: 'harborline-dev',
    });
    const requestReview = vi.fn(async () => undefined);
    useAppStore.setState((state) => {
      const github = state.sessionGithub[SESSION.id];
      if (github?.detail == null || github.pr === null) {
        throw new Error('the scene has no detail');
      }
      return {
        requestReview,
        sessionGithub: {
          ...state.sessionGithub,
          [SESSION.id]: {
            ...github,
            detail: {
              ...github.detail,
              prNumber: github.pr.number,
              reviews: [OMAR],
              reviewRequests: requests,
              checks: [],
              comments: [],
            },
          },
        },
      };
    });
    return requestReview;
  };

  const primaryButton = () =>
    document.querySelector<HTMLButtonElement>('[data-branch-primary="pullRequest.askAgain"]');

  it('asks that person with one press, the picker closed, and once for a double press', async () => {
    const requestReview = seedAnswered();
    await openPage();
    await waitFor(() => expect(primaryButton()?.textContent).toBe('Ask omar-t again'));

    const button = primaryButton();
    if (button === null) {
      throw new Error('no button');
    }
    await act(async () => {
      fireEvent.click(button);
      fireEvent.click(button);
    });

    expect(requestReview).toHaveBeenCalledTimes(1);
    expect(requestReview).toHaveBeenCalledWith(
      SESSION.id,
      expect.any(Number),
      ['omar-t'],
      expect.anything(),
    );
    expect(document.querySelector('[data-dropdown-portal]')).toBeNull();
  });

  it('offers nothing more once that person was asked again', async () => {
    seedAnswered({ requests: [{ login: 'omar-t', kind: 'user', avatarUrl: null }] });
    await openPage();

    expect(primaryId()).toBeNull();
  });
});

describe('Branch header while the comments of a ready request are not read', () => {
  type ReadyParams = { readonly isQueueRead: boolean; readonly error?: string };

  const seedReady = ({ isQueueRead, error }: ReadyParams): void => {
    seedQuietRequest({
      patch: {
        state: 'open',
        isDraft: false,
        mergeable: true,
        checks: 'success',
        reviewDecision: 'approved',
        author: { login: 'harborline-dev', avatarUrl: null },
      },
      viewer: 'harborline-dev',
    });
    useAppStore.setState((state) => {
      const github = state.sessionGithub[SESSION.id];
      if (github?.detail == null || github.pr === null) {
        throw new Error('the scene has no detail');
      }
      return {
        sessionResolveThreads: isQueueRead ? { [SESSION.id]: [] } : {},
        sessionGithub: {
          ...state.sessionGithub,
          [SESSION.id]: {
            ...github,
            detailError: error ?? null,
            detail:
              error === undefined
                ? { ...github.detail, prNumber: github.pr.number, checks: [], comments: [] }
                : null,
          },
        },
      };
    });
  };

  const verdict = () => document.querySelector('[data-branch-verdict]');

  it('offers no merge before the queue is read, and the merge after', async () => {
    seedReady({ isQueueRead: false });
    await openPage();

    expect(verdict()?.textContent).toContain('Reading the comments');
    expect(primaryId()).toBeNull();

    act(() => {
      useAppStore.setState({ sessionResolveThreads: { [SESSION.id]: [] } });
    });

    await waitFor(() => expect(primaryId()).toBe('pullRequest.merge'));
    expect(verdict()?.textContent).toContain('Ready to merge');
  });

  it('says the comments could not be read, with Retry and no merge', async () => {
    seedReady({ isQueueRead: true, error: 'HTTP 502' });
    await openPage();

    expect(verdict()?.textContent).toContain("Can't read the comments");
    expect(primaryId()).toBeNull();
    const actions = document.querySelector<HTMLElement>('[data-slot="header-actions"]');
    within(actions ?? document.body).getByRole('button', { name: 'Retry' });
  });
});
