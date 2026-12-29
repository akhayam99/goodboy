import type { GithubIssue } from '@goodboy/types';
import { runJson, type GhRunOptions, type GhRunner } from './gh';

type RawFoundIssue = {
  readonly number: number;
  readonly title: string;
  readonly body?: string | null;
  readonly html_url: string;
  readonly state: string;
  readonly labels?: ReadonlyArray<{ readonly name?: string }>;
  readonly user?: { readonly login?: string } | null;
  readonly updated_at: string;
};

type RawFound = {
  readonly items?: ReadonlyArray<RawFoundIssue>;
};

export type IssueSearchState = 'open' | 'done' | 'all';

type Params = {
  readonly runner: GhRunner;
  readonly repoSlug: string;
  readonly words: string;
  readonly state: IssueSearchState;
  readonly isMine: boolean;
  readonly limit?: number;
  readonly opts?: GhRunOptions;
};

const STATE_WORD: Readonly<Record<IssueSearchState, string>> = {
  open: 'state:open',
  done: 'state:closed',
  all: '',
};

export const searchIssues = async ({
  runner,
  repoSlug,
  words,
  state,
  isMine,
  limit = 25,
  opts = {},
}: Params): Promise<ReadonlyArray<GithubIssue>> => {
  const query = [
    words.replace(/[^\p{L}\p{N}]+/gu, ' ').trim(),
    `repo:${repoSlug}`,
    'is:issue',
    STATE_WORD[state],
    isMine ? 'assignee:@me' : '',
  ]
    .filter((part) => part !== '')
    .join(' ');
  const found = await runJson<RawFound>({
    runner,
    args: [
      'api',
      '-X',
      'GET',
      'search/issues',
      '-f',
      `q=${query}`,
      '-f',
      'sort=updated',
      '-f',
      `per_page=${limit}`,
    ],
    opts,
    shape: 'object',
  });
  return (found.items ?? []).map((issue) => ({
    number: issue.number,
    title: issue.title,
    body: issue.body ?? '',
    url: issue.html_url,
    state: issue.state,
    labels: (issue.labels ?? []).flatMap(({ name }) => (name === undefined ? [] : [name])),
    updatedAt: issue.updated_at,
    author: issue.user?.login ?? null,
  }));
};
