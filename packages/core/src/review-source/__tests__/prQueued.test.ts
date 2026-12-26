import { describe, expect, it } from 'vitest';
import { githubPullRequestPort } from '../githubPullRequestPort';
import { gitlabPullRequestPort, gitlabStateKindOf } from '../gitlabPullRequestPort';
import {
  GITHUB_PR_REPO,
  GITHUB_PR_URL,
  PR_VIEW_JSON,
  githubRunner,
  jsonOk,
} from './githubPullRequestFixture';
import { MR_JSON, fakeGitlabTransport } from './gitlabPullRequestFixture';

describe('queued pull request ports', () => {
  it('reads the GitHub queue placement for the head branch', async () => {
    const { runner, calls } = githubRunner({
      override: (args) =>
        args[1] === 'graphql'
          ? jsonOk({
              data: {
                repository: {
                  pullRequests: {
                    nodes: [
                      { number: 318, isInMergeQueue: true, mergeQueueEntry: { position: 3 } },
                    ],
                  },
                },
              },
            })
          : null,
    });
    const port = githubPullRequestPort({
      runner,
      repo: GITHUB_PR_REPO,
      prNumber: 318,
      prUrl: GITHUB_PR_URL,
    });
    expect(await port.read()).toMatchObject({
      state: 'queued',
      mergeQueue: { position: 3 },
      isAutoMerge: false,
    });
    expect(
      calls.find((args) => args[1] === 'graphql' && args.some((arg) => arg.startsWith('branch='))),
    ).toContain(`branch=${PR_VIEW_JSON.headRefName}`);
  });

  it('reads GitHub auto-merge as queued independently of a queue placement', async () => {
    const { runner } = githubRunner({
      override: (args) =>
        args.join(' ').includes('closingIssuesReferences')
          ? jsonOk({ ...PR_VIEW_JSON, autoMergeRequest: {} })
          : null,
    });
    const port = githubPullRequestPort({
      runner,
      repo: GITHUB_PR_REPO,
      prNumber: 318,
      prUrl: GITHUB_PR_URL,
    });
    expect(await port.read()).toMatchObject({
      state: 'queued',
      isAutoMerge: true,
      mergeQueue: null,
    });
  });

  it('disables GitHub auto-merge with the named pull request', async () => {
    const { runner, calls } = githubRunner();
    const port = githubPullRequestPort({
      runner,
      repo: GITHUB_PR_REPO,
      prNumber: 318,
      prUrl: GITHUB_PR_URL,
    });
    await port.cancelAutoMerge?.();
    expect(calls).toEqual([['pr', 'merge', '318', '--disable-auto']]);
  });

  it('turns on GitHub auto-merge with the method and the reviewed head', async () => {
    const { runner, calls } = githubRunner();
    const port = githubPullRequestPort({
      runner,
      repo: GITHUB_PR_REPO,
      prNumber: 318,
      prUrl: GITHUB_PR_URL,
    });
    await port.mergeWhenGreen?.({ method: 'rebase', expectedHeadSha: 'abcdef1234' });
    expect(calls).toEqual([
      ['pr', 'view', '318', '--repo', GITHUB_PR_REPO, '--json', 'mergeStateStatus'],
      ['pr', 'merge', '318', '--auto', '--rebase', '--match-head-commit', 'abcdef1234'],
    ]);
  });

  it.each(['CLEAN', 'HAS_HOOKS', 'UNSTABLE'])(
    'never merges at once when the merge state is %s and GitHub has nothing to wait for',
    async (mergeStateStatus) => {
      const { runner, calls } = githubRunner({
        override: (args) =>
          args.includes('mergeStateStatus')
            ? { stdout: JSON.stringify({ mergeStateStatus }), stderr: '', exitCode: 0 }
            : null,
      });
      const port = githubPullRequestPort({
        runner,
        repo: GITHUB_PR_REPO,
        prNumber: 318,
        prUrl: GITHUB_PR_URL,
      });
      await expect(
        port.mergeWhenGreen?.({ method: 'squash', expectedHeadSha: 'abcdef1234' }),
      ).rejects.toMatchObject({
        kind: 'failed',
        message: expect.stringContaining('requires no check or review'),
      });
      expect(calls.filter((args) => args[1] === 'merge')).toEqual([]);
    },
  );

  it.each([
    ['opened', true, 'queued'],
    ['opened', false, 'open'],
    ['locked', false, 'queued'],
    ['merged', true, 'merged'],
    ['closed', true, 'closed'],
  ] as const)('maps GitLab %s with auto-merge %s to %s', (state, isAutoMerge, expected) => {
    expect(
      gitlabStateKindOf({ state, draft: false, isMergeWhenPipelineSucceeds: isAutoMerge }),
    ).toBe(expected);
  });

  it('reads GitLab auto-merge and cancels it through the transport', async () => {
    const { transport } = fakeGitlabTransport({
      mr: { ...MR_JSON, isMergeWhenPipelineSucceeds: true },
    });
    const port = gitlabPullRequestPort({ transport, mrUrl: MR_JSON.webUrl });
    expect(await port.read()).toMatchObject({ state: 'queued', isAutoMerge: true });
    await port.cancelAutoMerge?.();
    expect(transport.cancelAutoMerge).toHaveBeenCalledOnce();
  });
});
