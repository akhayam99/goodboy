// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { brandId, type MountId, type PullRequestState } from '@goodboy/types';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { BranchTarget } from '.';

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const PROJECT = aProject({ workspaceId: WORKSPACE.id, name: 'payments-api', baseBranch: 'main' });
const SESSION = aSession({ workspaceId: WORKSPACE.id, goal: 'Stop the duplicate credit' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-payments' });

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
  reviewDecision: null,
  body: '',
  updatedAt: '2026-10-17T09:00:00.000Z',
  author: { login: 'nadia-p', avatarUrl: null },
};

type StoreState = ReturnType<StoryStore['getState']>;

const OWN_PLACE = { sessionId: SESSION.id, mountId: MOUNT_ID };

type BranchesParams = { readonly args: ReadonlyArray<string> };

let hasMore = false;

const branchesOf = ({ args }: BranchesParams) => {
  const isRequestRepository =
    args.includes('owner=harborline') && args.includes('name=payments-api');
  const names = isRequestRepository ? ['main', 'release/2.4', PR.headBranch] : ['wrong-repository'];
  return {
    data: {
      repository: {
        refs: {
          nodes: args.includes('after=next') ? [] : names.map((name) => ({ name })),
          pageInfo: { hasNextPage: hasMore, endCursor: 'next' },
        },
      },
    },
  };
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  hasMore = false;
  stubStoryInvoke({
    worktree_list_branch_names: ['main', 'local-only', 'other-remote/feature'],
    gh_run: ({ args }: { readonly args: ReadonlyArray<string> }) => ({
      stdout: JSON.stringify(args[1] === 'graphql' ? branchesOf({ args }) : {}),
      stderr: '',
      exitCode: 0,
    }),
  });
  useAppStore.setState({
    workspaces: [WORKSPACE],
    projects: [PROJECT],
    sessions: [SESSION],
    sessionProjectMounts: {
      [SESSION.id]: [
        {
          mountId: MOUNT_ID,
          sessionId: SESSION.id,
          projectId: PROJECT.id,
          mountName: 'payments-api',
          worktreePath: '/worktrees/payments-api',
          lastWorktreePath: null,
          repoRoot: '/repos/payments-api',
          branch: PR.headBranch,
          baseBranch: null,
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 1,
        },
      ],
    },
    mountGithub: {
      [MOUNT_ID]: {
        mountId: MOUNT_ID,
        projectId: PROJECT.id,
        revision: 1,
        repository: null,
        host: null,
        branch: PR.headBranch,
        prs: [],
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
      },
    },
  });
});

afterEach(cleanup);

type ShowParams = Partial<ComponentProps<typeof BranchTarget>>;

const show = (extra: ShowParams = {}) =>
  render(
    <BranchTarget
      pr={PR}
      host="github"
      base="main"
      startLine={<span>Not pushed</span>}
      ownPlace={OWN_PLACE}
      onChangeBase={null}
      {...extra}
    />,
  );

const picker = () => screen.queryByRole('combobox', { name: 'Change the target, now main' });

const pick = async (name: string): Promise<void> => {
  const trigger = picker();
  if (trigger === null) {
    throw new Error('no picker');
  }
  fireEvent.click(trigger);
  const option = await screen.findByRole('option', { name });
  await act(async () => {
    fireEvent.click(option);
  });
};

describe('the target in the line of the branch', () => {
  it('changes the target of the request to the branch picked, on its own mount', async () => {
    const changePrTarget = vi.fn<StoreState['changePrTarget']>(async () => undefined);
    useAppStore.setState({ changePrTarget });
    show();
    expect(document.body.textContent).toContain('#318 · Open');

    await pick('release/2.4');

    expect(changePrTarget).toHaveBeenCalledWith({
      sessionId: SESSION.id,
      mountId: MOUNT_ID,
      prNumber: 318,
      target: 'release/2.4',
    });
    expect(screen.queryByRole('option', { name: 'hl/fix-duplicate-credit' })).toBeNull();
  });

  it('offers only branches the repository of the request has', async () => {
    show();
    const trigger = picker();
    if (trigger === null) {
      throw new Error('no picker');
    }
    fireEvent.click(trigger);
    await screen.findByRole('option', { name: 'release/2.4' });

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'main',
      'release/2.4',
    ]);
  });

  it('takes a typed name only when the repository has more branches than it lists', async () => {
    hasMore = true;
    const changePrTarget = vi.fn<StoreState['changePrTarget']>(async () => undefined);
    useAppStore.setState({ changePrTarget });
    show();
    const trigger = picker();
    if (trigger === null) {
      throw new Error('no picker');
    }
    fireEvent.click(trigger);
    await screen.findByRole('option', { name: 'release/2.4' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Search branches' }), {
      target: { value: 'release/1.0' },
    });
    fireEvent.click(await screen.findByText('Use release/1.0'));

    await waitFor(() =>
      expect(changePrTarget).toHaveBeenCalledWith(
        expect.objectContaining({ target: 'release/1.0' }),
      ),
    );
  });

  it('keeps the old target on the line when the host refuses', async () => {
    const changePrTarget = vi.fn<StoreState['changePrTarget']>(async () => {
      throw new Error('Resource not accessible by integration');
    });
    const reportError = vi.fn<StoreState['reportError']>(async () => undefined);
    useAppStore.setState({ changePrTarget, reportError });
    show();

    await pick('release/2.4');

    await waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    expect(picker()?.textContent).toContain('into main');
  });

  it('is plain text on Bitbucket and on a request somebody else wrote', () => {
    show({ host: 'bitbucket' });
    expect(picker()).toBeNull();
    expect(document.body.textContent).toBe('PR #318 · Open · into main');
    cleanup();

    show({ ownPlace: null });
    expect(picker()).toBeNull();
    expect(document.body.textContent).toBe('#318 · Open · into main');
  });

  it('opens the base row of a branch with no request yet', () => {
    const onChangeBase = vi.fn();
    show({ pr: null, onChangeBase });

    fireEvent.click(screen.getByRole('button', { name: 'Change base branch, now main' }));

    expect(onChangeBase).toHaveBeenCalledTimes(1);
  });
});
