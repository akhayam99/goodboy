// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { PullRequestState } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  mountOf,
  paymentsApi,
  harborline,
  sessionOf,
} from '../../../workspace/testing/sessionColumn';
import type { LinearLinkedPr } from '../client';
import { LinkedPrChip } from '.';

const first = sessionOf({ goal: 'Retry the webhook' });
const second = sessionOf({ goal: 'Paginate the payments list' });
const firstMount = mountOf({ session: first, project: paymentsApi });
const secondMount = mountOf({ session: second, project: paymentsApi });

const prOf = ({ number }: { readonly number: number }): PullRequestState => ({
  number,
  title: `Refactor payments storage ${number}`,
  url: `https://github.com/harborline/payments-api/pull/${number}`,
  state: 'open',
  mergeable: null,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'ak/current',
  isDraft: false,
  reviewDecision: 'approved',
  body: '',
  updatedAt: '2026-07-22T12:00:00.000Z',
});

const CANONICAL = prOf({ number: 40 });
const LINKED = prOf({ number: 42 });

const linkedOf = ({ pr }: { readonly pr: PullRequestState }): LinearLinkedPr => ({
  url: pr.url,
  number: pr.number,
  repo: 'harborline/payments-api',
  status: 'open',
});

type MountParams = {
  readonly mount: typeof firstMount;
};

const githubOf = ({ mount }: MountParams) => ({
  mountId: mount.mountId,
  projectId: mount.projectId,
  revision: 1,
  repository: 'harborline/payments-api',
  host: 'github.com',
  branch: mount.branch,
  prs: [CANONICAL, LINKED],
  links: [],
  pr: CANONICAL,
  linkedIssues: [],
  fetchedAt: null,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
});

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    open_url: null,
    browser_tab_open: null,
    gh_run: { stdout: '', stderr: '', exitCode: 1 },
  });
  store.setState({
    workspaces: [harborline],
    currentWorkspaceId: harborline.id,
    projects: [paymentsApi],
    sessions: [first, second],
    currentSessionId: first.id,
    sessionProjectMounts: { [first.id]: [firstMount], [second.id]: [secondMount] },
    mountGithub: {
      [firstMount.mountId]: githubOf({ mount: firstMount }),
      [secondMount.mountId]: githubOf({ mount: secondMount }),
    },
    sessionProjectPrs: {},
    sessionGithub: {},
  });
});

afterEach(cleanup);

const clickChip = async ({ pr }: { readonly pr: LinearLinkedPr }): Promise<void> => {
  render(
    <ToastProvider>
      <LinkedPrChip pr={pr} />
    </ToastProvider>,
  );
  await act(async () => {
    fireEvent.click(screen.getByRole('button'));
  });
};

describe('LinkedPrChip', () => {
  it('opens the pull request the current session already holds in the pull request lens', async () => {
    store.setState({ sessionProjectPrs: { [first.id]: { [paymentsApi.id]: [LINKED] } } });

    await clickChip({ pr: linkedOf({ pr: LINKED }) });

    await waitFor(() => expect(store.getState().sessionSelectedPrNumber[first.id]).toBe(42));
    expect(store.getState().currentSessionId).toBe(first.id);
    expect(store.getState().activeLens[first.id]).toBe('branch');
    expect(storySpies.tauriInvoke).not.toHaveBeenCalledWith('open_url', expect.anything());
  });

  it('switches to another session of the workspace that holds the pull request', async () => {
    store.setState({ sessionProjectPrs: { [second.id]: { [paymentsApi.id]: [LINKED] } } });

    await clickChip({ pr: linkedOf({ pr: LINKED }) });

    await waitFor(() => expect(store.getState().currentSessionId).toBe(second.id));
    expect(store.getState().sessionSelectedPrNumber[second.id]).toBe(42);
    expect(storySpies.tauriInvoke).not.toHaveBeenCalledWith('open_url', expect.anything());
  });

  it('opens the browser for a pull request no session in the workspace tracks', async () => {
    store.setState({ sessionProjectPrs: { [first.id]: { [paymentsApi.id]: [LINKED] } } });
    const other = prOf({ number: 9 });

    await clickChip({ pr: { ...linkedOf({ pr: other }), status: null } });

    await waitFor(() =>
      expect(storySpies.tauriInvoke).toHaveBeenCalledWith(
        'browser_tab_open',
        expect.objectContaining({ args: expect.objectContaining({ url: other.url }) }),
      ),
    );
    expect(store.getState().currentSessionId).toBe(first.id);
  });

  it('falls back to the browser while a studio covers the session', async () => {
    store.setState({ sessionProjectPrs: { [first.id]: { [paymentsApi.id]: [LINKED] } } });
    store.getState().navigate({ studio: { kind: 'inbox', focus: null } });

    await clickChip({ pr: linkedOf({ pr: LINKED }) });

    await waitFor(() =>
      expect(storySpies.tauriInvoke).toHaveBeenCalledWith('open_url', { url: LINKED.url }),
    );
    expect(store.getState().sessionSelectedPrNumber[first.id]).toBeUndefined();
    expect(store.getState().appStudio).not.toBeNull();
  });
});
