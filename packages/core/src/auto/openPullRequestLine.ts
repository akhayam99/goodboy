export type KnownPullRequest = Readonly<{
  number: number;
  url: string;
  state: string;
  checks: 'pending' | 'success' | 'failure' | null;
}>;

export type MountPullRequestFact = Readonly<{
  mountId: string;
  mountName: string | null;
  pullRequest: KnownPullRequest;
}>;

type LiveParams = {
  readonly pullRequest: KnownPullRequest;
};

export const isPullRequestLive = ({ pullRequest }: LiveParams): boolean =>
  pullRequest.state !== 'merged' && pullRequest.state !== 'closed';

const CHECKS_WORD = {
  pending: 'checks pending',
  success: 'checks passing',
  failure: 'checks failing',
} as const satisfies Readonly<Record<NonNullable<KnownPullRequest['checks']>, string>>;

type FactParams = {
  readonly fact: MountPullRequestFact;
};

const factLineOf = ({ fact }: FactParams): string => {
  const { pullRequest } = fact;
  const checks = pullRequest.checks === null ? 'checks unknown' : CHECKS_WORD[pullRequest.checks];
  const name = fact.mountName === null ? '' : ` (${fact.mountName})`;
  return `${fact.mountId}${name}: #${pullRequest.number} ${pullRequest.state}, ${checks}, ${pullRequest.url}`;
};

type PullRequestLineParams = {
  readonly facts: ReadonlyArray<MountPullRequestFact>;
};

export const openPullRequestLineOf = ({ facts }: PullRequestLineParams): string => {
  const live = facts.filter((fact) => isPullRequestLive({ pullRequest: fact.pullRequest }));
  if (live.length === 0) {
    return '';
  }
  return `PULL REQUEST ALREADY OPEN: ${live.map((fact) => factLineOf({ fact })).join('; ')}. Never ask for another one: a scribe updates its text, an implementer pushes to its branch.`;
};
