// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());

import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { gitlabMrFixture } from '../../store/slices/mount-request/testing/gitlabMrFixture';
import type { BitbucketPullRequest, BitbucketRepo } from './bitbucket/client';
import { useBitbucketPrs } from './bitbucket/BitbucketStudio/useBitbucketPrs';
import { useGithubPrs } from './github/components/PullRequest/useGithubPrs';
import { useGitlabMrs } from './gitlab/MergeRequest/useGitlabMrs';
import { useGitlabIssues } from './gitlab/MergeRequest/useGitlabIssues';
import { deferred } from './testing/deferred';

const HARBORLINE = gitlabMrFixture.workspace.id;
const NORTHWIND = brandId<WorkspaceId>({ value: 'workspace-northwind' });

let useAppStore: StoryStore;

type HeldAnswers = Readonly<{
  harborline: ReturnType<typeof deferred<unknown>>;
  northwind: ReturnType<typeof deferred<unknown>>;
}>;

let held: HeldAnswers;

const textOf = ({ args, key }: { readonly args: unknown; readonly key: string }): string =>
  isRecord(args) ? String(args[key]) : '';

const heldFor = (args: unknown): Promise<unknown> =>
  textOf({ args, key: 'workspaceId' }) === NORTHWIND
    ? held.northwind.promise
    : held.harborline.promise;

const repoOf = ({ workspaceId, slug }: { readonly workspaceId: WorkspaceId; slug: string }) =>
  ({
    workspaceId,
    workspaceSlug: slug,
    repoSlug: 'ledger-core',
    email: 'mara@harborline.test',
  }) satisfies BitbucketRepo;

const bitbucketPr = ({ title }: { readonly title: string }): BitbucketPullRequest => ({
  id: 7,
  title,
  description: '',
  state: 'OPEN',
  createdOn: '2026-10-07T08:00:00.000Z',
  updatedOn: '2026-10-07T08:00:00.000Z',
  sourceBranch: 'ak/ledger-core',
  sourceCommit: null,
  destinationBranch: 'main',
  destinationCommit: null,
  author: null,
  reviewers: [],
  participants: [],
  closeSourceBranch: false,
  mergeCommit: null,
  commentCount: 0,
  taskCount: 0,
  webUrl: null,
});

const githubPrs = ({ title }: { readonly title: string }) => ({
  stdout: JSON.stringify([
    {
      number: 418,
      title,
      url: 'https://github.com/harborline/ledger-core/pull/418',
      state: 'OPEN',
      isDraft: false,
      baseRefName: 'main',
      headRefName: 'ak/ledger-core',
      updatedAt: '2026-10-07T08:00:00Z',
    },
  ]),
  stderr: '',
  exitCode: 0,
});

const answer = async ({ harborline, northwind }: Readonly<Record<keyof HeldAnswers, unknown>>) => {
  await act(async () => held.northwind.resolve(northwind));
  await act(async () => held.harborline.resolve(harborline));
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  held = { harborline: deferred<unknown>(), northwind: deferred<unknown>() };
  const seed = gitlabMrFixture.seedState();
  const [binding] = seed.workspaceIntegrations[HARBORLINE] ?? [];
  if (binding === undefined) {
    throw new Error('the fixture has no GitLab account');
  }
  useAppStore.setState({
    ...seed,
    workspaceIntegrations: {
      [HARBORLINE]: [binding],
      [NORTHWIND]: [{ ...binding, workspaceId: NORTHWIND }],
    },
  });
  stubStoryInvoke({
    gitlab_fetch_assigned_mrs: heldFor,
    gitlab_fetch_assigned_issues: heldFor,
    bitbucket_list_pull_requests: heldFor,
    gh_run: (args: unknown) =>
      isRecord(args) && Array.isArray(args.args) && args.args[0] === 'repo'
        ? { stdout: 'harborline/ledger-core', stderr: '', exitCode: 0 }
        : heldFor(args),
  });
});

afterEach(cleanup);

describe('a list of requests that answers after the workspace changed', () => {
  it('keeps the GitLab merge requests of the workspace on screen', async () => {
    const view = renderHook(({ workspaceId }) => useGitlabMrs({ workspaceId }), {
      initialProps: { workspaceId: HARBORLINE },
    });
    view.rerender({ workspaceId: NORTHWIND });

    await answer({
      harborline: [gitlabMrFixture.makeMr({ iid: 11, name: 'ledger-core' })],
      northwind: [gitlabMrFixture.makeMr({ iid: 22, name: 'notify-relay' })],
    });

    expect(view.result.current.groups.flatMap(({ rows }) => rows.map((row) => row.iid))).toEqual([
      22,
    ]);
    expect(view.result.current.loading).toBe(false);
  });

  it('keeps the Bitbucket pull requests of the repository on screen', async () => {
    const harborline = repoOf({ workspaceId: HARBORLINE, slug: 'harborline' });
    const northwind = repoOf({ workspaceId: NORTHWIND, slug: 'northwind' });
    const view = renderHook(({ repo }) => useBitbucketPrs({ repo }), {
      initialProps: { repo: harborline },
    });
    view.rerender({ repo: northwind });

    await answer({
      harborline: [bitbucketPr({ title: 'Harborline export' })],
      northwind: [bitbucketPr({ title: 'Northwind export' })],
    });

    expect(view.result.current.groups.flatMap(({ rows }) => rows.map((row) => row.title))).toEqual([
      'Northwind export',
    ]);
    expect(view.result.current.loading).toBe(false);
  });

  it('keeps the GitHub pull requests of the workspace on screen', async () => {
    const view = renderHook(
      ({ workspaceId }) => useGithubPrs({ workspaceId, rootPath: '/repos/ledger-core' }),
      { initialProps: { workspaceId: HARBORLINE } },
    );
    view.rerender({ workspaceId: NORTHWIND });

    await answer({
      harborline: githubPrs({ title: 'Harborline export' }),
      northwind: githubPrs({ title: 'Northwind export' }),
    });

    await waitFor(() =>
      expect(
        view.result.current.groups.flatMap(({ rows }) => rows.map((row) => row.pr.title)),
      ).toEqual(['Northwind export']),
    );
    expect(view.result.current.loading).toBe(false);
  });

  it('keeps a late failure of the old workspace off the new one', async () => {
    const view = renderHook(({ workspaceId }) => useGitlabMrs({ workspaceId }), {
      initialProps: { workspaceId: HARBORLINE },
    });
    view.rerender({ workspaceId: NORTHWIND });

    await act(async () => held.northwind.resolve([]));
    await act(async () => held.harborline.reject(new Error('token expired')));

    expect(view.result.current.error).toBeNull();
  });

  it.each([
    { name: 'merge requests', useList: useGitlabMrs },
    { name: 'issues', useList: useGitlabIssues },
  ])('stops waiting for $name when GitLab is disconnected mid read', async ({ useList }) => {
    const view = renderHook(() => useList({ workspaceId: HARBORLINE }));
    expect(view.result.current.loading).toBe(true);

    act(() => useAppStore.setState({ workspaceIntegrations: {} }));
    await act(async () => held.harborline.resolve([]));

    expect(view.result.current.loading).toBe(false);
  });
});
