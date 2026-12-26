// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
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
      /^#\d+ · \S+ · into main$/,
    );
    expect(header?.querySelector('[data-slot="pane-meta"] button')).toBeNull();
    expect(header?.querySelectorAll('[role="tablist"]')).toHaveLength(1);
    expect(header?.querySelector('[role="tablist"]')?.getAttribute('data-slot')).toBe('page-tabs');
    expect(header?.querySelectorAll('[data-slot="pane-meta"]')).toHaveLength(1);
    expect(header?.querySelector('[data-testid="resolve-run-status"]')).toBeNull();
    expect(header?.querySelector('[role="alert"]')).toBeNull();
  });

  it('says Conversation on the first tab and names the state in the quiet line', async () => {
    seedQuietRequest({ patch: { state: 'open', isDraft: false }, viewer: 'harborline-dev' });

    await openPage();

    const tabs = document.querySelectorAll('[role="tablist"] [role="tab"]');
    expect(tabs[0]?.textContent).toContain('Conversation');
    expect(document.querySelector('[data-slot="pane-meta"]')?.textContent).toContain(' · Open · ');
  });
});

describe('Branch header on a pull request somebody else wrote', () => {
  it('reads Review when the signed in person is not the author', async () => {
    seedQuietRequest({
      patch: { author: { login: 'nadia-p', avatarUrl: null } },
      viewer: 'harborline-dev',
    });

    await openPage();

    await waitFor(() => expect(primaryId()).toBe('pullRequest.writeReview'));
    expect(document.querySelector('[data-branch-primary]')?.textContent).toBe('Review');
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
