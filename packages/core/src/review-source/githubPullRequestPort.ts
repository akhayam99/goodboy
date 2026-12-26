import type {
  PrMergeMethod,
  PullRequestCommit,
  PullRequestPerson,
  PullRequestResolve,
  PullRequestView,
} from '@goodboy/types';
import { createIssueComment, listIssueComments } from '../github/issues';
import { fetchMergeQueuePlacements } from '../github/merge-queue';
import { classifyGhFailure } from '../github/classifyGhFailure';
import { isGhStaleHead } from '../github/isGhStaleHead';
import { listRepoBranches } from '../github/listRepoBranches';
import { retargetPullRequest } from '../github/pullRequestBase';
import { fetchPrReadStates, type PrReadStates } from '../github/details';
import type { GhResult, GhRunOptions, GhRunner } from '../github/gh';
import { GhCliError, GhJsonParseError, runJson } from '../github/gh';
import { toPullRequestState, type RawPullRequest } from '../github/resolver';
import {
  PULL_REQUEST_NOUNS,
  PullRequestPortError,
  STALE_HEAD_MESSAGE,
  requirePullRequestCapability,
  type PullRequestCapability,
  type PullRequestFailureKind,
  type PullRequestPort,
} from './pullRequestPort';
import { HOST_CAPABILITIES } from './hostCapabilities';
import { pullRequestReviewersOf } from './pullRequestReviewers';
import { REVIEW_SOURCE_CAPABILITIES, type ReviewSourceCapabilities } from './types';

type Params = Readonly<{
  runner: GhRunner;
  repo: string;
  prNumber: number;
  prUrl: string | null;
  options?: GhRunOptions;
  capabilities?: ReviewSourceCapabilities;
}>;

type RepositoryParams = Readonly<{
  repoSlug: string;
}>;

type RepositoryTask<T> = Readonly<{
  capability: PullRequestCapability;
  task: (params: RepositoryParams) => Promise<T>;
}>;

const VIEW_FIELDS = [
  'number',
  'title',
  'body',
  'url',
  'state',
  'isDraft',
  'author',
  'baseRefName',
  'headRefName',
  'headRefOid',
  'createdAt',
  'updatedAt',
  'mergedAt',
  'mergeable',
  'mergeStateStatus',
  'reviewDecision',
  'autoMergeRequest',
  'closingIssuesReferences',
  'commits',
  'files',
].join(',');

const FIRST_FILES = 7;

const MERGES_AT_ONCE: ReadonlySet<string> = new Set(['CLEAN', 'HAS_HOOKS', 'UNSTABLE']);

const NOTHING_TO_WAIT_FOR =
  'GitHub would merge it right now: this branch requires no check or review first. It stays open.';

type ReadJsonParams = {
  readonly fields: string;
};

type RawAutoMerge = {
  readonly state: string;
  readonly headRefOid?: string | null;
  readonly autoMergeRequest?: { readonly enabledAt?: string | null } | null;
};

type RawMergeState = {
  readonly mergeStateStatus?: string | null;
};

const REPO_OF_URL = /^https?:\/\/[^/]+\/([^/]+\/[^/]+)\/pull\/\d+/;

const COLLABORATORS_JQ = '.[] | [.login, .avatar_url] | @tsv';

const MERGE_FLAG: Readonly<Record<PrMergeMethod, string>> = {
  squash: '--squash',
  merge: '--merge',
  rebase: '--rebase',
};

const MERGE_METHOD_ORDER: ReadonlyArray<PrMergeMethod> = HOST_CAPABILITIES.github.mergeMethods;

type MergeStateParams = {
  readonly raw: RawMergeState;
};

const canMergeAtOnceOf = ({ raw }: MergeStateParams): boolean =>
  raw.mergeStateStatus != null && MERGES_AT_ONCE.has(raw.mergeStateStatus);

type RawView = RawPullRequest &
  RawMergeState & {
    readonly createdAt?: string | null;
    readonly author?: {
      readonly login?: string | null;
      readonly name?: string | null;
    } | null;
    readonly closingIssuesReferences?: ReadonlyArray<{
      readonly number: number;
      readonly url?: string | null;
    }> | null;
    readonly commits?: ReadonlyArray<{
      readonly oid: string;
      readonly messageHeadline?: string | null;
      readonly committedDate?: string | null;
      readonly authors?: ReadonlyArray<{
        readonly login?: string | null;
        readonly name?: string | null;
      }> | null;
    }> | null;
    readonly files?: ReadonlyArray<{
      readonly path: string;
      readonly additions?: number | null;
      readonly deletions?: number | null;
    }> | null;
  };

