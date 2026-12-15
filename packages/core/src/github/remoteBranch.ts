import type { GhRunner, GhRunOptions } from './gh';
import { GhCliError, runJson } from './gh';

export const OPEN_PULL_REQUEST_REFS_LIMIT = 200;

type RepoParams = {
  readonly runner: GhRunner;
  readonly repoSlug: string;
  readonly opts?: GhRunOptions;
};

type BranchParams = RepoParams & {
  readonly branch: string;
};

type RawPullRequestRefs = {
  readonly number: number;
  readonly headRefName: string;
  readonly baseRefName: string;
};

export type PullRequestRefs = {
  readonly number: number;
  readonly head: string;
  readonly base: string;
};

export const readDefaultBranch = async ({
  runner,
  repoSlug,
  opts = {},
}: RepoParams): Promise<string> => {
  const res = await runner.run(
    ['repo', 'view', repoSlug, '--json', 'defaultBranchRef', '--jq', '.defaultBranchRef.name'],
    opts,
  );
  const name = res.stdout.trim();
  if (res.exitCode !== 0 || name === '') {
    throw new GhCliError(
      `could not read the default branch of ${repoSlug}`,
      res.stderr,
      res.exitCode,
    );
  }
  return name;
};

export const listOpenPullRequestRefs = async ({
  runner,
  repoSlug,
  opts = {},
}: RepoParams): Promise<ReadonlyArray<PullRequestRefs>> => {
  const raw = await runJson<ReadonlyArray<RawPullRequestRefs>>({
    runner,
    args: [
      'pr',
      'list',
      '--repo',
      repoSlug,
      '--state',
      'open',
      '--limit',
      String(OPEN_PULL_REQUEST_REFS_LIMIT),
      '--json',
      'number,headRefName,baseRefName',
    ],
    opts,
    shape: 'array',
  });
  if (raw.length >= OPEN_PULL_REQUEST_REFS_LIMIT) {
    throw new GhCliError(
      `more than ${OPEN_PULL_REQUEST_REFS_LIMIT - 1} pull requests are open, so their branches cannot be checked`,
      '',
      1,
    );
  }
  return raw.map((pr) => ({ number: pr.number, head: pr.headRefName, base: pr.baseRefName }));
};

export const deleteRemoteBranch = async ({
  runner,
  repoSlug,
  branch,
  opts = {},
}: BranchParams): Promise<void> => {
  const res = await runner.run(
    ['api', `repos/${repoSlug}/git/refs/heads/${branch}`, '-X', 'DELETE'],
    opts,
  );
  if (res.exitCode !== 0) {
    throw new GhCliError(
      `could not delete the branch ${branch}: ${res.stderr.trim() === '' ? `exit ${res.exitCode}` : res.stderr.trim()}`,
      res.stderr,
      res.exitCode,
    );
  }
};
