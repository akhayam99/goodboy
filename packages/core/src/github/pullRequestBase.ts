import type { GhRunner, GhRunOptions } from './gh';
import { GhCliError, runJson } from './gh';

type PullRequestParams = {
  readonly runner: GhRunner;
  readonly repoSlug: string;
  readonly prNumber: number;
  readonly opts?: GhRunOptions;
};

type RetargetParams = PullRequestParams & {
  readonly base: string;
};

type RawPullRequestBase = {
  readonly baseRefName?: string;
  readonly state?: string;
};

type RawRetargeted = {
  readonly base?: { readonly ref?: string };
};

export type PullRequestBase = {
  readonly base: string;
  readonly isOpen: boolean;
};

export const readPullRequestBase = async ({
  runner,
  repoSlug,
  prNumber,
  opts = {},
}: PullRequestParams): Promise<PullRequestBase> => {
  const raw = await runJson<RawPullRequestBase>({
    runner,
    args: ['pr', 'view', String(prNumber), '--repo', repoSlug, '--json', 'baseRefName,state'],
    opts,
    shape: 'object',
  });
  if (raw.baseRefName === undefined || raw.baseRefName === '') {
    throw new GhCliError('the pull request has no base', JSON.stringify(raw), 1);
  }
  return { base: raw.baseRefName, isOpen: raw.state === 'OPEN' };
};

export const retargetPullRequest = async ({
  runner,
  repoSlug,
  prNumber,
  base,
  opts = {},
}: RetargetParams): Promise<string> => {
  const raw = await runJson<RawRetargeted>({
    runner,
    args: ['api', `repos/${repoSlug}/pulls/${prNumber}`, '-X', 'PATCH', '-f', `base=${base}`],
    opts,
    shape: 'object',
  });
  const landed = raw.base?.ref;
  if (landed !== base) {
    throw new GhCliError(
      `the host kept the base ${landed ?? 'unknown'} instead of ${base}`,
      JSON.stringify(raw),
      1,
    );
  }
  return landed;
};