type RawRepoMethods = {
  readonly squashMergeAllowed?: boolean | null;
  readonly mergeCommitAllowed?: boolean | null;
  readonly rebaseMergeAllowed?: boolean | null;
};

const FAILURE_KIND: Readonly<Record<ReturnType<typeof classifyGhFailure>, PullRequestFailureKind>> =
  {
    denied: 'denied',
    auth: 'denied',
    'rate-limited': 'rate_limited',
    network: 'network',
    failed: 'failed',
  };

const portError = ({
  stderr,
  fallback,
}: {
  readonly stderr: string;
  readonly fallback: string;
}): PullRequestPortError => {
  const details = stderr.trim();
  if (isGhStaleHead({ stderr: details })) {
    return new PullRequestPortError({ kind: 'stale_head', message: STALE_HEAD_MESSAGE, details });
  }
  return new PullRequestPortError({
    kind: FAILURE_KIND[classifyGhFailure({ stderr: details })],
    message: details === '' ? fallback : details,
    details,
  });
};

const reachedHost = async ({
  run,
  fallback,
}: {
  readonly run: () => Promise<GhResult>;
  readonly fallback: string;
}): Promise<GhResult> => {
  try {
    return await run();
  } catch (err) {
    throw portError({ stderr: messageOf({ error: err }), fallback });
  }
};

const messageOf = ({ error }: { readonly error: unknown }): string => {
  if (error instanceof Error) {
    return error.message;
  }
  return typeof error === 'string' ? error : 'The host did not answer';
};

const repoNameOf = ({ repo }: { readonly repo: string }): string =>
  repo.split('/')[1] ?? 'this repository';

const personOf = ({
  login,
  name,
  avatarUrl,
}: {
  readonly login: string;
  readonly name?: string | null;
  readonly avatarUrl?: string | null;
}): PullRequestPerson => ({ login, name: name ?? null, avatarUrl: avatarUrl ?? null });

const resolvesOf = ({ raw }: { readonly raw: RawView }): ReadonlyArray<PullRequestResolve> =>
  (raw.closingIssuesReferences ?? []).map((reference) => ({
    label: `#${reference.number}`,
    url: reference.url ?? null,
    isClosing: true,
  }));

const commitsOf = ({ raw }: { readonly raw: RawView }): ReadonlyArray<PullRequestCommit> =>
  (raw.commits ?? []).map((commit) => {
    const author = commit.authors?.[0] ?? null;
    return {
      sha: commit.oid,
      headline: commit.messageHeadline ?? '',
      committedAt: commit.committedDate ?? '',
      author: author?.login ?? author?.name ?? null,
    };
  });

const checksOf = ({
  states,
  capabilities,
}: {
  readonly states: PrReadStates;
  readonly capabilities: ReviewSourceCapabilities;
}): PullRequestView['checks'] => {
  if (!capabilities.canReadChecks) {
    return { read: 'unsupported', error: null, runs: [] };
  }
  return {
    read: states.checksRead ?? 'ok',
    error: states.checksError ?? null,
    runs: states.checks ?? [],
  };
};

