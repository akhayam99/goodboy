export const PULL_REQUEST_WATCH_KINDS = [
  'checksPassed',
  'checksFailed',
  'prApproved',
  'prMerged',
] as const;

export type PullRequestWatchKind = (typeof PULL_REQUEST_WATCH_KINDS)[number];

type Params = {
  readonly value: string;
};

export const pullRequestWatchKindOf = ({ value }: Params): PullRequestWatchKind | null =>
  PULL_REQUEST_WATCH_KINDS.find((kind) => kind === value) ?? null;