export const githubPullRequestPort = ({
  runner,
  repo,
  prNumber,
  prUrl,
  options = {},
  capabilities = REVIEW_SOURCE_CAPABILITIES.github,
}: Params): PullRequestPort => {
  const slug = repo !== '' ? repo : (REPO_OF_URL.exec(prUrl ?? '')?.[1] ?? '');
  const number = String(prNumber);
  const repoFlags = slug === '' ? [] : ['--repo', slug];

  const write = async ({ args }: { readonly args: ReadonlyArray<string> }): Promise<void> => {
    const verb = `gh ${args.slice(0, 2).join(' ')}`;
    const res = await reachedHost({
      run: () => runner.run(args, options),
      fallback: `${verb} failed`,
    });
    if (res.exitCode !== 0) {
      throw portError({ stderr: res.stderr, fallback: `${verb} exited with ${res.exitCode}` });
    }
  };

  const readJson = async <T>({ fields }: ReadJsonParams): Promise<T> => {
    try {
      return await runJson<T>({
        runner,
        args: ['pr', 'view', number, ...repoFlags, '--json', fields],
        opts: options,
        shape: 'object',
      });
    } catch (err) {
      if (err instanceof GhCliError) {
        throw portError({ stderr: err.stderr, fallback: err.message });
      }
      if (err instanceof GhJsonParseError) {
        throw portError({ stderr: err.message, fallback: err.message });
      }
      throw portError({
        stderr: messageOf({ error: err }),
        fallback: 'gh pr view failed',
      });
    }
  };

  const view = (): Promise<RawView> => readJson<RawView>({ fields: VIEW_FIELDS });

  const states = (): Promise<PrReadStates> =>
    slug === ''
      ? Promise.reject(
          portError({ stderr: '', fallback: 'This pull request has no repository to read' }),
        )
      : fetchPrReadStates(runner, slug, prNumber, options);

  const mergeMethods = async (): Promise<
    Pick<PullRequestView, 'mergeMethods' | 'mergeMethodReasons'>
  > => {
    try {
      const raw = await runJson<RawRepoMethods>({
        runner,
        args: [
          'repo',
          'view',
          ...(slug === '' ? [] : [slug]),
          '--json',
          'squashMergeAllowed,mergeCommitAllowed,rebaseMergeAllowed',
        ],
        opts: options,
        shape: 'object',
      });
      const allowed: Readonly<Record<PrMergeMethod, boolean>> = {
        squash: raw.squashMergeAllowed !== false,
        merge: raw.mergeCommitAllowed !== false,
        rebase: raw.rebaseMergeAllowed !== false,
      };
      const reason = `Turned off in ${repoNameOf({ repo: slug })}`;
      return {
        mergeMethods: MERGE_METHOD_ORDER.filter((method) => allowed[method]),
        mergeMethodReasons: Object.fromEntries(
          MERGE_METHOD_ORDER.filter((method) => !allowed[method]).map((method) => [method, reason]),
        ),
      };
    } catch (err) {
      if (err instanceof GhCliError || err instanceof GhJsonParseError) {
        return { mergeMethods: MERGE_METHOD_ORDER, mergeMethodReasons: {} };
      }
      throw err;
    }
  };

  const onRepository = async <T>({ task, capability }: RepositoryTask<T>): Promise<T> => {
    requirePullRequestCapability({ capabilities, capability });
    if (slug === '') {
      throw portError({ stderr: '', fallback: 'This pull request has no repository to write to' });
    }
    try {
      return await task({ repoSlug: slug });
    } catch (error) {
      throw portError({
        stderr: error instanceof GhCliError ? error.stderr : messageOf({ error }),
        fallback: messageOf({ error }),
      });
    }
  };

  return {
    nouns: PULL_REQUEST_NOUNS.github,
    read: async () => {
      const [raw, read, methods] = await Promise.all([view(), states(), mergeMethods()]);
      const placements = await fetchMergeQueuePlacements({
        runner,
        repo: slug,
        branch: raw.headRefName,
        opts: options,
      });
      const state = toPullRequestState({
        mergeQueue: placements.get(raw.number) ?? null,
        raw: { ...raw, body: raw.body ?? '', updatedAt: raw.updatedAt },
      });
      const files = raw.files ?? [];
      return {
        host: 'github',
        number: raw.number,
        title: raw.title,
        body: raw.body ?? '',
        url: raw.url,
        state: state.state,
        isDraft: raw.isDraft,
        isAutoMerge: state.isAutoMerge,
        mergeQueue: state.mergeQueue,
        author:
          raw.author?.login == null
            ? null
            : personOf({ login: raw.author.login, name: raw.author.name }),
        baseBranch: raw.baseRefName,
        headBranch: raw.headRefName,
        headSha: raw.headRefOid ?? null,
        createdAt: raw.createdAt ?? raw.updatedAt,
        updatedAt: raw.updatedAt,
        mergedAt: raw.mergedAt ?? null,
        mergeable: state.mergeable,
        canMergeAtOnce: canMergeAtOnceOf({ raw }),
        reviewDecision: state.reviewDecision,
        reviewers: pullRequestReviewersOf({ reviews: read.reviews, requests: read.reviewRequests }),
        resolves: resolvesOf({ raw }),
        checks: checksOf({ states: read, capabilities }),
        files: {
          count: files.length,
          first: files.slice(0, FIRST_FILES).map((file) => ({
            path: file.path,
            additions: file.additions ?? 0,
            deletions: file.deletions ?? 0,
          })),
        },
        commits: commitsOf({ raw }),
        mergeMethods: methods.mergeMethods,
        mergeMethodReasons: methods.mergeMethodReasons,
      };
    },
    updateTitle: async ({ title }) => {
      requirePullRequestCapability({ capabilities, capability: 'canEditTitle' });
      await write({
        args: ['pr', 'edit', number, '--title', title],
      });
    },
    updateBody: async ({ body }) => {
      requirePullRequestCapability({ capabilities, capability: 'canEditBody' });
      await write({
        args: ['pr', 'edit', number, '--body', body],
      });
    },
    searchReviewers: async ({ query }) => {
      requirePullRequestCapability({ capabilities, capability: 'canRequestReviewers' });
      const res = await reachedHost({
        run: () =>
          runner.run(
            [
              'api',
              `repos/${slug === '' ? '{owner}/{repo}' : slug}/collaborators?per_page=100`,
              '--jq',
              COLLABORATORS_JQ,
            ],
            options,
          ),
        fallback: 'gh api collaborators failed',
      });
      if (res.exitCode !== 0) {
        throw portError({ stderr: res.stderr, fallback: 'gh api collaborators failed' });
      }
      const needle = query.trim().toLowerCase();
      return res.stdout
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '')
        .map((line) => {
          const [login = '', avatar = ''] = line.split('\t');
          return personOf({ login, avatarUrl: avatar === '' ? null : avatar });
        })
        .filter((person) => person.login !== '' && person.login.toLowerCase().includes(needle));
    },
    requestReviewers: async ({ logins }) => {
      requirePullRequestCapability({ capabilities, capability: 'canRequestReviewers' });
      const clean = logins.map((login) => login.trim()).filter((login) => login !== '');
      if (clean.length === 0) {
        return;
      }
      await write({
        args: ['pr', 'edit', number, '--add-reviewer', clean.join(',')],
      });
    },
    listTargets: () =>
      onRepository({
        capability: 'canChangeTarget',
        task: ({ repoSlug }) => listRepoBranches({ runner, repoSlug, opts: options }),
      }),
    changeTarget: async ({ target }) => {
      await onRepository({
        capability: 'canChangeTarget',
        task: ({ repoSlug }) =>
          retargetPullRequest({ runner, repoSlug, prNumber, base: target, opts: options }),
      });
    },
    setDraft: async ({ isDraft }) => {
      requirePullRequestCapability({ capabilities, capability: 'canSetDraft' });
      await write({
        args: isDraft ? ['pr', 'ready', number, '--undo'] : ['pr', 'ready', number],
      });
    },
    merge: async ({ method, expectedHeadSha }) => {
      await write({
        args: [
          'pr',
          'merge',
          number,
          MERGE_FLAG[method],
          ...(expectedHeadSha === null ? [] : ['--match-head-commit', expectedHeadSha]),
        ],
      });
    },
    listComments: () =>
      onRepository({
        capability: 'canComment',
        task: async ({ repoSlug }) => {
          const comments = await listIssueComments({
            ...{ runner, repoSlug, issueNumber: prNumber },
            opts: options,
          });
          return comments.map((comment) => ({
            id: comment.id,
            replyTo: comment.id,
            author: personOf({ login: comment.author, avatarUrl: comment.authorAvatarUrl }),
            body: comment.body,
            createdAt: comment.createdAt,
            url: comment.url,
          }));
        },
      }),
    comment: ({ body }) =>
      onRepository({
        capability: 'canComment',
        task: async ({ repoSlug }) => {
          const { id } = await createIssueComment({
            ...{ runner, repoSlug, issueNumber: prNumber, body },
            opts: options,
          });
          return { id };
        },
      }),
    readAutoMerge: async () => {
      const raw = await readJson<RawAutoMerge>({ fields: 'state,headRefOid,autoMergeRequest' });
      const isOpen = raw.state === 'OPEN';
      return {
        isOpen,
        isOn: isOpen && raw.autoMergeRequest != null,
        headSha: raw.headRefOid ?? null,
        enabledAt: raw.autoMergeRequest?.enabledAt ?? null,
      };
    },
    cancelAutoMerge: async () => {
      requirePullRequestCapability({ capabilities, capability: 'canCancelAutoMerge' });
      await write({ args: ['pr', 'merge', number, '--disable-auto'] });
    },
    mergeWhenGreen: async ({ method, expectedHeadSha }) => {
      requirePullRequestCapability({ capabilities, capability: 'canMergeWhenGreen' });
      const raw = await readJson<RawMergeState>({ fields: 'mergeStateStatus' });
      if (canMergeAtOnceOf({ raw })) {
        throw new PullRequestPortError({
          kind: 'failed',
          message: NOTHING_TO_WAIT_FOR,
          details: raw.mergeStateStatus ?? '',
        });
      }
      await write({
        args: [
          'pr',
          'merge',
          number,
          '--auto',
          MERGE_FLAG[method],
          '--match-head-commit',
          expectedHeadSha,
        ],
      });
    },
    close: async () => {
      requirePullRequestCapability({ capabilities, capability: 'canClose' });
      await write({
        args: ['pr', 'close', number],
      });
    },
    reopen: async () => {
      requirePullRequestCapability({ capabilities, capability: 'canReopen' });
      await write({
        args: ['pr', 'reopen', number],
      });
    },
  };
};
